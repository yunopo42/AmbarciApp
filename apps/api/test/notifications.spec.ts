// Bildirimlerin veritabanı gerektirmeyen parçaları (#106): bildirim metinleri, Expo adaptörü (sahte fetch), ayarlar,
// pg-boss bağlantı ayarı ve tekrar beklemesi. Worker'ın ve eşik geçişinin gerçek veritabanıyla testi
// test-db/notifications.db.spec.ts'te.
import { pushDataSchema, registerPushTokenSchema } from '@ambarci/shared';
import { describe, expect, it } from 'vitest';

import { ExpoPushProvider } from '../src/modules/notifications/adapters/expo-push.provider.js';
import { pgBossConnection } from '../src/modules/notifications/adapters/pg-boss.queue.js';
import { criticalStockNotification, proposalReminderNotification } from '../src/modules/notifications/notification-messages.js';
import { readNotificationsConfig } from '../src/modules/notifications/notifications.config.js';
import { MAX_ATTEMPTS, retryDelaySeconds } from '../src/modules/notifications/outbox-worker.js';
import type { PushMessage } from '../src/modules/notifications/push-provider.js';

const ORG = '0b7f3a52-2f0c-4c43-9d4b-1c5f2a7e9d10';
const PRODUCT = '6f1e2d3c-4b5a-4968-8778-695a4b3c2d1e';
const OTHER = '7a2b3c4d-5e6f-4a1b-9c2d-3e4f5a6b7c8d';
const OPERATION = '8b3c4d5e-6f7a-4b2c-8d3e-4f5a6b7c8d9e';
const CONVERSATION = '9c4d5e6f-7a8b-4c3d-9e4f-5a6b7c8d9e0f';

const line = (productId: string, productName: string, warehouseName: string, after: string) => ({
  productId,
  productName,
  warehouseName,
  baseUnit: 'adet',
  minStock: '1200.000',
  after,
});

describe('Bildirim metinleri', () => {
  it('tek ürün: ürün, depo, kalan miktar ve eşik Türkçe yazımla; dokununca ürün açılır', () => {
    const content = criticalStockNotification(ORG, [line(PRODUCT, 'Kaçak akım rölesi', 'Merkez Depo', '1150.500')]);
    expect(content).toEqual({
      title: 'Kritik stok: Kaçak akım rölesi',
      body: 'Merkez Depo: 1.150,5 adet kaldı, eşik 1.200 adet.',
      data: { kind: 'critical-stock', organizationId: ORG, productId: PRODUCT },
    });
    expect(pushDataSchema.parse(content.data)).toEqual(content.data);
  });

  it('birden fazla ürün: ilk üçü adıyla, gerisi sayıyla; ürün kimliği yok (stok listesi açılır)', () => {
    const content = criticalStockNotification(ORG, [
      line(PRODUCT, 'A', 'Merkez Depo', '1'),
      line(OTHER, 'B', 'Ostim Depo', '1'),
      line(OPERATION, 'C', 'Merkez Depo', '1'),
      line(CONVERSATION, 'D', 'Merkez Depo', '1'),
    ]);
    expect(content.title).toBe('Kritik stok: 4 ürün');
    expect(content.body).toBe('A (Merkez Depo), B (Ostim Depo), C (Merkez Depo) ve 1 ürün daha kritik eşiğin altına düştü.');
    expect(content.data).toEqual({ kind: 'critical-stock', organizationId: ORG });
  });

  it('aynı ürün iki depoda eşiği geçerse ürün kimliği verilir', () => {
    const content = criticalStockNotification(ORG, [line(PRODUCT, 'A', 'Merkez Depo', '1'), line(PRODUCT, 'A', 'Ostim Depo', '1')]);
    expect(content.data).toEqual({ kind: 'critical-stock', organizationId: ORG, productId: PRODUCT });
  });

  it('hatırlatma: tür, bekleme süresi ve kalan dakika; dokununca önerinin sohbeti açılır', () => {
    const now = new Date('2026-12-01T10:10:00Z');
    const content = proposalReminderNotification({
      organizationId: ORG,
      operationId: OPERATION,
      type: 'STOCK_OUT',
      expiresAt: new Date('2026-12-01T10:30:00Z'),
      conversationId: CONVERSATION,
      now,
    });
    expect(content).toEqual({
      title: 'Onay bekleyen öneri',
      body: 'Çıkış önerin 10 dakikadır onay bekliyor. 20 dakika içinde onaylamazsan süresi dolacak.',
      data: { kind: 'proposal-reminder', organizationId: ORG, operationId: OPERATION, conversationId: CONVERSATION },
    });
    // Süre dolmak üzereyken de en az 1 dakika yazılır; sohbet bulunamazsa sohbet kimliği yok.
    const late = proposalReminderNotification({
      organizationId: ORG,
      operationId: OPERATION,
      type: 'REVERSAL',
      expiresAt: new Date('2026-12-01T10:10:20Z'),
      conversationId: null,
      now,
    });
    expect(late.body).toBe('Ters kayıt önerin 10 dakikadır onay bekliyor. 1 dakika içinde onaylamazsan süresi dolacak.');
    expect(late.data).toEqual({ kind: 'proposal-reminder', organizationId: ORG, operationId: OPERATION });
  });
});

describe('Token kaydı şeması', () => {
  it('yalnızca Expo token biçimi kabul edilir', () => {
    expect(registerPushTokenSchema.parse({ token: ' ExponentPushToken[abc123] ' })).toEqual({ token: 'ExponentPushToken[abc123]' });
    expect(registerPushTokenSchema.safeParse({ token: 'ExpoPushToken[abc]' }).success).toBe(true);
    for (const token of ['abc', 'ExponentPushToken[]', 'fcm:abc', `ExponentPushToken[${'a'.repeat(200)}]`]) {
      expect(registerPushTokenSchema.safeParse({ token }).success, token).toBe(false);
    }
    expect(registerPushTokenSchema.safeParse({ token: 'ExponentPushToken[a]', userId: 'x' }).success).toBe(false);
  });
});

interface Call {
  url: string;
  headers: Record<string, string>;
  body: { to: string; title: string; data: unknown; channelId: string }[];
}

/** Expo'nun push servisinin yerine: istekleri kaydeder, verilen cevabı döner. */
function fakeFetch(respond: (body: Call['body']) => { status?: number; json: unknown }): { fetchFn: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Call['body'];
    calls.push({ url, headers: init.headers as Record<string, string>, body });
    const { status = 200, json } = respond(body);
    return new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

const message = (to: string): PushMessage => ({
  to,
  title: 'Kritik stok: A',
  body: 'Merkez Depo: 1 adet kaldı, eşik 2 adet.',
  data: { kind: 'critical-stock', organizationId: ORG },
});

describe('Expo push adaptörü', () => {
  it('mesajları 100\'lük gruplarla gönderir; Android kanalı ve erişim anahtarı isteğe eklenir', async () => {
    const { fetchFn, calls } = fakeFetch((body) => ({ json: { data: body.map(() => ({ status: 'ok', id: 'x' })) } }));
    const provider = new ExpoPushProvider('gizli-anahtar', fetchFn);
    const tokens = Array.from({ length: 150 }, (_, index) => `ExponentPushToken[${index}]`);

    expect(await provider.send(tokens.map(message))).toEqual({ invalidTokens: [] });
    expect(calls.map((call) => call.body.length)).toEqual([100, 50]);
    expect(calls[0]?.url).toBe('https://exp.host/--/api/v2/push/send');
    expect(calls[0]?.headers.authorization).toBe('Bearer gizli-anahtar');
    expect(calls[0]?.body[0]).toMatchObject({ to: 'ExponentPushToken[0]', title: 'Kritik stok: A', channelId: 'default' });
  });

  it('"cihaz kayıtlı değil" diyen token silinmek üzere döner; başka bir cihaz hatası olayı yeniden denetmez', async () => {
    const { fetchFn } = fakeFetch(() => ({
      json: {
        data: [
          { status: 'ok', id: '1' },
          { status: 'error', message: 'yok', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'büyük', details: { error: 'MessageTooBig' } },
        ],
      },
    }));
    const provider = new ExpoPushProvider(null, fetchFn);
    const result = await provider.send(['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]'].map(message));
    expect(result).toEqual({ invalidTokens: ['ExponentPushToken[b]'] });
  });

  it('servis hatasında ve reddedilen istekte hata fırlatır (worker sonra yeniden dener)', async () => {
    const down = new ExpoPushProvider(null, fakeFetch(() => ({ status: 503, json: {} })).fetchFn);
    await expect(down.send([message('ExponentPushToken[a]')])).rejects.toThrow(/503/);

    const rejected = new ExpoPushProvider(null, fakeFetch(() => ({ json: { errors: [{ code: 'VALIDATION_ERROR' }] } })).fetchFn);
    await expect(rejected.send([message('ExponentPushToken[a]')])).rejects.toThrow(/VALIDATION_ERROR/);

    const partial = new ExpoPushProvider(null, fakeFetch(() => ({ json: { data: [] } })).fetchFn);
    await expect(partial.send([message('ExponentPushToken[a]')])).rejects.toThrow(/her mesaj/);
  });

  it('boş listede istek göndermez', async () => {
    const { fetchFn, calls } = fakeFetch(() => ({ json: { data: [] } }));
    expect(await new ExpoPushProvider(null, fetchFn).send([])).toEqual({ invalidTokens: [] });
    expect(calls).toHaveLength(0);
  });
});

describe('Bildirim ayarları', () => {
  it('worker testte varsayılan olarak kapalı, diğer ortamlarda açık; WORKER_ENABLED ile değişir', () => {
    expect(readNotificationsConfig({ NODE_ENV: 'test' })).toEqual({ workerEnabled: false, pollSeconds: 5, expoAccessToken: null });
    expect(readNotificationsConfig({ NODE_ENV: 'production' }).workerEnabled).toBe(true);
    expect(readNotificationsConfig({}).workerEnabled).toBe(true);
    expect(readNotificationsConfig({ NODE_ENV: 'test', WORKER_ENABLED: 'true' }).workerEnabled).toBe(true);
    expect(readNotificationsConfig({ WORKER_ENABLED: 'FALSE', OUTBOX_POLL_SECONDS: '30', EXPO_ACCESS_TOKEN: ' x ' })).toEqual({
      workerEnabled: false,
      pollSeconds: 30,
      expoAccessToken: 'x',
    });
  });

  it('geçersiz değer açılışta hata verir', () => {
    expect(() => readNotificationsConfig({ WORKER_ENABLED: 'evet' })).toThrow(/WORKER_ENABLED/);
    expect(() => readNotificationsConfig({ OUTBOX_POLL_SECONDS: '0' })).toThrow(/OUTBOX_POLL_SECONDS/);
  });
});

describe('pg-boss bağlantısı', () => {
  it('sslmode, pg sürücüsünün şifreli bağlantı ayarına çevrilir; yerel adres olduğu gibi kalır', () => {
    expect(pgBossConnection('postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require')).toEqual({
      connectionString: 'postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
      ssl: { rejectUnauthorized: false },
    });
    expect(pgBossConnection('postgresql://u:p@127.0.0.1:5432/ambarci')).toEqual({ connectionString: 'postgresql://u:p@127.0.0.1:5432/ambarci' });
  });
});

describe('Outbox tekrar beklemesi', () => {
  it('her hatada bekleme ikiye katlanır (1, 2, 4, 8 dakika); beşinci hatadan sonra olay bir daha alınmaz', () => {
    expect([0, 1, 2, 3].map(retryDelaySeconds)).toEqual([60, 120, 240, 480]);
    expect(MAX_ATTEMPTS).toBe(5);
  });
});
