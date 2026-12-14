import { pushDataSchema } from '@ambarci/shared';
import type { PushData } from '@ambarci/shared';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useOrganizations } from '@/api/organization-provider';
import { useAuth } from '@/auth/auth-provider';
import { AppText } from '@/components/app-text';
import { Button, Card } from '@/components/ui';
import { colors, spacing } from '@/theme';

import {
  markPushPromptAnswered,
  pushDisabled,
  pushPermission,
  pushPromptAnswered,
  registerPushToken,
  requestPushPermission,
} from './push';

/**
 * Bildirime dokunulunca açılacak ekran, şirket değiştiyse yeni şirketin ekranları kurulana kadar bekler. Şirket
 * değişince bu bileşen de baştan kurulur (OrganizationApiProvider, key = şirket); bekleyen hedef bileşen durumunda
 * değil burada tutulur ki kaybolmasın.
 */
let pending: { target: PushData; id: string } | null = null;

/**
 * Girişten sonra bildirim kaydı ve bildirime dokunma (#106). Aktif şirket için:
 * - izin verilmişse token'ı API'ye kaydeder (her açılışta ve şirket değişince: token değişebilir);
 * - izin hiç sorulmamışsa önce ne için istendiğini anlatan bir pencere gösterir, sonra sistem iznini ister;
 * - izin verilmezse ya da kullanıcı Hesap'taki anahtarı kapattıysa (#148) hiçbir şey yapmaz: uygulama bildirimsiz aynı
 *   şekilde çalışır.
 */
export function PushRegistration(): JSX.Element | null {
  const { client } = useApi();
  const userId = useAuth().session?.user.id;
  const { active, organizations, selectOrganization } = useOrganizations();
  const router = useRouter();
  const [explaining, setExplaining] = useState(false);
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  const register = useCallback(async (): Promise<void> => {
    try {
      await registerPushToken(client);
    } catch (error) {
      // Emülatör, ağ ya da Expo hatası: bildirim gelmez, uygulama çalışmaya devam eder; bir sonraki açılışta denenir.
      // Kullanıcıya gösterilmez ama geliştirirken Metro'da görünsün (token yazılmaz).
      console.warn(`Bildirim kaydı yapılamadı: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [client]);

  useEffect(() => {
    if (!active || !userId) {
      return;
    }
    let cancelled = false;
    void (async () => {
      if (await pushDisabled(userId)) {
        return;
      }
      const permission = await pushPermission();
      if (cancelled) {
        return;
      }
      if (permission === 'granted') {
        await register();
      } else if (permission === 'askable' && !(await pushPromptAnswered()) && !cancelled) {
        setExplaining(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active, register, userId]);

  const open = useCallback(
    (target: PushData, id: string): void => {
      if (target.kind === 'critical-stock') {
        router.navigate(target.productId ? `/products/${target.productId}` : '/stock');
      } else {
        // `opened`: aynı sohbetin ikinci hatırlatmasına dokununca da parametre değişsin, sohbet yeniden açılsın.
        router.navigate(
          target.conversationId ? { pathname: '/', params: { conversationId: target.conversationId, opened: id } } : '/',
        );
      }
    },
    [router],
  );

  // Bildirime dokunuldu. Uygulama kapalıyken dokunulduysa açılışta şirket henüz yüklenmemiştir: dokunma işlenmeden
  // beklenir (kütüphane son dokunmayı saklar), şirket gelince bu bileşen yeniden kurulur ve burada işlenir. Beklemeden
  // işlenirse hedef "başka şirket" sanılıp kaybolurdu.
  useEffect(() => {
    if (!active || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return;
    }
    const id = response.notification.request.identifier;
    if (handled.current === id) {
      return;
    }
    handled.current = id;
    void Notifications.clearLastNotificationResponseAsync();
    const parsed = pushDataSchema.safeParse(response.notification.request.content.data);
    if (!parsed.success) {
      return;
    }
    const target = parsed.data;
    if (target.organizationId !== active.id) {
      // Bildirim başka bir şirketten: kullanıcı hâlâ üyeyse o şirkete geçilir, ekran şirket kurulunca açılır.
      if (organizations.some((organization) => organization.id === target.organizationId)) {
        pending = { target, id };
        selectOrganization(target.organizationId);
      }
      return;
    }
    open(target, id);
  }, [response, active, organizations, selectOrganization, open]);

  // Şirket değişip ekranlar yeniden kurulduysa bekleyen hedef açılır.
  useEffect(() => {
    if (pending && pending.target.organizationId === active?.id) {
      const { target, id } = pending;
      pending = null;
      open(target, id);
    }
  }, [active, open]);

  async function answer(allow: boolean): Promise<void> {
    setExplaining(false);
    await markPushPromptAnswered();
    if (allow && (await requestPushPermission())) {
      await register();
    }
  }

  return (
    <Modal visible={explaining} transparent animationType="fade" onRequestClose={() => void answer(false)}>
      <View style={styles.backdrop}>
        <Card style={styles.card}>
          <AppText variant="titleMd">Bildirimlere izin ver</AppText>
          <AppText tone="muted">
            Ambarcı iki durumda bildirim gönderir: bir ürün kritik stok eşiğinin altına düştüğünde (yöneticilere) ve
            sohbette açtığın öneri 10 dakikadır onay beklediğinde. İzin vermezsen uygulama aynı şekilde çalışır; sonradan
            Hesap sekmesinden açabilirsin.
          </AppText>
          <Button label="İzin ver" onPress={() => void answer(true)} />
          <Button label="Şimdi değil" variant="secondary" onPress={() => void answer(false)} />
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.md,
    backgroundColor: colors.overlay,
  },
  card: {
    gap: spacing.md,
  },
});
