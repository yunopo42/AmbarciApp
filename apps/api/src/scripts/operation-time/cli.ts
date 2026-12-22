// pnpm measure:operations: işlem süresi deneyi (#163), form ve asistan. İşlemleri sen telefonda yaparsın; betik yalnızca
// veritabanını okur ve süreyi tutar. Yöntem docs/degerlendirme.md'de ("İşlem süresi deneyi").
//
//   pnpm measure:operations --list              görevleri sırasıyla yazdırır; bağlanmaz
//   pnpm measure:operations                     yeni oturum: 2 ısınma + 18 deneme
//   pnpm measure:operations --resume <json>     yarıda kalan oturumu sürdürür
//   pnpm measure:operations --note "..."        sonuç dosyasına not (telefon, bağlantı)
//
// Gerekenler (.env): DATABASE_URL. Canlı demo şirketinde gerçek işlem açılır; görevler birbirini götürür. Asistanla
// yapılan denemeler model çağrısıdır (mesaj başına yaklaşık 0,001 $).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

import { createDatabase } from '@ambarci/db';

import { loadRepoEnv, measureApiUrl, repoRoot, required, wakeUp } from '../remote-session.js';
import { openObserver } from './observer.js';
import { reportMarkdown, resultFile, saveResult } from './report.js';
import { runSession, stockDifferences, taskSkus } from './session.js';
import type { SessionIo, SessionResult } from './session.js';
import { ARMS, describeTask, plannedTrials } from './tasks.js';

const ORGANIZATION = 'ABC Elektrik';
const directory = path.join(repoRoot, 'eval', 'operation-time');

async function main(): Promise<void> {
  // pnpm bazen seçeneklerin önüne "--" koyar; atlanır.
  const args = process.argv.slice(2).filter((arg, index) => !(index === 0 && arg === '--'));
  const { values } = parseArgs({
    args,
    options: {
      list: { type: 'boolean', default: false },
      resume: { type: 'string' },
      note: { type: 'string' },
      participant: { type: 'string', default: 'Geliştirici (tek katılımcı)' },
    },
    strict: true,
  });
  if (values.list) {
    for (const [index, trial] of plannedTrials().entries()) {
      console.log(`\n[${index + 1}] ${ARMS[trial.arm].title}${trial.practice ? ' (ısınma)' : ''}\n${describeTask(trial.task)}`);
    }
    return;
  }

  loadRepoEnv();
  const databaseUrl = required('DATABASE_URL');
  console.log('Sunucu uyandırılıyor…');
  await wakeUp(measureApiUrl());
  const connection = createDatabase(databaseUrl, { maxConnections: 1 });
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  const io: SessionIo = {
    print: (text) => console.log(text),
    ask: (question, signal) =>
      (signal ? readline.question(question, { signal }) : readline.question(question)).catch((error: unknown) => {
        if (signal?.aborted) {
          return null;
        }
        throw error;
      }),
  };
  try {
    const observer = await openObserver(connection.db, ORGANIZATION);
    // pnpm betiği paket klasöründe çalıştırır; yol, komutun yazıldığı klasöre göre çözülür (INIT_CWD).
    const resumed = values.resume ? path.resolve(process.env.INIT_CWD ?? process.cwd(), values.resume) : null;
    const result: SessionResult = resumed
      ? (JSON.parse(readFileSync(resumed, 'utf8')) as SessionResult)
      : {
          startedAt: new Date().toISOString(),
          participant: values.participant,
          note: values.note ?? null,
          attempts: [],
          stockBefore: await observer.stock(taskSkus()),
          stockAfter: null,
        };
    const file = resumed ?? resultFile(directory, result.startedAt);
    const finished = await runSession(result, observer, io, (current) => saveResult(file, current));
    if (!finished) {
      console.log(`\nAra verildi. Sürdürmek için:\n  pnpm measure:operations --resume "${file}"`);
      return;
    }
    console.log(`\n${reportMarkdown(result)}\nKaydedildi: ${file}`);
    if (stockDifferences(result).length > 0) {
      console.log('Stok başlangıca dönmedi: yukarıdaki farkları uygulamadan düzelt.');
    }
  } finally {
    readline.close();
    await connection.close();
  }
}

main().catch((error: unknown) => {
  console.error('Deney durdu:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
