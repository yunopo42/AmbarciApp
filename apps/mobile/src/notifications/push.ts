import { ApiRequestError, describeApiError } from '@ambarci/api-client';
import type { ApiClient } from '@ambarci/api-client';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Push bildirimleri (#106): izin, Android kanalı ve Expo token'ı. Bildirimi API'deki worker gönderir (kritik stok
// yöneticilere, onay hatırlatması öneriyi açana); telefon yalnızca token'ını API'ye kaydeder.

/** API'deki Expo adaptörünün gönderdiği kanal (apps/api/.../expo-push.provider.ts). */
const ANDROID_CHANNEL_ID = 'default';
/** Son kaydedilen token: çıkışta ve Hesap'taki anahtar kapatılınca API'den silmek için. */
const TOKEN_KEY = 'ambarci.pushToken';
/** Açıklama ekranı bir kez gösterilir; kullanıcı "Şimdi değil" derse yeniden sorulmaz, Hesap'taki anahtardan açabilir. */
const PROMPT_KEY = 'ambarci.pushPromptAnswered';
/** Kullanıcı Hesap'taki anahtarı kapattı (#148): açılışta token yeniden kaydedilmez. Aynı telefondaki başka hesabı etkilemez. */
const disabledKey = (userId: string): string => `ambarci.pushDisabled.${userId}`;

// Uygulama öndeyken gelen bildirim de üstte görünsün (varsayılanda gizlenir).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** askable: izin yok ama sistem penceresi hâlâ açılabilir; blocked: yalnızca telefonun ayarlarından açılır. */
export type PushPermission = 'granted' | 'askable' | 'blocked';

/**
 * Bildirim izninin durumu. Karar `status` değerine değil `canAskAgain`'e bakar: Android 13+ üzerinde izin hiç
 * sorulmamışken expo-notifications "undetermined" değil "denied" döner (bildirimler varsayılan olarak kapalıdır).
 */
export async function pushPermission(): Promise<PushPermission> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === 'granted') {
    return 'granted';
  }
  return canAskAgain ? 'askable' : 'blocked';
}

/** Android 13+ izin penceresi ancak bir kanal varsa çıkar; kanal izinden önce kurulur. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Bildirimler',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

/** Sistem izin penceresini açar; izin verilirse true. */
export async function requestPushPermission(): Promise<boolean> {
  await ensureChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Cihazın Expo token'ı (izin verilmiş olmalı). Expo hesabındaki proje kimliği app.json'daki eas.projectId'dir. */
export async function devicePushToken(): Promise<string> {
  await ensureChannel();
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const projectId = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : {});
  return data;
}

export async function storedPushToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
}

const tokenListeners = new Set<() => void>();

/** Kayıtlı token değişince çağrılır: Hesap'taki anahtar, açılışta arka planda biten kaydı da göstersin. */
export function onPushTokenChange(listener: () => void): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

export async function storePushToken(token: string | null): Promise<void> {
  await (token ? SecureStore.setItemAsync(TOKEN_KEY, token) : SecureStore.deleteItemAsync(TOKEN_KEY)).catch(() => undefined);
  for (const listener of tokenListeners) {
    listener();
  }
}

/** Bu telefonu aktif şirketteki üyelik için API'ye kaydeder (izin verilmiş olmalı). Olmazsa hata fırlatır. */
export async function registerPushToken(client: ApiClient): Promise<void> {
  const token = await devicePushToken();
  const { error } = await client.PUT('/v1/notifications/push-token', { body: { token } });
  if (error) {
    throw new ApiRequestError(describeApiError(error));
  }
  await storePushToken(token);
}

/** Telefonun kaydını API'de kullanıcının bütün şirketlerinden siler; cihazdaki bilgiyi çağıran temizler. */
export async function deletePushToken(client: ApiClient, token: string): Promise<void> {
  const { error } = await client.DELETE('/v1/notifications/push-token', { body: { token } });
  if (error) {
    throw new ApiRequestError(describeApiError(error));
  }
}

export async function pushDisabled(userId: string): Promise<boolean> {
  return (await SecureStore.getItemAsync(disabledKey(userId)).catch(() => null)) === 'yes';
}

export async function setPushDisabled(userId: string, disabled: boolean): Promise<void> {
  const key = disabledKey(userId);
  await (disabled ? SecureStore.setItemAsync(key, 'yes') : SecureStore.deleteItemAsync(key)).catch(() => undefined);
}

export async function pushPromptAnswered(): Promise<boolean> {
  return (await SecureStore.getItemAsync(PROMPT_KEY).catch(() => null)) === 'yes';
}

export async function markPushPromptAnswered(): Promise<void> {
  await SecureStore.setItemAsync(PROMPT_KEY, 'yes').catch(() => undefined);
}
