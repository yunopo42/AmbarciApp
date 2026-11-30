import { decimalToInput, inputToDecimal, isZeroQuantity, quantitySchema } from '@ambarci/shared';
import type { CreateDocumentOperationInput, DocumentProductCandidate, DocumentReadItem, DocumentReadResult } from '@ambarci/shared';

// İrsaliye inceleme ekranının ekrandan bağımsız mantığı (#104): ilk seçimler, kalem kuralları ve işlem isteği. Mobil
// ekran bunu çizer; web'de inceleme eklenirse (yol haritası) aynı kurallarla çalışır.
//
// Kural: sistem tahmin etmez, kullanıcı seçer. Ürün yalnızca belgedeki kod (stok kodu ya da barkod) tam eşleştiyse
// önceden seçilir; benzer adlı adaylar listelenir ama seçilmez. Ölçülmemiş bir benzerlik eşiğiyle ürün seçmek,
// kullanıcının kontrol etmeden onaylayacağı yanlış bir eşleşme demek olabilir.

export interface ReviewProduct {
  productId: string;
  sku: string;
  name: string;
  baseUnit: string;
  /** Ana birim ve tanımlı diğer birimler. */
  units: string[];
}

export interface ReviewLine {
  key: string;
  /** Belgeden okunan hâli (değişmez; ekranda "Belgede: …" diye gösterilir). */
  read: DocumentReadItem;
  /** Kullanıcı kalemi çıkarabilir (ör. belgede olup depoya gelmeyen mal). */
  included: boolean;
  product: ReviewProduct | null;
  /** Form alanındaki metin, Türkçe yazımla ("12,5"). */
  quantityInput: string;
  /** Seçilen birim (ürünün birimlerinden biri); ürün seçilmemişse boş. */
  unit: string | null;
}

export interface ReviewState {
  lines: ReviewLine[];
  partyId: string | null;
  warehouseId: string | null;
  note: string;
}

export interface ReviewProblems {
  /** Kalem anahtarına göre hata. */
  lines: Record<string, string>;
  /** Formun geneli: depo, kalem sayısı. */
  form: string[];
}

const sameText = (a: string, b: string): boolean => a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR');

export function reviewProduct(candidate: DocumentProductCandidate): ReviewProduct {
  return {
    productId: candidate.productId,
    sku: candidate.sku,
    name: candidate.name,
    baseUnit: candidate.baseUnit,
    units: candidate.units,
  };
}

/**
 * Belgedeki birim ürünün birimlerinden biriyse o (büyük-küçük harf farkı gözetilmez); değilse ana birim. "m" ile
 * "metre" eşlenmez: kısaltmanın hangi birim olduğu tahmin edilmez, ekranda belgedeki birim ayrıca görünür.
 */
export function matchUnit(product: ReviewProduct, readUnit: string | null): string {
  return (readUnit ? product.units.find((unit) => sameText(unit, readUnit)) : undefined) ?? product.baseUnit;
}

/** Okumadan inceleme ekranının ilk hâli. Depo, kullanıcının tek deposu varsa seçili gelir. */
export function initialReview(result: DocumentReadResult, permittedWarehouseIds: string[]): ReviewState {
  return {
    lines: result.items.map((item, index) => {
      const exact = item.candidates.find((candidate) => candidate.score >= 1);
      const product = exact ? reviewProduct(exact) : null;
      return {
        key: String(index),
        read: item,
        included: true,
        product,
        quantityInput: decimalToInput(item.quantity),
        unit: product ? matchUnit(product, item.unit) : null,
      };
    }),
    // Tedarikçi de seçilmez: adaylar, unvanın ilk kelimeleriyle yapılan bir aramanın sonucu.
    partyId: null,
    warehouseId: permittedWarehouseIds.length === 1 ? (permittedWarehouseIds[0] ?? null) : null,
    note: result.documentNumber ? `İrsaliye ${result.documentNumber}` : '',
  };
}

/** Kalemde ürün seçilince birim, belgedeki birime göre yeniden seçilir. */
export function withProduct(line: ReviewLine, product: ReviewProduct): ReviewLine {
  return { ...line, product, unit: matchUnit(product, line.read.unit) };
}

/** Form alanındaki miktar API biçiminde ve sıfırdan büyükse o; değilse null. */
export function quantityOf(input: string): string | null {
  const value = inputToDecimal(input);
  return quantitySchema.safeParse(value).success && !isZeroQuantity(value) ? value : null;
}

/** İşlem açılmadan önce düzeltilmesi gerekenler. Boşsa form gönderilebilir. */
export function reviewProblems(state: ReviewState): ReviewProblems {
  const lines: Record<string, string> = {};
  for (const line of state.lines) {
    if (!line.included) {
      continue;
    }
    if (!line.product) {
      lines[line.key] = 'Ürünü seç.';
    } else if (quantityOf(line.quantityInput) === null) {
      lines[line.key] = 'Miktarı gir (ör. 12,5).';
    }
  }
  const form: string[] = [];
  if (!state.warehouseId) {
    form.push('Malın girdiği depoyu seç.');
  }
  if (!state.lines.some((line) => line.included)) {
    form.push('En az bir kalem seçili olmalı.');
  } else if (state.lines.filter((line) => line.included).length > 100) {
    form.push('Bir işlemde en fazla 100 kalem olabilir; kalemlerin bir kısmını çıkar.');
  }
  return { lines, form };
}

export function hasProblems(problems: ReviewProblems): boolean {
  return problems.form.length > 0 || Object.keys(problems.lines).length > 0;
}

/**
 * POST /v1/documents/operations gövdesi. Yalnızca seçili kalemler; birim ana birimse gönderilmez. Çağıran önce
 * reviewProblems'ın boş olduğunu denetler; burada geçersiz kalem ve depo yoksa hata fırlatılır.
 */
export function toDocumentOperation(readId: string, state: ReviewState): CreateDocumentOperationInput {
  const warehouseId = state.warehouseId;
  if (!warehouseId) {
    throw new Error('Depo seçilmedi.');
  }
  const items = state.lines
    .filter((line) => line.included)
    .map((line) => {
      const quantity = quantityOf(line.quantityInput);
      if (!line.product || quantity === null) {
        throw new Error(`Kalem ${Number(line.key) + 1} eksik.`);
      }
      const unit = line.unit && !sameText(line.unit, line.product.baseUnit) ? line.unit : undefined;
      return { productId: line.product.productId, warehouseId, quantity, ...(unit ? { unit } : {}) };
    });
  const note = state.note.trim();
  return {
    readId,
    ...(state.partyId ? { partyId: state.partyId } : {}),
    ...(note ? { note } : {}),
    items,
  };
}
