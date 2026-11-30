import { Module } from '@nestjs/common';

import { AiModule } from '../ai/ai.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { OperationsModule } from '../operations/operations.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';

/**
 * Belge (irsaliye) okuma, #104. Kendi tablosu yok: okuma ai_runs'a (ai modülü), açılan işlem operations'a
 * (operations modülü) yazılır; fotoğraf hiçbir yere yazılmaz. Model yalnızca AiDocumentService üzerinden çağrılır.
 */
@Module({
  imports: [AiModule, CatalogModule, OperationsModule, OrganizationsModule],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
