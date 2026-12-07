import { deleteAccountSchema } from '@ambarci/shared';
import type { AuthUser } from '@ambarci/shared';
import { Body, Controller, Delete, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';

import { ApiErrorDto } from '../../common/api-error.dto.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { DeleteAccountDto } from './account.dto.js';
import { AccountService } from './account.service.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AccountController {
  constructor(@Inject(AccountService) private readonly account: AccountService) {}

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Oturumdaki kullanıcının hesabını kalıcı olarak siler; stok kayıtları kalır, kişi bağlantısı boşalır' })
  @ApiBody({ type: DeleteAccountDto })
  @ApiNoContentResponse()
  @ApiConflictResponse({ type: ApiErrorDto, description: 'Başka üyesi olan bir şirketin tek yöneticisi (LAST_ADMIN)' })
  @ApiBadGatewayResponse({ type: ApiErrorDto, description: 'Supabase hesabı silemedi (ACCOUNT_DELETION_FAILED)' })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto, description: 'Service role anahtarı yok (ACCOUNT_DELETION_NOT_CONFIGURED)' })
  async deleteMe(
    @CurrentUser() user: AuthUser,
    // Gövdenin tek işi onay metnidir; doğrulamadan geçmeyen istek buraya gelmez.
    @Body(new ZodValidationPipe(deleteAccountSchema)) _confirmed: unknown,
  ): Promise<void> {
    await this.account.deleteAccount(user.id);
  }
}
