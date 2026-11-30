import { isZeroQuantity, quantitySchema } from '@ambarci/shared';
import type { DocumentExtraction } from '@ambarci/shared';

// Modelin çıktısını işlem şemasının diline çevirir (#104). Kural: emin olunamayan değer boş kalır ve kalem
// "okunamadı" işaretlenir; hiçbir değer tahminle düzeltilmez (mimari değişmez 11). Sayılar metin olarak kalır,
// JS number'a çevrilmez (ADR-003).

/** İşlem kalemindeki birim alanının üst sınırı (operationItemInputSchema). Daha uzun birim okunamamış sayılır. */
const MAX_UNIT_LENGTH = 40;

export interface NormalizedItem {
  name: string | null;
  code: string | null;
  quantity: string | null;
  unit: string | null;
  unreadable: boolean;
}

export interface NormalizedDocument {
  isDeliveryNote: boolean;
  documentNumber: string | null;
  documentDate: string | null;
  supplierName: string | null;
  items: NormalizedItem[];
}

/** Boşlukları kırpar; boş metin null. */
export function cleanText(value: string | null): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed : null;
}

/**
 * Miktar, işlem şemasının biçiminde ("12.5", en fazla 3 ondalık) ve sıfırdan büyükse aynen; değilse null. Model
 * Türkçe yazımla ("1.250" ya da "12,5") yazdıysa çevrilmez: "1.250" bin iki yüz elli mi, bir virgül yirmi beş mi,
 * buradan bilinemez. Kullanıcı inceleme ekranında doldurur.
 */
export function normalizeQuantity(value: string | null): string | null {
  const text = cleanText(value);
  if (!text || !quantitySchema.safeParse(text).success || isZeroQuantity(text)) {
    return null;
  }
  return text;
}

/** YYYY-AA-GG biçiminde ve takvimde var olan bir tarih (31 Şubat değil); değilse null. */
export function normalizeDate(value: string | null): string | null {
  const text = cleanText(value);
  const match = text ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(text) : null;
  if (!text || !match) {
    return null;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? text : null;
}

function normalizeUnit(value: string | null): string | null {
  const text = cleanText(value);
  return text && text.length <= MAX_UNIT_LENGTH ? text : null;
}

/**
 * Model çıktısından inceleme ekranına giden belge. Kalem, model işaretlediyse ya da adı veya miktarı boşsa
 * okunamadı sayılır; birimin boş olması tek başına okunamadı demek değildir (işlem ana birimle açılabilir).
 * İrsaliye olmayan görüntüde kalem döndürülmez.
 */
export function normalizeExtraction(extraction: DocumentExtraction): NormalizedDocument {
  const items = extraction.is_delivery_note
    ? extraction.items.map((item): NormalizedItem => {
        const name = cleanText(item.name);
        const quantity = normalizeQuantity(item.quantity);
        return {
          name,
          code: cleanText(item.code),
          quantity,
          unit: normalizeUnit(item.unit),
          unreadable: item.unreadable || name === null || quantity === null,
        };
      })
    : [];
  return {
    isDeliveryNote: extraction.is_delivery_note,
    documentNumber: cleanText(extraction.document_number),
    documentDate: normalizeDate(extraction.document_date),
    supplierName: cleanText(extraction.supplier_name),
    items,
  };
}

// Unvan ekleri: cari kartında genellikle kısa ad durur ("ABC Elektrik"), irsaliyede tam unvan ("ABC Elektrik San. ve
// Tic. Ltd. Şti."). Ekler çıkarılınca ilk kelimelerle aranır.
const LEGAL_SUFFIXES = new Set([
  'san',
  'sanayi',
  've',
  'tic',
  'ticaret',
  'ltd',
  'limited',
  'şti',
  'şirketi',
  'a.ş',
  'aş',
  'paz',
  'pazarlama',
  'ith',
  'ihr',
  'inş',
  'ins',
]);

/**
 * Tedarikçi aramasının sorguları, uzundan kısaya: unvan eklerinden arındırılmış ilk iki kelime, sonra ilk kelime
 * (en az 3 harf). Cari araması adda geçen metni aradığı için tam unvan kısa adlı cariyi bulamaz.
 */
export function supplierQueries(name: string | null): string[] {
  const words = (cleanText(name) ?? '')
    .split(' ')
    .filter((word) => !LEGAL_SUFFIXES.has(word.toLocaleLowerCase('tr-TR').replace(/[.,]+$/u, '')));
  const queries = [words.slice(0, 2).join(' '), words[0] ?? ''].filter((query) => query.length >= 3);
  return [...new Set(queries)];
}
