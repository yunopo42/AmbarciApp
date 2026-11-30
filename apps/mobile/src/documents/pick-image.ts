import { MAX_DOCUMENT_IMAGE_BASE64_LENGTH } from '@ambarci/shared';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// İrsaliye fotoğrafı (#104): telefonun kendi kamerası ya da galeri (expo-image-picker), sonra cihazda küçültme
// (expo-image-manipulator; ADR-006). Sunucuda görüntü işlenmez (proje kuralı); görüntü sunucuda saklanmaz da.

/** Uzun kenarın üst sınırı (proje kuralı: ~2000 px). Claude daha büyük görüntüyü zaten küçültür. */
export const MAX_LONG_EDGE = 2000;
/** JPEG sıkıştırması; görüntü sınırı aşarsa bir kez daha sıkı denenir. Yazı okunaklı kalsın diye çok düşürülmez. */
const QUALITIES = [0.7, 0.5] as const;

export type ImageSource = 'camera' | 'library';

export interface PreparedImage {
  /** Önizleme için cihazdaki dosya. */
  uri: string;
  width: number;
  height: number;
  /** API'ye giden görüntü (JPEG, base64). */
  base64: string;
}

export type PickResult =
  | { kind: 'picked'; image: PreparedImage }
  | { kind: 'canceled' }
  | { kind: 'denied' }
  | { kind: 'too-large' };

/**
 * Kamerayı ya da galeriyi açar, seçilen görüntüyü küçültür. Kamera izin ister; galeri Android'in fotoğraf seçicisiyle
 * açılır ve izin istemez.
 */
export async function pickDocumentImage(source: ImageSource): Promise<PickResult> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, allowsEditing: false };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return { kind: 'denied' };
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) {
    return { kind: 'canceled' };
  }
  const image = await shrink(asset.uri, asset.width, asset.height);
  return image ? { kind: 'picked', image } : { kind: 'too-large' };
}

/** Uzun kenarı en fazla 2000 px'e indirir ve JPEG olarak kaydeder; base64 sınırı aşılırsa daha sıkı dener. */
async function shrink(uri: string, width: number, height: number): Promise<PreparedImage | null> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_LONG_EDGE) {
    context.resize(width >= height ? { width: MAX_LONG_EDGE } : { height: MAX_LONG_EDGE });
  }
  const rendered = await context.renderAsync();
  for (const compress of QUALITIES) {
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (saved.base64 && saved.base64.length <= MAX_DOCUMENT_IMAGE_BASE64_LENGTH) {
      return { uri: saved.uri, width: saved.width, height: saved.height, base64: saved.base64 };
    }
  }
  return null;
}
