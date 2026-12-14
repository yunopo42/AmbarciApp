import { useState } from 'react';
import type { JSX, Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { PressableProps, TextInputProps, ViewProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { colors, radius, shadows, spacing, touchTarget, typography } from '@/theme';

// Mobil ekranların ortak parçaları; değerler src/theme.ts'ten (docs/tasarim.md "Bileşen kuralları").

/** Kart: zemin card, kenarlık border, köşe 12, iç boşluk 16, gölge seviye 1. */
export function Card({ style, ...props }: ViewProps): JSX.Element {
  return <View style={[styles.card, style]} {...props} />;
}

/**
 * Durum rozeti: hap biçimi, dikey 4 / yatay 10, label-sm. Mobilde büyük harf metnin kendisinde yazılır ("KRİTİK"):
 * React Native'in textTransform'u Türkçe "i"yi "İ" yapmaz.
 */
export function StatusBadge({ status, label }: { status: 'critical' | 'applied'; label: string }): JSX.Element {
  const critical = status === 'critical';
  return (
    <View
      style={[
        styles.badge,
        critical
          ? { backgroundColor: colors.criticalSoft, borderColor: colors.criticalBorder }
          : { backgroundColor: colors.appliedSoft, borderColor: colors.appliedBorder },
      ]}
    >
      <AppText variant="labelSm" tone={critical ? 'critical' : 'applied'}>
        {label}
      </AppText>
    </View>
  );
}

/** Filtre çipi (depo seçimi): seçiliyken primary dolgu. Dokunma alanı 48. */
export function Chip({ label, selected, ...props }: PressableProps & { label: string; selected: boolean }): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.chipSelected : null,
        pressed && !selected ? { backgroundColor: colors.primarySoft } : null,
      ]}
      {...props}
    >
      <AppText variant="labelLg" tone={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Ana ve ikincil düğme: en az 48 yükseklik, yatay 20, köşe 8, label-lg (mobil panellerde tam genişlik). İsteğe bağlı
 * ikon yazının solunda, 18 px ve yazıyla aynı renkte. `danger`: geri alınamaz iş (hesap silme), kritik renkte dolu zemin.
 */
export function Button({
  label,
  variant = 'primary',
  icon,
  ...props
}: PressableProps & { label: string; variant?: 'primary' | 'secondary' | 'danger'; icon?: IconName }): JSX.Element {
  const secondary = variant === 'secondary';
  const fill = variant === 'danger' ? colors.critical : colors.primary;
  const pressedFill = variant === 'danger' ? colors.criticalFill : colors.primaryAction;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.buttonSecondary : { backgroundColor: pressed ? pressedFill : fill },
        pressed && secondary ? { backgroundColor: colors.primarySoft } : null,
        props.disabled ? { opacity: 0.5 } : null,
      ]}
      {...props}
    >
      {icon ? <Icon name={icon} size={18} color={secondary ? colors.primary : colors.onPrimary} /> : null}
      <AppText variant="labelLg" tone={secondary ? 'primary' : 'onPrimary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Yalnızca ikonlu yuvarlak düğme (başlık, mesaj kutusu): 48 × 48 dokunma alanı. Yazısı olmadığı için ekran okuyucu
 * adı `label` zorunlu. `primary`: dolu zemin (Gönder); `ghost`: zeminsiz, ikon text-muted.
 */
export function IconButton({
  icon,
  label,
  variant = 'ghost',
  ...props
}: PressableProps & { icon: IconName; label: string; variant?: 'primary' | 'ghost' }): JSX.Element {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        primary ? { backgroundColor: pressed ? colors.primaryAction : colors.primary } : null,
        pressed && !primary ? { backgroundColor: colors.primarySoft } : null,
        props.disabled ? { opacity: 0.5 } : null,
      ]}
      {...props}
    >
      <Icon name={icon} color={primary ? colors.onPrimary : colors.textMuted} />
    </Pressable>
  );
}

/**
 * Zeminsiz metin düğmesi (kartta "Geri al", "İptal et"): label-lg, en az 48 yükseklik. `critical` tonu geri dönüşü
 * olmayan ama stoğu değiştirmeyen işler için (öneriyi iptal).
 */
export function TextButton({
  label,
  icon,
  tone = 'primary',
  ...props
}: PressableProps & { label: string; icon?: IconName; tone?: 'primary' | 'critical' }): JSX.Element {
  const color = tone === 'critical' ? colors.critical : colors.primaryAction;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.textButton,
        pressed ? { backgroundColor: tone === 'critical' ? colors.criticalSoft : colors.primarySoft } : null,
        props.disabled ? { opacity: 0.5 } : null,
      ]}
      {...props}
    >
      {icon ? <Icon name={icon} size={18} color={color} /> : null}
      <AppText variant="labelLg" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Giriş alanı: en az 48, kenarlık 1,5 border-strong, köşe 8. Odakta kenarlık 2 px primary-action olur (tasarımdaki
 * odak halkasının mobil karşılığı).
 */
export function TextField({ style, onFocus, onBlur, ref, ...props }: TextInputProps & { ref?: Ref<TextInput> }): JSX.Element {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.textSubtle}
      style={[styles.input, focused ? styles.inputFocused : null, style]}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      {...props}
    />
  );
}

/** Ekran başlığındaki metin düğmesi ("Hesap", "Stok", "Sohbetler"): label-lg, primary, dokunma alanı 48. */
export function HeaderTextButton({ label, ...props }: PressableProps & { label: string }): JSX.Element {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} style={styles.headerButton} {...props}>
      <AppText variant="labelLg" tone="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Yükleniyor, hata ya da boş liste mesajı; hatada "Tekrar dene", boş durumda isteğe bağlı tek düğme (`action`). */
export function StateMessage({
  loading = false,
  message,
  onRetry,
  action,
}: {
  loading?: boolean;
  message: string;
  onRetry?: () => void;
  action?: { label: string; onPress: () => void };
}): JSX.Element {
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      <AppText tone="muted" style={styles.stateText}>
        {message}
      </AppText>
      {onRetry ? <Button label="Tekrar dene" variant="secondary" onPress={onRetry} /> : null}
      {action ? <Button label={action.label} variant="secondary" onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.level1,
  },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: 10,
  },
  chip: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  button: {
    minHeight: touchTarget,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  buttonSecondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  input: {
    minHeight: touchTarget,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    color: colors.text,
    ...typography.bodyLg,
  },
  inputFocused: {
    borderColor: colors.primaryAction,
    borderWidth: 2,
  },
  headerButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  state: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  stateText: {
    textAlign: 'center',
  },
});
