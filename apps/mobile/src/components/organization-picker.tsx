import { ROLE_LABELS } from '@ambarci/shared';
import type { JSX } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOrganizations } from '@/api/organization-provider';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { colors, radius, spacing, touchTarget } from '@/theme';

/**
 * Asistan başlığındaki şirket (yenileme maketi, #136): 36 px şirket ikonu, şirket adı ve kullanıcının o şirketteki
 * rolü. Birden fazla şirket varsa düğmedir ve şirket seçimini açar (ad yanında aşağı ok); tek şirkette yalnızca yazı.
 */
export function CompanyTitle({ onPress }: { onPress: () => void }): JSX.Element | null {
  const { organizations, active } = useOrganizations();
  if (!active) {
    return null;
  }
  const switchable = organizations.length > 1;
  const content = (
    <>
      <View style={styles.companyIcon}>
        <Icon name="building-2" size={20} color={colors.primary} />
      </View>
      <View style={styles.flexShrink}>
        <View style={styles.nameRow}>
          <AppText variant="bodyLgBold" numberOfLines={1} style={styles.flexShrink}>
            {active.name}
          </AppText>
          {switchable ? <Icon name="chevron-down" size={16} color={colors.textMuted} /> : null}
        </View>
        <AppText variant="bodyMd" tone="muted" numberOfLines={1}>
          {ROLE_LABELS[active.role]}
        </AppText>
      </View>
    </>
  );
  if (!switchable) {
    return (
      <View style={styles.company} accessible accessibilityRole="header">
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Şirket değiştir: ${active.name}, ${ROLE_LABELS[active.role]}`}
      onPress={onPress}
      style={({ pressed }) => [styles.company, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

/**
 * Şirket seçimi: alttan açılan pencere, kullanıcının şirketleri ve her birindeki rolü. Seçilince aktif şirket değişir;
 * bütün ekranlar o şirketin verisiyle baştan kurulur (OrganizationProvider). Hesap sekmesindeki seçimle aynı iş.
 */
export function OrganizationPicker({ visible, onClose }: { visible: boolean; onClose: () => void }): JSX.Element {
  const { organizations, active, selectOrganization } = useOrganizations();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <AppText variant="headlineSm" style={styles.flex}>
            Şirketler
          </AppText>
          <Pressable accessibilityRole="button" hitSlop={8} style={styles.close} onPress={onClose}>
            <AppText variant="labelLg" tone="primary">
              Kapat
            </AppText>
          </Pressable>
        </View>
        <FlatList
          data={organizations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const selected = item.id === active?.id;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  onClose();
                  if (!selected) {
                    selectOrganization(item.id);
                  }
                }}
                style={({ pressed }) => [styles.option, selected || pressed ? styles.optionSelected : null]}
              >
                <AppText variant="bodyLgBold" tone={selected ? 'primary' : 'text'} style={styles.flex}>
                  {item.name}
                </AppText>
                <AppText tone="muted">{ROLE_LABELS[item.role]}</AppText>
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  company: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm,
    borderRadius: radius.md,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  companyIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flexShrink: {
    flexShrink: 1,
  },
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
