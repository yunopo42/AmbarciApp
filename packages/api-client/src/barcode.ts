import { barcodeSchema } from '@ambarci/shared';

// Barkod okutmanın ekrandan bağımsız mantığı (#108). Telefon okuttuğu kodla ürün listesinde arar
// (GET /v1/products?search=…); arama "içerir" biçiminde olduğu için sonuçlardan tam eşleşen burada seçilir. Model
// barkodu görmez: sohbet kutusuna barkod değil, ürünün adı yazılır.

/** Aramadan dönen ürünün burada kullanılan alanları (ProductDto'nun bir parçası). */
export interface BarcodeProduct {
  name: string;
  barcode: string | null;
  units: readonly { unit: string; barcode: string | null }[];
}

export interface BarcodeMatch<T extends BarcodeProduct> {
  product: T;
  /** Kod bir birimin barkoduysa o birim (koli); ürünün kendi barkoduysa null. */
  unit: string | null;
}

/**
 * Okutulan kod katalogda olabilecek biçimde mi; değilse sunucuya sorulmadan "kayıtlı değil" denir. Kenarlardaki boşluk
 * atılmış kodu döner. Code 128 boşluk ve işaret de taşıyabilir; katalogdaki barkodlar taşıyamaz (barcodeSchema).
 */
export function normalizeScannedBarcode(raw: string): string | null {
  const parsed = barcodeSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Arama sonuçlarından kodla birebir eşleşen ürünü seçer. Ürün barkodu birim barkodundan önce gelir: ikisi ayrı
 * tekillik kısıtında olduğu için aynı kod bir üründe ürün, başka üründe birim barkodu olabilir.
 */
export function findBarcodeMatch<T extends BarcodeProduct>(products: readonly T[], code: string): BarcodeMatch<T> | null {
  const byProduct = products.find((product) => product.barcode === code);
  if (byProduct) {
    return { product: byProduct, unit: null };
  }
  for (const product of products) {
    const unit = product.units.find((candidate) => candidate.barcode === code);
    if (unit) {
      return { product, unit: unit.unit };
    }
  }
  return null;
}

/** Sohbet kutusuna yazılacak metin: ürünün adı, birim barkoduysa birimi de ("Otomatik sigorta C16 (koli)"). */
export function barcodeDraftText(match: BarcodeMatch<BarcodeProduct>): string {
  return match.unit ? `${match.product.name} (${match.unit})` : match.product.name;
}

/** Tara ekranındaki işlem düğmeleri (#138). */
export type ScanAction = 'IN' | 'OUT' | 'COUNT';

const SCAN_ACTION_LABELS: Record<ScanAction, string> = { IN: 'Giriş', OUT: 'Çıkış', COUNT: 'Sayım' };

/**
 * Tara ekranında seçilen işlemin sohbet kutusuna yazılacak başı: "Giriş: Otomatik sigorta C16 (koli)". Kullanıcı
 * miktarı ekleyip gönderir; asistan öneri kartını hazırlar. Stok yalnızca kart onaylanınca değişir.
 */
export function scanActionDraftText(action: ScanAction, match: BarcodeMatch<BarcodeProduct>): string {
  return `${SCAN_ACTION_LABELS[action]}: ${barcodeDraftText(match)}`;
}

/**
 * Metni kutudaki taslağın sonuna ekler; kullanıcı mesajı tamamlasın diye sona bir boşluk bırakır. Mesaj gönderilmez.
 * Sınır aşılacaksa taslak değişmez (null): kesik bir ürün adı yanlış ürünü buldurabilir.
 */
export function appendToDraft(draft: string, text: string, maxLength: number): string | null {
  const base = draft.trimEnd();
  const next = base ? `${base} ${text} ` : `${text} `;
  return next.length <= maxLength ? next : null;
}
