// İşlem geçmişi (#150) gerçek veritabanında: adımlar denetim kaydından, hareketler ve maliyet tutarı SQL'den okunur.
// Açan ve onaylayan kişi, iptal, geri alma ve ters kaydın kimliği; yetkisiz çalışan 403, başka şirket 404.
// Oluşturulan her şey sonunda silinir.
import { apiErrorSchema, operationHistorySchema, operationSchema } from '@ambarci/shared';
import type { OperationHistory } from '@ambarci/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

describe('İşlem geçmişi (gerçek veritabanı, #150)', () => {
  let fx: StockFixture;
  let other: StockFixture;
  let employee = '';
  let product = '';

  beforeAll(async () => {
    fx = await createStockFixture({ label: 'İşlem geçmişi' });
    other = await createStockFixture({ label: 'İşlem geçmişi B' });
    employee = await fx.addMember('EMPLOYEE');
    product = await fx.addProduct('GCM-A');
  });

  afterAll(async () => {
    await fx?.close();
    await other?.close();
  });

  async function historyOf(operationId: string): Promise<OperationHistory> {
    return operationHistorySchema.parse((await fx.call('get', `/v1/operations/${operationId}/history`).expect(200)).body);
  }

  const kinds = (history: OperationHistory): string[] => history.events.map((event) => event.kind);

  it('onay bekleyen işlemde yalnızca açılış adımı var; hareket ve tutar yok', async () => {
    const opened = await fx.open('STOCK_IN', [{ productId: product, warehouseId: fx.main, quantity: '1' }]);
    const history = await historyOf(opened.id);
    expect(history).toMatchObject({ operationId: opened.id, source: 'SCREEN', movements: [], costTotal: null });
    expect(history.events).toMatchObject([
      { kind: 'CREATED', actor: { userId: fx.admin, email: `stok-${fx.admin}@test.invalid` }, reversalOperationId: null },
    ]);

    await fx.call('post', `/v1/operations/${opened.id}/cancel`).expect(200);
    expect(await historyOf(opened.id)).toMatchObject({ movements: [], costTotal: null });
    expect(kinds(await historyOf(opened.id))).toEqual(['CREATED', 'CANCELLED']);
  });

  it('uygulanan girişte hareketler ve tutar; geri alınınca ters kaydın kimliğiyle REVERSED adımı', async () => {
    const applied = (
      await fx.apply('STOCK_IN', [
        { productId: product, warehouseId: fx.main, quantity: '12', unitCost: '18.40' },
        { productId: product, warehouseId: fx.branch, quantity: '0.5', unitCost: '3.33' },
      ])
    ).operation;
    const history = await historyOf(applied.id);
    expect(kinds(history)).toEqual(['CREATED', 'APPLIED']);
    expect(history.movements.map((movement) => [movement.lineNo, movement.warehouseId, movement.quantityChange])).toEqual([
      [1, fx.main, '12.000'],
      [2, fx.branch, '0.500'],
    ]);
    // 12 × 18,40 + 0,5 × 3,33 = 220,80 + 1,665 = 222,465 → iki haneye yuvarlanır.
    expect(history.costTotal).toBe('222.47');

    const reversal = operationSchema.parse((await fx.call('post', `/v1/operations/${applied.id}/reverse`).expect(201)).body);
    expect(kinds(await historyOf(applied.id))).toEqual(['CREATED', 'APPLIED']);
    await fx.confirm(reversal).expect(200);
    const after = await historyOf(applied.id);
    expect(kinds(after)).toEqual(['CREATED', 'APPLIED', 'REVERSED']);
    expect(after.events.at(-1)).toMatchObject({ actor: { userId: fx.admin }, reversalOperationId: reversal.id });
    // Geri alınan işlemin kendi hareketleri ve tutarı durur: kayıt silinmez.
    expect(after).toMatchObject({ costTotal: '222.47' });
    expect(after.movements).toHaveLength(2);
    // Ters kaydın kendi hareketleri var, tutarı yok.
    const own = await historyOf(reversal.id);
    expect(own.costTotal).toBeNull();
    expect(own.movements.map((movement) => movement.quantityChange)).toEqual(['-12.000', '-0.500']);
  });

  it('transferde iki hareket, tutar yok', async () => {
    await fx.apply('STOCK_IN', [{ productId: product, warehouseId: fx.main, quantity: '5', unitCost: '10' }]);
    const transfer = await fx.apply('TRANSFER', [
      { productId: product, warehouseId: fx.main, targetWarehouseId: fx.branch, quantity: '2' },
    ]);
    const history = await historyOf(transfer.operation.id);
    expect(history.movements.map((movement) => movement.type).sort()).toEqual(['TRANSFER_IN', 'TRANSFER_OUT']);
    expect(history.costTotal).toBeNull();
  });

  it('depoda yetkisi olmayan çalışan 403, başka şirketin işlemi 404', async () => {
    const opened = await fx.open('WASTE', [{ productId: product, warehouseId: fx.main, quantity: '1' }]);
    const forbidden = await fx.call('get', `/v1/operations/${opened.id}/history`, employee).expect(403);
    expect(apiErrorSchema.parse(forbidden.body).error.code).toBe('WAREHOUSE_FORBIDDEN');

    const foreign = await other.open('STOCK_IN', [
      { productId: await other.addProduct('GCM-B'), warehouseId: other.main, quantity: '1' },
    ]);
    await fx.call('get', `/v1/operations/${foreign.id}/history`).expect(404);
  });
});
