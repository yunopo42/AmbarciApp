import { describe, expect, it } from 'vitest';

import { operationSummaryView, pendingBadge, pendingRows, withActed } from '../src/operation-summary';
import type { OperationSummary } from '../src/operation-summary';

const now = new Date('2026-12-12T12:00:00.000Z');
const ME = 'a0000000-0000-4000-8000-000000000001';
const OTHER = 'a0000000-0000-4000-8000-000000000002';

function operation(id: string, createdAt: string, changes: Partial<OperationSummary> = {}): OperationSummary {
  return {
    id,
    type: 'STOCK_IN',
    status: 'PENDING_CONFIRMATION',
    source: 'CHAT',
    version: 1,
    createdBy: { userId: ME, email: 'ben@ornek.com' },
    createdAt,
    expiresAt: null,
    lineCount: 1,
    warehouses: [{ id: 'd1', name: 'Merkez Depo' }],
    ...changes,
  };
}

describe('operationSummaryView', () => {
  const options = { userId: ME, now, formatDate: () => '10.12.2026 09:00' };

  it('tür ve depo, kalem sayısı, kim/nereden/ne zaman', () => {
    expect(operationSummaryView(operation('1', '2026-12-12T11:48:00.000Z', { lineCount: 2 }), options)).toEqual({
      title: 'Giriş · Merkez Depo',
      lines: '2 kalem',
      meta: 'Sen · Sohbet · 12 dk önce',
    });
  });

  it('transferde iki depo, başkasının işleminde e-posta, bir günden eski kayıtta tarih', () => {
    const view = operationSummaryView(
      operation('1', '2026-12-10T06:00:00.000Z', {
        type: 'TRANSFER',
        source: 'SCREEN',
        createdBy: { userId: OTHER, email: 'depo@ornek.com' },
        warehouses: [
          { id: 'd1', name: 'Merkez Depo' },
          { id: 'd2', name: 'Araç 1' },
        ],
      }),
      options,
    );
    expect(view.title).toBe('Transfer · Merkez Depo, Araç 1');
    expect(view.meta).toBe('depo@ornek.com · Ekran · 10.12.2026 09:00');
  });

  it('sistemin açtığı işlem ve şirketten ayrılmış kullanıcı', () => {
    const at = '2026-12-12T11:00:00.000Z';
    expect(operationSummaryView(operation('1', at, { createdBy: null, source: 'SYSTEM' }), options).meta).toBe('Sistem · 1 sa önce');
    expect(operationSummaryView(operation('1', at, { createdBy: { userId: OTHER, email: null } }), options).meta).toBe(
      'Bilinmeyen kullanıcı · Sohbet · 1 sa önce',
    );
  });
});

describe('pendingRows', () => {
  const newest = operation('c', '2026-12-12T11:50:00.000Z');
  const middle = operation('b', '2026-12-12T11:40:00.000Z');
  const oldest = operation('a', '2026-12-12T11:30:00.000Z');
  const ids = (rows: OperationSummary[]): string[] => rows.map((row) => row.id);

  it('ekranda işlem yapılmadıysa sunucunun listesi', () => {
    expect(pendingRows([newest, middle, oldest], [])).toEqual([newest, middle, oldest]);
  });

  it('onaylanan işlem listeden düşse de yerinde kalır', () => {
    const acted = withActed([], middle, null);
    expect(ids(pendingRows([newest, oldest], acted))).toEqual(['c', 'b', 'a']);
  });

  it('liste yenilenmeden önce aynı işlem iki kez görünmez ve güncel hâli kullanılır', () => {
    const updated = { ...middle, version: 2 };
    expect(pendingRows([newest, updated], withActed([], middle, null))).toEqual([newest, updated]);
  });

  it('kartın altında gösterilen ters kayıt listede ayrıca durmaz', () => {
    const reversal = operation('r', '2026-12-12T11:59:00.000Z', { type: 'REVERSAL' });
    const acted = withActed(withActed([], middle, null), middle, 'r');
    expect(ids(pendingRows([reversal, newest], acted))).toEqual(['c', 'b']);
    // Sonraki iş (ör. ağ hatasından sonra yenileme) ters kaydın kimliğini silmez.
    expect(ids(pendingRows([reversal, newest], withActed(acted, middle, null)))).toEqual(['c', 'b']);
    // Ekrandan çıkılınca liste sunucununkine döner: ters kayıt kendi satırında.
    expect(ids(pendingRows([reversal, newest], []))).toEqual(['r', 'c']);
  });
});

describe('pendingBadge', () => {
  it('bekleyen yoksa rozet yok, yüzden fazlaysa 99+', () => {
    expect(pendingBadge(0)).toBeNull();
    expect(pendingBadge(1)).toBe('1');
    expect(pendingBadge(99)).toBe('99');
    expect(pendingBadge(100)).toBe('99+');
  });
});
