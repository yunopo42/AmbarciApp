import type { PushData } from '@ambarci/shared';

/**
 * Push bildirimi gönderen dış servisin portu (mimari değişmez 9). Uygulamada Expo'nun push servisi
 * (adapters/expo-push.provider.ts); testlerde gönderilenleri kaydeden sahte sürüm. Bildirim servisi Expo'yu tanımaz.
 */
export interface PushMessage {
  /** Cihazın Expo token'ı. */
  to: string;
  title: string;
  body: string;
  data: PushData;
}

export interface PushSendResult {
  /** Artık geçerli olmayan token'lar (uygulama silinmiş, bildirim izni kaldırılmış): kayıttan silinir. */
  invalidTokens: string[];
}

export interface PushProvider {
  /**
   * Mesajları gönderir. Ağ ya da servis hatasında (hiçbir mesajın gittiği bilinmiyorsa) hata fırlatır; worker olayı
   * sonra yeniden dener. Tek bir cihazın hatası fırlatılmaz: diğer cihazlara gitmiş mesaj tekrar gönderilmesin.
   */
  send(messages: PushMessage[]): Promise<PushSendResult>;
}

export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');
