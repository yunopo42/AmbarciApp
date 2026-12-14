import Constants from 'expo-constants';
import type { JSX } from 'react';
import { Linking, Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { touchTarget } from '@/theme';

/** Web'deki gizlilik ve KVKK sayfası (#107). Adres app.config.js'ten gelir. */
export function privacyUrl(): string | null {
  const extra = Constants.expoConfig?.extra as { webUrl?: unknown } | undefined;
  return typeof extra?.webUrl === 'string' && extra.webUrl ? `${extra.webUrl.replace(/\/+$/, '')}/gizlilik` : null;
}

/** Gizlilik metnini telefonun tarayıcısında açar: giriş ve hesap silme ekranlarında (Hesap'ta liste satırı). */
export function PrivacyLink(): JSX.Element | null {
  const url = privacyUrl();
  if (!url) {
    return null;
  }
  return (
    <Pressable accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(url).catch(() => undefined)}>
      <AppText variant="labelMd" tone="primary">
        Gizlilik ve KVKK
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
