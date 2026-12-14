import type { Database } from '@ambarci/db';
import type {
  CriticalStockList,
  CriticalStockQuery,
  MovementListQuery,
  ProductMovementList,
  ProductMovementQuery,
  ProductStock,
  RecentMovementList,
  StockListQuery,
  StockSummary,
  WarehouseStock,
} from '@ambarci/shared';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';

import { ApiException } from '../../common/api-exception.js';
import { DATABASE } from '../../database/database.module.js';
import type { ProductSummary } from '../catalog/catalog.repository.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import type { OrganizationContext } from '../organizations/organization-context.js';
import { OrganizationsService } from '../organizations/organizations.service.js';

/**
 * Stoğu okuyan ekranlar: depo bazında stok listesi, ürünün depolara göre stoğu ve hareket geçmişi. Ürün bilgisi catalog, stok ve
 * hareketler inventory modülünde; bu servis ikisini servisleri üzerinden birleştirir, tablolara doğrudan bakmaz
 * (modül sınırı). Stoğa yazmaz.
 */
@Injectable()
export class StockService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(OrganizationsService) private readonly organizations: OrganizationsService,
  ) {}

  /**
   * Depodaki stok: aktif ürünler (ürün listesindeki arama, süzme, sıralama ve sayfalama; stok olarak yalnızca bu depo)
   * ve her birinin bu depodaki miktarı.
   * Depoda hiç hareketi olmayan ürün 0 görünür. Çalışanın depo yetkisi controller'daki guard'da denetlenir.
   */
  async warehouseStock(organizationId: string, warehouseId: string, query: StockListQuery): Promise<WarehouseStock> {
    const warehouse = await this.inventory.getWarehouse(organizationId, warehouseId);
    const products = await this.catalog.listProducts(organizationId, { ...query, status: 'active' }, [warehouseId]);
    const levels = await this.inventory.stockLevels(
      organizationId,
      warehouseId,
      products.items.map((product) => ({ productId: product.id, minStock: product.minStock })),
    );
    const levelOf = new Map(levels.map((level) => [level.productId, level]));
    return {
      warehouse,
      items: products.items.map((product) => {
        const level = levelOf.get(product.id);
        if (!level) {
          throw new Error(`Ürünün stok satırı hesaplanmadı (${product.id}).`);
        }
        return {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          baseUnit: product.baseUnit,
          minStock: product.minStock,
          quantity: level.quantity,
          averageCost: level.averageCost,
          // Pasif depo kritik stok listesine girmez; burada da kritik sayılmaz.
          belowMinimum: warehouse.isActive && level.belowMinimum,
        };
      }),
      total: products.total,
      page: products.page,
      pageSize: products.pageSize,
    };
  }

  /**
   * Ürünün hareketleri, en yeni önce. Yönetici bütün depoların, çalışan yalnızca yetkili olduğu depoların
   * hareketlerini görür (depo bazında stok listesiyle aynı kural). Başka şirketin ürünü 404.
   */
  async productMovements(
    organization: OrganizationContext,
    productId: string,
    query: ProductMovementQuery,
  ): Promise<ProductMovementList> {
    await this.productSummary(organization.id, productId);
    const warehouseIds = await this.organizations.visibleWarehouseIds(organization);
    const { items, total } = await this.inventory.listProductMovements(organization.id, productId, {
      warehouseIds,
      warehouseId: query.warehouseId?.toLowerCase(),
      page: query.page,
      pageSize: query.pageSize,
    });
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Ürünün depolara göre stoğu ve toplamı (mobil ürün detayı; 4. haftada asistanın stok sorgusu aracı). Yönetici
   * bütün depoları, çalışan yalnızca yetkili olduğu depoları görür. Başka şirketin ürünü 404.
   */
  async productStock(organization: OrganizationContext, productId: string): Promise<ProductStock> {
    const product = await this.productSummary(organization.id, productId);
    const warehouseIds = await this.organizations.visibleWarehouseIds(organization);
    const rows = await this.inventory.productStockByWarehouse(
      organization.id,
      { productId: product.id, minStock: product.minStock },
      warehouseIds,
    );
    return {
      productId: product.id,
      baseUnit: product.baseUnit,
      minStock: product.minStock,
      total: rows[0]?.total ?? '0.000',
      warehouses: rows.map(({ id, name, type, isActive, quantity, averageCost, belowMinimum }) => ({
        warehouse: { id, name, type, isActive },
        quantity,
        averageCost,
        belowMinimum,
      })),
    };
  }

  /**
   * Kritik stoktaki ürünler, depo bazında (gösterge paneli, #87). Eşiği tanımlı aktif ürünler katalogdan, eşiğin
   * altındaki stok satırları inventory modülünden okunur; karşılaştırma SQL'de. Yönetici bütün aktif depoları, çalışan
   * yalnızca yetkili olduğu depoları görür.
   */
  async criticalStock(organization: OrganizationContext, query: CriticalStockQuery): Promise<CriticalStockList> {
    const [products, warehouseIds] = await Promise.all([
      this.catalog.listProductsWithMinStock(this.db, organization.id),
      this.organizations.visibleWarehouseIds(organization),
    ]);
    const { items, total } = await this.inventory.listBelowMinimum(
      organization.id,
      products.map((product) => ({ productId: product.id, minStock: product.minStock })),
      { warehouseIds, warehouseId: query.warehouseId?.toLowerCase(), page: query.page, pageSize: query.pageSize },
    );
    const productOf = new Map(products.map((product) => [product.id, product]));
    return {
      items: items.map((row) => {
        const product = productOf.get(row.productId);
        if (!product) {
          throw new Error(`Kritik stok satırının ürünü bulunamadı (${row.productId}).`);
        }
        return {
          product: { id: product.id, sku: product.sku, name: product.name, baseUnit: product.baseUnit },
          warehouse: { id: row.warehouseId, name: row.warehouseName },
          quantity: row.quantity,
          minStock: row.minStock,
        };
      }),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Şirketin son hareketleri, en yeni önce (gösterge paneli, #87). Yönetici bütün depoların, çalışan yalnızca yetkili
   * olduğu depoların hareketlerini görür (ürünün hareket geçmişiyle aynı kural). Ürün adları katalogdan okunur.
   */
  async recentMovements(organization: OrganizationContext, query: MovementListQuery): Promise<RecentMovementList> {
    const warehouseIds = await this.organizations.visibleWarehouseIds(organization);
    const { items, total } = await this.inventory.listRecentMovements(organization.id, {
      warehouseIds,
      warehouseId: query.warehouseId?.toLowerCase(),
      page: query.page,
      pageSize: query.pageSize,
    });
    const refs = await this.catalog.findProductRefs(
      this.db,
      organization.id,
      items.map((item) => item.productId),
    );
    const productOf = new Map(refs.map((product) => [product.id, product]));
    return {
      items: items.map(({ productId, ...movement }) => {
        const product = productOf.get(productId);
        if (!product) {
          throw new Error(`Hareketin ürünü bulunamadı (${productId}).`);
        }
        return { ...movement, product };
      }),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Gösterge panelinin stok özeti (#124): stok değeri ve bugünkü hareket sayısı. Yönetici bütün depoları, çalışan
   * yalnızca yetkili olduğu depoları görür (kritik stok ve son hareketlerle aynı kural). Hesap SQL'de.
   */
  async summary(organization: OrganizationContext): Promise<StockSummary> {
    const warehouseIds = await this.organizations.visibleWarehouseIds(organization);
    return this.inventory.stockSummary(organization.id, warehouseIds);
  }

  private async productSummary(organizationId: string, productId: string): Promise<ProductSummary> {
    const product = await this.catalog.findProductSummary(this.db, organizationId, productId);
    if (!product) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'PRODUCT_NOT_FOUND', 'Ürün bulunamadı.');
    }
    return product;
  }
}
