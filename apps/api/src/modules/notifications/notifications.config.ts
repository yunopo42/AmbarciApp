import { z } from 'zod';

/** Bildirimlerin ve worker'ın ayarları (#106). Değerler ortam değişkenlerinden; docs/yayin.md. */
export interface NotificationsConfig {
  /**
   * Outbox worker'ı ve pg-boss bu süreçte çalışsın mı. Render'da API ile aynı süreçte açıktır (Render Free tek
   * süreç). Testlerde kapalıdır: testler aynı Supabase veritabanını kullanır, açık bir worker başka şirketlerin
   * olaylarını işleyip gerçek bildirim gönderebilirdi. Testler worker'ı kendi şirketleriyle sınırlı olarak çağırır.
   */
  workerEnabled: boolean;
  /** Outbox kaç saniyede bir okunur. */
  pollSeconds: number;
  /** Expo hesabında "push security" açıksa erişim anahtarı; boşsa istek anahtarsız gider. */
  expoAccessToken: string | null;
}

export const NOTIFICATIONS_CONFIG = Symbol('NOTIFICATIONS_CONFIG');

const optionalText = z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), z.string().trim().optional());
const flag = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : undefined),
  z.enum(['true', 'false']).optional(),
);
const seconds = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : undefined),
  z.number().int().min(1).max(300).default(5),
);

const envSchema = z.object({
  WORKER_ENABLED: flag,
  OUTBOX_POLL_SECONDS: seconds,
  EXPO_ACCESS_TOKEN: optionalText,
  NODE_ENV: optionalText,
});

/** Ortam değişkenlerini okur; geçersiz değer açılışta hata verir. WORKER_ENABLED yoksa testte kapalı, diğerlerinde açık. */
export function readNotificationsConfig(env: NodeJS.ProcessEnv = process.env): NotificationsConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Bildirim ayarları geçersiz: ${fields}. .env.example dosyasındaki bildirim bölümüne bakın.`);
  }
  const { WORKER_ENABLED, OUTBOX_POLL_SECONDS, EXPO_ACCESS_TOKEN, NODE_ENV } = parsed.data;
  return {
    workerEnabled: WORKER_ENABLED === undefined ? NODE_ENV !== 'test' : WORKER_ENABLED === 'true',
    pollSeconds: OUTBOX_POLL_SECONDS,
    expoAccessToken: EXPO_ACCESS_TOKEN ?? null,
  };
}
