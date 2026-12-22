// Belge okuma kıyasının (#112) puanlaması. Puanlanan, modelin ham çıktısı değil uygulamanın kullanıcıya gösterdiği
// haldir (normalizeExtraction): "1.250" yazılmış bir miktar uygulamada boş gelir, burada da boş sayılır.
//
// Alanların sonucu ikiye değil dörde ayrılır, çünkü hataların bedeli aynı değil: boş bırakılan alanı kullanıcı doldurur,
// yanlış okunan alanı ise fark etmeyebilir. En tehlikelisi "sessiz hata": miktar yanlış ve kalem okunamadı işaretsiz.
import type { NormalizedDocument, NormalizedItem } from '../../modules/documents/document-normalize.js';
import type { LabelledDocument, LabelledItem } from './labels.js';

/** Etiketle okunan kalemi aynı satır saymak için en düşük ad benzerliği (kod ya da miktar tutmuyorsa). */
const MATCH_SIMILARITY = 0.5;
/** Ad birebir aynı değil ama ürünü tanıtacak kadar yakın ("NYM 3x2,5 mm2 Kablo" gibi). */
const CLOSE_SIMILARITY = 0.85;

export type FieldResult =
  /** Doğru: aynı değer ya da belgede yokken boş. */
  | 'correct'
  /** Yalnızca ad: küçük yazım farkı. */
  | 'close'
  /** Belgede var, model boş bıraktı: kullanıcı doldurur. */
  | 'blank'
  /** Yanlış değer ya da belgede okunmayan bir değer uyduruldu. */
  | 'wrong';

export interface ItemResult {
  /** Belgedeki sıra, 1'den başlar. */
  row: number;
  found: boolean;
  name: FieldResult;
  quantity: FieldResult;
  unit: FieldResult;
  code: FieldResult;
  /** Etikette okunamıyor mu, model (ya da normalleştirme) okunamadı dedi mi. */
  shouldFlag: boolean;
  flagged: boolean;
}

export interface DocumentScore {
  id: string;
  /** Çağrı başarısızsa ya da çıktı kullanılamıyorsa hata kodu; bütün kalemler bulunamadı sayılır. */
  errorCode: string | null;
  isDeliveryNote: boolean;
  items: ItemResult[];
  /** Belgedeki bir kalemi ikinci kez yazan satırlar. */
  duplicates: number;
  /** Belgede karşılığı olmayan satırlar (toplam satırı, uydurma ürün). */
  invented: number;
  header: { documentNumber: FieldResult; documentDate: FieldResult; supplierName: FieldResult };
}

/** Karşılaştırma biçimi: Türkçe küçük harf, tek boşluk, kesme işareti ve üs yazımı tek biçim, sondaki nokta yok. */
export function comparable(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(/²/g, '2')
    .replace(/[’‘`´′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/u, '')
    .trim();
}

/** 0–1: ortak karakter dizisine göre benzerlik (1 − düzenleme uzaklığı / uzun metnin boyu). */
export function similarity(left: string, right: string): number {
  const [a, b] = [[...comparable(left)], [...comparable(right)]];
  const longest = Math.max(a.length, b.length);
  if (longest === 0) {
    return 1;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, charA] of a.entries()) {
    const current = [i + 1];
    for (const [j, charB] of b.entries()) {
      current.push(
        Math.min((previous[j + 1] ?? 0) + 1, (current[j] ?? 0) + 1, (previous[j] ?? 0) + (charA === charB ? 0 : 1)),
      );
    }
    previous = current;
  }
  return 1 - (previous[b.length] ?? longest) / longest;
}

/** "12.50" ile "12.5" aynı miktardır. Sayıya çevrilmez (ADR-003), sondaki sıfırlar atılır. */
function canonicalQuantity(value: string): string {
  const [whole = '0', fraction = ''] = value.split('.');
  const trimmed = fraction.replace(/0+$/, '');
  const integer = whole.replace(/^0+(?=\d)/, '');
  return trimmed ? `${integer}.${trimmed}` : integer;
}

function scoreField(expected: string | null, actual: string | null, same: (a: string, b: string) => boolean): FieldResult {
  if (expected === null) {
    return actual === null ? 'correct' : 'wrong';
  }
  if (actual === null) {
    return 'blank';
  }
  return same(expected, actual) ? 'correct' : 'wrong';
}

const sameText = (a: string, b: string): boolean => comparable(a) === comparable(b);

function scoreName(expected: string | null, actual: string | null): FieldResult {
  const result = scoreField(expected, actual, sameText);
  return result === 'wrong' && expected !== null && actual !== null && similarity(expected, actual) >= CLOSE_SIMILARITY
    ? 'close'
    : result;
}

/** İki satırın aynı kalem olma puanı; 0 ise eşlenmez. Ad ağır basar, kod ve miktar aynı adlı satırları ayırır. */
function rowScore(expected: LabelledItem, actual: NormalizedItem): number {
  const name = expected.name !== null && actual.name !== null ? similarity(expected.name, actual.name) : 0;
  const code = expected.code !== null && actual.code !== null && sameText(expected.code, actual.code) ? 1 : 0;
  const quantity =
    expected.quantity !== null &&
    actual.quantity !== null &&
    canonicalQuantity(expected.quantity) === canonicalQuantity(actual.quantity)
      ? 1
      : 0;
  // Adı lekeli satırda (ya da adı okunamamış cevapta) ad karşılaştırılamaz; satırı kod ya da miktar tanıtır.
  const nameMissing = expected.name === null || actual.name === null;
  if (name < MATCH_SIMILARITY && code === 0 && !(nameMissing && quantity === 1)) {
    return 0;
  }
  return name + code + quantity * 0.25;
}

/**
 * Etiketteki kalemlerle okunan kalemleri sırayı bozmadan eşler (en uzun ortak dizi, puanla). Prompt kalemlerin
 * belgedeki sırayla yazılmasını ister; aynı ürünün iki satırı da böylece karışmaz.
 */
export function alignItems(expected: readonly LabelledItem[], actual: readonly NormalizedItem[]): (number | null)[] {
  const width = actual.length + 1;
  const best = new Float64Array((expected.length + 1) * width);
  const at = (row: number, column: number): number => best[row * width + column] ?? 0;
  for (let row = expected.length - 1; row >= 0; row -= 1) {
    for (let column = actual.length - 1; column >= 0; column -= 1) {
      const pair = rowScore(expected[row]!, actual[column]!);
      best[row * width + column] = Math.max(at(row + 1, column), at(row, column + 1), pair > 0 ? pair + at(row + 1, column + 1) : 0);
    }
  }
  const matches: (number | null)[] = expected.map(() => null);
  let [row, column] = [0, 0];
  while (row < expected.length && column < actual.length) {
    const pair = rowScore(expected[row]!, actual[column]!);
    if (pair > 0 && at(row, column) === pair + at(row + 1, column + 1)) {
      matches[row] = column;
      row += 1;
      column += 1;
    } else if (at(row, column) === at(row + 1, column)) {
      row += 1;
    } else {
      column += 1;
    }
  }
  return matches;
}

const NOT_FOUND = { found: false, name: 'blank', quantity: 'blank', unit: 'blank', code: 'blank', flagged: false } as const;

/** Tek belgenin puanı. `output` null ise çağrı başarısızdır (errorCode dolu). */
export function scoreDocument(
  label: LabelledDocument,
  output: NormalizedDocument | null,
  errorCode: string | null = null,
): DocumentScore {
  const actual = output?.items ?? [];
  const matches = alignItems(label.items, actual);
  const items = label.items.map((expected, index): ItemResult => {
    const position = matches[index];
    const item = position === null || position === undefined ? undefined : actual[position];
    const row = { row: index + 1, shouldFlag: expected.unreadable };
    return item
      ? {
          ...row,
          found: true,
          name: scoreName(expected.name, item.name),
          quantity: scoreField(expected.quantity, item.quantity, (a, b) => canonicalQuantity(a) === canonicalQuantity(b)),
          unit: scoreField(expected.unit, item.unit, sameText),
          code: scoreField(expected.code, item.code, sameText),
          flagged: item.unreadable,
        }
      : { ...row, ...NOT_FOUND };
  });

  const used = new Set(matches);
  const extras = actual.filter((_, index) => !used.has(index));
  const duplicates = extras.filter((extra) => label.items.some((expected) => rowScore(expected, extra) > 0)).length;
  return {
    id: label.id,
    errorCode,
    isDeliveryNote: output?.isDeliveryNote ?? false,
    items,
    duplicates,
    invented: extras.length - duplicates,
    header: {
      documentNumber: scoreField(label.documentNumber, output?.documentNumber ?? null, sameText),
      documentDate: scoreField(label.documentDate, output?.documentDate ?? null, sameText),
      supplierName: scoreName(label.supplierName, output?.supplierName ?? null),
    },
  };
}

type FieldCounts = Record<FieldResult, number>;

export interface ScoreSummary {
  documents: number;
  failedDocuments: number;
  /** İrsaliye olduğu hâlde "irsaliye değil" denen belgeler. */
  rejectedDocuments: number;
  /** Bütün kalemleri bulunmuş, bütün alanları doğru ve fazladan satırı olmayan belgeler (ad için "yakın" da sayılır). */
  perfectDocuments: number;
  items: number;
  found: number;
  missing: number;
  duplicates: number;
  invented: number;
  name: FieldCounts;
  quantity: FieldCounts;
  unit: FieldCounts;
  code: FieldCounts;
  /** Miktarı yanlış (ya da uydurma) olup okunamadı işaretlenmemiş kalemler. */
  silentQuantityErrors: number;
  /** Okunamadı işareti: olması gereken, doğru konan, gereksiz konan. */
  flag: { expected: number; hit: number; falseAlarm: number };
  header: { documentNumber: FieldCounts; documentDate: FieldCounts; supplierName: FieldCounts };
}

function count(results: readonly FieldResult[]): FieldCounts {
  const counts: FieldCounts = { correct: 0, close: 0, blank: 0, wrong: 0 };
  for (const result of results) {
    counts[result] += 1;
  }
  return counts;
}

/** Belgelerin toplamı. Bulunamayan kalemin alanları "boş" sayılır: doğruluk oranının paydası hep bütün kalemlerdir. */
export function summarize(scores: readonly DocumentScore[]): ScoreSummary {
  const items = scores.flatMap((score) => score.items);
  const found = items.filter((item) => item.found);
  const perfect = scores.filter(
    (score) =>
      score.duplicates + score.invented === 0 &&
      score.items.every(
        (item) =>
          item.found &&
          (item.name === 'correct' || item.name === 'close') &&
          item.quantity === 'correct' &&
          item.unit === 'correct' &&
          item.flagged === item.shouldFlag,
      ),
  );
  return {
    documents: scores.length,
    failedDocuments: scores.filter((score) => score.errorCode !== null).length,
    rejectedDocuments: scores.filter((score) => score.errorCode === null && !score.isDeliveryNote).length,
    perfectDocuments: perfect.length,
    items: items.length,
    found: found.length,
    missing: items.length - found.length,
    duplicates: scores.reduce((total, score) => total + score.duplicates, 0),
    invented: scores.reduce((total, score) => total + score.invented, 0),
    name: count(items.map((item) => item.name)),
    quantity: count(items.map((item) => item.quantity)),
    unit: count(items.map((item) => item.unit)),
    code: count(items.map((item) => item.code)),
    silentQuantityErrors: found.filter((item) => item.quantity === 'wrong' && !item.flagged).length,
    flag: {
      expected: items.filter((item) => item.shouldFlag).length,
      hit: items.filter((item) => item.shouldFlag && item.flagged).length,
      falseAlarm: items.filter((item) => !item.shouldFlag && item.flagged).length,
    },
    header: {
      documentNumber: count(scores.map((score) => score.header.documentNumber)),
      documentDate: count(scores.map((score) => score.header.documentDate)),
      supplierName: count(scores.map((score) => score.header.supplierName)),
    },
  };
}
