import type { JSX } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { colors, radius, spacing, touchTarget } from '@/theme';

export interface SheetOption {
  id: string;
  label: string;
  /** Sağda soluk yazı (rol, depo türü); yoksa boş. */
  detail?: string;
}

/**
 * Tek seçimli liste penceresi (şirket, depo): alttan açılır, başlık ve "Kapat", seçili satır `primary-soft` zemin ve
 * `primary` kenarlık. Seçilince pencere kapanır, sonra `onSelect` çağrılır.
 */
export function OptionSheet({
  visible,
  title,
  options,
  selectedId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: readonly SheetOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <AppText variant="headlineSm" style={styles.flex}>
            {title}
          </AppText>
          <Pressable accessibilityRole="button" hitSlop={8} style={styles.close} onPress={onClose}>
            <AppText variant="labelLg" tone="primary">
              Kapat
            </AppText>
          </Pressable>
        </View>
        <FlatList
          data={options}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  onClose();
                  if (!selected) {
                    onSelect(item.id);
                  }
                }}
                style={({ pressed }) => [styles.option, selected || pressed ? styles.optionSelected : null]}
              >
                <AppText variant="bodyLgBold" tone={selected ? 'primary' : 'text'} style={styles.flex}>
                  {item.label}
                </AppText>
                {item.detail ? <AppText tone="muted">{item.detail}</AppText> : null}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  close: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  list: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  option: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  flex: {
    flex: 1,
  },
});
