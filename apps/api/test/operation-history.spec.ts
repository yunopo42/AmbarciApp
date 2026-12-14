import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import type { AuditEvent } from '../src/modules/audit/audit.repository.js';
import { historyEvents } from '../src/modules/operations/operation-history.js';

// İşlem geçmişi (#150): denetim satırlarının zaman çizelgesine çevrilmesi. Uç nokta ve SQL gerçek veritabanında
// sınanır (test-db/operation-history.db.spec.ts).

const USER = randomUUID();
const OPEN = { status: 'PENDING_CONFIRMATION', expiresAt: null } as const;

function row(action: string, minute: number, extra: Partial<AuditEvent> = {}): AuditEvent {
  return { action, actorId: USER, createdAt: new Date(Date.UTC(2026, 11, 14, 11, minute)), details: {}, ...extra };
}

describe('İşlem geçmişi', () => {
  it('denetim satırları aynı sırayla adıma çevrilir; tanınmayan eylem atlanır', () => {
    const events = historyEvents(
      [row('operation.created', 0), row('operation.revised', 2), row('operation.exported', 3), row('operation.applied', 5)],
      { status: 'APPLIED', expiresAt: null },
    );
    expect(events.map((event) => [event.kind, event.at, event.actorId])).toEqual([
      ['CREATED', '2026-12-14T11:00:00.000Z', USER],
      ['REVISED', '2026-12-14T11:02:00.000Z', USER],
      ['APPLIED', '2026-12-14T11:05:00.000Z', USER],
    ]);
  });

  it('geri alma adımı ters kaydın kimliğini taşır; ayrıntısı bozuksa null', () => {
    const reversal = randomUUID();
    const events = historyEvents(
      [
        row('operation.reversed', 1, { details: { type: 'STOCK_IN', reversalOperationId: reversal } }),
        row('operation.reversed', 2, { details: { reversalOperationId: 42 } }),
        row('operation.applied', 3, { details: { reversalOperationId: reversal } }),
      ],
      { status: 'REVERSED', expiresAt: null },
    );
    expect(events.map((event) => event.reversalOperationId)).toEqual([reversal, null, null]);
  });

  it('süresi dolmuş öneride kalıcı kayıt yoksa adım son onay anıyla eklenir, varsa ikinci kez eklenmez', () => {
    const expiresAt = '2026-12-14T11:30:00.000Z';
    const created = row('operation.created', 0);
    expect(historyEvents([created], { status: 'EXPIRED', expiresAt }).at(-1)).toEqual({
      kind: 'EXPIRED',
      at: expiresAt,
      actorId: null,
      reversalOperationId: null,
    });
    const stored = historyEvents([created, row('operation.expired', 31, { actorId: null })], { status: 'EXPIRED', expiresAt: null });
    expect(stored.map((event) => event.kind)).toEqual(['CREATED', 'EXPIRED']);
    expect(historyEvents([created], OPEN).map((event) => event.kind)).toEqual(['CREATED']);
  });
});
