import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ObservedOperation, Observer } from '../src/scripts/operation-time/observer.js';
import { reportMarkdown, resultFile, summarizeArm, timeOf } from '../src/scripts/operation-time/report.js';
import { clockOffset, earlyStartProblems, problemsOf, runSession, stockDifferences } from '../src/scripts/operation-time/session.js';
import type { Attempt, SessionIo, SessionResult } from '../src/scripts/operation-time/session.js';
import { ARM_IDS, ARMS, plannedTrials, TASKS } from '../src/scripts/operation-time/tasks.js';
import type { ArmId, PlannedTrial } from '../src/scripts/operation-time/tasks.js';

const counted = plannedTrials().filter((trial) => !trial.practice);

function operationFor(trial: PlannedTrial, createdMs: number, appliedMs: number | null): ObservedOperation {
  const { task, arm } = trial;
  return {
    id: trial.key,
    type: task.type,
    status: appliedMs === null ? 'PENDING_CONFIRMATION' : 'APPLIED',
    source: ARMS[arm].source,
    createdMs,
    appliedMs,
    items: task.items.map(({ sku, quantity }) => ({ sku, quantity, warehouse: task.warehouse, targetWarehouse: task.targetWarehouse })),
  };
}

function emptyResult(): SessionResult {
  return { startedAt: '2026-12-22T18:05:00.000Z', participant: 'test', note: null, attempts: [], stockBefore: {}, stockAfter: null };
}

describe('işlem süresi deneyi: görevler ve sıra', () => {
  it('her yol her görevi bir kez yapar; birinci, ikinci ve üçüncü sıraya ikişer kez düşer', () => {
    expect(counted).toHaveLength(TASKS.length * ARM_IDS.length);
    const positions = Object.fromEntries(ARM_IDS.map((arm) => [arm, [0, 0, 0]])) as Record<ArmId, number[]>;
    for (const [index, trial] of counted.entries()) {
      expect(trial.task.id).toBe(TASKS[Math.floor(index / 3)]?.id);
      positions[trial.arm][index % 3]! += 1;
    }
    expect(positions).toEqual({ form: [2, 2, 2], text: [2, 2, 2], voice: [2, 2, 2] });
  });

  it('eş görevler (G1–G4, G2–G5, G3–G6) ters sırayla yapılır', () => {
    const order = (id: string): ArmId[] => counted.filter((trial) => trial.task.id === id).map((trial) => trial.arm);
    for (const [first, second] of [['G1', 'G4'], ['G2', 'G5'], ['G3', 'G6']] as const) {
      expect(order(second)).toEqual(order(first).reverse());
    }
  });

  it('ısınma ve görevler birbirini götürür: stok başladığı yere döner', () => {
    const net = new Map<string, number>();
    // Miktarlar tam sayı; yalnızca görev tanımını denetler, uygulamada böyle hesap yapılmaz.
    const add = (warehouse: string, sku: string, amount: number): void => {
      net.set(`${sku} ${warehouse}`, (net.get(`${sku} ${warehouse}`) ?? 0) + amount);
    };
    for (const { task } of plannedTrials()) {
      for (const { sku, quantity } of task.items) {
        add(task.warehouse, sku, task.type === 'STOCK_IN' ? Number(quantity) : -Number(quantity));
        if (task.targetWarehouse) {
          add(task.targetWarehouse, sku, Number(quantity));
        }
      }
    }
    expect([...net.values()].every((amount) => amount === 0)).toBe(true);
  });
});

describe('işlem süresi deneyi: işlemin görevle karşılaştırılması', () => {
  const trial = counted.find((item) => item.key === 'G3-form')!;

  it('kalem sırası önemsiz; eksik, fazla ve yanlış miktar yakalanır', () => {
    const operation = operationFor(trial, 1, 2);
    expect(problemsOf(trial.task, 'form', { ...operation, items: [...operation.items].reverse() })).toEqual([]);
    const [first, ...rest] = operation.items;
    expect(problemsOf(trial.task, 'form', { ...operation, items: [{ ...first!, quantity: '100' }, ...rest] })).toEqual([
      'eksik: LED-AMP-9 10 (Merkez Depo)',
      'fazla: LED-AMP-9 100 (Merkez Depo)',
    ]);
    expect(problemsOf(trial.task, 'form', { ...operation, items: [first!, first!, ...rest] })).toEqual(['fazla: LED-AMP-9 10 (Merkez Depo)']);
  });

  it('yanlış yoldan ya da yanlış türde yapılan işlem doğru sayılmaz', () => {
    const operation = operationFor(trial, 1, 2);
    expect(problemsOf(trial.task, 'text', operation)).toEqual(['yol: CHAT beklenirken SCREEN']);
    expect(problemsOf(trial.task, 'form', { ...operation, type: 'STOCK_IN' })).toEqual(['tür: STOCK_OUT beklenirken STOCK_IN']);
  });
});

describe('işlem süresi deneyi: oturum', () => {
  // Saat durur (#165): gerçek saatle, bilgisayar yavaşladığında hazırlık ile başlangıç arasına 1 ms giriyor ve sahte
  // işlemin süresi 8.000 yerine 7.999 ms çıkabiliyordu. Yalnızca Date sahte; zamanlayıcılar gerçek.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-22T18:05:00.000Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Kullanıcı yerine geçer: `act` ne derse o işlem, başlangıçtan 5 sn sonra açılmış ve 8 sn sonra onaylanmış görünür. */
  function simulate(act: (trial: PlannedTrial, attempt: number) => 'correct' | 'wrong' | 'abandon', answers: string[] = []) {
    const trials = plannedTrials();
    const attempts = new Map<string, number>();
    const printed: string[] = [];
    const saved: number[] = [];
    let current: { trial: PlannedTrial; move: 'correct' | 'wrong' | 'abandon' } | null = null;
    let index = 0;
    const observer: Observer = {
      // Veritabanı saati bilgisayardan bir saat ileri: süreler yine de doğru çıkmalı.
      now: () => Promise.resolve(Date.now() + 3_600_000),
      operationsSince: (since) => {
        if (current === null || current.move === 'abandon') {
          return Promise.resolve([]);
        }
        const operation = operationFor(current.trial, since + 5_000, since + 8_000);
        return Promise.resolve([current.move === 'wrong' ? { ...operation, type: 'WASTE' } : operation]);
      },
      messagesSince: (since) =>
        Promise.resolve(current && current.trial.arm !== 'form' ? [{ createdMs: since + 2_000, firstInConversation: true }] : []),
      stock: () => Promise.resolve({ 'BUA-SVA | Merkez Depo': '540' }),
    };
    const io: SessionIo = {
      print: (text) => printed.push(text),
      ask: (question, signal) => {
        if (question.includes('Hazır olunca')) {
          const trial = trials[index]!;
          const attempt = (attempts.get(trial.key) ?? 0) + 1;
          attempts.set(trial.key, attempt);
          current = { trial, move: act(trial, attempt) };
          index += current.move === 'correct' ? 1 : 0;
          return Promise.resolve('');
        }
        if (signal) {
          return current?.move === 'abandon'
            ? Promise.resolve('v')
            : new Promise((resolve) => signal.addEventListener('abort', () => resolve(null), { once: true }));
        }
        return Promise.resolve(answers.shift() ?? '');
      },
    };
    const result: SessionResult = { ...emptyResult(), stockBefore: { 'BUA-SVA | Merkez Depo': '540' } };
    return { result, printed, saved, run: () => runSession(result, observer, io, (value) => saved.push(value.attempts.length)) };
  }

  it('bütün denemeleri yaptırır, süreyi veritabanı saatiyle tutar, her denemede kaydeder', async () => {
    const { result, saved, run } = simulate(() => 'correct');
    await expect(run()).resolves.toBe(true);
    expect(result.attempts).toHaveLength(20);
    expect(result.attempts.every((attempt) => attempt.outcome === 'correct' && attempt.totalMs === 8_000 && attempt.openedMs === 5_000)).toBe(true);
    expect(saved).toHaveLength(21);
    expect(stockDifferences(result)).toEqual([]);
    expect(summarizeArm(result, 'form')).toMatchObject({ completed: 6, medianMs: 8_000, medianReviewMs: 3_000, wrong: 0, messages: 0 });
    expect(summarizeArm(result, 'voice')).toMatchObject({ completed: 6, messages: 6 });
  });

  it('yanlış ve bırakılan denemenin kaydı kalır, görev yeniden yapılır', async () => {
    const { result, printed, run } = simulate((trial, attempt) =>
      trial.key === 'G1-text' && attempt === 1 ? 'wrong' : trial.key === 'G2-form' && attempt === 1 ? 'abandon' : 'correct',
    );
    await expect(run()).resolves.toBe(true);
    expect(result.attempts.filter((attempt) => attempt.key === 'G1-text').map((attempt) => attempt.outcome)).toEqual(['wrong', 'correct']);
    expect(summarizeArm(result, 'text')).toMatchObject({ completed: 6, wrong: 1 });
    expect(summarizeArm(result, 'form')).toMatchObject({ completed: 6, abandoned: 1 });
    expect(printed.join('\n')).toContain('tür: STOCK_OUT beklenirken WASTE');
    expect(reportMarkdown(result)).toContain('- G2-form: bırakıldı');
  });

  it('görev Enter\'dan önce gösterilmez: hazırlık yazısında ürün ve miktar yok', async () => {
    const { printed, run } = simulate(() => 'correct');
    await run();
    const preparations = printed.filter((text) => text.startsWith('\n['));
    expect(preparations).toHaveLength(20);
    expect(preparations.some((text) => /buat|priz|ampul|adet/i.test(text))).toBe(false);
    expect(printed.filter((text) => text.includes('Kalem  :'))).toHaveLength(20);
  });

  it('süre başlamadan açılan işlem ya da gönderilen mesaj yakalanır', () => {
    const operation = operationFor(counted[0]!, 900, 2_000);
    expect(earlyStartProblems(1_000, operation, [])).toEqual(['işlem, süre başlamadan önce açılmış']);
    expect(earlyStartProblems(1_000, { ...operation, createdMs: 1_500 }, [{ createdMs: 950, firstInConversation: true }])).toEqual([
      'mesaj, süre başlamadan önce gönderilmiş',
    ]);
    expect(earlyStartProblems(1_000, { ...operation, createdMs: 1_500 }, [{ createdMs: 1_200, firstInConversation: true }])).toEqual([]);
  });

  it('ara verilen oturum doğru bitmiş denemeleri tekrarlamadan sürer', async () => {
    const first = simulate((trial) => (trial.key === 'G1-voice' ? 'abandon' : 'correct'), ['q']);
    await expect(first.run()).resolves.toBe(false);
    expect(first.result.stockAfter).toBeNull();
    const before = first.result.attempts.length;

    const second = simulate(() => 'correct');
    second.result.attempts.push(...first.result.attempts);
    // Sahte kullanıcı baştan saydığı için yalnızca hangi denemelerin istendiğine bakılır.
    await second.run().catch(() => undefined);
    expect(second.printed.find((text) => text.startsWith('\n['))).toContain('ASİSTAN, KONUŞARAK');
    expect(second.result.attempts.length).toBeGreaterThan(before);
  });

  it('saat farkı en kısa süren sorgudan alınır', async () => {
    const offset = await clockOffset({ now: () => Promise.resolve(Date.now() - 5_000) } as Observer);
    expect(Math.abs(offset + 5_000)).toBeLessThan(50);
  });
});

describe('işlem süresi deneyi: rapor', () => {
  function attempt(taskId: string, arm: ArmId, totalMs: number): Attempt {
    const key = `${taskId}-${arm}`;
    return { key, practice: false, arm, taskId, startedAt: '', outcome: 'correct', totalMs, openedMs: totalMs - 4_000, operationsOpened: 1, messages: 1, oldConversation: false, problems: [] };
  }

  it('ısınma sayılmaz; medyan ve görev süreleri tabloya girer', () => {
    const result = emptyResult();
    result.attempts.push({ ...attempt('A1', 'form', 90_000), practice: true }, attempt('G1', 'form', 30_000), attempt('G2', 'form', 40_000));
    expect(timeOf(result, 'G1', 'form')).toBe(30_000);
    expect(summarizeArm(result, 'form')).toMatchObject({ completed: 2, medianMs: 35_000, minMs: 30_000, maxMs: 40_000 });
    const markdown = reportMarkdown(result);
    expect(markdown).toContain('| Süre, medyan (onay dahil) | 35,0 sn |');
    expect(markdown).toContain('| G1: Çıkış, 1 kalem | 30,0 sn | — | — |');
    expect(markdown).toContain('Oturum tamamlanmadı');
  });

  it('stoğu başlangıca dönmeyen ürün yazılır; dosya adı Türkiye saatiyledir', () => {
    const result = { ...emptyResult(), stockBefore: { a: '10', b: '1' }, stockAfter: { a: '9', b: '1' } };
    expect(stockDifferences(result)).toEqual(['a: 10 → 9']);
    expect(resultFile('x', '2026-12-22T21:05:00.000Z').replaceAll('\\', '/')).toBe('x/2026-12-23-0005.json');
  });
});
