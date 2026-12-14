import { Children, Fragment } from 'react';
import type { JSX, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PressableProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { colors, radius, shadows, spacing } from '@/theme';

// Ayar listesi (#148, docs/tasarim.md "Ayar listesi (mobil)"): başlık, aynı kartta alt alta satırlar, altında not.

/** Başlıklı satır grubu. Satırların arasına `divider` çizgisi konur; boş (null/false) satırlar sayılmaz. */
export function SettingsSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | null;
  children: ReactNode;
}): JSX.Element {
  return (
    <View style={styles.section}>
      <AppText variant="labelMd" tone="muted" accessibilityRole="header" style={styles.outside}>
        {title}
      </AppText>
      <View style={styles.card}>
        {Children.toArray(children).map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {note ? (
        <AppText tone="muted" style={styles.outside}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Ayar satırı: en az 56 yükseklik, solda ad ve altında açıklama, sağda `trailing`. Dokunulabilir satırda `trailing`
 * verilmezse ok durur; `onPress` yoksa satır yalnızca bilgi gösterir.
 */
export function SettingsRow({
  label,
  detail,
  detailTone = 'muted',
  tone = 'text',
  trailing,
  onPress,
  ...props
}: Omit<PressableProps, 'children' | 'style' | 'onPress'> & {
  label: string;
  detail?: string | null;
  detailTone?: 'muted' | 'critical';
  tone?: 'text' | 'critical';
  trailing?: ReactNode;
  onPress?: () => void;
}): JSX.Element {
  const content = (
    <>
      <View style={styles.texts}>
        <AppText variant="bodyLg" tone={tone}>
          {label}
        </AppText>
        {detail ? <AppText tone={detailTone}>{detail}</AppText> : null}
      </View>
      {trailing ??
        (onPress ? (
          <Icon name="chevron-right" size={18} color={tone === 'critical' ? colors.critical : colors.textSubtle} />
        ) : null)}
    </>
  );
  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed ? { backgroundColor: tone === 'critical' ? colors.criticalSoft : colors.primarySoft } : null,
        props.disabled ? styles.disabled : null,
      ]}
      {...props}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  outside: {
    paddingHorizontal: spacing.xs,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    // Basılı satırın zemini kartın köşelerinden taşmasın.
    overflow: 'hidden',
    ...shadows.level1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  disabled: {
    opacity: 0.5,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
