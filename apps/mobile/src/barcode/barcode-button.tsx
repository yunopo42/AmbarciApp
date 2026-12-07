import type { JSX } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PressableProps } from 'react-native';

import { colors, radius, touchTarget } from '@/theme';

// Çubukların genişliği (px); barkoda benzesin diye düzensiz. Simge kütüphanesi eklememek için çizgilerle çizilir.
const BARS = [2, 1, 3, 1, 1, 2, 1, 3, 2] as const;

/**
 * Sohbet kutusundaki barkod düğmesi (#108): 48 × 48 ikincil düğme, içinde çizgilerden barkod simgesi. Yanında
 * "Gönder" de durduğu için metinli bir düğme dar telefonda mesaj kutusunu çok daraltırdı (360 px genişlikte yazı
 * alanına ~120 px kalırdı). Ekran okuyucu "Barkod okut" der.
 */
export function BarcodeButton(props: PressableProps): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Barkod okut"
      style={({ pressed }) => [styles.button, pressed ? styles.pressed : null, props.disabled ? styles.disabled : null]}
      {...props}
    >
      <View style={styles.icon}>
        {BARS.map((width, index) => (
          <View key={index} style={[styles.bar, { width }]} />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  disabled: {
    opacity: 0.5,
  },
  icon: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: 20,
    gap: 1.5,
  },
  bar: {
    backgroundColor: colors.primary,
  },
});
