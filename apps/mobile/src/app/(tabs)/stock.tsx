import { isZeroDecimal } from '@ambarci/api-client';
import { formatDecimal, WAREHOUSE_TYPE_LABELS } from '@ambarci/shared';
import type { ProductSort, SortDirection, StockFilter, StockLevel } from '@ambarci/shared';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Tabs, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useWarehouses } from '@/api/use-warehouses';
import { AppText } from '@/components/app-text';
import { FilterChip } from '@/components/filter-chip';
import { Icon } from '@/components/icon';
import { OptionSheet } from '@/components/option-sheet';
import { OrganizationGate } from '@/components/organization-gate';
import { StateMessage } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { colors, radius, spacing, touchTarget, typography } from '@/theme';

const PAGE_SIZE = 25;
const STOCK_PATH = '/v1/warehouses/{warehouseId}/stock';

type SortId = 'name' | 'least' | 'most';

/** Sıralama seçenekleri. Sıra sunucuda, bütün listede uygulanır; telefondaki sayfa kendi içinde sıralanmaz. */
const SORT_OPTIONS: readonly { id: SortId; label: string; sort: ProductSort; direction: SortDirection }[] = [
  { id: 'name', label: 'Ada göre (A–Z)', sort: 'name', direction: 'asc' },
  { id: 'least', label: 'Önce en az stok', sort: 'stock', direction: 'asc' },
  { id: 'most', label: 'Önce en çok stok', sort: 'stock', direction: 'desc' },
];
const DEFAULT_SORT = SORT_OPTIONS[0] as (typeof SORT_OPTIONS)[number];

const EMPTY_MESSAGES: Record<StockFilter, { plain: string; search: string }> = {
  all: { plain: 'Bu şirkette henüz aktif ürün yok.', search: 'Aramaya uyan ürün yok.' },
  critical: { plain: 'Bu depoda kritik stokta ürün yok.', search: 'Aramaya uyan kritik ürün yok.' },
  out: { plain: 'Bu depoda stokta olmayan ürün yok.', search: 'Aramaya uyan ve stokta olmayan ürün yok.' },
};

/**
 * Stok sekmesi (yenileme maketi "Mobil — Stok", #138): başlıkta seçili depo (birden fazlaysa dokununca depo seçimi),
 * ad/SKU/barkod araması, aramanın içinde Tara sekmesine giden barkod düğmesi, Tümü/Kritik/Stokta yok süzgeci,
 * sıralama (#146) ve sade satırlar. Arama, süzme ve sıralama sunucuda; web Stok durumu ile aynı uç (#143).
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
  const queryClient = useQueryClient();
  const { $api } = useApi();
  const [filter, setFilter] = useState<StockFilter>('all');
  const [sortId, setSortId] = useState<SortId>(DEFAULT_SORT.id);
  const [sortOpen, setSortOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const order = SORT_OPTIONS.find((option) => option.id === sortId) ?? DEFAULT_SORT;

  const list = $api.useInfiniteQuery(
    'get',
    STOCK_PATH,
    {
      params: {
        path: { warehouseId },
        query: {
          search: debouncedSearch || undefined,
          stock: filter,
          sort: order.sort,
          direction: order.direction,
          pageSize: PAGE_SIZE,
        },
      },
    },
    {
      pageParamName: 'page',
      initialPageParam: 1,
      getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
      // Süzgeç ya da sıra değişince yenisi gelene kadar eski satırlar soluk kalır; ekran boşalıp dolmaz.
      placeholderData: keepPreviousData,
    },
  );
  const allCount = useStockCount(warehouseId, 'all', debouncedSearch);
  const criticalCount = useStockCount(warehouseId, 'critical', debouncedSearch);
  const outCount = useStockCount(warehouseId, 'out', debouncedSearch);
  const rows = useMemo(() => list.data?.pages.flatMap((page) => page.items) ?? [], [list.data]);

  const header = (
    <View style={styles.header}>
      <SearchField value={search} onChangeText={setSearch} onScan={() => router.navigate('/scan')} />
      {/* Yazı boyutu büyütülmüş telefonda üç çip sığmazsa yana kaydırılır. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.filterBar}
        contentContainerStyle={styles.filters}
        accessibilityRole="radiogroup"
        accessibilityLabel="Stok filtresi"
      >
        <FilterChip label="Tümü" count={allCount} countNoun="ürün" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <FilterChip label="Kritik" count={criticalCount} countNoun="ürün" selected={filter === 'critical'} onPress={() => setFilter('critical')} />
        <FilterChip label="Stokta yok" count={outCount} countNoun="ürün" selected={filter === 'out'} onPress={() => setFilter('out')} />
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sıralamayı değiştir: ${order.label}`}
        hitSlop={8}
        onPress={() => setSortOpen(true)}
        style={({ pressed }) => [styles.sort, pressed ? styles.pressed : null]}
      >
        <AppText variant="bodyMd" tone="muted">
          Sırala:
        </AppText>
        <AppText variant="labelLg">{order.label}</AppText>
        <Icon name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      <OptionSheet
        visible={sortOpen}
        title="Sıralama"
        options={SORT_OPTIONS}
        selectedId={order.id}
        onSelect={(id) => setSortId(SORT_OPTIONS.find((option) => option.id === id)?.id ?? DEFAULT_SORT.id)}
        onClose={() => setSortOpen(false)}
      />
    </View>
  );

  let empty: JSX.Element;
  if (list.isError) {
    empty = <StateMessage message={errorMessage(list.error)} onRetry={() => void list.refetch()} />;
  } else if (list.isPending || list.isPlaceholderData) {
    empty = <StateMessage loading message="Stok yükleniyor…" />;
  } else {
    empty = <StateMessage message={EMPTY_MESSAGES[filter][debouncedSearch ? 'search' : 'plain']} />;
  }

  // Arama kutusu listenin başlığında; liste yeniden kurulmaz, yalnızca verisi değişir. Kurulsaydı kutu her aramada
  // klavye odağını kaybederdi.
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.productId}
      renderItem={({ item }) => (
        <StockRow
          level={item}
          stale={list.isPlaceholderData}
          onPress={() => router.push({ pathname: '/products/[productId]', params: { productId: item.productId, warehouseId } })}
        />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        list.isFetchingNextPage ? (
          <ActivityIndicator color={colors.primary} style={styles.footer} />
        ) : rows.length > 0 ? (
          <AppText variant="labelMd" tone="muted" style={styles.footnote}>
            Miktarlar onaylanmış işlemlerden hesaplanır.
          </AppText>
        ) : null
      }
      onEndReached={() => {
        if (list.hasNextPage && !list.isFetchingNextPage && !list.isPlaceholderData) {
          void list.fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={list.isRefetching && !list.isFetchingNextPage && !list.isPlaceholderData}
          // Liste ve çiplerdeki sayılar aynı ucun sorgularıdır; birlikte yenilenir.
          onRefresh={() => void queryClient.invalidateQueries({ queryKey: ['get', STOCK_PATH] })}
        />
      }
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      keyboardShouldPersistTaps="handled"
    />
  );
}

/** Çipteki sayı: aynı arama ve depoda, o stok durumundaki ürün sayısı (listenin `total` alanı). */
function useStockCount(warehouseId: string, stock: StockFilter, search: string): number | null {
  const { $api } = useApi();
  const query = $api.useQuery(
    'get',
    STOCK_PATH,
    { params: { path: { warehouseId }, query: { search: search || undefined, stock, pageSize: 1 } } },
    { placeholderData: keepPreviousData },
  );
  return query.data?.total ?? null;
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

/**
 * Stok satırı: ad, altında SKU ve durum rozeti; sağda miktar. Sıfır stok "Stokta yok", eşiğin altı "Kritik · eşik N";
 * ikisinde de miktar kırmızı. Dokununca ürünün depolara göre stoğu ve son hareketleri açılır.
 */
function StockRow({ level, stale, onPress }: { level: StockLevel; stale: boolean; onPress: () => void }): JSX.Element {
  const zero = isZeroDecimal(level.quantity);
  const quantity = `${formatDecimal(level.quantity)} ${level.baseUnit}`;
  let badge: string | null = null;
  if (zero) {
    badge = 'Stokta yok';
  } else if (level.belowMinimum) {
    badge = level.minStock === null ? 'Kritik' : `Kritik · eşik ${formatDecimal(level.minStock)}`;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${level.name}, ${quantity}${badge ? `, ${badge}` : ''}`}
      accessibilityHint="Ürünün depolara göre stoğunu ve son hareketlerini açar"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null, stale ? styles.stale : null]}
    >
      <View style={styles.rowMain}>
        <AppText variant="bodyLgBold" numberOfLines={1}>
          {level.name}
        </AppText>
        <View style={styles.rowMeta}>
          <AppText variant="labelMd" tone="muted" tabular numberOfLines={1} style={styles.shrink}>
            {level.sku}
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
      <AppText variant="bodyLgBold" tone={zero || level.belowMinimum ? 'critical' : 'text'} tabular>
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
  // Çipler ekran kenarına kadar kayar; boşluk içeriktedir.
  filterBar: {
    flexGrow: 0,
    marginHorizontal: -spacing.md,
  },
  filters: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  sort: {
    alignSelf: 'flex-start',
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    marginLeft: -spacing.xs,
    borderRadius: radius.md,
  },
  stale: {
    opacity: 0.5,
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
