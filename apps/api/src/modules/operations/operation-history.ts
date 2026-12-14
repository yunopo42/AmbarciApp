import type { Operation, OperationEventKind } from '@ambarci/shared';

import type { AuditEvent } from '../audit/audit.repository.js';

// İşlem geçmişi (#150): işlem ayrıntısı ekranındaki zaman çizelgesi. Kaynağı denetim kaydıdır; ayrı bir geçmiş tablosu
// yoktur. Denetim satırı, anlattığı değişiklikle aynı transaction'da yazıldığı için çizelge gerçekle çelişemez.

const EVENT_KINDS: Record<string, OperationEventKind> = {
  'operation.created': 'CREATED',
  'operation.revised': 'REVISED',
  'operation.applied': 'APPLIED',
  'operation.cancelled': 'CANCELLED',
  'operation.expired': 'EXPIRED',
  'operation.reversed': 'REVERSED',
};

export interface HistoryEvent {
  kind: OperationEventKind;
  at: string;
  actorId: string | null;
  /** Yalnızca REVERSED: bu işlemi geri alan ters kayıt. */
  reversalOperationId: string | null;
}

/**
 * Denetim satırlarından çizelge, eskiden yeniye. Tanınmayan eylem atlanır. Süresi dolan sohbet önerisine, biri ona
 * dokunana kadar kalıcı kayıt yazılmaz (operations.repository.ts, TTL); durumu EXPIRED görünüyor ama satırı yoksa adım
 * önerinin son onay anıyla eklenir.
 */
export function historyEvents(rows: AuditEvent[], operation: Pick<Operation, 'status' | 'expiresAt'>): HistoryEvent[] {
  const events = rows.flatMap((row): HistoryEvent[] => {
    const kind = EVENT_KINDS[row.action];
    if (!kind) {
      return [];
    }
    const reversal = kind === 'REVERSED' ? row.details['reversalOperationId'] : null;
    return [
      {
        kind,
        at: row.createdAt.toISOString(),
        actorId: row.actorId,
        reversalOperationId: typeof reversal === 'string' ? reversal : null,
      },
    ];
  });
  if (operation.status === 'EXPIRED' && operation.expiresAt && !events.some((event) => event.kind === 'EXPIRED')) {
    events.push({ kind: 'EXPIRED', at: operation.expiresAt, actorId: null, reversalOperationId: null });
  }
  return events;
}
