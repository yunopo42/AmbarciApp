import { nextDeadline } from '@ambarci/api-client';
import type { OperationSummary } from '@ambarci/api-client';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useOrganizations } from '@/api/organization-provider';
import { errorMessage } from '@/lib/api';

/** Onay bekleyen işlem az olur; tek sayfa alınır. Daha fazlası varsa ekran toplamı yazar, tamamı web kuyruğunda. */
const PAGE_SIZE = 50;
const NO_ITEMS: OperationSummary[] = [];

export interface PendingOperations {
  items: OperationSummary[];
  total: number;
  isPending: boolean;
  /** Liste okunamadı ve elde gösterilecek bir hâli yok. */
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Onay bekleyen işlemler (#140). Sekmedeki rozet ve İşlemler ekranı aynı sorguyu paylaşır: tek istek gider, sayı ile
 * liste ayrı düşmez. Çalışan yalnızca bütün depolarında yetkili olduğu işlemleri görür (API'de süzülür).
 */
export function usePendingOperations(): PendingOperations {
  const { $api } = useApi();
  const { active } = useOrganizations();
  const enabled = active !== null;
  const query = $api.useQuery(
    'get',
    '/v1/operations',
    { params: { query: { status: 'PENDING_CONFIRMATION', pageSize: PAGE_SIZE } } },
    { enabled },
  );
  const { refetch: refetchQuery } = query;
  const refetch = useCallback(async (): Promise<void> => {
    // `refetch`, `enabled` kapalıyken de istek atar; şirket seçilmeden sorulmaz. Süren istek varsa o beklenir.
    if (enabled) {
      await refetchQuery({ cancelRefetch: false });
    }
  }, [enabled, refetchQuery]);
  return {
    items: query.data?.items ?? NO_ITEMS,
    total: query.data?.total ?? 0,
    isPending: query.isPending,
    error: query.isError && !query.data ? errorMessage(query.error) : null,
    refetch,
  };
}

/**
 * Sekmedeki rozetin sayısı. Sekme çubuğu hep açık olduğu için listeyi güncel tutmak da burada: en yakın son onay anı
 * gelince (süresi dolan öneri listeden düşer) ve uygulama öne gelince yeniden okunur. Asistanın yeni önerisi, onay ve
 * iptal sorguyu kendileri yeniletir (chat/use-chat.ts, chat/operation-card.tsx).
 */
export function usePendingCount(): number {
  const { items, total, refetch } = usePendingOperations();

  useEffect(() => {
    const next = nextDeadline(
      items.map((item) => item.expiresAt),
      new Date(),
    );
    if (!next) {
      return undefined;
    }
    const timer = setTimeout(() => void refetch(), next.getTime() - Date.now() + 1_000);
    return () => clearTimeout(timer);
  }, [items, refetch]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refetch();
      }
    });
    return () => subscription.remove();
  }, [refetch]);

  return total;
}
