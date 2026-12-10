import type { JSX } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { TextButton } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

import type { EditTarget } from './operation-card';
import { SuggestionChip } from './quick-actions';

/**
 * Kartta "Düzenle"ye basınca mesaj kutusunun üstünde (#136): hangi önerinin düzenlendiği, düzeltmenin sohbete yazıldığı
 * ve başlangıç çipleri. Düzeltme asistana mesajla gider; asistan aynı öneriyi yeni sürümle günceller (#74), stok yine
 * yalnızca kartın "Onayla"sıyla değişir. Çip mesaj göndermez, kutuya "Miktar:" gibi bir başlangıç yazar; yeni değeri
 * kullanıcı tamamlar. Öneri çiplerinin yerine gösterilir.
 */
export function EditBanner({
  target,
  onStart,
  onCancel,
}: {
  target: EditTarget;
  /** Kutuya yazılacak başlangıç ("Miktar:"). */
  onStart: (text: string) => void;
  onCancel: () => void;
}): JSX.Element {
  const fields = ['Miktar', 'Depo', ...(target.hasParty ? ['Cari'] : []), 'Not'];
  return (
    <View style={styles.container}>
      <View style={styles.banner} accessibilityLiveRegion="polite">
        <View style={styles.header}>
          <Icon name="pencil" size={18} color={colors.primary} />
          <AppText variant="labelLg" tone="primary" style={styles.flex} numberOfLines={1}>
            {`${target.title} düzenleniyor`}
          </AppText>
          <TextButton label="Vazgeç" accessibilityHint="Düzenlemeyi bırakır; öneri değişmez" onPress={onCancel} />
        </View>
        {target.summary ? (
          <AppText variant="bodyMdMedium" numberOfLines={1}>
            {target.summary}
          </AppText>
        ) : null}
        <AppText variant="bodyMd" tone="muted">
          Neyi değiştireceğini yaz ya da söyle, ör. &quot;3 koli olsun&quot;. Asistan aynı kartı günceller; stok yine sen
          onaylayınca değişir.
        </AppText>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {fields.map((field) => (
          <SuggestionChip
            key={field}
            label={`${field}…`}
            accessibilityLabel={`${field} değiştir`}
            accessibilityHint={`Kutuya "${field}:" yazar; yeni değeri sen tamamlarsın`}
            onPress={() => onStart(`${field}:`)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.canvas,
    paddingTop: spacing.sm,
  },
  banner: {
    marginHorizontal: spacing.md,
    paddingLeft: spacing.sm + spacing.xs,
    paddingRight: spacing.xs,
    paddingBottom: spacing.sm + spacing.xs,
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
