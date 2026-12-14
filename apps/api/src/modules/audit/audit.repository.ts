import { auditLogs } from '@ambarci/db';
import type { DbExecutor } from '@ambarci/db';
import type { ActionSource } from '@ambarci/shared';
import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';

export interface AuditEntry {
  organizationId: string;
  /** Sistem işlemlerinde (seed) boş. */
  actorId: string | null;
  /** "nesne.eylem": operation.applied, operation.cancelled… */
  action: string;
  entityType: string;
  entityId: string;
  source: ActionSource;
  /** Kişisel veri (telefon, e-posta, VKN/TCKN) ve mesaj içeriği yazılmaz. */
  details?: Record<string, unknown>;
}

/** Bir kaydın geçmişindeki denetim satırı. */
export interface AuditEvent {
  action: string;
  actorId: string | null;
  createdAt: Date;
  details: Record<string, unknown>;
}

/** Denetim kaydı yalnızca eklenir; güncelleme ve silme yolu bilerek yoktur. */
@Injectable()
export class AuditRepository {
  async insert(executor: DbExecutor, entry: AuditEntry): Promise<void> {
    await executor.insert(auditLogs).values({ ...entry, details: entry.details ?? {} });
  }

  /** Bir kaydın denetim satırları, eskiden yeniye (audit_logs_org_entity_idx). */
  listByEntity(executor: DbExecutor, organizationId: string, entityType: string, entityId: string): Promise<AuditEvent[]> {
    return executor
      .select({
        action: auditLogs.action,
        actorId: auditLogs.actorId,
        createdAt: auditLogs.createdAt,
        details: auditLogs.details,
      })
      .from(auditLogs)
      .where(
        and(eq(auditLogs.organizationId, organizationId), eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)),
      )
      .orderBy(asc(auditLogs.createdAt), asc(auditLogs.id));
  }
}
