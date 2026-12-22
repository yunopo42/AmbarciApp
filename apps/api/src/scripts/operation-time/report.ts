// İşlem süresi deneyinin özeti ve sonuç dosyası. Buradaki sayılar süredir (ms); stok miktarı hesaplanmaz.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { summarize } from '../latency.js';
import { seconds, stockDifferences } from './session.js';
import type { Attempt, SessionResult } from './session.js';
import { ARM_IDS, ARMS, TASKS, taskTitle } from './tasks.js';
import type { ArmId } from './tasks.js';

export interface ArmSummary {
  arm: ArmId;
  /** Doğru bitmiş, sayılan denemeler. */
  completed: number;
  medianMs: number;
  minMs: number;
  maxMs: number;
  medianOpenedMs: number;
  /** İşlem açıldıktan onayına kadar: kartı ya da ekranı okuma ve onaylama. */
  medianReviewMs: number;
  /** Sayılan görevlerde yanlış uygulanan ya da bırakılan denemeler. */
  wrong: number;
  abandoned: number;
  /** Doğru bitmiş denemelerde asistana gönderilen toplam mesaj. */
  messages: number;
  /** Yeni sohbet açılmadan yapılan doğru denemeler. */
  oldConversations: number;
}

const counted = (result: SessionResult, arm: ArmId): Attempt[] =>
  result.attempts.filter((attempt) => attempt.arm === arm && !attempt.practice);

/** Aynı görevin bu yoldaki doğru denemesinin süresi. */
export function timeOf(result: SessionResult, taskId: string, arm: ArmId): number | null {
  return counted(result, arm).find((attempt) => attempt.taskId === taskId && attempt.outcome === 'correct')?.totalMs ?? null;
}

export function summarizeArm(result: SessionResult, arm: ArmId): ArmSummary | null {
  const attempts = counted(result, arm);
  const correct = attempts.flatMap(({ outcome, totalMs, openedMs, messages, oldConversation }) =>
    outcome === 'correct' && totalMs !== null && openedMs !== null ? [{ totalMs, openedMs, messages, oldConversation }] : [],
  );
  if (correct.length === 0) {
    return null;
  }
  const total = summarize(correct.map((attempt) => attempt.totalMs));
  return {
    arm,
    completed: correct.length,
    medianMs: total.median,
    minMs: total.min,
    maxMs: total.max,
    medianOpenedMs: summarize(correct.map((attempt) => attempt.openedMs)).median,
    medianReviewMs: summarize(correct.map((attempt) => attempt.totalMs - attempt.openedMs)).median,
    wrong: attempts.filter((attempt) => attempt.outcome === 'wrong').length,
    abandoned: attempts.filter((attempt) => attempt.outcome === 'abandoned').length,
    messages: correct.reduce((sum, attempt) => sum + attempt.messages, 0),
    oldConversations: correct.filter((attempt) => attempt.oldConversation).length,
  };
}

const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

function table(header: readonly string[], rows: readonly (readonly string[])[]): string {
  return [row(header), row(header.map(() => '---')), ...rows.map(row)].join('\n');
}

export function reportMarkdown(result: SessionResult): string {
  const summaries = ARM_IDS.flatMap((arm) => summarizeArm(result, arm) ?? []);
  const line = (title: string, cell: (summary: ArmSummary) => string): string[] => [title, ...summaries.map(cell)];
  const summary = table(['Ölçü', ...summaries.map(({ arm }) => ARMS[arm].title)], [
    line('Doğru bitmiş görev', (item) => `${item.completed}/${TASKS.length}`),
    line('Süre, medyan (onay dahil)', (item) => seconds(item.medianMs)),
    line('En kısa – en uzun', (item) => `${seconds(item.minMs)} – ${seconds(item.maxMs)}`),
    line('İşlemin açılmasına kadar, medyan', (item) => seconds(item.medianOpenedMs)),
    line('İnceleme ve onay, medyan', (item) => seconds(item.medianReviewMs)),
    line('Yanlış / bırakılan deneme', (item) => `${item.wrong} / ${item.abandoned}`),
    line('Asistana gönderilen mesaj', (item) => (item.arm === 'form' ? '—' : String(item.messages))),
    line('Yeni sohbet açılmadan yapılan', (item) => (item.arm === 'form' ? '—' : String(item.oldConversations))),
  ]);
  const tasks = table(
    ['Görev', ...ARM_IDS.map((arm) => ARMS[arm].title)],
    TASKS.map((task) => [
      `${task.id}: ${taskTitle(task)}`,
      ...ARM_IDS.map((arm) => {
        const time = timeOf(result, task.id, arm);
        return time === null ? '—' : seconds(time);
      }),
    ]),
  );
  const problems = result.attempts
    .filter((attempt) => attempt.outcome !== 'correct')
    .map((attempt) => `- ${attempt.key}${attempt.practice ? ' (ısınma)' : ''}: ${attempt.outcome === 'wrong' ? attempt.problems.join('; ') : 'bırakıldı'}`);
  const differences = stockDifferences(result);
  const stock =
    result.stockAfter === null
      ? 'Oturum tamamlanmadı; stok karşılaştırılmadı.'
      : differences.length === 0
        ? 'Görevlerdeki bütün ürünlerin stoğu başladığı miktara döndü.'
        : `Başlangıca dönmeyen stok: ${differences.join('; ')}`;
  return [
    '# İşlem süresi deneyi (#163)',
    '',
    `- **Başlangıç:** ${new Date(result.startedAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}`,
    `- **Katılımcı:** ${result.participant}`,
    ...(result.note ? [`- **Not:** ${result.note}`] : []),
    `- **Stok:** ${stock}`,
    '',
    '## Özet',
    '',
    summary,
    '',
    '## Görev görev süre',
    '',
    tasks,
    '',
    '## Yanlış ve bırakılan denemeler',
    '',
    problems.length === 0 ? 'Yok.' : problems.join('\n'),
    '',
  ].join('\n');
}

/** Dosya adı oturumun başladığı güne ve saate göredir (Türkiye saati): aynı günün iki oturumu birbirini ezmez. */
export function resultFile(directory: string, startedAt: string): string {
  const stamp = new Date(startedAt).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16);
  return path.join(directory, `${stamp.replace(' ', '-').replace(':', '')}.json`);
}

export function saveResult(file: string, result: SessionResult): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  writeFileSync(file.replace(/\.json$/, '.md'), reportMarkdown(result), 'utf8');
}
