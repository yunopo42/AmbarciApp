import { z } from 'zod';

// Push bildirimleri (#106): cihaz token'ının kaydı ve bildirimin taşıdığı veri. Bildirimleri API'deki outbox worker'ı
// gönderir; stok kodu bildirim göndermez, yalnızca olay yazar (mimari değişmez 8).

/** Sohbetten açılan öneri bu kadar dakika onay beklerse açan kişiye bir kez hatırlatılır. */
export const PROPOSAL_REMINDER_MINUTES = 10;

/**
 * Expo'nun cihaza verdiği push token'ı: "ExponentPushToken[…]" (eski biçim "ExpoPushToken[…]"). Token gizli değildir
 * ama yalnızca sahibinin kaydına yazılır; başka biri bildirimi göremez, yalnızca o cihaza gönderebilir.
 */
export const expoPushTokenSchema = z
  .string()
  .trim()
  .max(200, 'Bildirim token\'ı en fazla 200 karakter olabilir.')
  .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'Geçerli bir Expo bildirim token\'ı değil.');

/** PUT /v1/notifications/push-token: bu cihazı aktif şirketteki üyelik için kaydeder. */
export const registerPushTokenSchema = z.strictObject({ token: expoPushTokenSchema });
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;

/** DELETE /v1/notifications/push-token: çıkışta bu cihazın kaydını kullanıcının bütün şirketlerinden siler. */
export const unregisterPushTokenSchema = registerPushTokenSchema;
export type UnregisterPushTokenInput = z.infer<typeof unregisterPushTokenSchema>;

/**
 * Bildirimin verisi: uygulama bildirime dokunulunca hangi ekranı açacağını buradan bilir. Kimlikler dışında içerik
 * taşımaz; ekran güncel bilgiyi API'den okur. organizationId, bildirim başka bir şirketten geldiyse uygulamanın o
 * şirkete geçmesi için.
 */
export const pushDataSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('critical-stock'),
    organizationId: z.uuid(),
    /** Tek ürün eşiğin altına düştüyse o ürün; birden fazlaysa yok (stok listesi açılır). */
    productId: z.uuid().optional(),
  }),
  z.object({
    kind: z.literal('proposal-reminder'),
    organizationId: z.uuid(),
    operationId: z.uuid(),
    /** Önerinin açıldığı sohbet; bulunamazsa yok (sohbet ekranı açılır). */
    conversationId: z.uuid().optional(),
  }),
]);
export type PushData = z.infer<typeof pushDataSchema>;
