import { useState } from 'react';
import type { JSX } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-provider';
import { AppText } from '@/components/app-text';
import { PrivacyLink, webPageUrl } from '@/components/privacy-link';
import { Button, Card, TextButton, TextField } from '@/components/ui';
import { colors, radius, spacing, touchTarget } from '@/theme';

// Giriş (yenileme, #154): web'deki giriş sayfasının telefon hâli. Üstte lacivert şeritte logo ve tek cümle, altında
// tek kart. Hesaplar web panelinden açılır ve şirkete davet koduyla katılınır (#18); bu yüzden mobilde kayıt ekranı
// yok, kart web'deki kayıt sayfasına yönlendirir.
export default function LoginScreen(): JSX.Element {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const registerUrl = webPageUrl('/register');

  async function handleSubmit(): Promise<void> {
    if (pending) {
      return;
    }
    setPending(true);
    setError(null);
    const message = await signIn(email, password);
    if (message) {
      setError(message);
      setPending(false);
    }
    // Başarılı girişte ana ekrana geçişi _layout.tsx'teki korumalı yığın yapar.
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.band, { paddingTop: insets.top + spacing.lg }]}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <AppText variant="headlineSm" tone="primary">
                A
              </AppText>
            </View>
            <AppText variant="headlineSm" tone="onPrimary">
              Ambarcı
            </AppText>
          </View>
          <AppText variant="bodyLg" style={styles.tagline}>
            Sahada konuşarak stok tut; stok yalnızca sen onaylayınca değişir.
          </AppText>
        </View>

        <View style={styles.body}>
          <Card style={styles.card}>
            <View style={styles.gapXs}>
              <AppText variant="headlineMd" accessibilityRole="header">
                Giriş yap
              </AppText>
              <AppText tone="muted">Web panelinde açtığın hesapla gir.</AppText>
            </View>

            <View style={styles.gapXs}>
              <AppText variant="bodyMdMedium" nativeID="login-email-label">
                E-posta
              </AppText>
              <TextField
                accessibilityLabel="E-posta"
                accessibilityLabelledBy="login-email-label"
                placeholder="ornek@sirket.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                editable={!pending}
              />
            </View>

            <View style={styles.gapXs}>
              <View style={styles.labelRow}>
                <AppText variant="bodyMdMedium" nativeID="login-password-label">
                  Şifre
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  hitSlop={12}
                  style={styles.toggle}
                  onPress={() => setShowPassword((value) => !value)}
                >
                  <AppText variant="labelMd" tone="primary">
                    {showPassword ? 'Gizle' : 'Göster'}
                  </AppText>
                </Pressable>
              </View>
              <TextField
                accessibilityLabel="Şifre"
                accessibilityLabelledBy="login-password-label"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                editable={!pending}
                onSubmitEditing={() => void handleSubmit()}
              />
            </View>

            {error ? (
              <AppText accessibilityRole="alert" variant="labelMd" tone="critical">
                {error}
              </AppText>
            ) : null}
            <Button label={pending ? 'Giriş yapılıyor…' : 'Giriş yap'} disabled={pending} onPress={() => void handleSubmit()} />
          </Card>

          <Card style={styles.card}>
            <View style={styles.gapXs}>
              <AppText variant="bodyLgBold">Hesabın yok mu?</AppText>
              <AppText tone="muted">
                Hesap web panelinden açılır. Şirketine katılmak için yöneticinden davet kodu al; kodu girişten sonra Hesap
                ekranında yazarsın.
              </AppText>
            </View>
            {registerUrl ? (
              <TextButton
                label="Web panelinde hesap aç"
                accessibilityRole="link"
                onPress={() => void Linking.openURL(registerUrl).catch(() => undefined)}
              />
            ) : null}
          </Card>

          <View style={{ paddingBottom: insets.bottom }}>
            <PrivacyLink />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scroll: {
    flexGrow: 1,
  },
  band: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.primary,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagline: {
    color: colors.primaryOnDark,
  },
  body: {
    gap: spacing.md,
    padding: spacing.md,
    // Kart, şeridin altına biraz biner (web'deki kart gibi zeminden ayrı durur).
    marginTop: -spacing.lg,
  },
  card: {
    gap: spacing.md,
  },
  gapXs: {
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggle: {
    minHeight: touchTarget / 2,
    justifyContent: 'center',
  },
});
