import { registerPushTokenSchema, unregisterPushTokenSchema } from '@ambarci/shared';
import type { AuthUser, RegisterPushTokenInput, UnregisterPushTokenInput } from '@ambarci/shared';
import { Body, Controller, Delete, HttpCode, HttpStatus, Inject, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { CurrentOrganization, OrganizationScoped } from '../organizations/organization.decorators.js';
import { PushTokenDto } from './notifications.dto.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Put('push-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @OrganizationScoped()
  @ApiOperation({
    summary:
      'Bu cihazı aktif şirketteki üyelik için bildirim almaya kaydeder (kritik stok yöneticilere, onay hatırlatması öneriyi açana)',
  })
  @ApiBody({ type: PushTokenDto })
  @ApiNoContentResponse()
  register(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() organization: OrganizationContext,
    @Body(new ZodValidationPipe(registerPushTokenSchema)) body: RegisterPushTokenInput,
  ): Promise<void> {
    return this.notifications.registerToken(organization, user.id, body.token);
  }

  @Delete('push-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Çıkışta bu cihazın kaydını kullanıcının bütün şirketlerinden siler' })
  @ApiBody({ type: PushTokenDto })
  @ApiNoContentResponse()
  unregister(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(unregisterPushTokenSchema)) body: UnregisterPushTokenInput,
  ): Promise<void> {
    return this.notifications.unregisterToken(user.id, body.token);
  }
}
