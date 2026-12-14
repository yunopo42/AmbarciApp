import { ROLE_LABELS } from '@ambarci/shared';
import type { JSX } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useOrganizations } from '@/api/organization-provider';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { OptionSheet } from '@/components/option-sheet';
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
 * Şirket seçimi: kullanıcının şirketleri ve her birindeki rolü. Seçilince aktif şirket değişir; bütün ekranlar o
 * şirketin verisiyle baştan kurulur (OrganizationProvider). Asistan başlığında ve Hesap'ta aynı pencere; `onSelected`
 * seçimden sonra çağrılır.
 */
export function OrganizationPicker({
  visible,
  onClose,
  onSelected,
}: {
  visible: boolean;
  onClose: () => void;
  onSelected?: () => void;
}): JSX.Element {
  const { organizations, active, selectOrganization } = useOrganizations();
  return (
    <OptionSheet
      visible={visible}
      title="Şirketler"
      options={organizations.map((organization) => ({
        id: organization.id,
        label: organization.name,
        detail: ROLE_LABELS[organization.role],
      }))}
      selectedId={active?.id ?? null}
      onSelect={(organizationId) => {
        selectOrganization(organizationId);
        onSelected?.();
      }}
      onClose={onClose}
    />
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
});
