import type { JSX } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { colors, radius } from '@/theme';

/**
 * Süzgeç çipi (Stok, İşlemler): 40 px görünür, dokunma alanı 48 (Asistan'daki öneri çipleri gibi); seçiliyken primary
 * dolgu. Bir `radiogroup` içinde durur. `count` verilirse sayı adın yanında, ekran okuyucuda `countNoun` ile okunur.
 */
export function FilterChip({
  label,
  count = null,
  countNoun = '',
  selected,
  onPress,
}: {
  label: string;
  count?: number | null;
  countNoun?: string;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={count === null ? label : `${label}, ${count} ${countNoun}`.trim()}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected ? styles.chipSelected : pressed ? styles.pressed : null]}
    >
      <AppText variant="labelLg" tone={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
      {count === null ? null : (
        <AppText variant="labelLg" tone={selected ? 'onPrimary' : 'muted'} tabular>
          {count}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
});
