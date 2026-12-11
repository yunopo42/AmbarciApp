import { Tabs } from 'expo-router';
import type { JSX } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { colors, fonts, typography } from '@/theme';

// Alt sekme çubuğu (#134, docs/tasarim.md "Sekme çubuğu (mobil)"). (tabs) bir rota grubu: adresler değişmez
// ("/", "/stock", "/scan", "/account"); bildirimden ve bağlantılardan açılış eskisi gibi çalışır. Ürün, irsaliye ve
// hesap silme ekranları kök yığında kalır, sekmelerin üstüne açılır. Yalnızca ekranı olan sekmeler gösterilir: Tara
// #138'de eklendi, İşlemler (10. adım) ekranı yazılınca eklenir. Tara'nın başlığı kendi koyu kamera ekranında.

const TAB_BAR_HEIGHT = 68;

export default function TabsLayout(): JSX.Element {
  const insets = useSafeAreaInsets();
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
      <Tabs.Screen name="account" options={tabOptions('Hesap', 'user')} />
    </Tabs>
  );
}

/**
 * Sekmenin ikonu ve yazısı. Sayfa başlığı ekranın kendisinde değişebilir (ör. Asistan'da şirket adı); sekme yazısı
 * ayrı verildiği için değişmez.
 */
function tabOptions(label: string, icon: IconName): {
  title: string;
  tabBarLabel: (props: { focused: boolean; color: ColorValue }) => JSX.Element;
  tabBarIcon: (props: { focused: boolean; color: ColorValue }) => JSX.Element;
  tabBarAccessibilityLabel: string;
} {
  return {
    title: label,
    tabBarAccessibilityLabel: label,
    tabBarLabel: ({ focused, color }) => (
      <Text style={[styles.label, { color, fontFamily: focused ? fonts.bold : fonts.semiBold }]}>{label}</Text>
    ),
    // Seçili sekmenin ikonu 56 × 28 px primary-soft hap içinde.
    tabBarIcon: ({ focused, color }) => (
      <View style={[styles.pill, focused && styles.pillActive]}>
        <Icon name={icon} color={color} />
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
});
