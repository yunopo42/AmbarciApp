import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';

import { PgBossQueue } from './adapters/pg-boss.queue.js';
import { NOTIFICATIONS_CONFIG } from './notifications.config.js';
import type { NotificationsConfig } from './notifications.config.js';
import { NotificationsService } from './notifications.service.js';
import { OUTBOX_BATCH_SIZE, OutboxWorker } from './outbox-worker.js';

/**
 * Worker'ı API süreci içinde çalıştırır (#106; Render Free'de ayrı worker süreci yok). Açılışta pg-boss başlar ve
 * hatırlatma işlerini dinler; outbox birkaç saniyede bir okunur. Render 15 dakika istek almayan servisi uyutur:
 * uykudayken olay işlenmez, servis uyanınca biriken olaylar sırayla işlenir. Hatırlatma 10. dakikada olduğu için
 * öneriyi açan istekten sonra servis henüz uyanıktır.
 */
@Injectable()
export class NotificationsRunner implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(NotificationsRunner.name);
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private stopped = false;

  constructor(
    @Inject(NOTIFICATIONS_CONFIG) private readonly config: NotificationsConfig,
    @Inject(PgBossQueue) private readonly queue: PgBossQueue,
    @Inject(OutboxWorker) private readonly worker: OutboxWorker,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.config.workerEnabled) {
      this.logger.log('Worker kapalı (WORKER_ENABLED): outbox işlenmiyor, bildirim gönderilmiyor.');
      return;
    }
    await this.queue.start(async (job) => {
      await this.notifications.remind(job);
    });
    this.schedule(0);
    this.logger.log(`Worker açık: outbox ${this.config.pollSeconds} saniyede bir okunuyor.`);
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    await this.running;
    await this.queue.stop();
  }

  private schedule(delayMs: number): void {
    if (this.stopped) {
      return;
    }
    this.timer = setTimeout(() => {
      this.running = this.tick().finally(() => {
        this.running = null;
      });
    }, delayMs);
  }

  private async tick(): Promise<void> {
    let full = false;
    try {
      const result = await this.worker.processPending();
      // Tur dolduysa bekleyen başka olay olabilir: beklemeden devam.
      full = result.processed + result.failed >= OUTBOX_BATCH_SIZE;
    } catch (error) {
      // Veritabanına ulaşılamadı gibi: bir sonraki turda yeniden denenir.
      this.logger.error(`Outbox okunamadı: ${error instanceof Error ? error.message : String(error)}`);
    }
    this.schedule(full ? 0 : this.config.pollSeconds * 1000);
  }
}
