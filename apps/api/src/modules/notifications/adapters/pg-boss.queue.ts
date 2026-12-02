import { Logger } from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import type { ConstructorOptions } from 'pg-boss';
import { z } from 'zod';

import type { ReminderJob, ReminderScheduler } from '../reminder-scheduler.js';

// pg-boss (#106): gecikmeli işler için Postgres üzerinde kuyruk. Redis yok; işler Supabase'te, kendi şemasında
// (pgboss) durur. Şemayı pg-boss ilk açılışta kendisi kurar ve sürüm yükseltmelerini kendisi yapar (karar:
// docs/bildirimler.md). API ile aynı süreçte çalışır (Render Free tek süreç).

/** Hatırlatma kuyruğunun adı. */
export const REMINDER_QUEUE = 'proposal-reminder';
const SCHEMA = 'pgboss';
/**
 * pg-boss kendi bağlantı havuzunu açar (pg sürücüsü). Supabase'in oturum havuzunda bağlantı sınırlı olduğu için küçük:
 * API'nin havuzu 5, pg-boss 2.
 */
const POOL_SIZE = 2;

const reminderJobSchema = z.object({ organizationId: z.uuid(), operationId: z.uuid() });

/**
 * DATABASE_URL'deki sslmode'u pg sürücüsünün anlayacağı ayara çevirir. Supabase'in sertifikası Node'un güvendiği
 * köklerde değil; postgres.js'in "require"ı gibi şifreli ama sertifika doğrulamasız bağlanılır. sslmode yoksa adres
 * olduğu gibi kullanılır (yerel Postgres).
 */
export function pgBossConnection(databaseUrl: string): Pick<ConstructorOptions, 'connectionString' | 'ssl'> {
  const url = new URL(databaseUrl);
  const mode = url.searchParams.get('sslmode');
  if (!mode || mode === 'disable') {
    return { connectionString: databaseUrl };
  }
  url.searchParams.delete('sslmode');
  return { connectionString: url.toString(), ssl: { rejectUnauthorized: false } };
}

export class PgBossQueue implements ReminderScheduler {
  private readonly logger = new Logger(PgBossQueue.name);
  private readonly boss: PgBoss;
  private started = false;

  constructor(databaseUrl: string) {
    this.boss = new PgBoss({
      ...pgBossConnection(databaseUrl),
      schema: SCHEMA,
      max: POOL_SIZE,
      application_name: 'ambarci-api-pgboss',
    });
    // pg-boss'un arka plan hataları (bakım, bağlantı) süreci düşürmesin; günlüğe yazılır.
    this.boss.on('error', (error: unknown) => {
      this.logger.error(`pg-boss hatası: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  /** Kuyruğu açar (gerekirse şemayı kurar) ve hatırlatma işlerini handler'a bağlar. */
  async start(handler: (job: ReminderJob) => Promise<void>): Promise<void> {
    await this.boss.start();
    this.started = true;
    // Var olan kuyrukta bir şey yapmaz. Gönderim hatasında iş üç kez, artan beklemeyle yeniden denenir.
    await this.boss.createQueue(REMINDER_QUEUE, { retryLimit: 3, retryDelay: 30, retryBackoff: true });
    await this.boss.work(REMINDER_QUEUE, { pollingIntervalSeconds: 15 }, async (jobs) => {
      for (const job of jobs) {
        await handler(reminderJobSchema.parse(job.data));
      }
    });
  }

  async schedule(job: ReminderJob, runAt: Date): Promise<void> {
    if (!this.started) {
      throw new Error('pg-boss başlatılmadı; hatırlatma kurulamadı.');
    }
    // İş kimliği işlem kimliği: aynı öneri için ikinci iş kurulmaz (pg-boss aynı kimliği yok sayar).
    await this.boss.send(REMINDER_QUEUE, job, { id: job.operationId, startAfter: runAt });
  }

  async stop(): Promise<void> {
    if (this.started) {
      // Render yeni sürümü yayınlarken SIGTERM gönderir; süren iş en fazla 10 saniye beklenir.
      await this.boss.stop({ graceful: true, timeout: 10_000 });
      this.started = false;
    }
  }
}
