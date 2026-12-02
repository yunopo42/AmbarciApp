import { Module } from '@nestjs/common';

import { AssistantModule } from '../assistant/assistant.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { EventsModule } from '../events/events.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { OperationsModule } from '../operations/operations.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { ExpoPushProvider } from './adapters/expo-push.provider.js';
import { PgBossQueue } from './adapters/pg-boss.queue.js';
import { NOTIFICATIONS_CONFIG, readNotificationsConfig } from './notifications.config.js';
import type { NotificationsConfig } from './notifications.config.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsRunner } from './notifications.runner.js';
import { NotificationsService } from './notifications.service.js';
import { OutboxWorker } from './outbox-worker.js';
import { PUSH_PROVIDER } from './push-provider.js';
import { PushTokensRepository } from './push-tokens.repository.js';
import { REMINDER_SCHEDULER } from './reminder-scheduler.js';

/**
 * Push bildirimleri ve outbox worker'ı (#106). Dış servisler portların arkasında: PUSH_PROVIDER (Expo) ve
 * REMINDER_SCHEDULER (pg-boss); testler ikisini de sahte sürümle değiştirir.
 */
@Module({
  imports: [EventsModule, CatalogModule, InventoryModule, OrganizationsModule, OperationsModule, AssistantModule],
  controllers: [NotificationsController],
  providers: [
    { provide: NOTIFICATIONS_CONFIG, useFactory: (): NotificationsConfig => readNotificationsConfig() },
    {
      provide: PUSH_PROVIDER,
      useFactory: (config: NotificationsConfig): ExpoPushProvider => new ExpoPushProvider(config.expoAccessToken),
      inject: [NOTIFICATIONS_CONFIG],
    },
    // pg-boss bağlantıyı start()'ta açar; worker kapalıyken (testler) hiç bağlanmaz.
    { provide: PgBossQueue, useFactory: (): PgBossQueue => new PgBossQueue(process.env.DATABASE_URL ?? '') },
    { provide: REMINDER_SCHEDULER, useExisting: PgBossQueue },
    PushTokensRepository,
    NotificationsService,
    OutboxWorker,
    NotificationsRunner,
  ],
  exports: [NotificationsService, OutboxWorker],
})
export class NotificationsModule {}
