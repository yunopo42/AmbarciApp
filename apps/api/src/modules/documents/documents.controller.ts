import { createDocumentOperationSchema, readDocumentSchema } from '@ambarci/shared';
import type { AuthUser, CreateDocumentOperationInput, ReadDocumentInput } from '@ambarci/shared';
import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import { ApiErrorDto } from '../../common/api-error.dto.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { OperationDto } from '../operations/operations.dto.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { CurrentOrganization, OrganizationScoped } from '../organizations/organization.decorators.js';
import { CreateDocumentOperationDto, DocumentReadResultDto, ReadDocumentDto } from './documents.dto.js';
import { DocumentsService } from './documents.service.js';

@ApiTags('documents')
@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(@Inject(DocumentsService) private readonly documents: DocumentsService) {}

  @Post('read')
  @HttpCode(HttpStatus.OK)
  @OrganizationScoped()
  @ApiOperation({
    summary:
      'İrsaliye fotoğrafından başlık bilgilerini ve kalemleri okur, kalemler için katalogda aday ürün arar. Stok ve işlem değişmez; fotoğraf saklanmaz',
  })
  @ApiBody({ type: ReadDocumentDto })
  @ApiOkResponse({ type: DocumentReadResultDto })
  @ApiUnprocessableEntityResponse({ type: ApiErrorDto, description: 'Model belgeyi okumayı reddetti (DOCUMENT_REFUSED)' })
  @ApiTooManyRequestsResponse({ type: ApiErrorDto, description: 'Günlük asistan bütçesi doldu (AI_BUDGET_EXCEEDED)' })
  @ApiBadGatewayResponse({ type: ApiErrorDto, description: 'Modelin cevabı kullanılamadı ya da yarım kaldı' })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto, description: 'Model şu anda kullanılamıyor' })
  read(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() organization: OrganizationContext,
    @Body(new ZodValidationPipe(readDocumentSchema)) body: ReadDocumentInput,
  ): Promise<DocumentReadResultDto> {
    return this.documents.read(organization, user.id, body);
  }

  @Post('operations')
  @OrganizationScoped()
  @ApiOperation({
    summary:
      'İncelenmiş irsaliye kalemlerinden giriş işlemi açar (kaynak DOCUMENT); onay bekler, stok değişmez',
  })
  @ApiBody({ type: CreateDocumentOperationDto })
  @ApiCreatedResponse({ type: OperationDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'Okuma bulunamadı, başkasının ya da 24 saatten eski (DOCUMENT_READ_NOT_FOUND)' })
  @ApiUnprocessableEntityResponse({ type: ApiErrorDto, description: 'Kalemlerde ürün, birim ya da depo geçersiz' })
  createOperation(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() organization: OrganizationContext,
    @Body(new ZodValidationPipe(createDocumentOperationSchema)) body: CreateDocumentOperationInput,
  ): Promise<OperationDto> {
    return this.documents.createOperation(organization, user.id, body);
  }
}
