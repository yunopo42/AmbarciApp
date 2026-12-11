import { isZeroDecimal } from '@ambarci/api-client';
import { formatDecimal, WAREHOUSE_TYPE_LABELS } from '@ambarci/shared';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useWarehouses } from '@/api/use-warehouses';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { OptionSheet } from '@/components/option-sheet';
import { OrganizationGate } from '@/components/organization-gate';
import { StateMessage } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { colors, radius, spacing, touchTarget, typography } from '@/theme';

const PAGE_SIZE = 25;
/** Kritik liste kısa olur; sayfalar tamamı yüklenene kadar art arda istenir, arama yerelde yapılır (aşağıda). */
const CRITICAL_PAGE_SIZE = 100;

type StockFilter = 'all' | 'critical';

/** Listedeki satır: depo stoğundan (Tümü) ya da kritik stok listesinden (Kritik) gelir; ekran ikisini aynı çizer. */
interface StockRowView {
  productId: string;
  name: string;
  sku: string;
  quantity: string;
  baseUnit: string;
  minStock: string | null;
  critical: boolean;
}

/**
 * Stok sekmesi (yenileme maketi "Mobil — Stok", #138): başlıkta seçili depo (birden fazlaysa dokununca depo seçimi),
 * ad/SKU/barkod araması, aramanın içinde Tara sekmesine giden barkod düğmesi, Tümü/Kritik süzgeci ve sade satırlar.
 * Miktarlar sunucudan gelen metinle gösterilir, uygulamada hesaplanmaz.
 */
export default function StockScreen(): JSX.Element {
  return <OrganizationGate>{() => <StockBrowser />}</OrganizationGate>;
}

function StockBrowser(): JSX.Element {
  const warehouses = useWarehouses();
  const [warehouseId, setWarehouseId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  if (warehouses.isPending) {
    return <StateMessage loading message="Depolar yükleniyor…" />;
  }
  if (warehouses.error) {
    return <StateMessage message={warehouses.error} onRetry={() => void warehouses.refetch()} />;
  }
  const selected = warehouses.permitted.find((warehouse) => warehouse.id === warehouseId) ?? warehouses.permitted[0];
  if (!selected) {
    return <StateMessage message="Stoğunu görebileceğin bir depo yok. Yöneticin web panelindeki Üyeler ekranından depo yetkisi verebilir." />;
  }
  const switchable = warehouses.permitted.length > 1;

  return (
    <>
      <Tabs.Screen
        options={{
          headerTitleAlign: 'left',
          headerTitle: () => (
            <StockTitle warehouseName={selected.name} onPress={switchable ? () => setPickerOpen(true) : null} />
          ),
        }}
      />
      <OptionSheet
        visible={pickerOpen}
        title="Depolar"
        options={warehouses.permitted.map((warehouse) => ({
          id: warehouse.id,
          label: warehouse.name,
          detail: WAREHOUSE_TYPE_LABELS[warehouse.type],
        }))}
        selectedId={selected.id}
        onSelect={setWarehouseId}
        onClose={() => setPickerOpen(false)}
      />
      {/* Depo değişince liste baştan kurulur: süzgeç ve arama o depo için sıfırdan başlar. */}
      <StockList key={selected.id} warehouseId={selected.id} />
    </>
  );
}

/**
 * Başlık: "Stok" ve altında seçili depo. Birden fazla depo varsa düğmedir (yanında aşağı ok) ve depo seçimini açar;
 * maketteki "Depo seç" düğmesinin karşılığı. Asistan'daki şirket başlığıyla aynı düzen.
 */
function StockTitle({ warehouseName, onPress }: { warehouseName: string; onPress: (() => void) | null }): JSX.Element {
  const content = (
    <>
      <AppText variant="bodyLgBold">Stok</AppText>
      <View style={styles.titleRow}>
        <AppText variant="bodyMd" tone="muted" numberOfLines={1} style={styles.shrink}>
          {warehouseName}
        </AppText>
        {onPress ? <Icon name="chevron-down" size={16} color={colors.textMuted} /> : null}
      </View>
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.title} accessible accessibilityRole="header">
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Depo değiştir: ${warehouseName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.title, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

function StockList({ warehouseId }: { warehouseId: string }): JSX.Element {
  const router = useRouter();
  const { $api } = useApi();
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());

  const all = $api.useInfiniteQuery(
    'get',
    '/v1/warehouses/{warehouseId}/stock',
    { params: { path: { warehouseId }, query: { search: debouncedSearch || undefined, pageSize: PAGE_SIZE } } },
    {
      pageParamName: 'page',
      initialPageParam: 1,
      getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    },
  );
  // Kritik stok ucunda arama yok. Liste kısa olduğu için bütün sayfalar alınır ve arama ad/SKU üzerinde yerelde
  // yapılır; böylece "Kritik" çipindeki sayı da aramaya uyar.
  const critical = $api.useInfiniteQuery(
    'get',
    '/v1/stock/critical',
    { params: { query: { warehouseId, pageSize: CRITICAL_PAGE_SIZE } } },
    {
      pageParamName: 'page',
      initialPageParam: 1,
      getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    },
  );
  const { hasNextPage: criticalHasNext, isFetchingNextPage: criticalFetching, fetchNextPage: fetchNextCritical } = critical;
  useEffect(() => {
    if (criticalHasNext && !criticalFetching) {
      void fetchNextCritical();
    }
  }, [criticalHasNext, criticalFetching, fetchNextCritical]);

  const allRows = useMemo(
    () =>
      (all.data?.pages.flatMap((page) => page.items) ?? []).map(
        (level): StockRowView => ({
          productId: level.productId,
          name: level.name,
          sku: level.sku,
          quantity: level.quantity,
          baseUnit: level.baseUnit,
          minStock: level.minStock,
          critical: level.belowMinimum,
        }),
      ),
    [all.data],
  );
  const criticalRows = useMemo(() => {
    const needle = debouncedSearch.toLocaleLowerCase('tr-TR');
    return (critical.data?.pages.flatMap((page) => page.items) ?? [])
      .filter(
        (item) =>
          !needle ||
          item.product.name.toLocaleLowerCase('tr-TR').includes(needle) ||
          item.product.sku.toLocaleLowerCase('tr-TR').includes(needle),
      )
      .map(
        (item): StockRowView => ({
          productId: item.product.id,
          name: item.product.name,
          sku: item.product.sku,
          quantity: item.quantity,
          baseUnit: item.product.baseUnit,
          minStock: item.minStock,
          critical: true,
        }),
      );
  }, [critical.data, debouncedSearch]);

  const allCount = all.data?.pages[0]?.total ?? null;
  const criticalCount = critical.data && !critical.hasNextPage ? criticalRows.length : null;
  const active = filter === 'all' ? all : critical;
  const rows = filter === 'all' ? allRows : criticalRows;

  const header = (
    <View style={styles.header}>
      <SearchField value={search} onChangeText={setSearch} onScan={() => router.navigate('/scan')} />
      <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel="Stok filtresi">
        <FilterChip label="Tümü" count={allCount} selected={filter === 'all'} onPress={() => setFilter('all')} />
        <FilterChip label="Kritik" count={criticalCount} selected={filter === 'critical'} onPress={() => setFilter('critical')} />
      </View>
    </View>
  );

  let empty: JSX.Element;
  if (active.isPending) {
    empty = <StateMessage loading message="Stok yükleniyor…" />;
  } else if (active.isError) {
    empty = <StateMessage message={errorMessage(active.error)} onRetry={() => void active.refetch()} />;
  } else if (filter === 'critical') {
    empty = <StateMessage message={debouncedSearch ? 'Aramaya uyan kritik ürün yok.' : 'Bu depoda kritik stokta ürün yok.'} />;
  } else {
    empty = <StateMessage message={debouncedSearch ? 'Aramaya uyan ürün yok.' : 'Bu şirkette henüz aktif ürün yok.'} />;
  }

  // Arama kutusu listenin başlığında; liste yeniden kurulmaz, yalnızca verisi değişir. Kurulsaydı kutu her aramada
  // klavye odağını kaybederdi.
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.productId}
      renderItem={({ item }) => (
        <StockRow
          row={item}
          onPress={() => router.push({ pathname: '/products/[productId]', params: { productId: item.productId, warehouseId } })}
        />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        all.isFetchingNextPage && filter === 'all' ? (
          <ActivityIndicator color={colors.primary} style={styles.footer} />
        ) : rows.length > 0 ? (
          <AppText variant="labelMd" tone="muted" style={styles.footnote}>
            Miktarlar onaylanmış işlemlerden hesaplanır.
          </AppText>
        ) : null
      }
      onEndReached={() => {
        if (filter === 'all' && all.hasNextPage && !all.isFetchingNextPage) {
          void all.fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={(all.isRefetching && !all.isFetchingNextPage) || (critical.isRefetching && !critical.isFetchingNextPage)}
          onRefresh={() => {
            void all.refetch();
            void critical.refetch();
          }}
        />
      }
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      keyboardShouldPersistTaps="handled"
    />
  );
}

/**
 * Arama kutusu: solda büyüteç, sağda Tara sekmesine giden barkod düğmesi (36 px görünür, dokunma alanı 48). Kutunun
 * kendisi TextField'la aynı kenarlık ve odak çizgisini taşır.
 */
function SearchField({
  value,
  onChangeText,
  onScan,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onScan: () => void;
}): JSX.Element {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused ? styles.searchFocused : null]}>
      <Icon name="search" size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Ürün, SKU ya da barkod"
        placeholderTextColor={colors.textSubtle}
        accessibilityLabel="Ürün ara"
        autoCorrect={false}
        returnKeyType="search"
        maxLength={100}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.searchInput}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Barkod okutarak ara"
        accessibilityHint="Tara sekmesini açar"
        hitSlop={6}
        onPress={onScan}
        style={({ pressed }) => [styles.scanButton, pressed ? styles.scanButtonPressed : null]}
      >
        <Icon name="scan-barcode" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

/** Süzgeç çipi: 40 px görünür, dokunma alanı 48 (Asistan'daki öneri çipleri gibi); seçiliyken primary dolgu. */
function FilterChip({
  label,
  count,
  selected,
  onPress,
}: {
  label: string;
  count: number | null;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={count === null ? label : `${label}, ${count} ürün`}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected ? styles.chipSelected : pressed ? styles.pressed : null]}
    >
      <AppText variant="labelLg" tone={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
      {count === null ? null : (
        <AppText variant="labelLg" tone={selected ? 'onPrimary' : 'muted'} tabular>
          {count}
        </AppText>
      )}
    </Pressable>
  );
}

/**
 * Stok satırı: ad, altında SKU ve durum rozeti; sağda miktar. Sıfır stok "Stokta yok", eşiğin altı "Kritik · eşik N";
 * ikisinde de miktar kırmızı. Dokununca ürünün depolara göre stoğu ve son hareketleri açılır.
 */
function StockRow({ row, onPress }: { row: StockRowView; onPress: () => void }): JSX.Element {
  const zero = isZeroDecimal(row.quantity);
  const quantity = `${formatDecimal(row.quantity)} ${row.baseUnit}`;
  let badge: string | null = null;
  if (zero) {
    badge = 'Stokta yok';
  } else if (row.critical) {
    badge = row.minStock === null ? 'Kritik' : `Kritik · eşik ${formatDecimal(row.minStock)}`;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${row.name}, ${quantity}${badge ? `, ${badge}` : ''}`}
      accessibilityHint="Ürünün depolara göre stoğunu ve son hareketlerini açar"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      <View style={styles.rowMain}>
        <AppText variant="bodyLgBold" numberOfLines={1}>
          {row.name}
        </AppText>
        <View style={styles.rowMeta}>
          <AppText variant="labelMd" tone="muted" tabular numberOfLines={1} style={styles.shrink}>
            {row.sku}
          </AppText>
          {badge ? (
            <View style={styles.badge}>
              <AppText variant="labelSm" tone="critical">
                {badge}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      <AppText variant="bodyLgBold" tone={zero || row.critical ? 'critical' : 'text'} tabular>
        {quantity}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingRight: spacing.sm,
    borderRadius: radius.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  shrink: {
    flexShrink: 1,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  list: {
    flexGrow: 1,
    paddingBottom: spacing.md,
  },
  header: {
    gap: spacing.md,
    padding: spacing.md,
  },
  search: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 12,
    paddingRight: 6,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  searchFocused: {
    borderWidth: 2,
    borderColor: colors.primaryAction,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 0,
    color: colors.text,
    ...typography.bodyLg,
  },
  scanButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanButtonPressed: {
    backgroundColor: colors.primaryBorder,
  },
  filters: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.criticalBorder,
    backgroundColor: colors.criticalSoft,
  },
  separator: {
    height: 1,
    backgroundColor: colors.divider,
  },
  footer: {
    marginVertical: spacing.md,
  },
  footnote: {
    textAlign: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
});
