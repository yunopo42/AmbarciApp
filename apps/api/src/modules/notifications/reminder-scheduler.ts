/**
 * Gecikmeli hatırlatma işi kuran port (#106). Uygulamada pg-boss (adapters/pg-boss.queue.ts): iş veritabanında
 * durur, süreç yeniden başlasa da kaybolmaz. Testlerde kurulan işleri kaydeden sahte sürüm.
 */
export interface ReminderJob {
  organizationId: string;
  operationId: string;
}

export interface ReminderScheduler {
  /** İşi runAt anına kurar. Aynı işlem için ikinci kez çağrılırsa yeni iş kurulmaz (iş kimliği işlem kimliğidir). */
  schedule(job: ReminderJob, runAt: Date): Promise<void>;
}

export const REMINDER_SCHEDULER = Symbol('REMINDER_SCHEDULER');
