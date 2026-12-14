import { Module } from '@nestjs/common';

import { AuditRepository } from './audit.repository.js';
import { AuditService } from './audit.service.js';

/** Denetim kaydı (audit_logs). Şirketin bütün kaydını listeleyen ekran yok; tek işlemin geçmişi işlem ayrıntısında (#150). */
@Module({
  providers: [AuditRepository, AuditService],
  exports: [AuditService],
})
export class AuditModule {}
