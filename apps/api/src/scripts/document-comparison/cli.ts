// pnpm measure:documents: belge okuma kıyası (#112). Aynı irsaliyeler üç yolla okunur: Sonnet 5.5 görüntüden (üretim
// yolu), Haiku 5.5 görüntüden, Tesseract'ın çıkardığı yazıdan Haiku 5.5. Ayrıntılar docs/belge-okuma.md'de.
//
//   pnpm measure:documents --generate             18 kurgu irsaliyenin görüntüsünü ve etiketlerini üretir; ücretsiz
//   pnpm measure:documents --estimate             beklenen maliyet; model çağrılmaz, ücretsiz
//   pnpm measure:documents --tune-ocr             Tesseract ayarlarını karşılaştırır; model çağrılmaz, ücretsiz
//   pnpm measure:documents                        ölçüm: GERÇEK model çağrısı, ücretli
//   pnpm measure:documents --arms haiku,ocr       yalnızca bu kollar
//   pnpm measure:documents --only B01,B05         yalnızca bu belgeler
//   pnpm measure:documents --label ilk            sonuç dosyasının adına eklenir
//   pnpm measure:documents --rescore <ham.json>   kayıtlı koşuyu yeniden puanlar; model çağrılmaz, ücretsiz
//
// Gerekenler (.env): ANTHROPIC_API_KEY. Veritabanına bağlanmaz.
import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { readAiConfig } from '../../modules/ai/ai.config.js';
import { formatUsd } from './cost.js';
import { generateSamples } from './generate.js';
import { labelsFile, readImage, readLabels, repoRoot } from './labels.js';
import type { LabelledDocument, LabelSet } from './labels.js';
import { ocrCoverage, openOcr, PAGE_MODES, THRESHOLDS } from './ocr.js';
import type { OcrSettings, PageMode, Threshold } from './ocr.js';
import { buildReport, summaryTable, writeRaw, writeReport } from './report.js';
import { ARM_IDS, ARMS, estimateCost, runComparison } from './run.js';
import type { ArmId, RawCall, RawRun } from './run.js';

function parseList<T extends string>(value: string | undefined, allowed: readonly T[], name: string): T[] {
  if (value === undefined) {
    return [...allowed];
  }
  const wanted = value.split(',').map((part) => part.trim());
  const unknown = wanted.filter((part) => !allowed.some((item) => item === part));
  if (unknown.length > 0) {
    throw new Error(`${name}: bilinmeyen değer ${unknown.join(', ')}. Geçerli: ${allowed.join(', ')}`);
  }
  return allowed.filter((item) => wanted.includes(item));
}

function printEstimate(arms: readonly ArmId[], documents: readonly LabelledDocument[]): void {
  const costs = arms.map((arm) => estimateCost(arm, documents));
  for (const [index, arm] of arms.entries()) {
    console.log(`  ${ARMS[arm].title.padEnd(24)} ~${formatUsd(costs[index] ?? 0n)} $`);
  }
  const total = costs.reduce((sum, cost) => sum + cost, 0n);
  console.log(`  Toplam ~${formatUsd(total)} $ (${arms.length * documents.length} çağrı). Düşünme uzarsa en fazla iki katı beklenir.`);
}

/** Ayarlar yan yana denenir: her Tesseract işçisi bir çekirdek kullanır, ikisi bilgisayara kalır. */
async function tuneOcr(documents: readonly LabelledDocument[]): Promise<void> {
  const settings = (Object.keys(PAGE_MODES) as PageMode[]).flatMap((mode) =>
    (Object.keys(THRESHOLDS) as Threshold[]).map((threshold): OcrSettings => ({ mode, threshold })),
  );
  const rows: { ayar: string; ad: string; miktar: string; 'ad ve miktar aynı satırda': string }[] = [];
  const queue = [...settings];
  await Promise.all(
    Array.from({ length: Math.min(6, Math.max(1, availableParallelism() - 2)) }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const ocr = await openOcr(next);
        const total = { items: 0, names: 0, quantities: 0, rows: 0 };
        for (const document of documents) {
          const coverage = ocrCoverage(document, (await ocr.read(readImage(document).bytes)).text);
          total.items += coverage.items;
          total.names += coverage.names;
          total.quantities += coverage.quantities;
          total.rows += coverage.rows;
        }
        await ocr.close();
        rows.push({
          ayar: `${next.mode} + ${next.threshold}`,
          ad: `${total.names}/${total.items}`,
          miktar: `${total.quantities}/${total.items}`,
          'ad ve miktar aynı satırda': `${total.rows}/${total.items}`,
        });
      }
    }),
  );
  console.table(rows.sort((a, b) => a.ayar.localeCompare(b.ayar)));
}

function finish(run: RawRun, labels: LabelSet, label: string | undefined): void {
  const report = buildReport(run, labels);
  console.log(`\n${summaryTable(report)}\n`);
  console.log(`Sonuç:\n  ${writeReport(report, label).join('\n  ')}`);
}

async function main(): Promise<void> {
  // pnpm bazen seçeneklerin önüne "--" koyar; atlanır.
  const args = process.argv.slice(2).filter((arg, index) => !(index === 0 && arg === '--'));
  const { values } = parseArgs({
    args,
    options: {
      generate: { type: 'boolean', default: false },
      estimate: { type: 'boolean', default: false },
      'tune-ocr': { type: 'boolean', default: false },
      arms: { type: 'string' },
      only: { type: 'string' },
      label: { type: 'string' },
      rescore: { type: 'string' },
    },
    strict: true,
  });

  if (values.generate) {
    await generateSamples();
    console.log(`Etiketler: ${labelsFile}\nModel çağrılmadı.`);
    return;
  }

  const labels = readLabels();
  if (values.rescore) {
    // pnpm betiği paket klasöründe çalıştırır; yol, komutun yazıldığı klasöre göre çözülür (INIT_CWD).
    const file = path.resolve(process.env.INIT_CWD ?? process.cwd(), values.rescore);
    finish(JSON.parse(readFileSync(file, 'utf8')) as RawRun, labels, values.label);
    console.log('Model çağrılmadı.');
    return;
  }

  const arms = parseList(values.arms, ARM_IDS, '--arms');
  const ids = parseList(values.only, labels.documents.map((document) => document.id), '--only');
  const documents = labels.documents.filter((document) => ids.includes(document.id));
  if (values['tune-ocr']) {
    await tuneOcr(documents);
    return;
  }
  console.log(`${documents.length} belge, ${arms.length} kol. Tahmini maliyet:`);
  printEstimate(arms, documents);
  if (values.estimate) {
    console.log('Model çağrılmadı.');
    return;
  }

  const envFile = path.join(repoRoot, '.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  const config = readAiConfig(process.env);
  if (!config.apiKey) {
    throw new Error('ANTHROPIC_API_KEY tanımlı değil (.env).');
  }
  console.log('Gerçek model çağrısı yapılıyor.');
  const calls: RawCall[] = [];
  const startedAt = new Date().toISOString();
  try {
    const run = await runComparison(
      {
        apiKey: config.apiKey,
        effort: config.documentEffort,
        arms,
        labels,
        documents,
        onCall: (call) =>
          console.log(`${call.documentId}  ${ARMS[call.arm].title.padEnd(24)} ${call.durationMs} ms  ${call.errorCode ?? 'tamam'}`),
      },
      calls,
    );
    console.log(`Ham cevaplar (depoya girmez): ${writeRaw(run)}`);
    finish(run, labels, values.label);
  } catch (error) {
    // Ölçüm yarıda kalırsa ödenmiş cevaplar kaybolmasın.
    if (calls.length > 0) {
      const partial: RawRun = { measuredAt: startedAt, source: labels.source, effort: config.documentEffort, calls };
      console.error(`Yarıda kaldı; ${calls.length} cevap kaydedildi: ${writeRaw(partial)}`);
    }
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(`measure:documents: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
