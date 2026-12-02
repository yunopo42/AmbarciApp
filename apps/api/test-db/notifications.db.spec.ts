// Bildirimler ve outbox worker'ı (#106), gerçek veritabanıyla. Dış servisler sahte: PushProvider gönderilenleri,
// ReminderScheduler kurulan işleri kaydeder (pg-boss ve Expo'ya gidilmez). Worker yalnızca bu testin şirketinin
// olaylarını işler: aynı veritabanındaki başka şirketlerin olaylarına dokunulmaz.
import { randomUUID } from 'node:crypto';

import type { Operation, PushData } from '@ambarci/shared';
import { operationSchema } from '@ambarci/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { OutboxWorker } from '../src/modules/notifications/outbox-worker.js';
import type { ProcessResult } from '../src/modules/notifications/outbox-worker.js';
import { PUSH_PROVIDER } from '../src/modules/notifications/push-provider.js';
import type { PushMessage, PushProvider, PushSendResult } from '../src/modules/notifications/push-provider.js';
import { REMINDER_SCHEDULER } from '../src/modules/notifications/reminder-scheduler.js';
import type { ReminderJob, ReminderScheduler } from '../src/modules/notifications/reminder-scheduler.js';
import { OperationsService } from '../src/modules/operations/operations.service.js';
import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

class FakePush implements PushProvider {
  sent: PushMessage[] = [];
  /** Bu kadar sonraki gönderim servis hatası verir. */
  failNext = 0;
  /** Expo'nun "cihaz kayıtlı değil" diyeceği token'lar. */
  readonly unregistered = new Set<string>();

  async send(messages: PushMessage[]): Promise<PushSendResult> {
    if (this.failNext > 0) {
      this.failNext -= 1;
      throw new Error('Expo push servisi 503 döndü.');
    }
    this.sent.push(...messages);
    return { invalidTokens: messages.filter((message) => this.unregistered.has(message.to)).map((message) => message.to) };
  }
}

class FakeScheduler implements ReminderScheduler {
  jobs: { job: ReminderJob; runAt: Date }[] = [];

  async schedule(job: ReminderJob, runAt: Date): Promise<void> {
    this.jobs.push({ job, runAt });
  }
}

const ADMIN_TOKEN = 'ExponentPushToken[yonetici-1]';
const EMPLOYEE_TOKEN = 'ExponentPushToken[calisan-1]';

describe('Bildirimler ve outbox worker (gerçek veritabanı)', () => {
  const push = new FakePush();
  const scheduler = new FakeScheduler();
  let fx: StockFixture;
  let worker: OutboxWorker;
  let notifications: NotificationsService;
  let employee = '';
  // Başka bir şirket: yöneticisinin token'ı bu şirketin bildirimini almamalı.
  const otherOrg = randomUUID();
  const otherAdmin = randomUUID();
  const OTHER_TOKEN = 'ExponentPushToken[baska-sirket]';

  const drain = (): Promise<ProcessResult> => worker.processPending({ organizationId: fx.org, limit: 100 });

  const register = (token: string, userId?: string) =>
    fx.call('put', '/v1/notifications/push-token', userId).send({ token });

  /** Kritik eşiği 10 adet olan yeni ürün; verilen stokla açılır, olaylar işlenir ve gönderilenler sıfırlanır. */
  async function productWithStock(quantity: string): Promise<string> {
    const product = await fx.addProduct(`BLD-${randomUUID().slice(0, 8)}`);
    await fx.db.execute(sql`update products set min_stock = 10 where id = ${product}`);
    await fx.apply('STOCK_IN', [{ productId: product, warehouseId: fx.main, quantity }]);
    await drain();
    push.sent = [];
    return product;
  }

  const out = (productId: string, quantity: string) =>
    fx.apply('STOCK_OUT', [{ productId, warehouseId: fx.main, quantity }]);

  const kinds = (): { to: string; data: PushData }[] => push.sent.map(({ to, data }) => ({ to, data }));

  async function eventOf(operationId: string, type = 'operation.applied') {
    const [row] = await fx.db.execute<{ id: string; payload: unknown; processedAt: string | null; attempts: number; lastError: string | null; delayed: boolean }>(sql`
      select id, payload, processed_at as "processedAt", attempts, last_error as "lastError", available_at > now() as delayed
      from outbox_events where event_type = ${type} and payload->>'operationId' = ${operationId}`);
    return row;
  }

  beforeAll(async () => {
    fx = await createStockFixture({
      label: 'Bildirimler',
      overrides: [
        { provide: PUSH_PROVIDER, useValue: push },
        { provide: REMINDER_SCHEDULER, useValue: scheduler },
      ],
    });
    worker = fx.app.get(OutboxWorker, { strict: false });
    notifications = fx.app.get(NotificationsService, { strict: false });
    employee = await fx.addMember('EMPLOYEE');
    await register(ADMIN_TOKEN).expect(204);
    await register(EMPLOYEE_TOKEN, employee).expect(204);

    await fx.db.execute(sql`insert into auth.users (id, email) values (${otherAdmin}, ${`bildirim-${otherAdmin}@test.invalid`})`);
    await fx.db.execute(sql`insert into organizations (id, name) values (${otherOrg}, ${`Bildirimler B ${otherOrg.slice(0, 8)}`})`);
    await fx.db.execute(sql`insert into organization_users (organization_id, user_id, role) values (${otherOrg}, ${otherAdmin}, 'ADMIN')`);
    await fx.db.execute(sql`insert into push_tokens (organization_id, user_id, token) values (${otherOrg}, ${otherAdmin}, ${OTHER_TOKEN})`);
  });

  afterAll(async () => {
    await fx.db.execute(sql`delete from push_tokens where organization_id = ${otherOrg}`);
    await fx.db.execute(sql`delete from organization_users where organization_id = ${otherOrg}`);
    await fx.db.execute(sql`delete from organizations where id = ${otherOrg}`);
    await fx.db.execute(sql`delete from auth.users where id = ${otherAdmin}`);
    await fx.close();
  });

  beforeEach(() => {
    push.sent = [];
    push.failNext = 0;
    scheduler.jobs = [];
  });

  it('onay olayı depo-ürün başına önceki ve sonraki miktarı taşır', async () => {
    const product = await productWithStock('12');
    const { operation } = await out(product, '5');
    expect((await eventOf(operation.id))?.payload).toEqual({
      operationId: operation.id,
      type: 'STOCK_OUT',
      stock: [{ warehouseId: fx.main, productId: product, before: '12.000', after: '7.000' }],
    });
  });

  it('eşik geçilince (12 → 7, eşik 10) yalnızca bu şirketin yöneticisine bir bildirim; olay işlenmiş olur', async () => {
    const product = await productWithStock('12');
    const { operation } = await out(product, '5');

    expect(await drain()).toEqual({ processed: 1, failed: 0 });
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]).toMatchObject({
      to: ADMIN_TOKEN,
      title: expect.stringMatching(/^Kritik stok: Test ürünü BLD-/),
      body: 'Merkez: 7 adet kaldı, eşik 10 adet.',
      data: { kind: 'critical-stock', organizationId: fx.org, productId: product },
    });
    // Çalışan ve başka şirketin yöneticisi almaz.
    expect(push.sent.map((message) => message.to)).not.toContain(EMPLOYEE_TOKEN);
    expect(push.sent.map((message) => message.to)).not.toContain(OTHER_TOKEN);
    expect((await eventOf(operation.id))?.processedAt).not.toBeNull();
  });

  it('eşiğin altındayken biraz daha düşmesi, artış ve eşiğin üstünde kalan düşüş bildirim göndermez', async () => {
    const product = await productWithStock('12');
    await out(product, '5'); // 12 → 7: geçiş
    await drain();
    push.sent = [];

    await out(product, '1'); // 7 → 6: zaten altında
    await fx.apply('STOCK_IN', [{ productId: product, warehouseId: fx.main, quantity: '20' }]); // 6 → 26
    await out(product, '5'); // 26 → 21: üstünde
    await out(product, '11'); // 21 → 10: tam eşikte, altında değil
    expect(await drain()).toEqual({ processed: 4, failed: 0 });
    expect(push.sent).toEqual([]);
  });

  it('ters kayıt ve sayım da stoğu eşiğin altına indirirse bildirim gider', async () => {
    // İki ürün de baştan hazırlanır: productWithStock bekleyen olayları işleyip gönderilenleri sıfırlar.
    const reversed = await productWithStock('5');
    const counted = await productWithStock('12');
    const { operation: stockIn } = await fx.apply('STOCK_IN', [{ productId: reversed, warehouseId: fx.main, quantity: '15' }]); // 5 → 20
    await drain();
    expect(push.sent).toEqual([]);
    const reversal = operationSchema.parse((await fx.call('post', `/v1/operations/${stockIn.id}/reverse`).expect(201)).body);
    await fx.confirm(reversal).expect(200); // 20 → 5
    await fx.apply('COUNT', [{ productId: counted, warehouseId: fx.main, quantity: '8' }]); // sayım: 12 → 8

    expect(await drain()).toEqual({ processed: 2, failed: 0 });
    expect(kinds()).toEqual([
      { to: ADMIN_TOKEN, data: { kind: 'critical-stock', organizationId: fx.org, productId: reversed } },
      { to: ADMIN_TOKEN, data: { kind: 'critical-stock', organizationId: fx.org, productId: counted } },
    ]);
  });

  it('aynı olay iki kez bildirim göndermez: iki worker aynı anda ve sonra yeniden çalışsa da', async () => {
    const product = await productWithStock('12');
    await out(product, '5');

    const results = await Promise.all([drain(), drain()]);
    expect(results.reduce((total, result) => total + result.processed, 0)).toBe(1);
    await drain();
    expect(push.sent).toHaveLength(1);
  });

  it('pasif yönetici bildirim almaz; Expo\'nun "kayıtlı değil" dediği token silinir', async () => {
    const passive = await fx.addMember('ADMIN');
    await register('ExponentPushToken[pasif]', passive).expect(204);
    await fx.db.execute(sql`update organization_users set is_active = false where organization_id = ${fx.org} and user_id = ${passive}`);
    await register('ExponentPushToken[eski-telefon]').expect(204);
    push.unregistered.add('ExponentPushToken[eski-telefon]');

    const product = await productWithStock('12');
    await out(product, '5');
    await drain();

    expect(push.sent.map((message) => message.to).sort()).toEqual(['ExponentPushToken[eski-telefon]', ADMIN_TOKEN].sort());
    const tokens = await fx.db.execute<{ token: string }>(sql`select token from push_tokens where organization_id = ${fx.org} order by token`);
    expect(tokens.map((row) => row.token)).not.toContain('ExponentPushToken[eski-telefon]');
    expect(tokens.map((row) => row.token)).toContain(ADMIN_TOKEN);
    push.unregistered.clear();
  });

  it('gönderim hatasında olay işlenmemiş kalır, hata yazılır ve bekleme süresinden sonra bir kez gönderilir', async () => {
    const product = await productWithStock('12');
    const { operation } = await out(product, '5');
    push.failNext = 1;

    expect(await drain()).toEqual({ processed: 0, failed: 1 });
    expect(await eventOf(operation.id)).toMatchObject({ processedAt: null, attempts: 1, lastError: 'Expo push servisi 503 döndü.', delayed: true });
    // Beklemedeki olay hemen yeniden alınmaz.
    expect(await drain()).toEqual({ processed: 0, failed: 0 });
    expect(push.sent).toEqual([]);

    const event = await eventOf(operation.id);
    await fx.db.execute(sql`update outbox_events set available_at = now() where id = ${event?.id ?? ''}`);
    expect(await drain()).toEqual({ processed: 1, failed: 0 });
    expect(push.sent).toHaveLength(1);
    expect((await eventOf(operation.id))?.processedAt).not.toBeNull();
  });

  it('eski biçimdeki olay (önceki/sonraki miktar yok) bildirim göndermeden işlenir', async () => {
    const product = await productWithStock('5');
    const legacy = randomUUID();
    await fx.db.execute(sql`insert into outbox_events (organization_id, event_type, payload) values (${fx.org}, 'operation.applied',
      ${JSON.stringify({ operationId: legacy, type: 'STOCK_OUT', stock: [{ warehouseId: fx.main, productId: product }] })}::jsonb)`);

    expect(await drain()).toEqual({ processed: 1, failed: 0 });
    expect(push.sent).toEqual([]);
    expect((await eventOf(legacy))?.processedAt).not.toBeNull();
  });

  describe('onay hatırlatması', () => {
    let operations: OperationsService;

    /** Sohbette bir kullanıcı mesajı; öneri bu mesaja bağlanır. */
    async function chatMessage(): Promise<{ conversation: string; message: string }> {
      const conversation = randomUUID();
      const message = randomUUID();
      await fx.db.execute(sql`insert into conversations (id, organization_id, user_id) values (${conversation}, ${fx.org}, ${fx.admin})`);
      await fx.db.execute(sql`insert into messages (id, organization_id, conversation_id, user_id, position, role, content, client_message_id, status)
        values (${message}, ${fx.org}, ${conversation}, ${fx.admin}, 1, 'USER',
                ${JSON.stringify([{ type: 'text', text: 'Merkezden 2 adet çıkış yap' }])}::jsonb, ${randomUUID()}, 'IN_PROGRESS')`);
      return { conversation, message };
    }

    async function propose(productId: string): Promise<{ operation: Operation; conversation: string }> {
      const { conversation, message } = await chatMessage();
      const { operation } = await operations.proposeFromChat(
        fx.org,
        { kind: 'user', userId: fx.admin, role: 'ADMIN' },
        { type: 'STOCK_OUT', items: [{ productId, warehouseId: fx.main, quantity: '2' }] },
        message,
      );
      return { operation, conversation };
    }

    beforeAll(() => {
      operations = fx.app.get(OperationsService, { strict: false });
    });

    it('sohbet önerisi olayı 10. dakikaya bir hatırlatma kurar; öneri bekliyorsa açana sohbetiyle gider', async () => {
      const product = await productWithStock('50');
      const { operation, conversation } = await propose(product);
      const [event] = await fx.db.execute<{ createdAt: string }>(sql`
        select created_at as "createdAt" from outbox_events where event_type = 'operation.proposed' and payload->>'operationId' = ${operation.id}`);

      expect(await drain()).toEqual({ processed: 1, failed: 0 });
      expect(scheduler.jobs).toHaveLength(1);
      expect(scheduler.jobs[0]?.job).toEqual({ organizationId: fx.org, operationId: operation.id });
      expect((scheduler.jobs[0]?.runAt.getTime() ?? 0) - new Date(event?.createdAt ?? 0).getTime()).toBe(10 * 60_000);

      expect(await notifications.remind({ organizationId: fx.org, operationId: operation.id })).toEqual({ sent: 1 });
      expect(push.sent[0]).toMatchObject({
        to: ADMIN_TOKEN,
        title: 'Onay bekleyen öneri',
        data: { kind: 'proposal-reminder', organizationId: fx.org, operationId: operation.id, conversationId: conversation },
      });
    });

    it('onaylanmış, iptal edilmiş ya da süresi dolmuş öneri için hatırlatma gitmez', async () => {
      const product = await productWithStock('50');
      const confirmed = (await propose(product)).operation;
      await fx.confirm(confirmed).expect(200);
      const cancelled = (await propose(product)).operation;
      await fx.call('post', `/v1/operations/${cancelled.id}/cancel`).expect(200);
      const expired = (await propose(product)).operation;
      await fx.db.execute(sql`update operations set updated_at = now() - interval '31 minutes' where id = ${expired.id}`);

      for (const operation of [confirmed, cancelled, expired]) {
        expect(await notifications.remind({ organizationId: fx.org, operationId: operation.id }), operation.id).toEqual({ sent: 0 });
      }
      // Başka şirketin kimliğiyle de bulunmaz.
      expect(await notifications.remind({ organizationId: otherOrg, operationId: confirmed.id })).toEqual({ sent: 0 });
      expect(push.sent).toEqual([]);
    });

    it('ekrandan açılan işlem hatırlatma olayı yazmaz', async () => {
      const product = await productWithStock('50');
      const opened = await fx.open('STOCK_OUT', [{ productId: product, warehouseId: fx.main, quantity: '1' }]);
      expect(await eventOf(opened.id, 'operation.proposed')).toBeUndefined();
    });
  });

  describe('token uçları', () => {
    it('geçersiz token reddedilir; aynı cihazda başka kullanıcı giriş yaparsa kayıt ona geçer; çıkışta silinir', async () => {
      await register('telefonum').expect(400);

      const shared = 'ExponentPushToken[ortak-telefon]';
      await register(shared).expect(204);
      await register(shared, employee).expect(204);
      const owners = await fx.db.execute<{ userId: string }>(sql`
        select user_id as "userId" from push_tokens where organization_id = ${fx.org} and token = ${shared}`);
      expect(owners).toEqual([{ userId: employee }]);

      // Başkasının cihazını silemez (bir şey olmaz), kendisininkini siler.
      await fx.call('delete', '/v1/notifications/push-token').send({ token: shared }).expect(204);
      expect(await fx.db.execute(sql`select 1 from push_tokens where token = ${shared}`)).toHaveLength(1);
      await fx.call('delete', '/v1/notifications/push-token', employee).send({ token: shared }).expect(204);
      expect(await fx.db.execute(sql`select 1 from push_tokens where token = ${shared}`)).toHaveLength(0);
    });
  });
});
