import { operationSummaryView, pendingBadge, pendingRows, withActed } from '@ambarci/api-client';
import type { ActedOperation, OperationSummary } from '@ambarci/api-client';
import { CHAT_PROPOSAL_TTL_MINUTES, REVERSAL_WINDOW_MINUTES } from '@ambarci/shared';
import type { OrganizationRole } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useAuth } from '@/auth/auth-provider';
import { OperationCard } from '@/chat/operation-card';
import { AppText } from '@/components/app-text';
import { FilterChip } from '@/components/filter-chip';
import { Icon } from '@/components/icon';
import { OPERATION_ICONS } from '@/components/operation-icons';
import { OrganizationGate } from '@/components/organization-gate';
import { StateMessage, TextButton } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useNow } from '@/lib/use-now';
import { usePendingOperations } from '@/operations/use-pending-operations';
import type { PendingOperations } from '@/operations/use-pending-operations';
import { colors, radius, spacing, touchTarget } from '@/theme';

const HISTORY_PAGE_SIZE = 25;
const CLOCK_INTERVAL = 30_000;
const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
const formatDate = (value: string): string => dateTimeFormat.format(new Date(value));

type Segment = 'pending' | 'history';
type HistoryStatus = 'APPLIED' | 'REVERSED' | 'CANCELLED' | 'EXPIRED';

/** Geçmişin süzgeçleri. Liste ucu tek durum alır; durumlar karışık tek listede gösterilemez (docs/tasarim.md). */
const HISTORY_FILTERS: { status: HistoryStatus; label: string; empty: string }[] = [
  { status: 'APPLIED', label: 'Onaylanan', empty: 'Henüz onaylanmış işlem yok.' },
  { status: 'REVERSED', label: 'Geri alınan', empty: 'Geri alınmış işlem yok.' },
  { status: 'CANCELLED', label: 'İptal edilen', empty: 'İptal edilmiş işlem yok.' },
  { status: 'EXPIRED', label: 'Süresi dolan', empty: 'Süresi dolmuş öneri yok.' },
];

/**
 * İşlemler sekmesi (yenileme maketi "Mobil — İşlemler", #140). "Onay bekleyen": sohbetteki işlem kartının aynısı, onay
 * ve iptal oradaki kodla (mimari değişmez 2). "Geçmiş": sonuçlanmış işlemler; satıra dokununca kartı açılır, uygulanmış
 * işlem oradan geri alınır.
 */
export default function OperationsScreen(): JSX.Element {
  return <OrganizationGate>{(organization) => <Operations role={organization.role} />}</OrganizationGate>;
}

function Operations({ role }: { role: OrganizationRole }): JSX.Element {
  const pending = usePendingOperations();
  const [segment, setSegment] = useState<Segment>('pending');
  return (
    <View style={styles.flex}>
      <View style={styles.segments} accessibilityRole="tablist">
        <SegmentTab
          label="Onay bekleyen"
          count={pending.total}
          selected={segment === 'pending'}
          onPress={() => setSegment('pending')}
        />
        <SegmentTab label="Geçmiş" selected={segment === 'history'} onPress={() => setSegment('history')} />
      </View>
      {segment === 'pending' ? <PendingList pending={pending} /> : <HistoryList role={role} />}
    </View>
  );
}

/** Üst sekme: 48 px, seçiliyken altında 2 px primary-action çizgi. Bekleyen sayısı sarı hapta. */
function SegmentTab({
  label,
  count = 0,
  selected,
  onPress,
}: {
  label: string;
  count?: number;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  const badge = pendingBadge(count);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={badge ? `${label}, ${count} işlem` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.segment, selected ? styles.segmentSelected : null, pressed ? styles.pressed : null]}
    >
      <AppText variant="labelLg" tone={selected ? 'primary' : 'muted'}>
        {label}
      </AppText>
      {badge ? (
        <View style={styles.segmentCount}>
          <AppText variant="labelSm" tone="pending" tabular>
            {badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

function PendingList({ pending }: { pending: PendingOperations }): JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const now = useNow(CLOCK_INTERVAL);
  // Burada onaylanan ya da iptal edilen kart, ekrandan çıkılana kadar sonucuyla yerinde kalır (pendingRows).
  const [acted, setActed] = useState<ActedOperation[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { items, total, refetch } = pending;
  const rows = useMemo(() => pendingRows(items, acted), [items, acted]);
  const userId = session?.user.id ?? null;

  // Sekme her açıldığında liste yeniden okunur (başka biri işlem açmış olabilir); çıkınca sonuçlanan kartlar düşer.
  useFocusEffect(
    useCallback(() => {
      void refetch();
      return () => setActed([]);
    }, [refetch]),
  );

  async function handleRefresh(): Promise<void> {
    setRefreshing(true);
    setActed([]);
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations/{operationId}/preview'] })]);
    setRefreshing(false);
  }

  let empty: JSX.Element;
  if (pending.isPending) {
    empty = <StateMessage loading message="İşlemler yükleniyor…" />;
  } else if (pending.error) {
    empty = <StateMessage message={pending.error} onRetry={() => void refetch()} />;
  } else {
    empty = <EmptyPending onOpenAssistant={() => router.navigate('/')} />;
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.id}
      renderItem={({ item }) => (
        // "Geri al"ın açtığı ters kayıt kartın altına ikinci bir kart olarak gelir; araya boşluk girsin.
        <View style={styles.cardGroup}>
          <OperationCard
            operationId={item.id}
            version={item.version}
            meta={operationSummaryView(item, { userId, now, formatDate }).meta}
            onActed={(reversalId) => setActed((current) => withActed(current, item, reversalId))}
          />
        </View>
      )}
      ListHeaderComponent={
        rows.length > 0 ? (
          <AppText variant="labelMd" tone="muted" style={styles.intro}>
            {`Onaylayana kadar stok değişmez. Sohbetten gelen öneriler ${CHAT_PROPOSAL_TTL_MINUTES} dakika sonra düşer.`}
          </AppText>
        ) : null
      }
      ListEmptyComponent={empty}
      ListFooterComponent={
        total > items.length ? (
          <AppText variant="labelMd" tone="muted" style={styles.footnote}>
            {`En yeni ${items.length} işlem gösteriliyor; toplam ${total}. Tamamı web panelindeki onay kuyruğunda.`}
          </AppText>
        ) : null
      }
      ItemSeparatorComponent={() => <View style={styles.cardGap} />}
      // Her kart önizlemesini kendisi okur: yalnızca ekrana yakın kartlar kurulur.
      initialNumToRender={4}
      windowSize={5}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} />}
      contentContainerStyle={styles.cards}
    />
  );
}

/** Bekleyen yokken: yeşil onay işareti, ne yapılacağı ve Asistan'a geçiş (maket). */
function EmptyPending({ onOpenAssistant }: { onOpenAssistant: () => void }): JSX.Element {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="check" color={colors.applied} />
      </View>
      <AppText variant="bodyLgBold">Bekleyen işlem yok</AppText>
      <AppText tone="muted" style={styles.centered}>
        Yeni bir giriş ya da çıkış için asistana yaz veya barkod okut.
      </AppText>
      <TextButton label="Asistana git" onPress={onOpenAssistant} />
    </View>
  );
}

function HistoryList({ role }: { role: OrganizationRole }): JSX.Element {
  const router = useRouter();
  const { $api } = useApi();
  const { session } = useAuth();
  const now = useNow(CLOCK_INTERVAL);
  const [status, setStatus] = useState<HistoryStatus>('APPLIED');
  const [refreshing, setRefreshing] = useState(false);
  const query = $api.useInfiniteQuery(
    'get',
    '/v1/operations',
    { params: { query: { status, pageSize: HISTORY_PAGE_SIZE } } },
    {
      pageParamName: 'page',
      initialPageParam: 1,
      getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    },
  );
  const { refetch } = query;
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const userId = session?.user.id ?? null;

  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );

  async function handleRefresh(): Promise<void> {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  let empty: JSX.Element;
  if (query.isPending) {
    empty = <StateMessage loading message="İşlemler yükleniyor…" />;
  } else if (query.isError) {
    empty = <StateMessage message={errorMessage(query.error)} onRetry={() => void refetch()} />;
  } else {
    empty = <StateMessage message={HISTORY_FILTERS.find((filter) => filter.status === status)?.empty ?? 'İşlem yok.'} />;
  }

  let footer: JSX.Element | null = null;
  if (query.isFetchingNextPage) {
    footer = <ActivityIndicator color={colors.primary} style={styles.loadingMore} />;
  } else if (status === 'APPLIED' && rows.length > 0) {
    footer = (
      <AppText variant="labelMd" tone="muted" style={styles.footnote}>
        {role === 'ADMIN'
          ? 'Onaylanmış bir işlemi açıp "Geri al" ile ters kaydını oluşturabilirsin.'
          : `Kendi açtığın işlemi, onaylandıktan sonraki ${REVERSAL_WINDOW_MINUTES} dakika içinde açıp geri alabilirsin.`}
      </AppText>
    );
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.id}
      renderItem={({ item }) => (
        <HistoryRow
          operation={item}
          userId={userId}
          now={now}
          onPress={() => router.push({ pathname: '/operations/[operationId]', params: { operationId: item.id } })}
        />
      )}
      ListHeaderComponent={
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          accessibilityRole="radiogroup"
          accessibilityLabel="Geçmiş filtresi"
        >
          {HISTORY_FILTERS.map((filter) => (
            <FilterChip
              key={filter.status}
              label={filter.label}
              selected={filter.status === status}
              onPress={() => setStatus(filter.status)}
            />
          ))}
        </ScrollView>
      }
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.5}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} />}
      contentContainerStyle={styles.history}
    />
  );
}

/** Geçmiş satırı: tür ikonu, "Giriş · Merkez Depo", altında kalem sayısı ve kim/nereden/ne zaman. Dokununca kartı açılır. */
function HistoryRow({
  operation,
  userId,
  now,
  onPress,
}: {
  operation: OperationSummary;
  userId: string | null;
  now: Date;
  onPress: () => void;
}): JSX.Element {
  const view = operationSummaryView(operation, { userId, now, formatDate });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${view.title}, ${view.lines}, ${view.meta}`}
      accessibilityHint="İşlemin kalemlerini açar"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      <View style={styles.rowIcon}>
        <Icon name={OPERATION_ICONS[operation.type]} size={18} color={colors.primary} />
      </View>
      <View style={styles.rowMain}>
        <AppText variant="bodyLgBold" numberOfLines={1}>
          {view.title}
        </AppText>
        <AppText variant="labelMd" tone="muted" tabular numberOfLines={1}>
          {`${view.lines} · ${view.meta}`}
        </AppText>
      </View>
      <Icon name="chevron-right" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  segments: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segment: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  segmentSelected: {
    borderBottomColor: colors.primaryAction,
  },
  segmentCount: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pendingSoft,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  cards: {
    flexGrow: 1,
    padding: spacing.md,
  },
  cardGroup: {
    gap: spacing.sm,
  },
  cardGap: {
    height: spacing.md,
  },
  intro: {
    marginBottom: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 48,
    paddingHorizontal: spacing.md,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.appliedSoft,
  },
  centered: {
    textAlign: 'center',
  },
  history: {
    flexGrow: 1,
    paddingBottom: spacing.md,
  },
  filters: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  separator: {
    height: 1,
    backgroundColor: colors.divider,
  },
  loadingMore: {
    marginVertical: spacing.md,
  },
  footnote: {
    textAlign: 'center',
    padding: spacing.md,
  },
});
