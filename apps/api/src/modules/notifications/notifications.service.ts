import type { Database } from '@ambarci/db';
import { PROPOSAL_REMINDER_MINUTES } from '@ambarci/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import { DATABASE } from '../../database/database.module.js';
import { ConversationsService } from '../assistant/conversations.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { OperationsService } from '../operations/operations.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { criticalStockNotification, proposalReminderNotification } from './notification-messages.js';
import type { NotificationContent } from './notification-messages.js';
import { PUSH_PROVIDER } from './push-provider.js';
import type { PushProvider } from './push-provider.js';
import { PushTokensRepository } from './push-tokens.repository.js';
import { REMINDER_SCHEDULER } from './reminder-scheduler.js';
import type { ReminderJob, ReminderScheduler } from './reminder-scheduler.js';

// Olay yükleri. Biçimi OperationsService yazar; worker okurken yeniden doğrular. Eski (3. haftadan kalma) olaylarda
// stock satırlarında before/after yoktur: alanlar isteğe bağlı, eşik sorgusu bu satırları hiç eşleştirmez.
const appliedPayloadSchema = z.object({
  operationId: z.uuid(),
  stock: z.array(
    z.object({
      warehouseId: z.uuid(),
      productId: z.uuid(),
      before: z.string().nullish(),
      after: z.string().nullish(),
    }),
  ),
});
const proposedPayloadSchema = z.object({ operationId: z.uuid() });

/** Bir olayın sonucu: kaç cihaza bildirim gitti (günlük ve testler için). */
export interface DeliveryResult {
  sent: number;
}

/**
 * Bildirimler (#106). Stok kodu bildirim göndermez; bu servisi outbox worker'ı ve hatırlatma işi çağırır (mimari
 * değişmez 8). Dış servis yalnızca PushProvider portundan çağrılır (mimari değişmez 9).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(PushTokensRepository) private readonly tokens: PushTokensRepository,
    @Inject(PUSH_PROVIDER) private readonly push: PushProvider,
    @Inject(REMINDER_SCHEDULER) private readonly reminders: ReminderScheduler,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(OrganizationsService) private readonly organizations: OrganizationsService,
    @Inject(OperationsService) private readonly operations: OperationsService,
    @Inject(ConversationsService) private readonly conversations: ConversationsService,
  ) {}

  /** Cihazı aktif şirketteki üyelik için kaydeder (PUT /v1/notifications/push-token). */
  registerToken(organization: OrganizationContext, userId: string, token: string): Promise<void> {
    return this.tokens.upsert(organization.id, userId, token);
  }

  /** Çıkışta cihazın kaydını siler (DELETE /v1/notifications/push-token). */
  unregisterToken(userId: string, token: string): Promise<void> {
    return this.tokens.deleteForUser(userId, token);
  }

  /**
   * operation.applied: bir ürün bir depoda kritik eşiğin altına ilk düştüğünde şirketin yöneticilerine. Zaten
   * eşiğin altındayken biraz daha düşmesi yeniden bildirim göndermez (önce eşikte ya da üstünde olmalı); ters kayıt
   * ya da sayım da stoğu düşürüp eşiği geçirebilir, onlar da sayılır.
   */
  async onOperationApplied(organizationId: string, payload: Record<string, unknown>): Promise<DeliveryResult> {
    const { stock } = appliedPayloadSchema.parse(payload);
    const crossings = await this.catalog.findThresholdCrossings(this.db, organizationId, stock);
    if (crossings.length === 0) {
      return { sent: 0 };
    }
    const warehouseNames = new Map(
      (await this.inventory.listWarehouses(organizationId)).map((warehouse) => [warehouse.id, warehouse.name]),
    );
    const content = criticalStockNotification(
      organizationId,
      crossings.map((crossing) => ({
        productId: crossing.productId,
        productName: crossing.name,
        warehouseName: warehouseNames.get(crossing.warehouseId) ?? 'Depo',
        baseUnit: crossing.baseUnit,
        minStock: crossing.minStock,
        after: crossing.after,
      })),
    );
    const admins = await this.organizations.activeMemberUserIds(organizationId, 'ADMIN');
    return this.deliver(organizationId, admins, content);
  }

  /** operation.proposed: önerinin açılışından 10 dakika sonrasına hatırlatma işi kurar. */
  async onOperationProposed(organizationId: string, payload: Record<string, unknown>, proposedAt: Date): Promise<void> {
    const { operationId } = proposedPayloadSchema.parse(payload);
    const runAt = new Date(proposedAt.getTime() + PROPOSAL_REMINDER_MINUTES * 60_000);
    await this.reminders.schedule({ organizationId, operationId }, runAt);
  }

  /**
   * Hatırlatma işi: öneri hâlâ onay bekliyorsa ve süresi dolmadıysa açan kişiye. Onaylanmış, iptal edilmiş ya da süresi
   * dolmuş öneri için hiçbir şey gönderilmez. Açan kişi şirketten çıkarıldıysa (üyelik pasif) gönderilmez.
   */
  async remind(job: ReminderJob, now: Date = new Date()): Promise<DeliveryResult> {
    const proposal = await this.operations.findPendingChatProposal(job.organizationId, job.operationId);
    if (!proposal?.createdBy) {
      return { sent: 0 };
    }
    const members = await this.organizations.activeMemberUserIds(job.organizationId);
    if (!members.includes(proposal.createdBy)) {
      return { sent: 0 };
    }
    const conversationId = proposal.sourceMessageId
      ? await this.conversations.conversationIdOfMessage(job.organizationId, proposal.sourceMessageId)
      : null;
    const content = proposalReminderNotification({
      organizationId: job.organizationId,
      operationId: proposal.id,
      type: proposal.type,
      expiresAt: proposal.expiresAt,
      conversationId,
      now,
    });
    return this.deliver(job.organizationId, [proposal.createdBy], content);
  }

  /** Kullanıcıların bu şirketteki cihazlarına gönderir; Expo'nun "kayıtlı değil" dediği token'ları siler. */
  private async deliver(organizationId: string, userIds: string[], content: NotificationContent): Promise<DeliveryResult> {
    const tokens = await this.tokens.tokensFor(organizationId, userIds);
    if (tokens.length === 0) {
      return { sent: 0 };
    }
    const result = await this.push.send(tokens.map((to) => ({ to, ...content })));
    await this.tokens.deleteTokens(organizationId, result.invalidTokens);
    // Kişisel veri yok: yalnızca tür ve sayılar.
    this.logger.log(`Bildirim (${content.data.kind}) ${tokens.length} cihaz için push servisine iletildi; ${result.invalidTokens.length} token silindi.`);
    return { sent: tokens.length - result.invalidTokens.length };
  }
}
