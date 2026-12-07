import { findBarcodeMatch, normalizeScannedBarcode } from '@ambarci/api-client';
import type { BarcodeMatch, components } from '@ambarci/api-client';
import { CameraView, PermissionStatus, useCameraPermissions } from 'expo-camera';
import type { BarcodeScanningResult, BarcodeType } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, AppState, Linking, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApi } from '@/api/api-provider';
import { AppText } from '@/components/app-text';
import { Button, StateMessage } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { colors, radius, spacing } from '@/theme';

export type ScannedProduct = components['schemas']['ProductDto'];
export type ScannedMatch = BarcodeMatch<ScannedProduct>;

// Ürün etiketlerinde ve kolilerde kullanılan türler (#108). Liste dar tutulur: kamera yalnızca bunları arar, QR gibi
// başka kodlar yanlışlıkla okunmaz.
const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'code128'];
/** Arama "içerir" biçiminde; tam eşleşen ilk sayfada olsun diye geniş tutulur (barkodlar şirket içinde tekil). */
const SEARCH_PAGE_SIZE = 20;

type ScanState =
  | { kind: 'scanning' }
  | { kind: 'searching'; code: string }
  | { kind: 'not-found'; code: string }
  | { kind: 'error'; message: string };

/**
 * Barkod okutma penceresi (#108). Kamera izni yoksa ister; kalıcı olarak reddedildiyse ayarlara yönlendirir. Okunan
 * kod şirketin ürünlerinde aranır (ürün ya da birim barkodu); tam eşleşme bulunursa onFound çağrılır, bulunmazsa
 * "kayıtlı değil" denir ve yeniden okutulabilir. Kamera yalnızca önizleme ve barkod için açılır, fotoğraf çekilmez;
 * sunucuya yalnızca okunan kod gider.
 */
export function BarcodeScanner({
  visible,
  hint,
  onFound,
  onClose,
}: {
  visible: boolean;
  /** Okununca ne olacağı (ör. "Ürünün stoğu açılır."). */
  hint: string;
  onFound: (match: ScannedMatch) => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <ScannerBody hint={hint} onFound={onFound} onClose={onClose} /> : null}
    </Modal>
  );
}

function ScannerBody({
  hint,
  onFound,
  onClose,
}: {
  hint: string;
  onFound: (match: ScannedMatch) => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <AppText variant="titleMd">Barkod okut</AppText>
        <AppText tone="muted">Barkodu kameraya tut; okununca kendiliğinden aranır. {hint}</AppText>
      </View>
      <View style={styles.body}>
        <CameraPermission>{() => <Scanner onFound={onFound} />}</CameraPermission>
      </View>
      <Button label="Kapat" variant="secondary" onPress={onClose} />
    </SafeAreaView>
  );
}

/**
 * Kamera izni. İlk açılışta sistem penceresi kendiliğinden gelir. Android'de izin bir kez reddedilince yeniden
 * sorulabilir (canAskAgain); ikinci retten sonra sistem sormaz, yalnızca ayarlardan açılır. Ayarlardan dönünce izin
 * yeniden okunur.
 */
function CameraPermission({ children }: { children: () => JSX.Element }): JSX.Element {
  const [permission, requestPermission, getPermission] = useCameraPermissions();

  useEffect(() => {
    if (permission?.status === PermissionStatus.UNDETERMINED) {
      void requestPermission();
    }
  }, [permission?.status, requestPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void getPermission();
      }
    });
    return () => subscription.remove();
  }, [getPermission]);

  if (!permission || permission.status === PermissionStatus.UNDETERMINED) {
    return <StateMessage loading message="Kamera izni bekleniyor…" />;
  }
  if (permission.granted) {
    return children();
  }
  if (permission.canAskAgain) {
    return (
      <View style={styles.permission}>
        <AppText variant="bodyLgBold">Barkod okutmak için kamera izni gerekiyor.</AppText>
        <AppText tone="muted">Ambarcı kamera görüntüsünü kaydetmez ve göndermez; sunucuya yalnızca okunan barkod gider.</AppText>
        <Button label="Kameraya izin ver" onPress={() => void requestPermission()} />
      </View>
    );
  }
  return (
    <View style={styles.permission}>
      <AppText variant="bodyLgBold">Kamera izni kapalı.</AppText>
      <AppText tone="muted">
        {
          "Barkod okutmak için telefonun ayarlarında Ambarcı'ya kamera izni ver (Uygulama bilgileri → İzinler → Kamera). İzni verip geri dönünce kamera açılır."
        }
      </AppText>
      <Button label="Ayarları aç" onPress={() => void Linking.openSettings()} />
    </View>
  );
}

function Scanner({ onFound }: { onFound: (match: ScannedMatch) => void }): JSX.Element {
  const { client } = useApi();
  const [state, setState] = useState<ScanState>({ kind: 'scanning' });
  const [cameraError, setCameraError] = useState<string | null>(null);
  // Kamera aynı barkodu art arda birkaç kez bildirir; durum güncellenene kadar gelen bildirimler bu bayrakla atlanır.
  const handling = useRef(false);
  // Pencere arama sürerken kapanırsa gelen cevap yok sayılır (kapanmış pencere başka ekran açmasın).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function lookup(raw: string): Promise<void> {
    const code = normalizeScannedBarcode(raw);
    if (!code) {
      setState({ kind: 'not-found', code: raw.trim() });
      return;
    }
    setState({ kind: 'searching', code });
    try {
      const { data, error } = await client.GET('/v1/products', {
        params: { query: { search: code, status: 'all', pageSize: SEARCH_PAGE_SIZE } },
      });
      if (!mounted.current) {
        return;
      }
      if (!data) {
        setState({ kind: 'error', message: errorMessage(error) });
        return;
      }
      const match = findBarcodeMatch(data.items, code);
      if (match) {
        onFound(match);
      } else {
        setState({ kind: 'not-found', code });
      }
    } catch (reason) {
      if (mounted.current) {
        setState({ kind: 'error', message: errorMessage(reason) });
      }
    }
  }

  function handleScanned(result: BarcodeScanningResult): void {
    if (handling.current) {
      return;
    }
    handling.current = true;
    void lookup(result.data);
  }

  function rescan(): void {
    handling.current = false;
    setState({ kind: 'scanning' });
  }

  if (cameraError) {
    return <StateMessage message={cameraError} />;
  }

  let status: JSX.Element;
  switch (state.kind) {
    case 'scanning':
      status = <AppText tone="muted">EAN-13, EAN-8 ve Code 128 barkodları okunur.</AppText>;
      break;
    case 'searching':
      status = (
        <View style={styles.searching}>
          <ActivityIndicator color={colors.primary} />
          <AppText tabular>{state.code} aranıyor…</AppText>
        </View>
      );
      break;
    case 'not-found':
      status = (
        <>
          <AppText variant="bodyLgBold" tone="critical" accessibilityRole="alert">
            Bu barkod kayıtlı değil.
          </AppText>
          <AppText tone="muted" tabular>
            {state.code ? `Okunan: ${state.code}. ` : ''}Yöneticin barkodu web panelindeki Ürünler ekranından ekleyebilir.
          </AppText>
          <Button label="Yeniden okut" onPress={rescan} />
        </>
      );
      break;
    case 'error':
      status = (
        <>
          <AppText tone="critical" accessibilityRole="alert">
            {state.message}
          </AppText>
          <Button label="Yeniden okut" onPress={rescan} />
        </>
      );
      break;
  }

  return (
    <View style={styles.scanner}>
      <View style={styles.cameraFrame}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={state.kind === 'scanning' ? handleScanned : undefined}
          onMountError={() => setCameraError('Kamera açılamadı. Pencereyi kapatıp yeniden dene.')}
        />
      </View>
      <View style={styles.status} accessibilityLiveRegion="polite">
        {status}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    padding: spacing.md,
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  body: {
    flex: 1,
  },
  permission: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
  scanner: {
    flex: 1,
    gap: spacing.md,
  },
  cameraFrame: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  camera: {
    flex: 1,
  },
  status: {
    gap: spacing.sm,
  },
  searching: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
