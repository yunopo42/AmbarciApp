import { ROLE_LABELS } from '@ambarci/shared';
import type { OrganizationMembership } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { JSX } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useOrganizations } from '@/api/organization-provider';
import { useWarehouses } from '@/api/use-warehouses';
import { useAuth } from '@/auth/auth-provider';
import { AppText } from '@/components/app-text';
import { OrganizationPicker } from '@/components/organization-picker';
import { privacyUrl } from '@/components/privacy-link';
import { SettingsRow, SettingsSection } from '@/components/settings-list';
import { Button, Card } from '@/components/ui';
import { deletePushToken, storedPushToken, storePushToken } from '@/notifications/push';
import { usePushSetting } from '@/notifications/use-push-setting';
import { colors, radius, spacing } from '@/theme';

/** Çıkışta bildirim kaydının silinmesi en fazla bu kadar beklenir; uyuyan sunucunun uyanması bir dakika sürebilir. */
const UNREGISTER_WAIT_MS = 5_000;

/**
 * Hesap (yenileme maketi, #148): giriş yapan kullanıcı, aktif şirket ve yetkili depolar, bildirim anahtarı, gizlilik ve
 * çıkış. Aşağı çekince şirket bilgisi yenilenir: yönetici web'den depo yetkisi verince telefonda yeniden giriş gerekmez.
 */
export default function AccountScreen(): JSX.Element {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const { client } = useApi();
  const queryClient = useQueryClient();
  const { active, error: organizationError, reload } = useOrganizations();
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const email = session?.user.email ?? '—';
  const privacy = privacyUrl();

  let companyNote: string | null = null;
  if (active && organizationError) {
    companyNote = `Şirket bilgisi yenilenemedi. ${organizationError}`;
  } else if (active?.role === 'EMPLOYEE') {
    companyNote = 'Depo yetkilerini yöneticin verir. Yetki değişince ekranı aşağı çekip yenile.';
  }

  async function refresh(): Promise<void> {
    setRefreshing(true);
    await Promise.all([reload(), queryClient.invalidateQueries({ queryKey: ['get', '/v1/warehouses'] })]);
    setRefreshing(false);
  }

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    // Bu telefona artık bu hesabın bildirimi gelmesin (#106). Ağ yoksa kayıt kalır; aynı telefonda başka biri giriş
    // yapınca kayıt ona geçer. Sunucu uykudaysa istek gönderilmiş olur ama cevabı beklenmeden çıkılır.
    const token = await storedPushToken();
    if (token) {
      await Promise.race([
        deletePushToken(client, token).catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, UNREGISTER_WAIT_MS)),
      ]);
      await storePushToken(null);
    }
    await signOut();
    // Çıkıştan sonra giriş ekranına geçişi _layout.tsx'teki korumalı yığın yapar.
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <Card style={styles.profile}>
        <View style={styles.avatar} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <AppText variant="titleMd" tone="onPrimary">
            {email.charAt(0).toUpperCase()}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="labelMd" tone="muted">
            Giriş yapan
          </AppText>
          <AppText variant="bodyLgBold">{email}</AppText>
        </View>
      </Card>

      <SettingsSection title="Şirket" note={companyNote}>
        {active ? <CompanyRow organization={active} /> : <NoCompanyRow />}
        <SettingsRow label="Davet koduyla katıl" onPress={() => router.push('/join-organization')} />
      </SettingsSection>

      {active ? (
        <SettingsSection title="Bildirimler">
          <NotificationRow role={active.role} />
        </SettingsSection>
      ) : null}

      <SettingsSection title="Gizlilik">
        {privacy ? (
          <SettingsRow
            label="Gizlilik ve KVKK"
            detail="Tarayıcıda açılır."
            accessibilityRole="link"
            onPress={() => void Linking.openURL(privacy).catch(() => undefined)}
          />
        ) : null}
        <SettingsRow
          label="Hesabımı sil"
          tone="critical"
          disabled={signingOut}
          onPress={() => router.push('/delete-account')}
        />
      </SettingsSection>

      <Button
        label={signingOut ? 'Çıkış yapılıyor…' : 'Çıkış yap'}
        variant="secondary"
        disabled={signingOut}
        onPress={() => void handleSignOut()}
      />
    </ScrollView>
  );
}

/** Aktif şirket: ad, rol ve işlem yapılabilen depolar; birden fazla şirket varsa dokununca şirket seçimi açılır. */
function CompanyRow({ organization }: { organization: OrganizationMembership }): JSX.Element {
  const router = useRouter();
  const { organizations } = useOrganizations();
  const warehouses = useWarehouses();
  const [picking, setPicking] = useState(false);
  const switchable = organizations.length > 1;
  const role = ROLE_LABELS[organization.role];

  let detail = role;
  if (organization.role === 'ADMIN') {
    detail = `${role} · bütün depolar`;
  } else if (organization.warehouseIds.length === 0) {
    detail = `${role} · depo yetkisi yok`;
  } else if (warehouses.permitted.length > 0) {
    detail = `${role} · ${warehouses.permitted.map((warehouse) => warehouse.name).join(', ')}`;
  }

  return (
    <>
      <SettingsRow
        label={organization.name}
        detail={detail}
        accessibilityHint={switchable ? 'Şirket değiştirmek için dokun' : undefined}
        trailing={
          switchable ? (
            <AppText variant="labelLg" tone="primary">
              Değiştir
            </AppText>
          ) : null
        }
        onPress={switchable ? () => setPicking(true) : undefined}
      />
      <OrganizationPicker
        visible={picking}
        onClose={() => setPicking(false)}
        // Şirket değişince bütün ekranlar baştan kurulur; Asistan açılır ve başlığında yeni şirketin adı görünür.
        onSelected={() => router.navigate('/')}
      />
    </>
  );
}

/** Aktif şirket yokken: yükleniyor, yüklenemedi (dokununca yeniden dener) ya da üyelik yok. */
function NoCompanyRow(): JSX.Element {
  const { status, error, reload } = useOrganizations();
  if (status === 'error') {
    return (
      <SettingsRow
        label="Şirket bilgisi yüklenemedi"
        detail={error}
        trailing={
          <AppText variant="labelLg" tone="primary">
            Tekrar dene
          </AppText>
        }
        onPress={() => void reload()}
      />
    );
  }
  return status === 'loading' ? (
    <SettingsRow label="Şirketler yükleniyor…" detail="Sunucu uykudaysa ilk istek bir dakika sürebilir." />
  ) : (
    <SettingsRow label="Henüz bir şirkete üye değilsin" detail="Yöneticinden aldığın davet koduyla katıl." />
  );
}

/** Bildirim anahtarı: satırın tamamı dokunulabilir, sağdaki anahtar yalnızca durumu gösterir. */
function NotificationRow({ role }: { role: OrganizationMembership['role'] }): JSX.Element {
  const { status, pending, error, toggle } = usePushSetting();
  const checked = pending ? pending === 'on' : status === 'on';

  let detail =
    role === 'ADMIN'
      ? 'Kritik stok uyarısı ve sohbette onaylamadığın öneriler için hatırlatma.'
      : 'Sohbette onaylamadığın öneriler için hatırlatma.';
  if (pending) {
    detail = pending === 'on' ? 'Açılıyor…' : 'Kapatılıyor…';
  } else if (error) {
    detail = error;
  } else if (status === 'blocked') {
    detail = 'Bildirim izni kapalı. Telefonun ayarlarından açmak için dokun.';
  }

  return (
    <SettingsRow
      label="Bu telefona bildirim gönder"
      detail={detail}
      detailTone={error && !pending ? 'critical' : 'muted'}
      accessibilityRole="switch"
      accessibilityState={{ checked, busy: pending !== null }}
      onPress={() => void toggle()}
      trailing={
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Switch
            value={checked}
            disabled={status === 'loading' || pending !== null}
            trackColor={{ false: colors.borderStrong, true: colors.primaryAction }}
            thumbColor={colors.card}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
