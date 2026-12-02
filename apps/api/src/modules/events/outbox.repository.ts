import { outboxEvents } from '@ambarci/db';
import type { DbExecutor } from '@ambarci/db';
import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';

export interface OutboxEvent {
  organizationId: string;
  /** "nesne.eylem": operation.applied, operation.proposed… */
  eventType: string;
  payload: Record<string, unknown>;
}

/** Worker'ın işlemek üzere kilitlediği olay (#106). */
// interface değil type: Drizzle'ın execute<T>() satır tipi indeks imzası ister.
export type ClaimedEvent = {
  id: string;
  organizationId: string;
  eventType: string;
  payload: Record<string, unknown>;
  attempts: number;
  createdAt: Date;
};

export interface ClaimOptions {
  /** Bu kadar denemeden sonra olay bir daha alınmaz (işlenmemiş ve hatalı kalır, last_error'da nedeni). */
  maxAttempts: number;
  /** Yalnızca bu şirketin olayları. Testler kendi şirketleriyle sınırlar; uygulamada verilmez. */
  organizationId?: string | undefined;
}

@Injectable()
export class OutboxRepository {
  async insert(executor: DbExecutor, event: OutboxEvent): Promise<void> {
    await executor.insert(outboxEvents).values(event);
  }

  /**
   * Sıradaki olayı kilitler: işlenmemiş, deneme hakkı kalmış ve zamanı gelmiş olayların en eskisi. FOR UPDATE SKIP
   * LOCKED: başka bir worker'ın kilitlediği olay atlanır, iki süreç aynı olayı almaz. Kilit, çağıranın transaction'ı
   * bitene kadar sürer.
   */
  async claimNext(executor: DbExecutor, options: ClaimOptions): Promise<ClaimedEvent | null> {
    const organizationFilter = options.organizationId ? sql`and organization_id = ${options.organizationId}` : sql``;
    const [row] = await executor.execute<ClaimedEvent>(sql`
      select id, organization_id as "organizationId", event_type as "eventType", payload, attempts,
             created_at as "createdAt"
      from ${outboxEvents}
      where processed_at is null and attempts < ${options.maxAttempts} and available_at <= now() ${organizationFilter}
      order by created_at, id
      limit 1
      for update skip locked`);
    if (!row) {
      return null;
    }
    // Ham sorgu zaman damgasını metin döndürebilir.
    return { ...row, createdAt: new Date(row.createdAt) };
  }

  async markProcessed(executor: DbExecutor, eventId: string): Promise<void> {
    await executor.execute(sql`update ${outboxEvents} set processed_at = now() where id = ${eventId}`);
  }

  /** Hatayı yazar ve bir sonraki denemeyi ileri atar. */
  async markFailed(executor: DbExecutor, eventId: string, error: string, retryAfterSeconds: number): Promise<void> {
    await executor.execute(sql`
      update ${outboxEvents}
      set attempts = attempts + 1,
          last_error = left(${error}, 1000),
          available_at = now() + make_interval(secs => ${retryAfterSeconds})
      where id = ${eventId}`);
  }
}
