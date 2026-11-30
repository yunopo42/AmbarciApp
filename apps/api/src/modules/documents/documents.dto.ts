import { DOCUMENT_IMAGE_MEDIA_TYPES, MAX_DOCUMENT_IMAGE_BASE64_LENGTH } from '@ambarci/shared';
import type {
  CreateDocumentOperationInput,
  DocumentImageMediaType,
  DocumentPartyCandidate,
  DocumentProductCandidate,
  DocumentReadItem,
  DocumentReadResult,
  ReadDocumentInput,
} from '@ambarci/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Swagger için sınıf karşılıkları; alanlar packages/shared/src/documents.ts ile aynı kalmak zorunda (implements).

export class DocumentImageDto {
  @ApiProperty({ enum: DOCUMENT_IMAGE_MEDIA_TYPES, example: 'image/jpeg' })
  mediaType!: DocumentImageMediaType;

  @ApiProperty({
    maxLength: MAX_DOCUMENT_IMAGE_BASE64_LENGTH,
    description: 'Görüntü, base64. Telefon göndermeden önce küçültür (uzun kenar en fazla 2000 px). Sunucuda saklanmaz.',
  })
  data!: string;
}

export class ReadDocumentDto implements ReadDocumentInput {
  @ApiProperty({ type: DocumentImageDto })
  image!: DocumentImageDto;
}

export class DocumentProductCandidateDto implements DocumentProductCandidate {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ example: 'KBL-NYM-325' })
  sku!: string;

  @ApiProperty({ example: 'NYM kablo 3x2,5' })
  name!: string;

  @ApiProperty({ example: 'metre' })
  baseUnit!: string;

  @ApiProperty({ type: [String], example: ['metre', 'makara'], description: 'Ana birim ve tanımlı diğer birimler' })
  units!: string[];

  @ApiProperty({ example: 0.82, description: '0–1 benzerlik; sıralama içindir, ekranda yüzde olarak gösterilmez' })
  score!: number;

  @ApiProperty({ nullable: true, type: String, description: 'Aday bir alternatif adla bulunduysa o ad' })
  matchedAlias!: string | null;
}

export class DocumentPartyCandidateDto implements DocumentPartyCandidate {
  @ApiProperty({ format: 'uuid' })
  partyId!: string;

  @ApiProperty({ example: 'ABC Elektrik' })
  name!: string;
}

export class DocumentReadItemDto implements DocumentReadItem {
  @ApiProperty({ nullable: true, type: String, example: 'NYM 3x2,5 kablo', description: 'Belgede yazdığı gibi; okunamadıysa boş' })
  name!: string | null;

  @ApiProperty({ nullable: true, type: String, description: 'Belgedeki ürün kodu ya da barkod' })
  code!: string | null;

  @ApiProperty({ nullable: true, type: String, example: '250', description: 'İşlem biçiminde miktar; okunamadıysa boş' })
  quantity!: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'm' })
  unit!: string | null;

  @ApiProperty({ description: 'Bir alan okunamadı; kullanıcı doldurmadan işlem açılamaz' })
  unreadable!: boolean;

  @ApiProperty({ type: [DocumentProductCandidateDto], maxItems: 3 })
  candidates!: DocumentProductCandidateDto[];
}

export class DocumentReadResultDto implements DocumentReadResult {
  @ApiProperty({ format: 'uuid', description: 'Okumanın kaydı; işlem açılırken gönderilir' })
  readId!: string;

  @ApiProperty({ description: 'Görüntü irsaliye değilse false ve kalem yok' })
  isDeliveryNote!: boolean;

  @ApiProperty({ nullable: true, type: String, example: 'A-004512' })
  documentNumber!: string | null;

  @ApiProperty({ nullable: true, type: String, example: '2026-12-01', description: 'YYYY-AA-GG' })
  documentDate!: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'ABC Elektrik San. ve Tic. Ltd. Şti.' })
  supplierName!: string | null;

  @ApiProperty({ type: [DocumentPartyCandidateDto], maxItems: 3 })
  supplierCandidates!: DocumentPartyCandidateDto[];

  @ApiProperty({ type: [DocumentReadItemDto] })
  items!: DocumentReadItemDto[];
}

export class DocumentOperationItemDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ format: 'uuid', description: 'Malın girdiği depo' })
  warehouseId!: string;

  @ApiProperty({ example: '250', description: 'Girilen birimde miktar (ondalık ayırıcı nokta)' })
  quantity!: string;

  @ApiPropertyOptional({ example: 'makara', description: 'Girilen birim; verilmezse ürünün ana birimi' })
  unit?: string;

  @ApiPropertyOptional({ example: '12.50', description: 'Girilen birim başına maliyet' })
  unitCost?: string;
}

export class CreateDocumentOperationDto implements CreateDocumentOperationInput {
  @ApiProperty({ format: 'uuid', description: 'POST /v1/documents/read cevabındaki readId' })
  readId!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Tedarikçi (cari)' })
  partyId?: string;

  @ApiPropertyOptional({ maxLength: 500, example: 'İrsaliye A-004512' })
  note?: string;

  @ApiProperty({ type: [DocumentOperationItemDto], minItems: 1, maxItems: 100 })
  items!: DocumentOperationItemDto[];
}
