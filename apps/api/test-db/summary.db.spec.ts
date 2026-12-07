// Gösterge panelinin yeni okuma uçları gerçek veritabanında (#124):
// - stok özeti: stok değeri ve bugünkü hareket sayısı;
// - ürün listesinde stok toplamı ve kritik eşik durumu;
// - asistanın bugünkü kullanımı.
// Hesaplar SQL'de NUMERIC ile yapılır. Çalışan yalnızca yetkili olduğu depoları görür, başka şirketin verisi görünmez.
// Testler sırayla çalışır ve aynı stoğu kullanır. Oluşturulan her şey sonunda silinir.
import { assistantUsageSchema, memberSchema, productListWithStockSchema, stockSummarySchema } from '@ambarci/shared';
import type { AssistantUsage, ProductListItem, StockSummary } from '@ambarci/shared';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

describe('Gösterge paneli: stok özeti, ürün stok toplamı, asistan kullanımı (gerçek veritabanı)', () => {
  let fx: StockFixture;
  let other: StockFixture;
  let employee = '';
  let van = '';
  const p = { a: '', b: '', c: '', d: '', e: '' };

  async function summary(userId?: string): Promise<StockSummary> {
    return stockSummarySchema.parse((await fx.call('get', '/v1/stock/summary', userId).expect(200)).body);
  }

  async function products(userId?: string): Promise<Map<string, ProductListItem>> {
    const body = (await fx.call('get', '/v1/products?status=all&pageSize=100', userId).expect(200)).body;
    const list = productListWithStockSchema.parse(body);
    return new Map(list.items.map((item) => [item.id, item]));
  }

  async function usage(userId?: string): Promise<AssistantUsage> {
    return assistantUsageSchema.parse((await fx.call('get', '/v1/assistant/usage', userId).expect(200)).body);
  }

  async function setMinStock(productId: string, minStock: string): Promise<void> {
    await fx.db.execute(sql`update products set min_stock = ${minStock}::numeric where id = ${productId}`);
  }

  async function addRun(organizationId: string, userId: string | null, costUsd: string, daysAgo = 0): Promise<void> {
    await fx.db.execute(sql`
      insert into ai_runs (organization_id, user_id, round_no, model, prompt_version, duration_ms, cost_usd, created_at)
      values (${organizationId}, ${userId}, 1, 'claude-haiku-5-5', 'chat-v4', 100, ${costUsd}::numeric,
              now() - make_interval(days => ${daysAgo}::int))`);
  }

  beforeAll(async () => {
    fx = await createStockFixture({ label: 'Özet uçları' });
    other = await createStockFixture({ label: 'Özet uçları B' });
    employee = await fx.addMember('EMPLOYEE');
    p.a = await fx.addProduct('OZ-A');
    p.b = await fx.addProduct('OZ-B');
    p.c = await fx.addProduct('OZ-C');
    p.d = await fx.addProduct('OZ-D');
    p.e = await fx.addProduct('OZ-E');
    await setMinStock(p.a, '10');
    await setMinStock(p.b, '6');
    await setMinStock(p.c, '3');

    van = randomUUID();
    await fx.db.execute(sql`insert into warehouses (id, organization_id, name, type) values (${van}, ${fx.org}, 'Araç 1', 'VEHICLE')`);

    // Merkez, dört kalem: A 4 × 2,50; B 20 × 1,125; C 1 × 7; E 1,5 × 0,3333.
    await fx.apply('STOCK_IN', [
      { productId: p.a, warehouseId: fx.main, quantity: '4', unitCost: '2.5' },
      { productId: p.b, warehouseId: fx.main, quantity: '20', unitCost: '1.125' },
      { productId: p.c, warehouseId: fx.main, quantity: '1', unitCost: '7' },
      { productId: p.e, warehouseId: fx.main, quantity: '1.5', unitCost: '0.3333' },
    ]);
    // Ostim: A 15 × 3 girer, 5 çıkar (10 kalır).
    await fx.apply('STOCK_IN', [{ productId: p.a, warehouseId: fx.branch, quantity: '15', unitCost: '3' }]);
    await fx.apply('STOCK_OUT', [{ productId: p.a, warehouseId: fx.branch, quantity: '5' }]);
    // Merkez'den Ostim'e B 5: iki hareket (çıkış ve giriş), maliyet Merkez'in ortalamasıyla taşınır.
    await fx.apply('TRANSFER', [{ productId: p.b, warehouseId: fx.main, targetWarehouseId: fx.branch, quantity: '5' }]);
    // Araç: B 2 × 1, sonra depo pasife alınır. C pasife alınır. D'nin hiç hareketi yok.
    await fx.apply('STOCK_IN', [{ productId: p.b, warehouseId: van, quantity: '2', unitCost: '1' }]);
    await fx.db.execute(sql`update warehouses set is_active = false where id = ${van}`);
    await fx.db.execute(sql`update products set is_active = false where id = ${p.c}`);

    // Başka şirket: kendi deposunda değerli stok ve asistan harcaması.
    const foreign = await other.addProduct('OZ-FOREIGN');
    await other.apply('STOCK_IN', [{ productId: foreign, warehouseId: other.main, quantity: '100', unitCost: '10' }]);
    await addRun(other.org, other.admin, '0.5');

    // Çalışan yalnızca Merkez'de yetkili.
    const members = memberSchema.array().parse((await fx.call('get', '/v1/members').expect(200)).body);
    const membership = members.find((member) => member.userId === employee);
    await fx.call('put', `/v1/members/${membership?.id}/warehouses/${fx.main}`).expect(204);
  });

  afterAll(async () => {
    await fx?.close();
    await other?.close();
  });

  it('stok özeti: değer miktar × ortalama maliyetin toplamı, iki haneye yuvarlanır; pasif depo da sayılır', async () => {
    // Merkez: A 10 + B 15 × 1,125 = 16,875 + C 7 + E 0,49995; Ostim: A 10 × 3 = 30 + B 5 × 1,125 = 5,625; araç: B 2.
    // Toplam 71,99995 → 72,00. Başka şirketin 1.000 ₺'lik stoğu sayılmaz.
    const result = await summary();
    expect(result.stockValue).toBe('72.00');
  });

  it('stok özeti: bugünkü hareketler depo ve kalem başına; transfer iki hareket; dünkü hareket sayılmaz', async () => {
    // 4 (Merkez girişi) + 1 (Ostim girişi) + 1 (Ostim çıkışı) + 2 (transfer) + 1 (araç girişi) = 9.
    expect((await summary()).movementsToday).toBe(9);
    await fx.db.execute(sql`
      update inventory_movements set created_at = created_at - interval '2 days'
      where organization_id = ${fx.org} and warehouse_id = ${van}`);
    expect((await summary()).movementsToday).toBe(8);
  });

  it('stok özeti: çalışan yalnızca yetkili olduğu depoyu görür', async () => {
    // Merkez: 10 + 16,875 + 7 + 0,49995 = 34,37495 → 34,37. Hareketler: Merkez girişinin 4 kalemi + transferin çıkışı.
    expect(await summary(employee)).toEqual({ stockValue: '34.37', movementsToday: 5 });
  });

  it('ürün listesi: görünen depoların toplamı ve kritik eşik; pasif depo toplama girer ama kritik sayılmaz', async () => {
    const list = await products();
    // A: Merkez 4 (eşik 10'un altında) + Ostim 10.
    expect(list.get(p.a)).toMatchObject({ stockTotal: '14.000', belowMinimum: true });
    // B: Merkez 15 + Ostim 5 (eşik 6'nın altında) + pasif araç 2.
    expect(list.get(p.b)).toMatchObject({ stockTotal: '22.000', belowMinimum: true });
    // C: pasif ürün; Merkez 1 eşik 3'ün altında ama pasif ürün kritik sayılmaz.
    expect(list.get(p.c)).toMatchObject({ stockTotal: '1.000', belowMinimum: false, isActive: false });
    // D: hiç hareketi yok. E: eşiği yok.
    expect(list.get(p.d)).toMatchObject({ stockTotal: '0.000', belowMinimum: false });
    expect(list.get(p.e)).toMatchObject({ stockTotal: '1.500', belowMinimum: false });
    // Ürünün kendi alanları değişmedi.
    expect(list.get(p.a)).toMatchObject({ sku: 'OZ-A', minStock: '10.000', baseUnit: 'adet' });
  });

  it('ürün listesi: çalışan yalnızca yetkili olduğu deponun toplamını ve eşiğini görür', async () => {
    const list = await products(employee);
    expect(list.get(p.a)).toMatchObject({ stockTotal: '4.000', belowMinimum: true });
    // B'nin eşik altı satırı Ostim'de; çalışan Merkez'i (15) görür.
    expect(list.get(p.b)).toMatchObject({ stockTotal: '15.000', belowMinimum: false });
  });

  it('asistan kullanımı: kullanıcının ve şirketin bugünkü harcaması; dün ve başka şirket sayılmaz', async () => {
    const empty = await usage();
    expect(empty.user.usedUsd).toBe('0.0000');
    expect(empty.organization.usedUsd).toBe('0.0000');
    expect(empty.user.limitUsd).toMatch(/^\d+(\.\d+)?$/);
    expect(empty.organization.limitUsd).toMatch(/^\d+(\.\d+)?$/);

    await addRun(fx.org, fx.admin, '0.12345678');
    await addRun(fx.org, employee, '0.3');
    await addRun(fx.org, fx.admin, '0.9', 1);
    // Hesabı silinmiş kişinin bugünkü harcaması şirkette sayılmaya devam eder (user_id boş).
    await addRun(fx.org, null, '0.01');

    const admin = await usage();
    expect(admin.user.usedUsd).toBe('0.1235');
    expect(admin.organization.usedUsd).toBe('0.4335');
    const seen = await usage(employee);
    expect(seen.user.usedUsd).toBe('0.3000');
    expect(seen.organization.usedUsd).toBe('0.4335');
    expect(seen.user.limitUsd).toBe(admin.user.limitUsd);
  });
});
