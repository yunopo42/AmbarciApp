import { Logger } from '@nestjs/common';
import { z } from 'zod';

import type { PushMessage, PushProvider, PushSendResult } from '../push-provider.js';

// Expo'nun push servisi (https://docs.expo.dev/push-notifications/sending-notifications/). Telefon token'ı Expo'dan
// alır; Expo bildirimi Android'de Firebase (FCM), iOS'ta APNs üzerinden iletir. Firebase anahtarı EAS'te durur
// (#103); API'de yalnızca isteğe bağlı Expo erişim anahtarı vardır. Yeni bağımlılık yok: istek fetch ile.
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo tek istekte en fazla 100 mesaj kabul eder. */
const BATCH_SIZE = 100;
const TIMEOUT_MS = 10_000;

const ticketSchema = z.union([
  z.object({ status: z.literal('ok'), id: z.string() }),
  z.object({
    status: z.literal('error'),
    message: z.string().optional(),
    details: z.object({ error: z.string().optional() }).loose().optional(),
  }),
]);
const responseSchema = z.object({
  data: z.array(ticketSchema).optional(),
  errors: z.array(z.object({ code: z.string().optional(), message: z.string().optional() }).loose()).optional(),
});

export class ExpoPushProvider implements PushProvider {
  private readonly logger = new Logger(ExpoPushProvider.name);

  constructor(
    private readonly accessToken: string | null,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(messages: PushMessage[]): Promise<PushSendResult> {
    const invalidTokens: string[] = [];
    const accepted: string[] = [];
    for (let start = 0; start < messages.length; start += BATCH_SIZE) {
      const batch = messages.slice(start, start + BATCH_SIZE);
      const tickets = await this.post(batch);
      tickets.forEach((ticket, index) => {
        if (ticket.status === 'ok') {
          accepted.push(ticket.id);
          return;
        }
        const code = ticket.details?.error ?? 'Bilinmeyen';
        const token = batch[index]?.to;
        if (code === 'DeviceNotRegistered' && token) {
          invalidTokens.push(token);
          return;
        }
        // Tek cihazın hatası olayı yeniden denetmez: aynı istekteki diğer cihazlara gitmiş bildirim tekrar gitmesin.
        this.logger.warn(`Expo bildirimi bir cihaza gönderilemedi: ${code}`);
      });
    }
    if (accepted.length > 0) {
      // "Kabul etti", "telefona ulaştı" demek değildir: Firebase'in sonucu bu biletin makbuzundadır. Bilet kimliği
      // kişisel veri ya da gizli değer değildir; gelmeyen bildirimin nedeni onunla sorulur (docs/bildirimler.md).
      this.logger.log(`Expo ${accepted.length} bildirimi kabul etti. Bilet: ${accepted.join(', ')}`);
    }
    return { invalidTokens };
  }

  private async post(batch: PushMessage[]): Promise<z.infer<typeof ticketSchema>[]> {
    const response = await this.fetchFn(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify(
        batch.map((message) => ({
          to: message.to,
          title: message.title,
          body: message.body,
          data: message.data,
          sound: 'default',
          priority: 'high',
          // Uygulamanın açılışta oluşturduğu Android kanalı (apps/mobile/src/notifications).
          channelId: 'default',
        })),
      ),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Expo push servisi ${response.status} döndü.`);
    }
    const parsed = responseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error('Expo push servisinin cevabı beklenen biçimde değil.');
    }
    if (parsed.data.errors?.length) {
      throw new Error(`Expo push isteği reddedildi: ${parsed.data.errors.map((error) => error.code ?? error.message).join(', ')}`);
    }
    const tickets = parsed.data.data ?? [];
    if (tickets.length !== batch.length) {
      throw new Error('Expo push servisi her mesaj için sonuç döndürmedi.');
    }
    return tickets;
  }
}
