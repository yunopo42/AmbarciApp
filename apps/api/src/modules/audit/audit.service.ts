import type { DbExecutor } from '@ambarci/db';
import { Inject, Injectable } from '@nestjs/common';

import { AuditRepository } from './audit.repository.js';
import type { AuditEntry, AuditEvent } from './audit.repository.js';

@Injectable()
export class AuditService {
  constructor(@Inject(AuditRepository) private readonly repository: AuditRepository) {}

  /**
   * Denetim kaydı yazar. executor, kaydı doğuran değişikliğin transaction'ıdır: değişiklik geri alınırsa
   * kayıt da yazılmamış olur; değişiklik olmadan kayıt, kayıt olmadan değişiklik kalmaz.
   */
  record(executor: DbExecutor, entry: AuditEntry): Promise<void> {
    return this.repository.insert(executor, entry);
  }

  /**
   * Bir kaydın geçmişi, eskiden yeniye (#150, işlem ayrıntısı). Yetkiyi çağıran modül denetler: kaydın kendisini
   * göremeyen kullanıcıya geçmişi de verilmez.
   */
  historyOf(executor: DbExecutor, organizationId: string, entityType: string, entityId: string): Promise<AuditEvent[]> {
    return this.repository.listByEntity(executor, organizationId, entityType, entityId);
  }
}
