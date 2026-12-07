import type { AssistantUsage, AuthUser, UsageBudget } from '@ambarci/shared';
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

import { AiService } from '../ai/ai.service.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { CurrentOrganization, OrganizationScoped } from '../organizations/organization.decorators.js';

// Swagger için sınıf karşılıkları; alanlar packages/shared/src/assistant-usage.ts içindeki şemalarla aynı kalmak zorunda.

export class UsageBudgetDto implements UsageBudget {
  @ApiProperty({
    example: '0.4213',
    description: 'Bugün (Türkiye saatiyle) harcanan, dolar; sohbet ve belge okuma birlikte (ai_runs.cost_usd toplamı)',
  })
  usedUsd!: string;

  @ApiProperty({ example: '1.00', description: 'Günlük sınır, dolar' })
  limitUsd!: string;
}

export class AssistantUsageDto implements AssistantUsage {
  @ApiProperty({ type: UsageBudgetDto, description: 'Oturumdaki kullanıcının kendi harcaması' })
  user!: UsageBudgetDto;

  @ApiProperty({ type: UsageBudgetDto, description: 'Şirketin bütün kullanıcılarının harcaması' })
  organization!: UsageBudgetDto;
}

/**
 * Asistanın bugünkü kullanımı (#124): gösterge panelindeki kullanım kartı. Tutarlar, asistanı sınırda durduran bütçe
 * denetimiyle aynı sorgudan okunur. Model çağırmaz, bir şey yazmaz.
 */
@ApiTags('assistant')
@ApiBearerAuth()
@Controller('assistant')
export class AssistantUsageController {
  constructor(@Inject(AiService) private readonly ai: AiService) {}

  @Get('usage')
  @OrganizationScoped()
  @ApiOperation({ summary: 'Kullanıcının ve şirketinin bugünkü asistan harcaması (dolar) ve günlük sınırları' })
  @ApiOkResponse({ type: AssistantUsageDto })
  usage(@CurrentUser() user: AuthUser, @CurrentOrganization() organization: OrganizationContext): Promise<AssistantUsageDto> {
    return this.ai.dailyUsage(organization.id, user.id);
  }
}
