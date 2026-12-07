import type { Database } from '@ambarci/db';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';

import { ApiException } from '../../common/api-exception.js';
import { DATABASE } from '../../database/database.module.js';
import { AuditService } from '../audit/audit.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { AUTH_ADMIN } from './auth-admin.js';
import type { AuthAdmin } from './auth-admin.js';

/**
 * Hesap silme (#107, KVKK). Kullanıcı yalnızca kendi hesabını siler. Ne silinip ne kaldığını yabancı anahtarlar
 * belirler (docs/kvkk.md): üyelik, sohbet, mesaj ve bildirim token'ı silinir; işlem, denetim ve model çağrısı kaydı
 * kalır, kişi bağlantısı boşalır. Stok kayıtları silinmez (mimari değişmez 7).
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(AUTH_ADMIN) private readonly authAdmin: AuthAdmin,
    @Inject(OrganizationsService) private readonly organizations: OrganizationsService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async deleteAccount(userId: string): Promise<void> {
    if (!this.authAdmin.configured) {
      throw new ApiException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'ACCOUNT_DELETION_NOT_CONFIGURED',
        'Hesap silme şu anda kullanılamıyor. Gizlilik sayfasındaki adrese yazarak silinmesini isteyebilirsin.',
      );
    }
    await this.db.transaction(async (tx) => {
      // Aynı şirketin iki yöneticisi aynı anda silinirse ikisi de "başka yönetici var" görür, şirket yöneticisiz
      // kalırdı. Şirket başına danışma kilidi (advisory lock) ikinciyi bekletir; kontrol kilit altında yapılır. Satır
      // kilidi (FOR UPDATE) kullanılamaz: hesabı silen Supabase'in kendi bağlantısı o satırları siler, biz HTTP
      // cevabını beklerken o da bizi beklerdi.
      const memberships = await this.organizations.lockForAccountDeletion(tx, userId);
      const blocking = await this.organizations.soleAdminOrganizations(tx, userId);
      if (blocking.length > 0) {
        const names = blocking.map((organization) => organization.name).join(', ');
        throw new ApiException(
          HttpStatus.CONFLICT,
          'LAST_ADMIN',
          `Tek yöneticisi olduğun ve başka üyesi olan şirket var: ${names}. Önce web panelindeki Üyeler sayfasından ikinci bir yönetici davet et.`,
          { organizations: blocking },
        );
      }
      // Denetim kaydı silmeden önce ve kişisiz: actor_id boş (dolu olsaydı satır auth.users'a kilit koyar, silme
      // beklerdi; zaten silinince boşalacaktı). Üyelik kimliği kişiyi tek başına tanımlamaz.
      for (const membership of memberships) {
        await this.audit.record(tx, {
          organizationId: membership.organizationId,
          actorId: null,
          action: 'member.account_deleted',
          entityType: 'organization_user',
          entityId: membership.id,
          source: 'SCREEN',
          details: { role: membership.role },
        });
      }
      try {
        // Transaction açıkken: silme başarısızsa denetim kayıtları da geri alınır, olmamış bir silme kaydedilmez.
        await this.authAdmin.deleteUser(userId);
      } catch (error) {
        this.logger.error(`Hesap silinemedi: ${error instanceof Error ? error.message : String(error)}`);
        throw new ApiException(HttpStatus.BAD_GATEWAY, 'ACCOUNT_DELETION_FAILED', 'Hesap silinemedi. Biraz sonra yeniden dene.');
      }
    });
  }
}
