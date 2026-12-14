import { inventory, inventoryMovements, stockCounts, warehouses } from '@ambarci/db';
import type { DbExecutor } from '@ambarci/db';
import type { Movement, MovementType, ProductMovement, SortDirection, StockFilter, WarehouseType } from '@ambarci/shared';
import { Injectable } from '@nestjs/common';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { StockEffectInput } from './stock-preview.js';

/** Bir stok satırının anahtarı: depo + ürün (şirket her sorguda ayrıca verilir). */
// interface değil type: Drizzle'ın execute<T>() satır tipi indeks imzası ister.
export type StockKey = {
  warehouseId: string;
  productId: string;
};

/** Bir işlemin bir stok satırında yaptığı değişim: önceki ve sonraki miktar (metin, NUMERIC). */
export type StockChange = StockKey & {
  before: string;
  after: string;
};

export type LockedStockRow = StockKey & {
  quantity: string;
  averageCost: string;
  warehouseActive: boolean;
};

/** Hareketin kaynağı: işlem + kalem; ve hareketi yazılacak stok satırı. */
export interface MovementTarget extends StockKey {
  organizationId: string;
  operationId: string;
  lineNo: number;
  /** Onay anındaki çevrim katsayısı; hareket kaydında saklanır. */
  unitFactor: string;
}

export type CountResult = {
  systemQuantity: string;
  countedQuantity: string;
  /** |sayılan − sistem| */
  magnitude: string;
  /** Farkın işareti: 1 fazla, −1 noksan, 0 tuttu. */
  direction: number;
};

// Hareket kaydının API'ye dönen alanları; INSERT … RETURNING ve geçmiş sorgusu aynı listeyi kullanır.
const MOVEMENT_RETURNING = sql`
  line_no as "lineNo", warehouse_id as "warehouseId", product_id as "productId", type,
  quantity_change as "quantityChange", unit_cost as "unitCost",
  quantity_after as "quantityAfter", average_cost_after as "averageCostAfter"`;

/**
 * Stok defterinin SQL'i: stok satırlarını açma ve kilitleme, stoğu değiştirip hareketi yazma, sayım sonucu.
 * Bu metotlar yalnızca onay transaction'ının içinden (executor = transaction) çağrılır. Bütün hesaplar SQL'de
 * NUMERIC ile yapılır (ADR-003); miktar ve maliyet uygulamaya metin olarak döner.
 */
@Injectable()
export class StockLedgerRepository {
  /**
   * Eksik stok satırlarını miktar 0 ile açar; var olanlara dokunmaz. Anahtarlar sıralı gelir: aynı satırı
   * aynı anda açmaya çalışan iki transaction da aynı sırayla bekler, birbirini kilitlemez.
   */
  async ensureRows(executor: DbExecutor, organizationId: string, keys: StockKey[]): Promise<void> {
    await executor
      .insert(inventory)
      .values(keys.map((key) => ({ organizationId, ...key })))
      .onConflictDoNothing({ target: [inventory.organizationId, inventory.warehouseId, inventory.productId] });
  }

  /**
   * Stok satırlarını FOR UPDATE ile kilitler: transaction bitene kadar başka bir işlem bu satırları değiştiremez
   * ve kilitlemek isteyen bekler. Kilit sırası ürün, sonra depo kimliğine göre artandır; bütün transaction'lar
   * kilitleri aynı sırayla aldığı için ikisi birbirinin tuttuğu satırı bekleyip kilitlenmez (deadlock).
   */
  async lockRows(executor: DbExecutor, organizationId: string, keys: StockKey[]): Promise<LockedStockRow[]> {
    const pairs = sql.join(
      keys.map((key) => sql`(${key.warehouseId}::uuid, ${key.productId}::uuid)`),
      sql`, `,
    );
    return executor.execute<LockedStockRow>(sql`
      select i.warehouse_id as "warehouseId", i.product_id as "productId", i.quantity,
             i.average_cost as "averageCost", w.is_active as "warehouseActive"
      from ${inventory} i
      join ${warehouses} w on w.organization_id = i.organization_id and w.id = i.warehouse_id
      where i.organization_id = ${organizationId} and (i.warehouse_id, i.product_id) in (${pairs})
      order by i.product_id, i.warehouse_id
      for update of i`);
  }

  /**
   * Stoğu artırır ve hareketi yazar (tek ifade). Birim maliyet verilirse hareketli ağırlıklı ortalama yeniden
   * hesaplanır: (stok × ortalama + giren × maliyet) ÷ (stok + giren), 4 ondalığa yuvarlanır. Maliyet yoksa giriş
   * mevcut ortalamayla yapılır ve ortalama değişmez. SET içindeki ifadeler satırın eski değerlerini görür.
   */
  async increase(
    executor: DbExecutor,
    target: MovementTarget,
    input: { type: MovementType; quantity: string; unitCost: string | null },
  ): Promise<Movement> {
    const { quantity, unitCost } = input;
    const [movement] = await executor.execute<Movement>(sql`
      with changed as (
        update ${inventory}
        set average_cost = case
              when ${unitCost}::numeric is null then average_cost
              else round((quantity * average_cost + ${quantity}::numeric * ${unitCost}::numeric)
                         / (quantity + ${quantity}::numeric), 4)
            end,
            quantity = quantity + ${quantity}::numeric,
            updated_at = now()
        where organization_id = ${target.organizationId}
          and warehouse_id = ${target.warehouseId} and product_id = ${target.productId}
        returning quantity, average_cost
      )
      insert into ${inventoryMovements}
        (organization_id, operation_id, line_no, warehouse_id, product_id, type, quantity_change, unit_factor,
         unit_cost, quantity_after, average_cost_after)
      select ${target.organizationId}::uuid, ${target.operationId}::uuid, ${target.lineNo}::smallint, ${target.warehouseId}::uuid,
             ${target.productId}::uuid, ${input.type}::movement_type, ${quantity}::numeric, ${target.unitFactor}::numeric,
             coalesce(${unitCost}::numeric, changed.average_cost), changed.quantity, changed.average_cost
      from changed
      returning ${MOVEMENT_RETURNING}`);
    if (!movement) {
      // Satır ensureRows ile açıldı ve kilitli; buraya gelinirse programlama hatasıdır.
      throw new Error('Stok satırı bulunamadı.');
    }
    return movement;
  }

  /**
   * Stoğu azaltır ve hareketi yazar (tek ifade). Stok yetmiyorsa UPDATE hiçbir satırı değiştirmez, hareket de
   * yazılmaz ve null döner; çağıran işlemi geri alır. Ortalama maliyet değişmez; hareket o anki ortalamayla
   * kaydedilir. Bu kontrol atlansa bile CHECK (quantity >= 0) kısıtı eksi stoğu reddeder.
   */
  async decrease(
    executor: DbExecutor,
    target: MovementTarget,
    input: { type: MovementType; quantity: string },
  ): Promise<Movement | null> {
    const { quantity } = input;
    const [movement] = await executor.execute<Movement>(sql`
      with changed as (
        update ${inventory}
        set quantity = quantity - ${quantity}::numeric,
            updated_at = now()
        where organization_id = ${target.organizationId}
          and warehouse_id = ${target.warehouseId} and product_id = ${target.productId}
          and quantity >= ${quantity}::numeric
        returning quantity, average_cost
      )
      insert into ${inventoryMovements}
        (organization_id, operation_id, line_no, warehouse_id, product_id, type, quantity_change, unit_factor,
         unit_cost, quantity_after, average_cost_after)
      select ${target.organizationId}::uuid, ${target.operationId}::uuid, ${target.lineNo}::smallint, ${target.warehouseId}::uuid,
             ${target.productId}::uuid, ${input.type}::movement_type, -(${quantity}::numeric), ${target.unitFactor}::numeric,
             changed.average_cost, changed.quantity, changed.average_cost
      from changed
      returning ${MOVEMENT_RETURNING}`);
    return movement ?? null;
  }

  /**
   * Ters kayıtta stoğu azaltır (#78): geri alınan hareket stoğu artırmıştı (giriş, transfer girişi, sayım fazlası).
   * Mal, o hareketin birim maliyetiyle çıkar ve stok değerinden tam o kadar düşülür:
   *   yeni ortalama = round((stok × ortalama − miktar × maliyet) ÷ (stok − miktar), 4).
   * Arada başka hareket yoksa ortalama, geri alınan hareketten önceki değerine döner. Kalan stok sıfırsa ya da ara
   * hareketler yüzünden kalan değer eksiye düşecekse ortalama değişmez. Stok yetmiyorsa null döner (decrease gibi).
   */
  async decreaseAtCost(
    executor: DbExecutor,
    target: MovementTarget,
    input: { type: MovementType; quantity: string; unitCost: string },
  ): Promise<Movement | null> {
    const { quantity, unitCost } = input;
    const [movement] = await executor.execute<Movement>(sql`
      with changed as (
        update ${inventory}
        set average_cost = case
              when quantity - ${quantity}::numeric > 0
                   and quantity * average_cost - ${quantity}::numeric * ${unitCost}::numeric >= 0
                then round((quantity * average_cost - ${quantity}::numeric * ${unitCost}::numeric)
                           / (quantity - ${quantity}::numeric), 4)
              else average_cost
            end,
            quantity = quantity - ${quantity}::numeric,
            updated_at = now()
        where organization_id = ${target.organizationId}
          and warehouse_id = ${target.warehouseId} and product_id = ${target.productId}
          and quantity >= ${quantity}::numeric
        returning quantity, average_cost
      )
      insert into ${inventoryMovements}
        (organization_id, operation_id, line_no, warehouse_id, product_id, type, quantity_change, unit_factor,
         unit_cost, quantity_after, average_cost_after)
      select ${target.organizationId}::uuid, ${target.operationId}::uuid, ${target.lineNo}::smallint, ${target.warehouseId}::uuid,
             ${target.productId}::uuid, ${input.type}::movement_type, -(${quantity}::numeric), ${target.unitFactor}::numeric,
             ${unitCost}::numeric, changed.quantity, changed.average_cost
      from changed
      returning ${MOVEMENT_RETURNING}`);
    return movement ?? null;
  }

  /**
   * Sayım sonucunu yazar. Sistemdeki miktar aynı ifadede kilitli stok satırından okunur (öneri anındaki değer
   * değil). Farkı veritabanı hesaplar (stock_counts.difference); yönü ve büyüklüğü de buradan döner.
   */
  async recordCount(executor: DbExecutor, target: MovementTarget, countedQuantity: string): Promise<CountResult> {
    const [row] = await executor.execute<CountResult>(sql`
      insert into ${stockCounts}
        (organization_id, operation_id, line_no, warehouse_id, product_id, system_quantity, counted_quantity)
      select ${target.organizationId}::uuid, ${target.operationId}::uuid, ${target.lineNo}::smallint, ${target.warehouseId}::uuid,
             ${target.productId}::uuid, i.quantity, ${countedQuantity}::numeric
      from ${inventory} i
      where i.organization_id = ${target.organizationId}
        and i.warehouse_id = ${target.warehouseId} and i.product_id = ${target.productId}
      returning system_quantity as "systemQuantity", counted_quantity as "countedQuantity",
                abs(difference) as magnitude, sign(difference)::int as direction`);
    if (!row) {
      throw new Error('Sayılan stok satırı bulunamadı.');
    }
    return row;
  }

  /** Stok satırının o anki miktarı (yetersiz stok hatasının ayrıntısı için). */
  async currentQuantity(executor: DbExecutor, organizationId: string, key: StockKey): Promise<string> {
    const [row] = await executor
      .select({ quantity: inventory.quantity })
      .from(inventory)
      .where(
        and(
          eq(inventory.organizationId, organizationId),
          eq(inventory.warehouseId, key.warehouseId),
          eq(inventory.productId, key.productId),
        ),
      )
      .limit(1);
    return row?.quantity ?? '0';
  }

  /** Ürünün herhangi bir depoda hareketi var mı (ana birimi değiştirilebilir mi). */
  async productHasMovements(executor: DbExecutor, organizationId: string, productId: string): Promise<boolean> {
    const [row] = await executor
      .select({ id: inventoryMovements.id })
      .from(inventoryMovements)
      .where(and(eq(inventoryMovements.organizationId, organizationId), eq(inventoryMovements.productId, productId)))
      .limit(1);
    return row !== undefined;
  }

  /** Bir işlemin hareketleri, kalem sırasıyla (aynı onay tekrar geldiğinde aynı cevabı vermek için). */
  async listByOperation(executor: DbExecutor, organizationId: string, operationId: string): Promise<Movement[]> {
    return executor.execute<Movement>(sql`
      select ${MOVEMENT_RETURNING}
      from ${inventoryMovements}
      where organization_id = ${organizationId} and operation_id = ${operationId}
      order by line_no, created_at`);
  }

  /**
   * İşlemin hareketlerinin maliyet tutarı (#150): miktar × birim maliyet toplamı, iki haneye yuvarlanmış metin. Hareketi
   * olmayan işlemde null. Çarpma ve toplama SQL'de NUMERIC ile yapılır (ADR-003).
   */
  async costTotalOf(executor: DbExecutor, organizationId: string, operationId: string): Promise<string | null> {
    const [row] = await executor.execute<{ total: string | null }>(sql`
      select round(sum(abs(quantity_change) * unit_cost), 2)::text as "total"
      from ${inventoryMovements}
      where organization_id = ${organizationId} and operation_id = ${operationId}`);
    return row?.total ?? null;
  }

  /**
   * İşlemin depo-ürün başına stok değişimi (#106, operation.applied olayının yükü): ilk hareketten önceki ve son
   * hareketten sonraki miktar. Aynı üründen iki kalem olabilir; önce ilk kalemin, sonra son kalemin satırından alınır.
   * Çıkarma SQL'de NUMERIC ile yapılır (ADR-003); miktarlar metin döner.
   */
  async stockChangesOf(executor: DbExecutor, organizationId: string, operationId: string): Promise<StockChange[]> {
    return executor.execute<StockChange>(sql`
      select warehouse_id as "warehouseId", product_id as "productId",
             ((array_agg(quantity_after - quantity_change order by line_no))[1])::text as "before",
             ((array_agg(quantity_after order by line_no desc))[1])::text as "after"
      from ${inventoryMovements}
      where organization_id = ${organizationId} and operation_id = ${operationId}
      group by warehouse_id, product_id
      order by warehouse_id, product_id`);
  }

  /**
   * Onay ekranının "önce → sonra" hesabı. Etkiler onaydaki sırayla dizilir; aynı depo ve ürüne düşen önceki
   * etkilerin toplamı pencere fonksiyonuyla (sum … over) eklenir: aynı üründen iki çıkış kalemi varsa ikincisinin
   * "önce"si birincinin "sonra"sıdır. Kilit alınmaz; stok onay anında, kilit altında yeniden okunur.
   */
  async previewEffects(executor: DbExecutor, organizationId: string, effects: StockEffectInput[]): Promise<PreviewedEffect[]> {
    if (effects.length === 0) {
      return [];
    }
    const values = sql.join(
      effects.map(
        (effect) =>
          sql`(${effect.seq}::int, ${effect.lineNo}::int, ${effect.side}::text, ${effect.warehouseId}::uuid,
               ${effect.productId}::uuid, ${effect.kind}::text, ${effect.direction}::int, ${effect.quantity}::numeric)`,
      ),
      sql`, `,
    );
    return executor.execute<PreviewedEffect>(sql`
      with e(seq, line_no, side, warehouse_id, product_id, kind, direction, quantity) as (values ${values}),
      d as (
        select e.*, coalesce(i.quantity, 0) as stock,
               case when e.kind = 'count' then 0 else e.direction * e.quantity end as change
        from e
        left join ${inventory} i
          on i.organization_id = ${organizationId} and i.warehouse_id = e.warehouse_id and i.product_id = e.product_id
      ),
      r as (
        select d.*,
               d.stock + coalesce(sum(d.change) over (
                 partition by d.warehouse_id, d.product_id order by d.seq
                 rows between unbounded preceding and 1 preceding
               ), 0) as before
        from d
      )
      select line_no as "lineNo", side,
             round(before, 3) as before,
             case when kind = 'count' then round(quantity, 3) else round(before + change, 3) end as after,
             (kind = 'count' or before + change >= 0) as sufficient
      from r
      order by seq`);
  }

  /**
   * Verilen ürünlerin bir depodaki stoğu. Depoda satırı olmayan ürün 0 döner. Kritik eşik karşılaştırması da
   * SQL'de, NUMERIC ile yapılır; satırı olmayan ürün kritik sayılmaz (kritik stok listesiyle aynı kural). Deponun
   * aktifliğini çağıran servis ekler.
   */
  async stockLevels(
    executor: DbExecutor,
    organizationId: string,
    warehouseId: string,
    products: { productId: string; minStock: string | null }[],
  ): Promise<StockLevelRow[]> {
    if (products.length === 0) {
      return [];
    }
    const values = sql.join(
      products.map((product) => sql`(${product.productId}::uuid, ${product.minStock}::numeric)`),
      sql`, `,
    );
    return executor.execute<StockLevelRow>(sql`
      select v.product_id as "productId",
             round(coalesce(i.quantity, 0), 3) as quantity,
             round(coalesce(i.average_cost, 0), 4) as "averageCost",
             coalesce(i.quantity < v.min_stock, false) as "belowMinimum"
      from (values ${values}) as v(product_id, min_stock)
      left join ${inventory} i
        on i.organization_id = ${organizationId} and i.warehouse_id = ${warehouseId} and i.product_id = v.product_id`);
  }

  /**
   * Ürünün depolara göre stoğu. Satırı olmayan depo 0 döner; pasif depo yalnızca stoğu varsa listelenir.
   * `warehouseIds` verilirse yalnızca o depolar (çalışanın yetkili depoları). Toplam ve kritik eşik karşılaştırması
   * SQL'de, NUMERIC ile. Kritik kuralı kritik stok listesiyle (listBelowMinimum) aynı: stok satırı olan aktif depo ve
   * eşiğin altındaki miktar. Ürünün hiç girmediği depo (satır yok) kritik sayılmaz; stoğu 0'a inen depo sayılır.
   */
  async productStockByWarehouse(
    executor: DbExecutor,
    organizationId: string,
    product: { productId: string; minStock: string | null },
    warehouseIds: string[] | null,
  ): Promise<ProductWarehouseStockRow[]> {
    if (warehouseIds?.length === 0) {
      return [];
    }
    const visible = warehouseIds
      ? sql`and w.id in (${sql.join(
          warehouseIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`
      : sql``;
    return executor.execute<ProductWarehouseStockRow>(sql`
      select w.id, w.name, w.type, w.is_active as "isActive",
             round(coalesce(i.quantity, 0), 3) as quantity,
             round(coalesce(i.average_cost, 0), 4) as "averageCost",
             coalesce(w.is_active and i.quantity < ${product.minStock}::numeric, false) as "belowMinimum",
             round(sum(coalesce(i.quantity, 0)) over (), 3) as total
      from ${warehouses} w
      left join ${inventory} i
        on i.organization_id = w.organization_id and i.warehouse_id = w.id and i.product_id = ${product.productId}
      where w.organization_id = ${organizationId}
        and (w.is_active or coalesce(i.quantity, 0) > 0)
        ${visible}
      order by w.name`);
  }

  /**
   * Ürünün hareketleri, en yeni önce. `warehouseIds` verilirse yalnızca o depolardaki hareketler (çalışan yalnızca
   * yetkili olduğu depoları görür); `warehouseId` ekranın depo süzgecidir.
   */
  async listProductMovements(
    executor: DbExecutor,
    organizationId: string,
    productId: string,
    filter: MovementFilter,
  ): Promise<{ items: ProductMovement[]; total: number }> {
    const { items, total } = await this.queryMovements(executor, organizationId, productId, filter);
    return { items: items.map(({ productId: _productId, ...movement }) => movement), total };
  }

  /**
   * Şirketin son hareketleri, bütün ürünlerde, en yeni önce (gösterge paneli, #87). Görünürlük ve depo süzgeci ürünün
   * hareket geçmişindekiyle aynı. Ürünün adı katalog modülünden okunur; burada yalnızca kimliği döner.
   */
  listRecentMovements(
    executor: DbExecutor,
    organizationId: string,
    filter: MovementFilter,
  ): Promise<{ items: (ProductMovement & { productId: string })[]; total: number }> {
    return this.queryMovements(executor, organizationId, null, filter);
  }

  private async queryMovements(
    executor: DbExecutor,
    organizationId: string,
    productId: string | null,
    filter: MovementFilter,
  ): Promise<{ items: (ProductMovement & { productId: string })[]; total: number }> {
    if (filter.warehouseIds?.length === 0) {
      return { items: [], total: 0 };
    }
    const conditions: SQL[] = [eq(inventoryMovements.organizationId, organizationId)];
    if (productId) {
      conditions.push(eq(inventoryMovements.productId, productId));
    }
    if (filter.warehouseIds) {
      conditions.push(inArray(inventoryMovements.warehouseId, filter.warehouseIds));
    }
    if (filter.warehouseId) {
      conditions.push(eq(inventoryMovements.warehouseId, filter.warehouseId));
    }
    const where = and(...conditions);
    const [totalRow] = await executor.select({ total: count() }).from(inventoryMovements).where(where);
    const rows = await executor
      .select({
        id: inventoryMovements.id,
        operationId: inventoryMovements.operationId,
        lineNo: inventoryMovements.lineNo,
        createdAt: inventoryMovements.createdAt,
        productId: inventoryMovements.productId,
        warehouseId: inventoryMovements.warehouseId,
        warehouseName: warehouses.name,
        type: inventoryMovements.type,
        quantityChange: inventoryMovements.quantityChange,
        unitCost: inventoryMovements.unitCost,
        quantityAfter: inventoryMovements.quantityAfter,
        averageCostAfter: inventoryMovements.averageCostAfter,
      })
      .from(inventoryMovements)
      .innerJoin(
        warehouses,
        and(eq(warehouses.organizationId, inventoryMovements.organizationId), eq(warehouses.id, inventoryMovements.warehouseId)),
      )
      .where(where)
      // Aynı onayın hareketleri aynı zaman damgasını taşır: kalem ve kimlik sırası sonucu sabitler.
      .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.lineNo), desc(inventoryMovements.id))
      .limit(filter.pageSize)
      .offset((filter.page - 1) * filter.pageSize);
    return {
      items: rows.map(({ createdAt, warehouseId, warehouseName, ...row }) => ({
        ...row,
        createdAt: createdAt.toISOString(),
        warehouse: { id: warehouseId, name: warehouseName },
      })),
      total: totalRow?.total ?? 0,
    };
  }

  /**
   * Kritik eşiğin altındaki stok satırları (gösterge paneli, #87): verilen ürünlerin (eşiği tanımlı aktif ürünler,
   * katalogdan) aktif depolardaki miktarı eşiğin altında. Yalnızca stok satırı olan depo sayılır: ürün o depoda hiç
   * tutulmadıysa orada "kritik" değildir. Karşılaştırma SQL'de, NUMERIC ile. Depo adına, sonra en ağır eksiğe (miktar
   * ÷ eşik en küçük) göre sıralanır. `warehouseIds` verilirse yalnızca o depolar (çalışanın yetkili depoları).
   */
  async listBelowMinimum(
    executor: DbExecutor,
    organizationId: string,
    products: { productId: string; minStock: string }[],
    filter: MovementFilter,
  ): Promise<{ items: BelowMinimumRow[]; total: number }> {
    if (products.length === 0 || filter.warehouseIds?.length === 0) {
      return { items: [], total: 0 };
    }
    const values = sql.join(
      products.map((product) => sql`(${product.productId}::uuid, ${product.minStock}::numeric)`),
      sql`, `,
    );
    const visible = filter.warehouseIds
      ? sql`and w.id in (${sql.join(
          filter.warehouseIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`
      : sql``;
    const selected = filter.warehouseId ? sql`and w.id = ${filter.warehouseId}::uuid` : sql``;
    // Eşik sıfırsa miktar onun altına düşemez (CHECK quantity >= 0): bölme yalnızca eşiği pozitif satırlarda yapılır.
    const below = sql`
      with c as (
        select v.product_id, w.id as warehouse_id, w.name as warehouse_name,
               round(i.quantity, 3) as quantity, round(v.min_stock, 3) as min_stock,
               i.quantity / v.min_stock as ratio
        from (values ${values}) as v(product_id, min_stock)
        join ${inventory} i on i.organization_id = ${organizationId} and i.product_id = v.product_id
        join ${warehouses} w on w.organization_id = i.organization_id and w.id = i.warehouse_id and w.is_active
        where i.quantity < v.min_stock ${visible} ${selected}
      )`;
    const [totalRow] = await executor.execute<{ total: number }>(sql`${below} select count(*)::int as total from c`);
    const items = await executor.execute<BelowMinimumRow>(sql`${below}
      select product_id as "productId", warehouse_id as "warehouseId", warehouse_name as "warehouseName",
             quantity, min_stock as "minStock"
      from c
      order by warehouse_name, ratio, product_id
      limit ${filter.pageSize} offset ${(filter.page - 1) * filter.pageSize}`);
    return { items, total: totalRow?.total ?? 0 };
  }

  /**
   * Gösterge panelinin stok özeti (#124). Stok değeri: depo ve ürün başına miktar × hareketli ortalama maliyet
   * toplamı, SQL'de NUMERIC ile, iki haneye yuvarlanır; pasif depodaki stok da sayılır. Bugünkü hareket: Türkiye
   * saatiyle gece yarısından beri yazılan hareket satırları (günün sınırı asistan bütçesindekiyle aynı). `warehouseIds`
   * verilirse yalnızca o depolar (çalışanın yetkili depoları).
   */
  async stockSummary(executor: DbExecutor, organizationId: string, warehouseIds: string[] | null): Promise<StockSummaryRow> {
    if (warehouseIds?.length === 0) {
      return { stockValue: '0.00', movementsToday: 0 };
    }
    const visible = (column: SQL): SQL =>
      warehouseIds
        ? sql`and ${column} in (${sql.join(
            warehouseIds.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})`
        : sql``;
    const [row] = await executor.execute<StockSummaryRow>(sql`
      select
        (select round(coalesce(sum(i.quantity * i.average_cost), 0), 2)::text
         from ${inventory} i
         where i.organization_id = ${organizationId} ${visible(sql`i.warehouse_id`)}) as "stockValue",
        (select count(*)::int
         from ${inventoryMovements} m
         where m.organization_id = ${organizationId} ${visible(sql`m.warehouse_id`)}
           and m.created_at >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
        ) as "movementsToday"`);
    return row ?? { stockValue: '0.00', movementsToday: 0 };
  }

  /**
   * Ürünlerin görünen depolardaki toplam stoğu ve kritik eşik durumu (ürün listesi, #124). Toplam, ürün ekranındaki
   * depo bazında toplamla aynı: görünen bütün depolar, pasifler dahil. Eşik kuralı kritik stok listesiyle aynı: yalnızca
   * stok satırı olan aktif depo sayılır. Eşiği verilmeyen (null) ürün kritik sayılmaz: null ile karşılaştırma doğru
   * dönmez. Karşılaştırma SQL'de, NUMERIC ile.
   */
  async productTotals(
    executor: DbExecutor,
    organizationId: string,
    products: { productId: string; minStock: string | null }[],
    warehouseIds: string[] | null,
  ): Promise<ProductTotalRow[]> {
    if (products.length === 0) {
      return [];
    }
    if (warehouseIds?.length === 0) {
      return products.map(({ productId }) => ({ productId, stockTotal: '0.000', belowMinimum: false, criticalWarehouses: [] }));
    }
    const values = sql.join(
      products.map((product) => sql`(${product.productId}::uuid, ${product.minStock}::numeric)`),
      sql`, `,
    );
    const visible = warehouseIds
      ? sql`and i.warehouse_id in (${sql.join(
          warehouseIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`
      : sql``;
    return executor.execute<ProductTotalRow>(sql`
      select v.product_id as "productId",
             round(coalesce(sum(i.quantity), 0), 3) as "stockTotal",
             coalesce(bool_or(w.is_active and i.quantity < v.min_stock), false) as "belowMinimum",
             coalesce(
               array_agg(w.name::text order by w.name) filter (where w.is_active and i.quantity < v.min_stock),
               '{}'
             ) as "criticalWarehouses"
      from (values ${values}) as v(product_id, min_stock)
      left join ${inventory} i on i.organization_id = ${organizationId} and i.product_id = v.product_id ${visible}
      left join ${warehouses} w on w.organization_id = i.organization_id and w.id = i.warehouse_id
      group by v.product_id`);
  }

  /**
   * Verilen ürünlerden stok süzgecine uyanların bir sayfası (#143). Toplam ve kritik kuralı productTotals ile aynı: tek
   * depo verilince toplam o deponun miktarıdır. Süzme, sıralama ve karşılaştırma SQL'de, NUMERIC ile; miktar sayıya
   * çevrilmez. `products` sırası korunur: miktara göre sıra istenmezse liste o sırada, istenirse eşit miktarlar o sırada.
   *
   * Ürünler tek bir JSON parametresiyle gider; her ürün ayrı parametre olsaydı PostgreSQL'in 65.535 sınırı büyük
   * katalogda aşılabilirdi (productTotals yalnızca bir sayfalık ürün alır).
   */
  async selectByStock(
    executor: DbExecutor,
    organizationId: string,
    products: { productId: string; minStock: string | null }[],
    warehouseIds: string[] | null,
    { stock, byQuantity, page, pageSize }: StockSelection,
  ): Promise<{ productIds: string[]; total: number }> {
    if (products.length === 0) {
      return { productIds: [], total: 0 };
    }
    const rows = JSON.stringify(
      products.map((product, index) => ({ product_id: product.productId, min_stock: product.minStock, position: index })),
    );
    // Boş liste (hiçbir depoya yetkisi olmayan çalışan): bütün toplamlar 0, kritik ürün yok.
    const visible =
      warehouseIds === null
        ? sql``
        : warehouseIds.length === 0
          ? sql`and false`
          : sql`and i.warehouse_id in (${sql.join(
              warehouseIds.map((id) => sql`${id}::uuid`),
              sql`, `,
            )})`;
    const matching = sql`
      with totals as (
        select v.product_id, v.position, coalesce(sum(i.quantity), 0) as quantity,
               coalesce(bool_or(w.is_active and i.quantity < v.min_stock), false) as critical
        from jsonb_to_recordset(${rows}::jsonb) as v(product_id uuid, min_stock numeric, position int)
        left join ${inventory} i on i.organization_id = ${organizationId} and i.product_id = v.product_id ${visible}
        left join ${warehouses} w on w.organization_id = i.organization_id and w.id = i.warehouse_id
        group by v.product_id, v.position
      ), matching as (
        select product_id, position, quantity from totals where ${STOCK_CONDITIONS[stock]}
      )`;
    const order =
      byQuantity === null ? sql`position` : byQuantity === 'asc' ? sql`quantity, position` : sql`quantity desc, position`;
    const [[totalRow], selected] = await Promise.all([
      executor.execute<{ total: number }>(sql`${matching} select count(*)::int as total from matching`),
      executor.execute<{ productId: string }>(sql`${matching}
        select product_id as "productId" from matching
        order by ${order}
        limit ${pageSize} offset ${(page - 1) * pageSize}`),
    ]);
    return { productIds: selected.map((row) => row.productId), total: totalRow?.total ?? 0 };
  }
}

const STOCK_CONDITIONS: Record<StockFilter, SQL> = {
  all: sql`true`,
  critical: sql`critical`,
  out: sql`quantity = 0`,
};

/** Stoğa göre seçim: süzgeç, sıra ve sayfa. */
export interface StockSelection {
  stock: StockFilter;
  /** Miktara göre sıra; null ise ürünlerin veriliş sırası. */
  byQuantity: SortDirection | null;
  page: number;
  pageSize: number;
}

/** Gösterge panelinin stok özeti: değer metin (NUMERIC), hareket sayısı tam sayı. */
export type StockSummaryRow = {
  stockValue: string;
  movementsToday: number;
};

/** Ürünün görünen depolardaki toplamı (ana birimde, metin) ve kritik eşik durumu. */
export type ProductTotalRow = {
  productId: string;
  stockTotal: string;
  belowMinimum: boolean;
  /** Eşiğin altındaki aktif depoların adları, ada göre. */
  criticalWarehouses: string[];
};

/** Hareket listelerinin süzgeci ve sayfası. */
export interface MovementFilter {
  /** Verilirse yalnızca bu depolar (çalışanın yetkili depoları); boş liste hiçbir depo demektir. */
  warehouseIds: string[] | null;
  /** Ekranın depo süzgeci. */
  warehouseId?: string | undefined;
  page: number;
  pageSize: number;
}

/** Kritik eşiğin altındaki stok satırı (miktar ve eşik ana birimde, metin). */
export type BelowMinimumRow = {
  productId: string;
  warehouseId: string;
  warehouseName: string;
  quantity: string;
  minStock: string;
};

/** Önizlenen bir etkinin sonucu (miktarlar ana birimde, metin). */
export type PreviewedEffect = {
  lineNo: number;
  side: 'source' | 'target';
  before: string;
  after: string;
  sufficient: boolean;
};

export type ProductWarehouseStockRow = {
  id: string;
  name: string;
  type: WarehouseType;
  isActive: boolean;
  quantity: string;
  averageCost: string;
  belowMinimum: boolean;
  /** Bütün satırlarda aynı: listelenen depoların toplamı. */
  total: string;
};

export type StockLevelRow = {
  productId: string;
  quantity: string;
  averageCost: string;
  belowMinimum: boolean;
};
