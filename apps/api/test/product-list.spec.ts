// Ürün listesinin sayfası hangi modülden gelir (#143)? Ada ya da SKU'ya göre sıralı, süzgeçsiz liste yalnızca katalogdan;
// stoğa göre süzme ya da sıralama istenirse seçimi inventory yapar. SQL'in kendisi gerçek veritabanında sınanır
// (test-db/summary.db.spec.ts).
import { productListQuerySchema } from '@ambarci/shared';
import type { Product } from '@ambarci/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProductsRepository } from '../src/modules/catalog/products.repository.js';
import { ProductsService } from '../src/modules/catalog/products.service.js';
import type { InventoryService } from '../src/modules/inventory/inventory.service.js';
import type { OrganizationsService } from '../src/modules/organizations/organizations.service.js';

const ORG = 'org-1';
const product = (id: string): Product => ({
  id,
  sku: id,
  name: id,
  baseUnit: 'adet',
  barcode: null,
  minStock: '10.000',
  isActive: true,
  units: [],
  aliases: [],
});

describe('Ürün listesinin sayfası', () => {
  const repository = { list: vi.fn(), listMatching: vi.fn(), findMany: vi.fn() };
  const inventory = { selectByStock: vi.fn() };
  const service = new ProductsService(
    repository as unknown as ProductsRepository,
    inventory as unknown as InventoryService,
    {} as OrganizationsService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockResolvedValue({ items: [product('a')], total: 1, page: 1, pageSize: 25 });
    repository.listMatching.mockResolvedValue([
      { productId: 'a', minStock: '10.000' },
      { productId: 'b', minStock: null },
    ]);
    repository.findMany.mockImplementation((_org: string, ids: string[]) => Promise.resolve(ids.map(product)));
    inventory.selectByStock.mockResolvedValue({ productIds: ['b', 'a'], total: 7 });
  });

  it('parametre verilmezse eskisi gibi: süzgeç yok, ada göre, stok sorgusu yapılmaz', async () => {
    const query = productListQuerySchema.parse({});
    expect(query).toMatchObject({ stock: 'all', sort: 'name', direction: 'asc', status: 'active', page: 1, pageSize: 25 });
    expect((await service.listPage(ORG, query, null)).total).toBe(1);
    expect(repository.list).toHaveBeenCalledOnce();
    expect(inventory.selectByStock).not.toHaveBeenCalled();
  });

  it("SKU'ya göre sıra stok bilgisi istemez", async () => {
    await service.listPage(ORG, productListQuerySchema.parse({ sort: 'sku', direction: 'desc' }), null);
    expect(repository.list).toHaveBeenCalledWith(ORG, expect.objectContaining({ sort: 'sku', direction: 'desc' }));
    expect(inventory.selectByStock).not.toHaveBeenCalled();
  });

  it('stok süzgeci: uyan ürünler istenen sırayla verilir, sayfayı ve toplamı inventory belirler', async () => {
    const query = productListQuerySchema.parse({ stock: 'critical', direction: 'desc', search: 'priz', page: '2', pageSize: '5' });
    const page = await service.listPage(ORG, query, ['depo-1']);
    expect(repository.listMatching).toHaveBeenCalledWith(ORG, expect.objectContaining({ search: 'priz', sort: 'name', direction: 'desc' }));
    expect(inventory.selectByStock).toHaveBeenCalledWith(
      ORG,
      [
        { productId: 'a', minStock: '10.000' },
        { productId: 'b', minStock: null },
      ],
      ['depo-1'],
      { stock: 'critical', byQuantity: null, page: 2, pageSize: 5 },
    );
    // Inventory'nin verdiği sıra korunur; toplam sayfadaki ürün sayısı değil, süzgece uyanların sayısıdır.
    expect(page.items.map((item) => item.id)).toEqual(['b', 'a']);
    expect(page).toMatchObject({ total: 7, page: 2, pageSize: 5 });
  });

  it("stok miktarına göre sıra: eşit miktarlar ada göre, A'dan Z'ye; yön yalnızca miktara uygulanır", async () => {
    await service.listPage(ORG, productListQuerySchema.parse({ sort: 'stock', direction: 'desc' }), null);
    expect(repository.listMatching).toHaveBeenCalledWith(ORG, expect.objectContaining({ sort: 'name', direction: 'asc' }));
    expect(inventory.selectByStock).toHaveBeenCalledWith(ORG, expect.anything(), null, {
      stock: 'all',
      byQuantity: 'desc',
      page: 1,
      pageSize: 25,
    });
  });
});
