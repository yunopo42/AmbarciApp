import type { Database } from '@ambarci/db';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { DATABASE } from '../../database/database.module.js';
import { OutboxService } from '../events/outbox.service.js';
import type { ClaimedEvent } from '../events/outbox.service.js';
import { NotificationsService } from './notifications.service.js';

/** Bir olay en fazla bu kadar denenir; sonra işlenmemiş ve hatalı kalır (last_error), bir daha alınmaz. */
export const MAX_ATTEMPTS = 5;
/** Bir turda en fazla bu kadar olay; kalanlar bir sonraki turda. */
export const OUTBOX_BATCH_SIZE = 20;

/** n. hatadan sonra bekleme: 1, 2, 4, 8 dakika. */
export function retryDelaySeconds(attemptsSoFar: number): number {
  return 60 * 2 ** attemptsSoFar;
}

export interface ProcessOptions {
  /** Yalnızca bu şirketin olayları (testler; aynı veritabanındaki başka şirketlere dokunmamak için). */
  organizationId?: string;
  limit?: number;
}

export interface ProcessResult {
  processed: number;
  failed: number;
}

/**
 * Outbox worker'ı (#106, mimari değişmez 8). Olayları eskiden yeniye okur ve türüne göre işler:
 * - operation.applied → kritik stok kontrolü ve yöneticilere bildirim;
 * - operation.proposed → 10. dakikaya hatırlatma işi (pg-boss).
 *
 * Her olay kendi transaction'ında işlenir: satır FOR UPDATE SKIP LOCKED ile kilitlenir, iş yapılır, processed_at
 * yazılır. İki süreç (ör. Render ve yerelde açık bir API) aynı olayı alamaz; işlenmiş olay bir daha alınmaz. Hata
 * olursa attempts artar, last_error yazılır ve olay artan beklemeyle yeniden denenir.
 *
 * Sınır: bildirim gittikten sonra, processed_at yazılmadan süreç ölürse olay yeniden işlenir ve bildirim ikinci kez
 * gidebilir (en az bir kez teslim). Bu pencere tek bir commit kadardır.
 */
@Injectable()
export class OutboxWorker {
  private readonly logger = new Logger(OutboxWorker.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  /** Bekleyen olayları işler; bekleyen kalmayınca ya da sınıra gelince döner. */
  async processPending(options: ProcessOptions = {}): Promise<ProcessResult> {
    const result: ProcessResult = { processed: 0, failed: 0 };
    const limit = options.limit ?? OUTBOX_BATCH_SIZE;
    while (result.processed + result.failed < limit) {
      const outcome = await this.db.transaction(async (tx) => {
        const event = await this.outbox.claimNext(tx, { maxAttempts: MAX_ATTEMPTS, organizationId: options.organizationId });
        if (!event) {
          return 'empty' as const;
        }
        try {
          await this.handle(event);
          await this.outbox.markProcessed(tx, event.id);
          return 'processed' as const;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          // İşleyici bu transaction'da yazmadığı için hata transaction'ı bozmaz; hata kaydı aynı kilit altında yazılır.
          await this.outbox.markFailed(tx, event.id, message, retryDelaySeconds(event.attempts));
          this.logger.warn(`Olay işlenemedi (${event.eventType}, ${event.attempts + 1}. deneme): ${message}`);
          return 'failed' as const;
        }
      });
      if (outcome === 'empty') {
        break;
      }
      result[outcome] += 1;
    }
    return result;
  }

  private async handle(event: ClaimedEvent): Promise<void> {
    switch (event.eventType) {
      case 'operation.applied':
        await this.notifications.onOperationApplied(event.organizationId, event.payload);
        return;
      case 'operation.proposed':
        await this.notifications.onOperationProposed(event.organizationId, event.payload, event.createdAt);
        return;
      default:
        // İşleyicisi olmayan olay türü işlenmiş sayılır: kuyrukta birikip sıradakileri bekletmesin.
        this.logger.warn(`İşleyicisi olmayan olay türü: ${event.eventType}`);
    }
  }
}
