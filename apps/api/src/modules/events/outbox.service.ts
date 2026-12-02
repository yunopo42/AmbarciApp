import type { DbExecutor } from '@ambarci/db';
import { Inject, Injectable } from '@nestjs/common';

import { OutboxRepository } from './outbox.repository.js';
import type { ClaimedEvent, ClaimOptions, OutboxEvent } from './outbox.repository.js';

export type { ClaimedEvent, ClaimOptions } from './outbox.repository.js';

@Injectable()
export class OutboxService {
  constructor(@Inject(OutboxRepository) private readonly repository: OutboxRepository) {}

  /**
   * Olayı stok değişikliğiyle aynı transaction'da kuyruğa yazar (outbox deseni). Bildirim gibi yan etkiler
   * burada değil, olayı okuyan worker'da (notifications/outbox-worker.ts, #106) çalışır: transaction geri alınırsa
   * olay da hiç yazılmamış olur, yani gerçekleşmemiş bir işlem için bildirim gitmez.
   */
  enqueue(executor: DbExecutor, event: OutboxEvent): Promise<void> {
    return this.repository.insert(executor, event);
  }

  /** Worker: sıradaki olayı kilitler (FOR UPDATE SKIP LOCKED); executor açık bir transaction'dır. */
  claimNext(executor: DbExecutor, options: ClaimOptions): Promise<ClaimedEvent | null> {
    return this.repository.claimNext(executor, options);
  }

  markProcessed(executor: DbExecutor, eventId: string): Promise<void> {
    return this.repository.markProcessed(executor, eventId);
  }

  markFailed(executor: DbExecutor, eventId: string, error: string, retryAfterSeconds: number): Promise<void> {
    return this.repository.markFailed(executor, eventId, error, retryAfterSeconds);
  }
}
