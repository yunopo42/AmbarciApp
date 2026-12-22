// Belge okuma kıyasının (#112) raporu. Sonuç dosyası depoya girer: yalnızca belge kimlikleri, alan sonuçları, süre ve
// maliyet vardır; ürün, firma ve belge metni yoktur. Ham cevaplar ayrı dosyada ve gitignore'dadır.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { documentExtractionSchema } from '@ambarci/shared';

import { normalizeExtraction } from '../../modules/documents/document-normalize.js';
import { costOf, formatUsd } from './cost.js';
import { comparisonDirectory } from './labels.js';
import type { LabelledDocument, LabelSet } from './labels.js';
import { ARM_IDS, ARMS } from './run.js';
import type { ArmId, RawCall, RawRun } from './run.js';
import { scoreDocument, summarize } from './scoring.js';
import type { DocumentScore, FieldResult, ScoreSummary } from './scoring.js';

export interface DocumentOutcome extends DocumentScore {
  costUsd: string;
  modelMs: number;
  ocrMs: number | null;
  inputTokens: number;
  outputTokens: number;
}

export interface ArmReport {
  arm: ArmId;
  title: string;
  model: string;
  promptVersion: string;
  summary: ScoreSummary;
  /** Yedek modelin tamamladığı çağrılar. */
  fallbacks: number;
  totalCostUsd: string;
  /** Belge başına ortalama. */
  costPerDocumentUsd: string;
  /** OCR dahil belge başına süre: medyan ve en uzun. */
  medianMs: number;
  maxMs: number;
  medianOcrMs: number | null;
  documents: DocumentOutcome[];
}

export interface ComparisonReport {
  measuredAt: string;
  source: string;
  effort: string;
  documents: { id: string; description: string; items: number }[];
  arms: ArmReport[];
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2);
}

function scoreCall(label: LabelledDocument, call: RawCall): DocumentScore {
  const output = call.errorCode === null ? normalizeExtraction(documentExtractionSchema.parse(JSON.parse(call.text))) : null;
  return scoreDocument(label, output, call.errorCode);
}

function armReport(arm: ArmId, calls: readonly RawCall[], labels: ReadonlyMap<string, LabelledDocument>): ArmReport {
  const costs = calls.map((call) => costOf(ARMS[arm].model, call.usage));
  const total = costs.reduce((sum, cost) => sum + cost, 0n);
  const documents = calls.map((call, index): DocumentOutcome => {
    const label = labels.get(call.documentId);
    if (!label) {
      throw new Error(`${call.documentId} etiket dosyasında yok.`);
    }
    return {
      ...scoreCall(label, call),
      costUsd: formatUsd(costs[index] ?? 0n),
      modelMs: call.durationMs,
      ocrMs: call.ocrMs,
      inputTokens: call.usage.inputTokens,
      outputTokens: call.usage.outputTokens,
    };
  });
  const durations = documents.map((document) => document.modelMs + (document.ocrMs ?? 0));
  const ocrDurations = documents.flatMap((document) => (document.ocrMs === null ? [] : [document.ocrMs]));
  return {
    arm,
    title: ARMS[arm].title,
    model: ARMS[arm].model,
    promptVersion: ARMS[arm].prompt.version,
    summary: summarize(documents),
    fallbacks: calls.filter((call) => call.servedByFallback).length,
    totalCostUsd: formatUsd(total),
    costPerDocumentUsd: formatUsd(total / BigInt(Math.max(1, calls.length))),
    medianMs: median(durations),
    maxMs: Math.max(...durations),
    medianOcrMs: ocrDurations.length > 0 ? median(ocrDurations) : null,
    documents,
  };
}

/** Ham koşudan rapor; model çağrılmaz. Puanlama değişirse eski koşu yeniden puanlanabilir (--rescore). */
export function buildReport(run: RawRun, labels: LabelSet): ComparisonReport {
  const byId = new Map(labels.documents.map((document) => [document.id, document]));
  const measured = new Set(run.calls.map((call) => call.documentId));
  return {
    measuredAt: run.measuredAt,
    source: run.source,
    effort: run.effort,
    documents: labels.documents
      .filter((document) => measured.has(document.id))
      .map(({ id, description, items }) => ({ id, description, items: items.length })),
    arms: ARM_IDS.filter((arm) => run.calls.some((call) => call.arm === arm)).map((arm) =>
      armReport(arm, run.calls.filter((call) => call.arm === arm), byId),
    ),
  };
}

/** Türkiye saatiyle "2026-12-22 10:30"; gece yarısından sonraki ölçüm önceki günün adıyla kaydedilmesin. */
function localTime(iso: string): string {
  return new Date(iso).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16);
}

const decimal = (value: string): string => value.replace('.', ',');
const seconds = (ms: number): string => `${decimal((ms / 1000).toFixed(1))} sn`;

function rate(count: number, total: number): string {
  return total === 0 ? '–' : `${count}/${total} (%${decimal(((100 * count) / total).toFixed(1))})`;
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): string {
  return [header, header.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}

type FieldName = 'name' | 'quantity' | 'unit' | 'code';

export function summaryTable(report: ComparisonReport): string {
  const row = (title: string, value: (arm: ArmReport) => string): string[] => [title, ...report.arms.map(value)];
  const field = (name: FieldName, result: FieldResult) => (arm: ArmReport) => rate(arm.summary[name][result], arm.summary.items);
  return table(
    ['Ölçü', ...report.arms.map((arm) => arm.title)],
    [
      row('Kusursuz okunan belge', ({ summary }) => rate(summary.perfectDocuments, summary.documents)),
      row('Bulunan kalem', ({ summary }) => rate(summary.found, summary.items)),
      row('Mükerrer / uydurma satır', ({ summary }) => `${summary.duplicates} / ${summary.invented}`),
      row('Ürün adı birebir', field('name', 'correct')),
      row('Ürün adı küçük farkla', field('name', 'close')),
      row('Miktar doğru', field('quantity', 'correct')),
      row('Miktar boş bırakıldı', field('quantity', 'blank')),
      row('Miktar yanlış', field('quantity', 'wrong')),
      row('Yanlış miktar, okunamadı işareti yok (sessiz hata)', ({ summary }) => String(summary.silentQuantityErrors)),
      row('Birim doğru', field('unit', 'correct')),
      row('Ürün kodu doğru', field('code', 'correct')),
      row('Lekeli kalemde okunamadı işareti', ({ summary }) => rate(summary.flag.hit, summary.flag.expected)),
      row('Gereksiz okunamadı işareti', ({ summary }) => String(summary.flag.falseAlarm)),
      row('İrsaliye no doğru', ({ summary }) => rate(summary.header.documentNumber.correct, summary.documents)),
      row('Tarih doğru', ({ summary }) => rate(summary.header.documentDate.correct, summary.documents)),
      row('Tedarikçi doğru', ({ summary }) => rate(summary.header.supplierName.correct, summary.documents)),
      row('Başarısız çağrı / irsaliye sayılmayan belge', ({ summary }) => `${summary.failedDocuments} / ${summary.rejectedDocuments}`),
      row('Süre, medyan (en uzun)', (arm) => `${seconds(arm.medianMs)} (${seconds(arm.maxMs)})`),
      row('Belge başına maliyet', (arm) => `${decimal(arm.costPerDocumentUsd)} $`),
      row('Toplam maliyet', (arm) => `${decimal(arm.totalCostUsd)} $`),
    ],
  );
}

function documentCell(outcome: DocumentOutcome | undefined): string {
  if (!outcome) {
    return '–';
  }
  if (outcome.errorCode) {
    return outcome.errorCode;
  }
  const total = outcome.items.length;
  const correct = outcome.items.filter((item) => item.quantity === 'correct').length;
  const wrong = outcome.items.filter((item) => item.quantity === 'wrong').length;
  return `${correct}/${total}${wrong > 0 ? `, ${wrong} yanlış` : ''}`;
}

export function reportMarkdown(report: ComparisonReport): string {
  const prompts = report.arms.map((arm) => `${arm.title}: \`${arm.model}\`, \`${arm.promptVersion}\``).join('; ');
  const ocr = report.arms.find((arm) => arm.medianOcrMs !== null);
  const fallbacks = report.arms.filter((arm) => arm.fallbacks > 0).map((arm) => `${arm.title}: ${arm.fallbacks}`);
  return [
    '# Belge okuma kıyası (#112)',
    '',
    `- **Ölçüm:** ${localTime(report.measuredAt)}, ${report.documents.length} belge, her belge her kolda bir kez, effort \`${report.effort}\`.`,
    `- **Belgeler:** ${report.source}`,
    `- **Kollar:** ${prompts}.`,
    ...(ocr ? [`- **OCR süresi:** medyan ${seconds(ocr.medianOcrMs ?? 0)}, ölçümün yapıldığı bilgisayarda; süreye dahil.`] : []),
    ...(fallbacks.length > 0 ? [`- **Yedek modelin tamamladığı çağrılar:** ${fallbacks.join('; ')}.`] : []),
    '',
    '## Sonuç',
    '',
    summaryTable(report),
    '',
    'Oranların paydası belgedeki bütün kalemlerdir; bulunamayan kalemin alanları boş sayılır. Puanlanan, uygulamanın',
    'kullanıcıya gösterdiği (normalleştirilmiş) değerdir. Kod ya da birim sütunu olmayan belgede doğru cevap boştur.',
    '',
    '## Belge belge: doğru miktar',
    '',
    table(
      ['Belge', 'Ne sınandı', ...report.arms.map((arm) => arm.title)],
      report.documents.map((document) => [
        document.id,
        document.description,
        ...report.arms.map((arm) => documentCell(arm.documents.find((outcome) => outcome.id === document.id))),
      ]),
    ),
  ].join('\n');
}

export function writeReport(report: ComparisonReport, label: string | undefined): string[] {
  const directory = path.join(comparisonDirectory, 'results');
  mkdirSync(directory, { recursive: true });
  const name = [localTime(report.measuredAt).slice(0, 10), ...(label ? [label] : [])].join('-');
  const files = [path.join(directory, `${name}.json`), path.join(directory, `${name}.md`)] as const;
  writeFileSync(files[0], `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  writeFileSync(files[1], `${reportMarkdown(report)}\n`, 'utf8');
  return [...files];
}

export function writeRaw(run: RawRun): string {
  const directory = path.join(comparisonDirectory, 'raw');
  mkdirSync(directory, { recursive: true });
  const file = path.join(directory, `${run.measuredAt.replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`, 'utf8');
  return file;
}
