import type { Product, ProductInput, ProductList, ProductListQuery, ProductListWithStock } from '@ambarci/shared';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';

import { ApiException } from '../../common/api-exception.js';
import { postgresErrorOf } from '../../common/postgres-error.js';
import { InventoryService } from '../inventory/inventory.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { ProductsRepository } from './products.repository.js';

// Veritabanı kısıtı → kullanıcıya gösterilecek hata. Benzersizlik ve yabancı anahtarlar son savunma hattıdır;
// API aynı kuralı önceden ayrıca kontrol etmez, kısıtın adına bakarak anlamlı bir 409 döner.
const CONFLICTS: Record<string, { code: string; message: string }> = {
  products_org_sku_key: { code: 'PRODUCT_SKU_TAKEN', message: 'Bu ürün kodu (SKU) başka bir üründe kullanılıyor.' },
  products_org_barcode_key: { code: 'PRODUCT_BARCODE_TAKEN', message: 'Bu barkod başka bir üründe kullanılıyor.' },
  product_units_org_barcode_key: { code: 'UNIT_BARCODE_TAKEN', message: 'Bu birim barkodu başka bir üründe kullanılıyor.' },
  operation_items_unit_fk: {
    code: 'UNIT_IN_USE',
    message: 'Silinmek ya da adı değiştirilmek istenen birim işlemlerde kullanılmış; yeni bir birim ekleyin.',
  },
};

@Injectable()
export class ProductsService {
  constructor(
    @Inject(ProductsRepository) private readonly repository: ProductsRepository,
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(OrganizationsService) private readonly organizations: OrganizationsService,
  ) {}

  /**
   * Ürün listesinin bir sayfası. `warehouseIds` stoğun hangi depolarda arandığıdır: null bütün depolar (yönetici), tek
   * depo depo stoğu ekranı, boş liste hiçbir depo.
   *
   * Ada ya da SKU'ya göre sıralı süzgeçsiz liste tek modülün işidir ve doğrudan katalogdan gelir. Stoğa göre süzme ya da
   * sıralama iki modülün bilgisini ister (#143): katalog uyan ürünleri ve eşiklerini verir, inventory miktarı SQL'de
   * karşılaştırıp sayfaya düşen kimlikleri seçer, katalog o ürünleri döner. Hiçbir modül diğerinin tablosuna bakmaz.
   */
  async listPage(organizationId: string, query: ProductListQuery, warehouseIds: string[] | null): Promise<ProductList> {
    const { stock, sort, direction, page, pageSize } = query;
    if (stock === 'all' && sort !== 'stock') {
      return this.repository.list(organizationId, { ...query, sort });
    }
    const matching = await this.repository.listMatching(organizationId, {
      ...query,
      // Stoğa göre sırada eşit miktarlar ada göre (A'dan Z'ye) dizilir.
      ...(sort === 'stock' ? { sort: 'name', direction: 'asc' } : { sort }),
    });
    const selected = await this.inventory.selectByStock(organizationId, matching, warehouseIds, {
      stock,
      byQuantity: sort === 'stock' ? direction : null,
      page,
      pageSize,
    });
    return {
      items: await this.repository.findMany(organizationId, selected.productIds),
      total: selected.total,
      page,
      pageSize,
    };
  }

  /**
   * Ürün yönetimi listesi, her ürünün görünen depolardaki stoğuyla (#124). Yönetici bütün depoları, çalışan yalnızca
   * yetkili olduğu depoları görür. Stok inventory modülünün servisinden okunur; toplam ve eşik karşılaştırması SQL'de.
   * Pasif ürün kritik sayılmaz (kritik stok listesiyle aynı kural): eşiği bu hesaba gönderilmez.
   */
  async listWithStock(organization: OrganizationContext, query: ProductListQuery): Promise<ProductListWithStock> {
    const warehouseIds = await this.organizations.visibleWarehouseIds(organization);
    const page = await this.listPage(organization.id, query, warehouseIds);
    const totals = await this.inventory.productTotals(
      organization.id,
      page.items.map((product) => ({ productId: product.id, minStock: product.isActive ? product.minStock : null })),
      warehouseIds,
    );
    const totalOf = new Map(totals.map((row) => [row.productId, row]));
    return {
      ...page,
      items: page.items.map((product) => {
        const total = totalOf.get(product.id);
        if (!total) {
          throw new Error(`Ürünün stok toplamı hesaplanmadı (${product.id}).`);
        }
        const { stockTotal, belowMinimum, criticalWarehouses } = total;
        return { ...product, stockTotal, belowMinimum, criticalWarehouses };
      }),
    };
  }

  async get(organizationId: string, productId: string): Promise<Product> {
    const product = await this.repository.findById(organizationId, productId);
    if (!product) {
      throw productNotFound();
    }
    return product;
  }

  create(organizationId: string, input: ProductInput): Promise<Product> {
    return withConflicts(() => this.repository.create(organizationId, input));
  }

  /**
   * Ürünü günceller. Ürün silinmez; pasife almak için isActive: false gönderilir. Hareketi olan ürünün ana birimi
   * değiştirilemez: stok ve hareketler o birimde tutulduğu için geçmiş anlamsızlaşırdı.
   */
  async update(organizationId: string, productId: string, input: ProductInput): Promise<Product> {
    const current = await this.get(organizationId, productId);
    if (current.baseUnit !== input.baseUnit && (await this.inventory.productHasMovements(organizationId, productId))) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        'BASE_UNIT_LOCKED',
        'Stok hareketi olan ürünün ana birimi değiştirilemez.',
      );
    }
    const updated = await withConflicts(() => this.repository.update(organizationId, productId, input));
    if (!updated) {
      throw productNotFound();
    }
    return updated;
  }
}

async function withConflicts<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    const { constraint } = postgresErrorOf(error);
    const conflict = constraint ? CONFLICTS[constraint] : undefined;
    if (conflict) {
      throw new ApiException(HttpStatus.CONFLICT, conflict.code, conflict.message);
    }
    throw error;
  }
}

function productNotFound(): ApiException {
  // Başka şirketin ürünü de aynı cevabı alır: varlığı sızmaz.
  return new ApiException(HttpStatus.NOT_FOUND, 'PRODUCT_NOT_FOUND', 'Ürün bulunamadı.');
}
