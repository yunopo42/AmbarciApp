import type { DbExecutor } from '@ambarci/db';
import type { Party, PartyType, Product, ProductInput, ProductList, ProductListQuery, ProductRef } from '@ambarci/shared';
import { Inject, Injectable } from '@nestjs/common';

import { CatalogRepository } from './catalog.repository.js';
import type {
  ProductSummary,
  ProductWithMinStock,
  StockChangeInput,
  ThresholdCrossing,
  UnitConversion,
  UnitConversionInput,
} from './catalog.repository.js';

export type { StockChangeInput, ThresholdCrossing } from './catalog.repository.js';
import { PartiesRepository } from './parties.repository.js';
import { ProductsRepository } from './products.repository.js';
import type { SimilarProduct } from './products.repository.js';
import { ProductsService } from './products.service.js';

/** Diğer modüllerin katalog tablolarına erişim yolu (modül sınırı: tablolar yalnızca bu modülün repository'sinde). */
@Injectable()
export class CatalogService {
  constructor(
    @Inject(CatalogRepository) private readonly repository: CatalogRepository,
    @Inject(ProductsRepository) private readonly products: ProductsRepository,
    @Inject(PartiesRepository) private readonly parties: PartiesRepository,
    @Inject(ProductsService) private readonly productList: ProductsService,
  ) {}

  /** Ürün, birimleriyle; bu şirkette yoksa (başka şirketinki de) null. Asistan, bulunamayan birimde seçenekleri söyler. */
  findProduct(organizationId: string, productId: string): Promise<Product | null> {
    return this.products.findById(organizationId, productId);
  }

  /**
   * Aktif cariler adda geçen ya da vergi numarasıyla başlayan metinle (cari listesindeki aramayla aynı, Türkçe harf
   * farkı gözetilmez); ada göre, en fazla `limit` kayıt (asistanın search_parties aracı).
   */
  async searchParties(organizationId: string, search: string, type: PartyType | undefined, limit: number): Promise<Party[]> {
    const result = await this.parties.list(organizationId, {
      search,
      ...(type ? { type } : {}),
      status: 'active',
      page: 1,
      pageSize: limit,
    });
    return result.items;
  }

  convertToBaseUnits(
    executor: DbExecutor,
    organizationId: string,
    lines: UnitConversionInput[],
  ): Promise<UnitConversion[]> {
    return this.repository.convertToBaseUnits(executor, organizationId, lines);
  }

  isActiveParty(executor: DbExecutor, organizationId: string, partyId: string): Promise<boolean> {
    return this.repository.isActiveParty(executor, organizationId, partyId);
  }

  findPartyName(executor: DbExecutor, organizationId: string, partyId: string): Promise<string | null> {
    return this.repository.findPartyName(executor, organizationId, partyId);
  }

  /** Ürünün ana birimi ve kritik eşiği; ürün bu şirkette yoksa (başka şirketinki de) null. */
  findProductSummary(executor: DbExecutor, organizationId: string, productId: string): Promise<ProductSummary | null> {
    return this.repository.findProductSummary(executor, organizationId, productId);
  }

  /** Kritik stok eşiği tanımlı aktif ürünler (gösterge panelinin kritik stok listesi). */
  listProductsWithMinStock(executor: DbExecutor, organizationId: string): Promise<ProductWithMinStock[]> {
    return this.repository.listProductsWithMinStock(executor, organizationId);
  }

  /** Kritik stok eşiğini aşağı geçen satırlar (#106, kritik stok bildirimi); karşılaştırma SQL'de. */
  findThresholdCrossings(executor: DbExecutor, organizationId: string, changes: StockChangeInput[]): Promise<ThresholdCrossing[]> {
    return this.repository.findThresholdCrossings(executor, organizationId, changes);
  }

  /** Ürünlerin kodu, adı ve ana birimi (son hareketler listesi); bu şirkette olmayan kimlik dönmez. */
  findProductRefs(executor: DbExecutor, organizationId: string, productIds: string[]): Promise<ProductRef[]> {
    return this.repository.findProductRefs(executor, organizationId, [...new Set(productIds)]);
  }

  /** İçe aktarmada dosyadaki SKU ve barkodlardan bu şirkette zaten kullanılanlar. */
  findTakenCodes(
    executor: DbExecutor,
    organizationId: string,
    codes: { skus: string[]; barcodes: string[] },
  ): Promise<{ skus: Set<string>; barcodes: Set<string> }> {
    return this.repository.findTakenCodes(executor, organizationId, codes);
  }

  /** Ürünleri birimleri ve adlarıyla toplu ekler; executor çağıranın transaction'ıdır (içe aktarma). */
  insertProducts(executor: DbExecutor, organizationId: string, inputs: ProductInput[]): Promise<{ id: string; sku: string }[]> {
    return this.products.insertMany(executor, organizationId, inputs);
  }

  /** Yazım hatalarına dayanıklı ürün araması, en iyi `limit` aday ve skorları (asistanın search_products aracı). */
  searchSimilarProducts(organizationId: string, query: string, limit: number): Promise<SimilarProduct[]> {
    return this.products.searchSimilar(organizationId, query, limit);
  }

  /** Ürünlerin ana birim dışındaki birimleri (irsaliye inceleme ekranının birim seçimi, #104). */
  listExtraUnits(organizationId: string, productIds: string[]): Promise<Map<string, string[]>> {
    return this.products.listExtraUnits(organizationId, [...new Set(productIds)]);
  }

  /**
   * Ürün listesi (arama, süzme, sıralama ve sayfalama ürün yönetimindekiyle aynı); depo bazında stok listesi bunun
   * üzerine kurulur. Stoğa göre süzme ve sıralama yalnızca `warehouseIds` depolarına bakar.
   */
  listProducts(organizationId: string, query: ProductListQuery, warehouseIds: string[] | null): Promise<ProductList> {
    return this.productList.listPage(organizationId, query, warehouseIds);
  }
}
