// Hesap silme (#107), gerçek veritabanıyla. Supabase yönetici API'sinin yerine kullanıcıyı auth.users'tan silen sahte
// sürüm: silme, gerçekte olduğu gibi API'nin transaction'ından AYRI bir bağlantıda çalışır. Böylece API'nin tuttuğu bir
// kilit silmeyi bekletirse test de takılır. Canlıdaki hiçbir hesaba dokunulmaz.
import { randomUUID } from 'node:crypto';

import { ACCOUNT_DELETION_CONFIRMATION } from '@ambarci/shared';
import { sql } from 'drizzle-orm';
import type request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AUTH_ADMIN } from '../src/modules/account/auth-admin.js';
import type { AuthAdmin } from '../src/modules/account/auth-admin.js';
import { OperationsService } from '../src/modules/operations/operations.service.js';
import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

class FakeAuthAdmin implements AuthAdmin {
  readonly configured = true;
  readonly deleted: string[] = [];
  fail = false;
  /** Silmeden önce beklenen süre: aynı anda gelen ikinci isteğin kilitte beklediği görülsün. */
  delayMs = 0;
  remove: (userId: string) => Promise<void> = async () => undefined;

  async deleteUser(userId: string): Promise<void> {
    if (this.fail) {
      throw new Error('Supabase hesabı silemedi (500).');
    }
    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }
    await this.remove(userId);
    this.deleted.push(userId);
  }
}

describe('Hesap silme (gerçek veritabanı)', () => {
  const authAdmin = new FakeAuthAdmin();
  let fx: StockFixture;
  let other: StockFixture;

  const remove = (userId: string, fixture: StockFixture = fx): request.Test =>
    fixture.call('delete', '/v1/auth/me', userId).send({ confirmation: ACCOUNT_DELETION_CONFIRMATION });

  async function one<T extends Record<string, unknown>>(query: ReturnType<typeof sql>): Promise<T> {
    const [row] = await fx.db.execute(query);
    if (!row) {
      throw new Error('Satır okunamadı.');
    }
    return row as T;
  }

  const userExists = async (userId: string): Promise<boolean> =>
    (await one<{ n: number }>(sql`select count(*)::int as n from auth.users where id = ${userId}`)).n === 1;

  beforeAll(async () => {
    const overrides = [{ provide: AUTH_ADMIN, useValue: authAdmin }];
    fx = await createStockFixture({ label: 'Hesap silme', overrides });
    other = await createStockFixture({ label: 'Hesap silme B', overrides });
    authAdmin.remove = async (userId) => {
      await fx.db.execute(sql`delete from auth.users where id = ${userId}`);
    };
  });

  afterAll(async () => {
    await other.close();
    await fx.close();
  });

  beforeEach(() => {
    authAdmin.fail = false;
    authAdmin.delayMs = 0;
  });

  it('üyelik, sohbet, mesaj ve token silinir; işlem, denetim ve model çağrısı kalır, kişi bağlantısı boşalır', async () => {
    const user = await fx.addMember('ADMIN');
    const product = await fx.addProduct(`HSP-${randomUUID().slice(0, 8)}`);
    await fx.apply('STOCK_IN', [{ productId: product, warehouseId: fx.main, quantity: '10' }]);

    const conversation = randomUUID();
    const message = randomUUID();
    await fx.db.execute(sql`insert into conversations (id, organization_id, user_id) values (${conversation}, ${fx.org}, ${user})`);
    await fx.db.execute(sql`insert into messages (id, organization_id, conversation_id, user_id, position, role, content, client_message_id, status)
      values (${message}, ${fx.org}, ${conversation}, ${user}, 1, 'USER',
              ${JSON.stringify([{ type: 'text', text: 'Merkezden 2 adet çıkış yap' }])}::jsonb, ${randomUUID()}, 'COMPLETED')`);
    const run = randomUUID();
    await fx.db.execute(sql`insert into ai_runs (id, organization_id, user_id, message_id, round_no, model, prompt_version, duration_ms, cost_usd)
      values (${run}, ${fx.org}, ${user}, ${message}, 1, 'claude-haiku-5-5', 'chat-v4', 1000, 0)`);
    await fx.call('put', '/v1/notifications/push-token', user).send({ token: 'ExponentPushToken[hesap-silme]' }).expect(204);
    const { operation } = await fx.app
      .get(OperationsService, { strict: false })
      .proposeFromChat(
        fx.org,
        { kind: 'user', userId: user, role: 'ADMIN' },
        { type: 'STOCK_OUT', items: [{ productId: product, warehouseId: fx.main, quantity: '2' }] },
        message,
      );
    await fx.call('post', `/v1/operations/${operation.id}/confirm`, user).set('Idempotency-Key', randomUUID()).send({ version: operation.version }).expect(200);
    const membership = await one<{ id: string }>(sql`select id from organization_users where organization_id = ${fx.org} and user_id = ${user}`);

    await remove(user).expect(204);

    expect(await userExists(user)).toBe(false);
    expect(
      await one(sql`select
        (select count(*)::int from organization_users where user_id = ${user}) as uyelik,
        (select count(*)::int from conversations where id = ${conversation}) as sohbet,
        (select count(*)::int from messages where id = ${message}) as mesaj,
        (select count(*)::int from push_tokens where user_id = ${user}) as token`),
    ).toEqual({ uyelik: 0, sohbet: 0, mesaj: 0, token: 0 });
    expect(
      await one(sql`select status, created_by as "createdBy", applied_by as "appliedBy", source_message_id as "sourceMessageId"
                    from operations where id = ${operation.id}`),
    ).toEqual({ status: 'APPLIED', createdBy: null, appliedBy: null, sourceMessageId: null });
    expect(await one(sql`select user_id as "userId", message_id as "messageId" from ai_runs where id = ${run}`)).toEqual({
      userId: null,
      messageId: null,
    });
    expect(
      await one(sql`select count(*)::int as kayit, count(actor_id)::int as kisili from audit_logs where entity_id = ${operation.id}`),
    ).toEqual({ kayit: 2, kisili: 0 });
    // Stok olduğu gibi: 10 − 2.
    expect((await fx.stockOf(fx.main, product))?.quantity).toBe('8.000');
    // Silmenin denetim kaydı: kişisiz, e-posta ya da kullanıcı kimliği yok.
    expect(
      await one(sql`select actor_id as "actorId", entity_type as "entityType", details from audit_logs
                    where organization_id = ${fx.org} and action = 'member.account_deleted' and entity_id = ${membership.id}`),
    ).toEqual({ actorId: null, entityType: 'organization_user', details: { role: 'ADMIN' } });
    // Öteki şirket etkilenmedi.
    expect(await one(sql`select count(*)::int as n from organization_users where organization_id = ${other.org}`)).toEqual({ n: 1 });
  });

  it('silinen kullanıcının süresi dolmamış oturumu şirkete erişemez', async () => {
    const user = await fx.addMember('EMPLOYEE');
    await remove(user).expect(204);
    await fx.call('get', '/v1/warehouses', user).expect(403);
    // Yarıda kalmış bir silme yeniden denenebilir.
    await remove(user).expect(204);
  });

  it('başka üyesi olan şirketin tek yöneticisi silinemez (409); hiçbir şey değişmez', async () => {
    await fx.addMember('EMPLOYEE');
    const response = await remove(fx.admin).expect(409);
    expect(response.body).toMatchObject({ error: { code: 'LAST_ADMIN', details: { organizations: [{ id: fx.org }] } } });
    expect(await userExists(fx.admin)).toBe(true);
    expect(authAdmin.deleted).not.toContain(fx.admin);
  });

  it('pasif yönetici sayılmaz: geride aktif yönetici kalmıyorsa silinemez', async () => {
    const passive = await fx.addMember('ADMIN');
    await fx.db.execute(sql`update organization_users set is_active = false where organization_id = ${fx.org} and user_id = ${passive}`);
    await remove(fx.admin).expect(409);
    // Pasif üyenin kendisi silinebilir.
    await remove(passive).expect(204);
  });

  it('Supabase silemezse 502 döner, denetim kaydı da geri alınır', async () => {
    const user = await fx.addMember('EMPLOYEE');
    const membership = await one<{ id: string }>(sql`select id from organization_users where organization_id = ${fx.org} and user_id = ${user}`);
    authAdmin.fail = true;
    const response = await remove(user).expect(502);
    expect(response.body).toMatchObject({ error: { code: 'ACCOUNT_DELETION_FAILED' } });
    expect(await userExists(user)).toBe(true);
    expect(await one(sql`select count(*)::int as n from audit_logs where entity_id = ${membership.id}`)).toEqual({ n: 0 });
  });

  it('iki yönetici aynı anda silinirse biri silinir, diğeri reddedilir: şirket yöneticisiz kalmaz', async () => {
    const second = await other.addMember('ADMIN');
    await other.addMember('EMPLOYEE');
    authAdmin.delayMs = 500;

    const responses = await Promise.all([remove(other.admin, other), remove(second, other)]);

    expect(responses.map((response) => response.status).sort()).toEqual([204, 409]);
    const admins = await one<{ n: number }>(sql`
      select count(*)::int as n from organization_users where organization_id = ${other.org} and role = 'ADMIN' and is_active`);
    expect(admins.n).toBe(1);
  });

  it('şirketin tek üyesi silinebilir; şirket ve stok kayıtları kalır', async () => {
    const solo = await createStockFixture({ label: 'Hesap silme tek', overrides: [{ provide: AUTH_ADMIN, useValue: authAdmin }] });
    try {
      const product = await solo.addProduct('TEK-1');
      await solo.apply('STOCK_IN', [{ productId: product, warehouseId: solo.main, quantity: '5' }]);
      await remove(solo.admin, solo).expect(204);
      expect(
        await one(sql`select
          (select count(*)::int from organizations where id = ${solo.org}) as sirket,
          (select count(*)::int from organization_users where organization_id = ${solo.org}) as uye,
          (select count(*)::int from inventory_movements where organization_id = ${solo.org}) as hareket`),
      ).toEqual({ sirket: 1, uye: 0, hareket: 1 });
    } finally {
      await solo.close();
    }
  });
});
