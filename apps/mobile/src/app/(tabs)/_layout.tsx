import { pendingBadge } from '@ambarci/api-client';
import { Tabs } from 'expo-router';
import type { JSX } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { usePendingCount } from '@/operations/use-pending-operations';
import { colors, fonts, typography } from '@/theme';

// Alt sekme çubuğu (#134, docs/tasarim.md "Sekme çubuğu (mobil)"). (tabs) bir rota grubu: adresler değişmez
// ("/", "/stock", "/scan", "/operations", "/account"); bildirimden ve bağlantılardan açılış eskisi gibi çalışır. Ürün,
// tek işlem, irsaliye ve hesap silme ekranları kök yığında kalır, sekmelerin üstüne açılır. Tara'nın başlığı kendi koyu
// kamera ekranında. İşlemler'in (#140) üst sekmeleri başlığın hemen altında durur; aradaki gölge kapatılır.

const TAB_BAR_HEIGHT = 68;

export default function TabsLayout(): JSX.Element {
  const insets = useSafeAreaInsets();
  const pendingCount = usePendingCount();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { fontFamily: fonts.semiBold, fontSize: typography.titleMd.fontSize, color: colors.text },
        headerTintColor: colors.primary,
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        // Telefonun alt güvenli alanı (hareket çubuğu) yüksekliğe eklenir; sekmeler onun üstünde kalır.
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: 8 + insets.bottom,
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen name="index" options={tabOptions('Asistan', 'message-square')} />
      <Tabs.Screen name="stock" options={tabOptions('Stok', 'package')} />
      <Tabs.Screen name="scan" options={{ ...tabOptions('Tara', 'scan-barcode'), headerShown: false }} />
      <Tabs.Screen
        name="operations"
        options={{ ...tabOptions('İşlemler', 'clipboard-list', pendingCount), headerShadowVisible: false }}
      />
      <Tabs.Screen name="account" options={tabOptions('Hesap', 'user')} />
    </Tabs>
  );
}

/**
 * Sekmenin ikonu ve yazısı. Sayfa başlığı ekranın kendisinde değişebilir (ör. Asistan'da şirket adı); sekme yazısı
 * ayrı verildiği için değişmez. `pending`: onay bekleyen işlem sayısı; ikonun sağ üstünde kırmızı rozet.
 */
function tabOptions(
  label: string,
  icon: IconName,
  pending = 0,
): {
  title: string;
  tabBarLabel: (props: { focused: boolean; color: ColorValue }) => JSX.Element;
  tabBarIcon: (props: { focused: boolean; color: ColorValue }) => JSX.Element;
  tabBarAccessibilityLabel: string;
} {
  const badge = pendingBadge(pending);
  return {
    title: label,
    tabBarAccessibilityLabel: badge ? `${label}, ${pending} onay bekleyen işlem` : label,
    tabBarLabel: ({ focused, color }) => (
      <Text style={[styles.label, { color, fontFamily: focused ? fonts.bold : fonts.semiBold }]}>{label}</Text>
    ),
    // Seçili sekmenin ikonu 56 × 28 px primary-soft hap içinde.
    tabBarIcon: ({ focused, color }) => (
      <View style={[styles.pill, focused && styles.pillActive]}>
        <Icon name={icon} color={color} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
    ),
  };
}

const styles = StyleSheet.create({
  label: {
    fontSize: typography.labelSm.fontSize,
    lineHeight: typography.labelSm.lineHeight,
    marginTop: 4,
  },
  pill: {
    width: 56,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: colors.primarySoft,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.criticalFill,
  },
  badgeText: {
    fontFamily: fonts.bold,
    fontSize: typography.labelSm.fontSize,
    lineHeight: typography.labelSm.lineHeight,
    color: colors.onPrimary,
  },
});
