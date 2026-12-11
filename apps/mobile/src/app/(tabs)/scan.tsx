import { isZeroDecimal, randomUuid, scanActionDraftText, splitIntoUnit } from '@ambarci/api-client';
import type { ScanAction } from '@ambarci/api-client';
import { formatDecimal } from '@ambarci/shared';
import { CameraView } from 'expo-camera';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApi } from '@/api/api-provider';
import { BARCODE_TYPES, CameraPermissionPrompt, useBarcodeLookup, useCameraAccess } from '@/barcode/barcode-scanner';
import type { ScannedMatch, ScanState } from '@/barcode/barcode-scanner';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import type { IconName } from '@/components/icon';
import { OrganizationGate } from '@/components/organization-gate';
import { Button, StatusBadge, TextButton } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { colors, radius, spacing, touchTarget } from '@/theme';

const ACTIONS: readonly { action: ScanAction; label: string; icon: IconName }[] = [
  { action: 'IN', label: 'Giriş', icon: 'arrow-down-to-line' },
  { action: 'OUT', label: 'Çıkış', icon: 'arrow-up-from-line' },
  { action: 'COUNT', label: 'Sayım', icon: 'clipboard-list' },
];

/**
 * Tara sekmesi (yenileme maketi "Mobil — Barkod okut", #138). Kamera yalnızca sekme öndeyken açıktır; başka sekmeye ya
 * da ürün ekranına geçince kapanır, fener de söner. Okunan kod şirketin ürünlerinde aranır (#108). Bulununca ürünün
 * depolardaki stoğu ve Giriş/Çıkış/Sayım düğmeleri çıkar: düğme işlemi Asistan'ın mesaj kutusuna yazar, stok yalnızca
 * asistanın hazırladığı kart onaylanınca değişir.
 */
export default function ScanScreen(): JSX.Element {
  return <OrganizationGate>{() => <ScanTab />}</OrganizationGate>;
}

function ScanTab(): JSX.Element {
  const focused = useIsFocused();
  const access = useCameraAccess();
  const [torch, setTorch] = useState(false);
  // Sekmeden çıkınca fener söner; dönünce kapalı başlar (render sırasında "önceki değeri sakla" kalıbı).
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (!focused) {
      setTorch(false);
    }
  }

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <AppText variant="titleMd" tone="onPrimary" accessibilityRole="header" style={styles.flex}>
          Barkod okut
        </AppText>
        {access.granted ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Fener"
            accessibilityState={{ checked: torch }}
            onPress={() => setTorch((current) => !current)}
            style={[styles.torch, torch ? styles.torchOn : null]}
          >
            <Icon name={torch ? 'flashlight' : 'flashlight-off'} color={torch ? colors.text : colors.onPrimary} />
          </Pressable>
        ) : null}
      </SafeAreaView>
      {!focused ? null : access.granted ? (
        <Scanner torch={torch} />
      ) : (
        <CameraPermissionPrompt access={access} style={styles.permission} />
      )}
    </View>
  );
}

function Scanner({ torch }: { torch: boolean }): JSX.Element {
  const { state, handleScanned, rescan } = useBarcodeLookup();
  const [cameraError, setCameraError] = useState<string | null>(null);
  return (
    <>
      <View style={styles.camera}>
        {cameraError ? (
          <AppText tone="onPrimary" style={styles.cameraError} accessibilityRole="alert">
            {cameraError}
          </AppText>
        ) : (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
            onBarcodeScanned={state.kind === 'scanning' ? handleScanned : undefined}
            onMountError={() => setCameraError('Kamera açılamadı. Başka sekmeye geçip geri dön.')}
          />
        )}
        {state.kind === 'scanning' && !cameraError ? <Viewfinder /> : null}
      </View>
      {state.kind === 'scanning' ? null : (
        <View style={styles.sheet} accessibilityLiveRegion="polite">
          <ScrollView contentContainerStyle={styles.sheetContent} bounces={false}>
            <ResultSheet state={state} onRescan={rescan} />
          </ScrollView>
        </View>
      )}
    </>
  );
}

/** Kameranın üstündeki çerçeve (280 × 170, köşe çizgileri ve ortada tarama çizgisi) ve ipucu; dokunmayı engellemez. */
function Viewfinder(): JSX.Element {
  return (
    <View style={styles.viewfinder} pointerEvents="none">
      <View style={styles.frame}>
        <View style={[styles.corner, styles.cornerTopLeft]} />
        <View style={[styles.corner, styles.cornerTopRight]} />
        <View style={[styles.corner, styles.cornerBottomLeft]} />
        <View style={[styles.corner, styles.cornerBottomRight]} />
        <View style={styles.scanLine} />
      </View>
      <View style={styles.hint}>
        <AppText variant="bodyLgBold" tone="onPrimary">
          Barkodu çerçeveye getir
        </AppText>
        <AppText variant="bodyMd" tone="onPrimary">
          EAN-13, EAN-8 ve Code 128 okunur
        </AppText>
      </View>
    </View>
  );
}

function ResultSheet({ state, onRescan }: { state: Exclude<ScanState, { kind: 'scanning' }>; onRescan: () => void }): JSX.Element {
  switch (state.kind) {
    case 'searching':
      return (
        <View style={styles.searching}>
          <ActivityIndicator color={colors.primary} />
          <AppText tabular>{state.code} aranıyor…</AppText>
        </View>
      );
    case 'found':
      return <FoundProduct code={state.code} match={state.match} onRescan={onRescan} />;
    case 'not-found':
      return <MissingBarcode code={state.code} onRescan={onRescan} />;
    case 'error':
      return (
        <>
          <AppText tone="critical" accessibilityRole="alert">
            {state.message}
          </AppText>
          <Button label="Tekrar okut" onPress={onRescan} />
        </>
      );
  }
}

/**
 * Bulunan ürün: ad, SKU (birim barkoduysa çevrim), depolardaki stok ve işlem düğmeleri. İşlem düğmesi Asistan'ı açar ve
 * mesaj kutusuna "Giriş: Ürün (koli) " yazar; kullanıcı miktarı ekleyip gönderir. Pasif ürüne işlem önerilmez.
 */
function FoundProduct({ code, match, onRescan }: { code: string; match: ScannedMatch; onRescan: () => void }): JSX.Element {
  const router = useRouter();
  const { $api } = useApi();
  const { product } = match;
  const stock = $api.useQuery('get', '/v1/products/{productId}/stock', { params: { path: { productId: product.id } } });
  const unit = match.unit ? (product.units.find((candidate) => candidate.unit === match.unit) ?? null) : null;

  function start(action: ScanAction): void {
    router.navigate({ pathname: '/', params: { draft: scanActionDraftText(action, match), drafted: randomUuid() } });
  }

  return (
    <>
      <View style={styles.foundHeader}>
        <StatusBadge status="applied" label="BULUNDU" />
        <AppText variant="labelMd" tone="muted" tabular numberOfLines={1} style={styles.shrink}>
          {code} · {match.unit ? `${match.unit} barkodu` : 'ürün barkodu'}
        </AppText>
      </View>
      <View>
        <AppText variant="headlineSm">{product.name}</AppText>
        <AppText variant="bodyMd" tone="muted" tabular>
          {product.sku}
          {unit ? ` · 1 ${unit.unit} = ${formatDecimal(unit.factor)} ${product.baseUnit}` : ''}
        </AppText>
      </View>
      <View style={styles.stockBox}>
        {stock.isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : stock.isError ? (
          <AppText tone="critical">{errorMessage(stock.error)}</AppText>
        ) : stock.data.warehouses.length === 0 ? (
          <AppText tone="muted">Stoğunu görebileceğin bir depo yok.</AppText>
        ) : (
          stock.data.warehouses.map((line) => (
            <View key={line.warehouse.id} style={styles.stockLine}>
              <AppText variant="bodyMd" numberOfLines={1} style={styles.flex}>
                {line.warehouse.name}
              </AppText>
              <AppText variant="bodyLgBold" tone={line.belowMinimum ? 'critical' : 'text'} tabular>
                {formatDecimal(line.quantity)} {product.baseUnit}
              </AppText>
              {unit ? (
                <AppText variant="bodyMd" tone="muted" tabular>
                  · {unitBreakdown(line.quantity, unit, product.baseUnit)}
                </AppText>
              ) : null}
            </View>
          ))
        )}
      </View>
      {product.isActive ? (
        <>
          <View style={styles.actions}>
            {ACTIONS.map((item, index) => (
              <ActionButton key={item.action} label={item.label} icon={item.icon} primary={index === 0} onPress={() => start(item.action)} />
            ))}
          </View>
          <AppText variant="labelMd" tone="muted">
            {"İşlem Asistan'daki mesaj kutusuna yazılır; miktarı ekleyip gönder. Asistan kart hazırlar, onaylayınca stoğa işlenir."}
          </AppText>
        </>
      ) : (
        <AppText tone="critical">Bu ürün pasif; stok işlemi önerilemez. Yöneticin web panelinden yeniden etkinleştirebilir.</AppText>
      )}
      <View style={styles.links}>
        <TextButton
          label="Ürün kartını aç"
          onPress={() => router.push({ pathname: '/products/[productId]', params: { productId: product.id } })}
        />
        <TextButton label="Tekrar okut" onPress={onRescan} />
      </View>
    </>
  );
}

/** "30 koli" ya da "1 koli 14 adet": okutulan birimin karşılığı, float'sız bölme (splitIntoUnit). */
function unitBreakdown(quantity: string, unit: { unit: string; factor: string }, baseUnit: string): string {
  const parts = splitIntoUnit(quantity, unit.factor);
  if (!parts) {
    return '';
  }
  const rest = isZeroDecimal(parts.remainder) ? '' : ` ${formatDecimal(parts.remainder)} ${baseUnit}`;
  return `${parts.units} ${unit.unit}${rest}`;
}

function MissingBarcode({ code, onRescan }: { code: string; onRescan: () => void }): JSX.Element {
  const router = useRouter();
  return (
    <>
      <View style={styles.missingHeader}>
        <View style={styles.missingIcon}>
          <Icon name="circle-alert" color={colors.pending} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyLgBold" accessibilityRole="alert">
            Bu barkod kayıtlı değil
          </AppText>
          {code ? (
            <AppText variant="bodyMd" tone="muted" tabular>
              {code}
            </AppText>
          ) : null}
        </View>
      </View>
      <AppText tone="muted">
        Yönetici bu barkodu web panelinde bir ürüne ekleyebilir. O zamana kadar ürünü adıyla arayabilirsin.
      </AppText>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button label="Elle ara" variant="secondary" icon="search" onPress={() => router.navigate('/stock')} />
        </View>
        <View style={styles.flex}>
          <Button label="Tekrar okut" onPress={onRescan} />
        </View>
      </View>
    </>
  );
}

/** İşlem düğmesi: üçü yan yana sığsın diye Button'dan dar iç boşluklu, 52 px yükseklik (maket). */
function ActionButton({
  label,
  icon,
  primary,
  onPress,
}: {
  label: string;
  icon: IconName;
  primary: boolean;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Asistan'ı açar ve işlemi mesaj kutusuna yazar"
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        primary ? { backgroundColor: pressed ? colors.primaryAction : colors.primary } : styles.actionSecondary,
        pressed && !primary ? styles.actionSecondaryPressed : null,
      ]}
    >
      <Icon name={icon} size={18} color={primary ? colors.onPrimary : colors.primary} />
      <AppText variant="labelLg" tone={primary ? 'onPrimary' : 'primary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const CORNER = 28;
const CORNER_WIDTH = 4;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    // Kamera ekranı koyu zeminli (maket). Ayrı bir renk uydurulmadı: tema dosyasındaki en koyu renk, metin rengi.
    backgroundColor: colors.text,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
    minHeight: touchTarget,
  },
  torch: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchOn: {
    backgroundColor: colors.onPrimary,
  },
  permission: {
    backgroundColor: colors.canvas,
    padding: spacing.md,
  },
  camera: {
    flex: 1,
    overflow: 'hidden',
  },
  cameraError: {
    padding: spacing.md,
  },
  viewfinder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.md,
  },
  frame: {
    width: 280,
    height: 170,
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: colors.onPrimary,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: radius.md,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: radius.md,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: radius.md,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: radius.md,
  },
  scanLine: {
    height: 2,
    marginHorizontal: spacing.md,
    backgroundColor: colors.primaryBorder,
  },
  hint: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  sheet: {
    maxHeight: '70%',
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  sheetContent: {
    padding: spacing.md,
    gap: spacing.md,
  },
  searching: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
  },
  foundHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stockBox: {
    gap: spacing.sm,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  stockLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  actionSecondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  actionSecondaryPressed: {
    backgroundColor: colors.primarySoft,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  missingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  missingIcon: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.pendingSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shrink: {
    flexShrink: 1,
  },
  flex: {
    flex: 1,
  },
});
