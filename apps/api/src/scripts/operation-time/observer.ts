// Deneyin veritabanına bakan yüzü: yalnızca okur. İşlemleri kullanıcı uygulamadan yapar; bitiş anı, onay
// transaction'ının yazdığı applied_at değeridir. Böylece bitiş için ikinci kez tuşa basmak gerekmez.
import type { Database } from '@ambarci/db';
import { sql } from 'drizzle-orm';

export interface ObservedItem {
  sku: string;
  warehouse: string;
  targetWarehouse: string | null;
  /** Ana birime çevrilmiş, sondaki sıfırlar atılmış. */
  quantity: string;
}

export interface ObservedOperation {
  id: string;
  type: string;
  status: string;
  source: string;
  /** Veritabanı saati, milisaniye. */
  createdMs: number;
  appliedMs: number | null;
  items: ObservedItem[];
}

export interface ObservedMessage {
  createdMs: number;
  /** Sohbetin ilk mesajı mı: değilse deneme yeni sohbette yapılmamıştır. */
  firstInConversation: boolean;
}

export interface Observer {
  /** Veritabanı saati (ms). Kronometre bu saate çevrilir; bilgisayarın saati yanlış olsa da süre bozulmaz. */
  now(): Promise<number>;
  /** Bu andan sonra açılan işlemler (ters kayıt hariç), açılış sırasıyla. */
  operationsSince(sinceMs: number): Promise<ObservedOperation[]>;
  /** Bu andan sonra asistana gönderilen kullanıcı mesajları, sırasıyla. İçerik okunmaz. */
  messagesSince(sinceMs: number): Promise<ObservedMessage[]>;
  /** "SKU | depo" → miktar. */
  stock(skus: readonly string[]): Promise<Record<string, string>>;
}

export async function openObserver(db: Database, organizationName: string): Promise<Observer> {
  const organizations = await db.execute<{ id: string }>(sql`select id from organizations where name = ${organizationName}`);
  const [organization] = organizations;
  if (!organization || organizations.length !== 1) {
    throw new Error(`"${organizationName}" adında tek bir şirket bekleniyordu, ${organizations.length} bulundu.`);
  }
  const org = organization.id;
  const at = (ms: number) => sql`to_timestamp(${ms}::double precision / 1000)`;

  return {
    async now() {
      const [row] = await db.execute<{ ms: string }>(sql`select (extract(epoch from clock_timestamp()) * 1000)::text as ms`);
      return Number(row?.ms);
    },
    async operationsSince(sinceMs) {
      const rows = await db.execute<{
        id: string;
        type: string;
        status: string;
        source: string;
        created_ms: string;
        applied_ms: string | null;
        items: ObservedItem[];
      }>(sql`
        select o.id, o.type::text as type, o.status::text as status, o.source::text as source,
          (extract(epoch from o.created_at) * 1000)::text as created_ms,
          (extract(epoch from o.applied_at) * 1000)::text as applied_ms,
          (select coalesce(json_agg(json_build_object(
              'sku', p.sku, 'warehouse', w.name, 'targetWarehouse', t.name,
              'quantity', trim_scale(i.quantity * coalesce(u.factor, 1))::text) order by i.line_no), '[]'::json)
            from operation_items i
            join products p on p.organization_id = i.organization_id and p.id = i.product_id
            join warehouses w on w.organization_id = i.organization_id and w.id = i.warehouse_id
            left join warehouses t on t.organization_id = i.organization_id and t.id = i.target_warehouse_id
            left join product_units u on u.organization_id = i.organization_id and u.product_id = i.product_id and u.unit = i.unit
            where i.organization_id = o.organization_id and i.operation_id = o.id) as items
        from operations o
        where o.organization_id = ${org} and o.type <> 'REVERSAL' and o.created_at >= ${at(sinceMs)}
        order by o.created_at`);
      return rows.map((row) => ({
        id: row.id,
        type: row.type,
        status: row.status,
        source: row.source,
        createdMs: Number(row.created_ms),
        appliedMs: row.applied_ms === null ? null : Number(row.applied_ms),
        items: row.items,
      }));
    },
    async messagesSince(sinceMs) {
      const rows = await db.execute<{ created_ms: string; position: number }>(sql`
        select (extract(epoch from created_at) * 1000)::text as created_ms, position from messages
        where organization_id = ${org} and role = 'USER' and created_at >= ${at(sinceMs)}
        order by created_at`);
      return rows.map((row) => ({ createdMs: Number(row.created_ms), firstInConversation: row.position === 1 }));
    },
    async stock(skus) {
      const rows = await db.execute<{ key: string; quantity: string }>(sql`
        select p.sku || ' | ' || w.name as key, trim_scale(i.quantity)::text as quantity
        from inventory i
        join products p on p.organization_id = i.organization_id and p.id = i.product_id
        join warehouses w on w.organization_id = i.organization_id and w.id = i.warehouse_id
        where i.organization_id = ${org} and p.sku in (${sql.join(skus.map((sku) => sql`${sku}`), sql`, `)})
        order by 1`);
      return Object.fromEntries(rows.map((row) => [row.key, row.quantity]));
    },
  };
}
