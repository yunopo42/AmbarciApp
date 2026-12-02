import { Module } from '@nestjs/common';

import { OutboxRepository } from './outbox.repository.js';
import { OutboxService } from './outbox.service.js';

/** Outbox (outbox_events). Olayları okuyan worker bildirim modülündedir (notifications/outbox-worker.ts, #106). */
@Module({
  providers: [OutboxRepository, OutboxService],
  exports: [OutboxService],
})
export class EventsModule {}
