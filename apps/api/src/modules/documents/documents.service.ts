import { createOperationSchema, documentExtractionSchema } from '@ambarci/shared';
import type {
  CreateDocumentOperationInput,
  CreateOperationInput,
  DocumentPartyCandidate,
  DocumentProductCandidate,
  DocumentReadItem,
  DocumentReadResult,
  Operation,
  ReadDocumentInput,
} from '@ambarci/shared';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';

import { ApiException } from '../../common/api-exception.js';
import { AiDocumentService } from '../ai/ai-document.service.js';
import { DOCUMENT_PROMPT_V1 } from '../ai/prompts/document.v1.js';
// Saf bir yardımcı (Zod şemasından strict JSON şeması); asistanın araç şemalarıyla aynı kurallar. Tablo değil.
import { toStrictJsonSchema } from '../assistant/tools/strict-json-schema.js';
import { CatalogService } from '../catalog/catalog.service.js';
import type { SimilarProduct } from '../catalog/products.repository.js';
import { OperationsService } from '../operations/operations.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { normalizeExtraction, supplierQueries } from './document-normalize.js';
import type { NormalizedItem } from './document-normalize.js';

/** Kalem başına gösterilen aday ürün sayısı. */
const PRODUCT_CANDIDATES = 3;
const SUPPLIER_CANDIDATES = 3;
/** Aynı anda aranan kalem sayısı (kalem başına en fazla iki arama). */
const MATCH_CONCURRENCY = 4;

/** Modele giden şema; bir kez üretilir (şema değişmez, structured outputs onu 24 saat önbellekte tutar). */
const EXTRACTION_JSON_SCHEMA = toStrictJsonSchema(documentExtractionSchema);

/**
 * İrsaliye okuma (#104): fotoğrafı okutur, okunan kalemler için katalogda aday arar ve incelenmiş kalemlerden onay
 * bekleyen giriş işlemi açar. Modelin işi yalnızca okumaktır; eşleştirmeyi sunucu önerir, kararı kullanıcı verir,
 * stok yalnızca onay ucundan değişir (mimari değişmez 1, 2 ve 11). Diğer modüllerin verisine onların servisleriyle
 * erişilir (modül sınırı).
 */
@Injectable()
export class DocumentsService {
  constructor(
    @Inject(AiDocumentService) private readonly ai: AiDocumentService,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(OperationsService) private readonly operations: OperationsService,
  ) {}

  async read(organization: OrganizationContext, userId: string, input: ReadDocumentInput): Promise<DocumentReadResult> {
    const { runId, output } = await this.ai.read(
      { organizationId: organization.id, userId },
      DOCUMENT_PROMPT_V1,
      input.image,
      documentExtractionSchema,
      EXTRACTION_JSON_SCHEMA,
    );
    const document = normalizeExtraction(output);
    const [items, supplierCandidates] = await Promise.all([
      this.matchItems(organization.id, document.items),
      this.matchSupplier(organization.id, document.supplierName),
    ]);
    return {
      readId: runId,
      isDeliveryNote: document.isDeliveryNote,
      documentNumber: document.documentNumber,
      documentDate: document.documentDate,
      supplierName: document.supplierName,
      supplierCandidates,
      items,
    };
  }

  /**
   * İncelenmiş kalemlerden onay bekleyen giriş işlemi (kaynak DOCUMENT). Okuma bu kullanıcının, bu şirketteki son 24
   * saatlik başarılı bir okuması olmalı: kaynak bilgisi istemcinin beyanına bırakılmaz. Kalemler ekrandaki işlem
   * formuyla aynı kurallardan ve aynı servisten geçer (ürün, birim, depo, cari, depo yetkisi).
   */
  async createOperation(
    organization: OrganizationContext,
    userId: string,
    input: CreateDocumentOperationInput,
  ): Promise<Operation> {
    if (!(await this.ai.hasRecentRead({ organizationId: organization.id, userId }, input.readId))) {
      throw new ApiException(
        HttpStatus.NOT_FOUND,
        'DOCUMENT_READ_NOT_FOUND',
        'Belge okuması bulunamadı ya da süresi geçti; fotoğrafı yeniden okut.',
      );
    }
    const request = toStockInRequest(input);
    return this.operations.create(organization.id, { kind: 'user', userId, role: organization.role }, request, 'DOCUMENT');
  }

  private async matchItems(organizationId: string, items: NormalizedItem[]): Promise<DocumentReadItem[]> {
    // Kalemler küçük gruplar hâlinde aranır: her arama kısa bir transaction açar; 50 kalemlik belge bağlantı havuzunu
    // (Supabase session pooler) bir anda doldurmasın.
    const candidateLists: SimilarProduct[][] = [];
    for (let start = 0; start < items.length; start += MATCH_CONCURRENCY) {
      const group = items.slice(start, start + MATCH_CONCURRENCY);
      candidateLists.push(...(await Promise.all(group.map((item) => this.productCandidates(organizationId, item)))));
    }
    const extraUnits = await this.catalog.listExtraUnits(
      organizationId,
      candidateLists.flatMap((candidates) => candidates.map((candidate) => candidate.id)),
    );
    return items.map((item, index) => ({
      ...item,
      candidates: (candidateLists[index] ?? []).map(
        (candidate): DocumentProductCandidate => ({
          productId: candidate.id,
          sku: candidate.sku,
          name: candidate.name,
          baseUnit: candidate.baseUnit,
          units: [candidate.baseUnit, ...(extraUnits.get(candidate.id) ?? [])],
          score: candidate.score,
          matchedAlias: candidate.matchedAlias,
        }),
      ),
    }));
  }

  /**
   * Önce belgedeki kodla (stok kodu ya da barkod tam eşleşirse skor 1), sonra adla benzerlik araması. Aynı ürün iki
   * yoldan bulunursa yüksek skorlu kalır; en iyi 3 aday. Asistanın search_products aracıyla aynı sorgu.
   */
  private async productCandidates(organizationId: string, item: NormalizedItem): Promise<SimilarProduct[]> {
    const [byCode, byName] = await Promise.all([
      item.code ? this.catalog.searchSimilarProducts(organizationId, item.code, PRODUCT_CANDIDATES) : [],
      item.name ? this.catalog.searchSimilarProducts(organizationId, item.name, PRODUCT_CANDIDATES) : [],
    ]);
    const best = new Map<string, SimilarProduct>();
    // Kod araması yalnızca tam eşleşmede anlamlı; kodun adlara trigram benzerliği gürültüdür.
    for (const candidate of [...byCode.filter((product) => product.score >= 1), ...byName]) {
      const current = best.get(candidate.id);
      if (!current || candidate.score > current.score) {
        best.set(candidate.id, candidate);
      }
    }
    return [...best.values()].sort((a, b) => b.score - a.score).slice(0, PRODUCT_CANDIDATES);
  }

  private async matchSupplier(organizationId: string, supplierName: string | null): Promise<DocumentPartyCandidate[]> {
    for (const query of supplierQueries(supplierName)) {
      const parties = await this.catalog.searchParties(organizationId, query, 'SUPPLIER', SUPPLIER_CANDIDATES);
      if (parties.length > 0) {
        return parties.map((party) => ({ partyId: party.id, name: party.name }));
      }
    }
    return [];
  }
}

/** Ekrandaki işlem formuyla aynı kurallar (ör. miktar sıfır olamaz); hata kalem numarasıyla döner. */
function toStockInRequest(input: CreateDocumentOperationInput): CreateOperationInput {
  const parsed = createOperationSchema.safeParse({
    type: 'STOCK_IN',
    ...(input.partyId ? { partyId: input.partyId } : {}),
    ...(input.note ? { note: input.note } : {}),
    items: input.items,
  });
  if (!parsed.success) {
    throw new ApiException(
      HttpStatus.BAD_REQUEST,
      'VALIDATION_FAILED',
      'İstek geçersiz.',
      parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return parsed.data;
}
