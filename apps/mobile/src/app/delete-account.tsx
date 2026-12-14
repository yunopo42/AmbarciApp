import { ACCOUNT_DELETION_CONFIRMATION, isAccountDeletionConfirmed } from '@ambarci/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { JSX } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useAuth } from '@/auth/auth-provider';
import { AppText } from '@/components/app-text';
import { PrivacyLink } from '@/components/privacy-link';
import { Button, Card, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { storePushToken } from '@/notifications/push';
import { spacing } from '@/theme';

/**
 * Hesap silme (#107, KVKK). Ne silinip ne kaldığını anlatır ve onay metnini yazdırır; yanlışlıkla dokunmakla hesap
 * silinmez. Sunucu da aynı metni ister. Silinince bu cihazdaki oturum kapanır ve giriş ekranına dönülür.
 */
export default function DeleteAccountScreen(): JSX.Element {
  const router = useRouter();
  const { client } = useApi();
  const { signOut } = useAuth();
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = isAccountDeletionConfirmed(text);

  async function handleDelete(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await client.DELETE('/v1/auth/me', { body: { confirmation: ACCOUNT_DELETION_CONFIRMATION } });
      if (result.error) {
        setError(errorMessage(result.error));
        setPending(false);
        return;
      }
    } catch (reason) {
      setError(errorMessage(reason));
      setPending(false);
      return;
    }
    // Sunucuda kayıt yok artık; cihazdaki oturum ve token bilgisi de kalmasın. Giriş ekranına geçişi _layout.tsx yapar.
    await storePushToken(null);
    await signOut();
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <AppText variant="headlineSm" accessibilityRole="header">
            Hesabın kalıcı olarak silinsin mi?
          </AppText>
          <View style={styles.gap}>
            <AppText variant="bodyLgBold">Silinir</AppText>
            <AppText tone="muted">
              Hesabın, şirket üyeliklerin ve depo yetkilerin, sohbetlerin ve mesajların, bildirim kaydın.
            </AppText>
          </View>
          <View style={styles.gap}>
            <AppText variant="bodyLgBold">Kalır, adının bağlantısı boşalır</AppText>
            <AppText tone="muted">
              Yaptığın stok işlemleri, denetim kayıtları ve asistanın kullanım kaydı. Şirketin stoğu bu kayıtlara dayanır.
            </AppText>
          </View>
          <AppText variant="labelLg" tone="critical">
            Bu işlem geri alınamaz.
          </AppText>
        </Card>
        <Card style={styles.card}>
          <AppText>
            Onaylamak için <AppText variant="bodyLgBold">{ACCOUNT_DELETION_CONFIRMATION}</AppText> yaz:
          </AppText>
          <TextField
            accessibilityLabel="Onay metni"
            value={text}
            onChangeText={setText}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!pending}
          />
          {error ? (
            <AppText accessibilityRole="alert" variant="labelMd" tone="critical">
              {error}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button label="Vazgeç" variant="secondary" disabled={pending} onPress={() => router.back()} />
            </View>
            <View style={styles.flex}>
              <Button
                label={pending ? 'Siliniyor…' : 'Hesabı sil'}
                variant="danger"
                disabled={!confirmed || pending}
                onPress={() => void handleDelete()}
              />
            </View>
          </View>
        </Card>
        <PrivacyLink />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  gap: {
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
