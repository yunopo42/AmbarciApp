import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { SupabaseAuthAdmin } from './adapters/supabase-auth-admin.js';
import { AUTH_ADMIN } from './auth-admin.js';

/** Hesap silme (#107). Anahtar yoksa API açılır, yalnızca hesap silme 503 döner. */
@Module({
  imports: [OrganizationsModule, AuditModule],
  controllers: [AccountController],
  providers: [
    {
      provide: AUTH_ADMIN,
      useFactory: (): SupabaseAuthAdmin =>
        new SupabaseAuthAdmin(process.env.SUPABASE_URL ?? '', process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null),
    },
    AccountService,
  ],
})
export class AccountModule {}
