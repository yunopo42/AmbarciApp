import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useAuth } from '@/auth/auth-provider';
import { errorMessage } from '@/lib/api';

import {
  deletePushToken,
  markPushPromptAnswered,
  onPushTokenChange,
  pushDisabled,
  pushPermission,
  registerPushToken,
  requestPushPermission,
  setPushDisabled,
  storedPushToken,
  storePushToken,
} from './push';

/** on: izin var ve bu telefon API'de kayıtlı; blocked: izin yalnızca telefonun ayarlarından açılabilir. */
type PushStatus = 'loading' | 'on' | 'off' | 'blocked';

export interface PushSetting {
  status: PushStatus;
  /** Süren istek: anahtarın gideceği yön. Sunucu uykudaysa bir dakikaya kadar sürebilir. */
  pending: 'on' | 'off' | null;
  error: string | null;
  toggle: () => Promise<void>;
}

async function readStatus(userId: string): Promise<PushStatus> {
  const permission = await pushPermission();
  if (permission !== 'granted') {
    return permission === 'blocked' ? 'blocked' : 'off';
  }
  return !(await pushDisabled(userId)) && (await storedPushToken()) !== null ? 'on' : 'off';
}

/**
 * Hesap'taki "Bu telefona bildirim gönder" anahtarı (#148). Anahtar bir tercih değil, gerçek durumu gösterir: izin
 * verilmiş ve telefon API'de kayıtlıysa açıktır. Kapatınca kayıt API'den silinir ve açılışta yeniden yapılmaz;
 * açınca gerekiyorsa izin istenir. İzin reddedildiyse telefonun ayarları açılır, dönünce kayıt tamamlanır.
 */
export function usePushSetting(): PushSetting {
  const { client } = useApi();
  const userId = useAuth().session?.user.id;
  const [status, setStatus] = useState<PushStatus>('loading');
  const [pending, setPending] = useState<'on' | 'off' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Android 12 ve altında izin penceresi yoktur: istek pencere açmadan reddedilir, yine de "sorulabilir" görünür.
  // Reddedilen istekten sonra kullanıcı ayarlara gönderilir ki düğme boşa basılmış olmasın.
  const denied = useRef(false);
  const waitingForSettings = useRef(false);

  const enable = useCallback(async (): Promise<void> => {
    if (!userId) {
      return;
    }
    setPending('on');
    try {
      await setPushDisabled(userId, false);
      await registerPushToken(client);
      setStatus('on');
    } catch (reason) {
      setError(`Bildirimler açılamadı. ${errorMessage(reason)}`);
    } finally {
      setPending(null);
    }
  }, [client, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;
    const refresh = async (): Promise<void> => {
      const next = await readStatus(userId);
      if (cancelled) {
        return;
      }
      if (waitingForSettings.current) {
        waitingForSettings.current = false;
        if (next !== 'blocked' && (await pushPermission()) === 'granted') {
          denied.current = false;
          await enable();
          return;
        }
      }
      setStatus(next === 'off' && denied.current ? 'blocked' : next);
    };
    void refresh();
    const stopListening = onPushTokenChange(() => void refresh());
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });
    return () => {
      cancelled = true;
      stopListening();
      appState.remove();
    };
  }, [userId, enable]);

  async function disable(currentUserId: string): Promise<void> {
    setPending('off');
    try {
      const token = await storedPushToken();
      if (token) {
        await deletePushToken(client, token);
      }
      await setPushDisabled(currentUserId, true);
      await storePushToken(null);
      setStatus('off');
    } catch (reason) {
      setError(`Bildirimler kapatılamadı. ${errorMessage(reason)}`);
    } finally {
      setPending(null);
    }
  }

  async function toggle(): Promise<void> {
    if (!userId || pending || status === 'loading') {
      return;
    }
    setError(null);
    if (status === 'on') {
      await disable(userId);
      return;
    }
    if (status === 'blocked') {
      waitingForSettings.current = true;
      await Linking.openSettings().catch(() => undefined);
      return;
    }
    await markPushPromptAnswered();
    if ((await pushPermission()) === 'granted' || (await requestPushPermission())) {
      await enable();
    } else {
      denied.current = true;
      setStatus('blocked');
    }
  }

  return { status, pending, error, toggle };
}
