// Deney oturumu: hazırlığı söyle, Enter ile görevi göster ve kronometreyi başlat, işlem veritabanında uygulanınca durdur,
// işlemi görevle karşılaştır. Ekran ve veritabanı dışarıdan verilir; akış testte ikisi olmadan denenir.
import type { ObservedMessage, ObservedOperation, Observer } from './observer.js';
import { ARMS, describeTask, plannedTrials } from './tasks.js';
import type { ArmId, PlannedTrial, Task } from './tasks.js';

export interface Attempt {
  key: string;
  practice: boolean;
  arm: ArmId;
  taskId: string;
  startedAt: string;
  /** correct: görevdeki işlem uygulandı; wrong: başka bir işlem uygulandı; abandoned: kullanıcı denemeyi bıraktı. */
  outcome: 'correct' | 'wrong' | 'abandoned';
  /** Başlangıçtan onayın uygulanmasına kadar. */
  totalMs: number | null;
  /** Başlangıçtan işlemin açılmasına kadar (form kaydedildi ya da işlem kartı geldi). Kalanı inceleme ve onaydır. */
  openedMs: number | null;
  /** Bu denemede açılan işlem sayısı; 1'den fazlası düzeltme yapıldığını gösterir. */
  operationsOpened: number;
  /** Asistana gönderilen mesaj sayısı; formda 0. */
  messages: number;
  /** Asistan denemesi eski bir sohbette yapıldı: önceki aramaların sonucu modelin önünde durur. */
  oldConversation: boolean;
  problems: string[];
}

export interface SessionResult {
  startedAt: string;
  participant: string;
  note: string | null;
  attempts: Attempt[];
  stockBefore: Record<string, string>;
  /** Oturum bitince dolar. */
  stockAfter: Record<string, string> | null;
}

export interface SessionIo {
  print(text: string): void;
  /** `signal` kesilirse null döner. */
  ask(question: string, signal?: AbortSignal): Promise<string | null>;
}

const POLL_MS = 400;

/** Uygulanan işlemin görevden farkları; boşsa doğru. Kalemlerin sırası önemsizdir. */
export function problemsOf(task: Task, arm: ArmId, operation: ObservedOperation): string[] {
  const problems: string[] = [];
  if (operation.source !== ARMS[arm].source) {
    problems.push(`yol: ${ARMS[arm].source} beklenirken ${operation.source}`);
  }
  if (operation.type !== task.type) {
    problems.push(`tür: ${task.type} beklenirken ${operation.type}`);
  }
  const line = (sku: string, quantity: string, warehouse: string, target: string | null): string =>
    `${sku} ${quantity} (${warehouse}${target ? ` → ${target}` : ''})`;
  const expected = task.items.map((item) => line(item.sku, item.quantity, task.warehouse, task.targetWarehouse));
  const actual = operation.items.map((item) => line(item.sku, item.quantity, item.warehouse, item.targetWarehouse));
  for (const missing of expected.filter((item) => !actual.includes(item))) {
    problems.push(`eksik: ${missing}`);
  }
  for (const extra of actual.filter((item, index) => !expected.includes(item) || actual.indexOf(item) !== index)) {
    problems.push(`fazla: ${extra}`);
  }
  return problems;
}

/** Bilgisayar saatinden veritabanı saatine fark: en kısa süren sorgunun ortası alınır. */
export async function clockOffset(observer: Observer): Promise<number> {
  let best = { roundTrip: Number.POSITIVE_INFINITY, offset: 0 };
  for (let index = 0; index < 5; index += 1) {
    const before = Date.now();
    const remote = await observer.now();
    const after = Date.now();
    if (after - before < best.roundTrip) {
      best = { roundTrip: after - before, offset: remote - (before + after) / 2 };
    }
  }
  return best.offset;
}

/**
 * Kronometre başlamadan yapılan iş süreyi olduğundan kısa gösterir. İlk oturumda (22 Aralık 2026) beş denemede böyle oldu
 * ve fark edilmedi; o yüzden görev artık Enter'dan sonra görünür, erken başlanan deneme de sayılmaz.
 */
export function earlyStartProblems(startedMs: number, operation: ObservedOperation, messages: readonly ObservedMessage[]): string[] {
  return [
    ...(operation.createdMs < startedMs ? ['işlem, süre başlamadan önce açılmış'] : []),
    ...(messages.some((message) => message.createdMs < startedMs) ? ['mesaj, süre başlamadan önce gönderilmiş'] : []),
  ];
}

/** Bu andan sonra açılıp uygulanan ilk işlemi bekler; kullanıcı bırakırsa null. */
async function waitForApplied(observer: Observer, sinceMs: number, signal: AbortSignal): Promise<ObservedOperation | null> {
  while (!signal.aborted) {
    const applied = (await observer.operationsSince(sinceMs)).find((operation) => operation.appliedMs !== null);
    if (applied) {
      return applied;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  return null;
}

/** "v" yazılana kadar bekler; işlem uygulanınca soru kesilir. */
async function waitForAbandon(io: SessionIo, signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const answer = await io.ask('  Süre işliyor. Bitince kendisi durur; vazgeçmek için v + Enter: ', signal);
    if (answer?.trim().toLowerCase() === 'v') {
      return;
    }
  }
}

async function runAttempt(trial: PlannedTrial, observer: Observer, io: SessionIo): Promise<Attempt> {
  const offset = await clockOffset(observer);
  const preparedMs = Date.now() + offset;
  await io.ask("  Telefonu hazırla, bir şey yapma. Hazır olunca burada Enter'a bas: görev görünür, süre başlar. ");
  const startedMs = Date.now() + offset;
  io.print(`\n${describeTask(trial.task)}\nYap    : ${ARMS[trial.arm].steps}`);

  const stop = new AbortController();
  const abandoned = waitForAbandon(io, stop.signal).then(() => null);
  const operation = await Promise.race([waitForApplied(observer, preparedMs, stop.signal), abandoned]);
  stop.abort();
  await abandoned;

  const [opened, messages] = [await observer.operationsSince(startedMs), await observer.messagesSince(preparedMs)];
  const base = {
    key: trial.key,
    practice: trial.practice,
    arm: trial.arm,
    taskId: trial.task.id,
    startedAt: new Date(startedMs).toISOString(),
    operationsOpened: opened.length,
    messages: messages.length,
    oldConversation: messages[0]?.firstInConversation === false,
  };
  if (operation === null || operation.appliedMs === null) {
    return { ...base, outcome: 'abandoned', totalMs: null, openedMs: null, problems: [] };
  }
  const problems = [...earlyStartProblems(startedMs, operation, messages), ...problemsOf(trial.task, trial.arm, operation)];
  return {
    ...base,
    outcome: problems.length === 0 ? 'correct' : 'wrong',
    totalMs: Math.round(operation.appliedMs - startedMs),
    openedMs: Math.round(operation.createdMs - startedMs),
    problems,
  };
}

export const seconds = (ms: number): string => `${(ms / 1000).toFixed(1).replace('.', ',')} sn`;

/**
 * Kalan denemeleri sırayla yaptırır. Yanlış ya da bırakılan deneme silinmez; kaydı kalır ve aynı görev yeniden
 * yapılır. Her denemeden sonra `save` çağrılır: oturum yarıda kalırsa kaldığı yerden sürer.
 */
export async function runSession(
  result: SessionResult,
  observer: Observer,
  io: SessionIo,
  save: (result: SessionResult) => void,
): Promise<boolean> {
  const trials = plannedTrials();
  const done = new Set(result.attempts.filter((attempt) => attempt.outcome === 'correct').map((attempt) => attempt.key));
  for (const [index, trial] of trials.entries()) {
    while (!done.has(trial.key)) {
      io.print(
        `\n[${index + 1}/${trials.length}] ${ARMS[trial.arm].title.toLocaleUpperCase('tr-TR')}${trial.practice ? ' (ısınma, sayılmaz)' : ''}\n` +
          `  ${ARMS[trial.arm].ready}`,
      );
      const attempt = await runAttempt(trial, observer, io);
      result.attempts.push(attempt);
      save(result);
      if (attempt.outcome === 'correct' && attempt.totalMs !== null && attempt.openedMs !== null) {
        done.add(trial.key);
        io.print(`\n  Doğru: ${seconds(attempt.totalMs)} (işlem ${seconds(attempt.openedMs)} sonra açıldı).`);
        continue;
      }
      if (attempt.outcome === 'wrong') {
        io.print(`\n  Bu deneme sayılmadı:\n    ${attempt.problems.join('\n    ')}`);
        io.print('  Bu işlemi uygulamada İşlemler sekmesinden geri al (ters kayıt). Kaydı "yanlış" olarak kalır.');
      } else {
        io.print('\n  Deneme bırakıldı. Onay bekleyen kart kaldıysa iptal et.');
      }
      const answer = await io.ask('  Aynı görevi yeniden yapmak için Enter, ara vermek için q + Enter: ');
      if (answer?.trim().toLowerCase() === 'q') {
        return false;
      }
    }
  }
  result.stockAfter = await observer.stock(taskSkus());
  save(result);
  return true;
}

export function taskSkus(): string[] {
  return [...new Set(plannedTrials().flatMap((trial) => trial.task.items.map((item) => item.sku)))];
}

/** Başlangıçla bitiş arasında miktarı değişen stoklar; deney doğru bittiyse boştur. */
export function stockDifferences(result: SessionResult): string[] {
  const { stockBefore, stockAfter } = result;
  if (stockAfter === null) {
    return [];
  }
  return [...new Set([...Object.keys(stockBefore), ...Object.keys(stockAfter)])]
    .filter((key) => (stockBefore[key] ?? '0') !== (stockAfter[key] ?? '0'))
    .map((key) => `${key}: ${stockBefore[key] ?? '0'} → ${stockAfter[key] ?? '0'}`);
}
