// Kıyasın klasik OCR kolu (#112, ADR-007): Tesseract görüntüyü yazıya çevirir, yazıyı Haiku yapılandırır. Bu dosya
// yalnızca ölçümde çalışır; API'nin hiçbir modülü import etmez. Dil verisi npm paketinden okunur, ağdan indirilmez.
import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import { createWorker, OEM, PSM } from 'tesseract.js';

import type { LabelledDocument } from './labels.js';
import { comparable, similarity } from './scoring.js';

const require = createRequire(import.meta.url);

/** "best_int": Tesseract'ın en doğru Türkçe modelinin tam sayıya çevrilmiş hali; yalnızca LSTM motoruyla çalışır. */
const LANGUAGE_DIRECTORY = path.join(path.dirname(require.resolve('@tesseract.js-data/tur/package.json')), '4.0.0_best_int');

/** Sayfa bölümleme: Tesseract'ın metni hangi düzende aradığı. */
export const PAGE_MODES = { auto: PSM.AUTO, column: PSM.SINGLE_COLUMN, block: PSM.SINGLE_BLOCK, sparse: PSM.SPARSE_TEXT } as const;
export type PageMode = keyof typeof PAGE_MODES;

/** Eşikleme: yazıyı zeminden ayırma. otsu bütün sayfaya tek eşik, diğerleri bölgeye göre eşik (gölgeli fotoğraf). */
export const THRESHOLDS = { otsu: '0', leptonica: '1', sauvola: '2' } as const;
export type Threshold = keyof typeof THRESHOLDS;

export interface OcrSettings {
  mode: PageMode;
  threshold: Threshold;
}

/** `--tune-ocr` ile seçildi: ürün adını ve satırı birlikte en iyi koruyan ayar (gerekçe docs/belge-okuma.md). */
export const OCR_SETTINGS: OcrSettings = { mode: 'column', threshold: 'sauvola' };

export interface OcrResult {
  text: string;
  durationMs: number;
}

export interface OcrReader {
  read(image: Buffer): Promise<OcrResult>;
  close(): Promise<void>;
}

/** Eğik sayfayı Tesseract kendisi düzeltir (rotateAuto); sütunların arası açık kalsın diye boşluklar korunur. */
export async function openOcr(settings: OcrSettings = OCR_SETTINGS): Promise<OcrReader> {
  const worker = await createWorker('tur', OEM.LSTM_ONLY, { langPath: LANGUAGE_DIRECTORY, gzip: true, cacheMethod: 'none' });
  await worker.setParameters({
    tessedit_pageseg_mode: PAGE_MODES[settings.mode],
    thresholding_method: THRESHOLDS[settings.threshold],
    preserve_interword_spaces: '1',
    // Motorun ayıklama çıktısı ("Estimating resolution as…") konsolu doldurmasın.
    debug_file: '/dev/null',
  });
  return {
    async read(image) {
      const started = performance.now();
      const { data } = await worker.recognize(image, { rotateAuto: true });
      return { text: data.text.trim(), durationMs: Math.round(performance.now() - started) };
    },
    async close() {
      await worker.terminate();
    },
  };
}

export interface OcrCoverage {
  items: number;
  /** Adı (küçük yazım farkıyla) metinde geçen kalemler. */
  names: number;
  /**
   * Miktarı metnin herhangi bir yerinde geçen kalemler. Üst sınırdır: küçük miktarlar sıra numarasıyla da eşleşir.
   */
  quantities: number;
  /** Adı ve miktarı aynı satırda geçen kalemler: tablonun satırı bozulmadan çıkmış. */
  rows: number;
}

const digitsOf = (text: string): string => text.replace(/[.,]/g, '');

function lineHasName(line: string, name: string): boolean {
  const [text, wanted] = [comparable(line), comparable(name)];
  for (let start = 0; start <= Math.max(0, text.length - wanted.length); start += 1) {
    if (similarity(text.slice(start, start + wanted.length), wanted) >= 0.8) {
      return true;
    }
  }
  return false;
}

/** OCR metninin, model hiç çağrılmadan ölçülebilen kalitesi: kalemlerin kaçı metinde var. Lekeli kalemler sayılmaz. */
export function ocrCoverage(document: LabelledDocument, text: string): OcrCoverage {
  const lines = text.split('\n');
  const hasQuantity = (line: string, quantity: string): boolean =>
    line.split(/[\s|]+/).some((word) => digitsOf(word) === digitsOf(quantity));
  const coverage: OcrCoverage = { items: 0, names: 0, quantities: 0, rows: 0 };
  for (const { name, quantity } of document.items) {
    if (name === null || quantity === null) {
      continue;
    }
    coverage.items += 1;
    const matching = lines.filter((line) => lineHasName(line, name));
    coverage.names += matching.length > 0 ? 1 : 0;
    coverage.quantities += lines.some((line) => hasQuantity(line, quantity)) ? 1 : 0;
    coverage.rows += matching.some((line) => hasQuantity(line, quantity)) ? 1 : 0;
  }
  return coverage;
}
