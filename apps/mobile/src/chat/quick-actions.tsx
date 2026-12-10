import type { JSX } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import type { PressableProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { colors, radius, spacing, touchTarget } from '@/theme';

/** Çip 40 px görünür; üst ve alttaki 4 px'lik dokunma payıyla 48 px dokunma hedefi. */
const CHIP_HEIGHT = 40;
const CHIP_SLOP = (touchTarget - CHIP_HEIGHT) / 2;

/**
 * Mesaj kutusunun üstündeki öneri çipleri (yenileme maketi, #136). Makettekiler: hazır bir soru ve iki okutma
 * kısayolu. "Kritik stoklar" yerine "Son işlemler": asistanın kritik stok listesi aracı yok, son işlemleri okuyan
 * aracı var (docs/tasarim.md). Satır sağa kaydırılır.
 */
export function QuickActions({
  busy,
  listening,
  onAsk,
  onScanBarcode,
  onScanDocument,
}: {
  /** Önceki mesajın cevabı sürüyor: hazır soru gönderilemez. */
  busy: boolean;
  /** Dinlerken kamera açılmaz. */
  listening: boolean;
  onAsk: (text: string) => void;
  onScanBarcode: () => void;
  onScanDocument: () => void;
}): JSX.Element {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      <SuggestionChip
        label="Son işlemler"
        accessibilityHint="Asistana son işlemleri sorar"
        disabled={busy}
        onPress={() => onAsk('Son işlemleri göster.')}
      />
      <SuggestionChip
        label="Barkod okut"
        accessibilityHint="Kamerayla barkod okutur, ürünün adını mesaj kutusuna yazar"
        disabled={listening}
        onPress={onScanBarcode}
      />
      <SuggestionChip
        label="İrsaliye okut"
        accessibilityHint="İrsaliyenin fotoğrafını çekip kalemlerini okutacağın ekranı açar"
        disabled={listening}
        onPress={onScanDocument}
      />
    </ScrollView>
  );
}

/** Öneri çipi: 40 px görünür, dokunma payıyla 48 px. Düzenleme şeridi de kullanır. */
export function SuggestionChip({ label, ...props }: PressableProps & { label: string }): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={{ top: CHIP_SLOP, bottom: CHIP_SLOP }}
      style={({ pressed }) => [styles.chip, pressed ? styles.chipPressed : null, props.disabled ? styles.disabled : null]}
      {...props}
    >
      <AppText variant="labelMd">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    backgroundColor: colors.canvas,
  },
  row: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chip: {
    minHeight: CHIP_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  chipPressed: {
    backgroundColor: colors.primarySoft,
  },
  disabled: {
    opacity: 0.5,
  },
});
