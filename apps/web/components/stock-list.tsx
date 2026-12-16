'use client';

import { isZeroDecimal } from '@ambarci/api-client';
import type { ProductSort, SortDirection, StockFilter, StockLevel } from '@ambarci/shared';
import { createColumnHelper } from '@tanstack/react-table';
import type { OnChangeFn, PaginationState } from '@tanstack/react-table';
import { Check, ClockArrowDown, Package, Plus, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { OrganizationGate } from '@/components/organization-gate';
import { PageHeader } from '@/components/page-header';
import { StockFilterControl } from '@/components/stock-filter-control';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { FilterSelect } from '@/components/ui/filter-select';
import { Notice } from '@/components/ui/notice';
import { SearchInput } from '@/components/ui/search-input';
import { usePendingCount } from '@/components/use-pending-count';
import { useWarehouses } from '@/components/use-warehouses';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';

// Stok durumu: seçili deponun stoğu. Arama, stok süzgeci, sıralama (#143) ve sayfalama sunucuda; düzeni Ürünler ekranıyla
// aynı. Dar sayfa alanında (container query) SKU, eşik, durum ve maliyet kolonları gizlenir; rozet miktarın altına iner.

const PAGE_SIZE = 25;

const column = createColumnHelper<typeof dataTableFeatures, StockLevel>();

/**
 * Stok durumu rozeti. Renk tek başına anlam taşımaz: rozetin metni durumu söyler (docs/tasarim.md). Kritik sayılmayan
 * sıfır stok (ürün bu depoya hiç girmemiş, eşik 0 ya da depo pasif) "Yeterli" değil, "Stokta yok" yazılır.
 */
function StockBadge({ level }: { level: StockLevel }): JSX.Element | null {
  if (level.belowMinimum) {
    return <Badge variant="critical">Kritik</Badge>;
  }
  if (isZeroDecimal(level.quantity)) {
    return <Badge variant="muted">Stokta yok</Badge>;
  }
  return level.minStock === null ? null : <Badge variant="applied">Yeterli</Badge>;
}

const stockColumns: DataTableColumns<StockLevel> = column.columns([
  column.accessor('name', {
    header: 'Ürün',
    cell: ({ row }) => (
      <Link
        href={`/products/${row.original.productId}`}
        className="flex min-w-36 flex-col gap-0.5 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-action"
      >
        <span className="text-body-md-medium text-text">{row.original.name}</span>
        <span className="text-label-md font-normal text-text-muted tabular-nums @xl:hidden">{row.original.sku}</span>
      </Link>
    ),
    meta: { sortKey: 'name' },
  }),
  column.accessor('sku', {
    header: 'SKU',
    cell: (info) => <span className="whitespace-nowrap text-text-muted tabular-nums">{info.getValue()}</span>,
    meta: { className: 'hidden @xl:table-cell', sortKey: 'sku' },
  }),
  column.accessor('quantity', {
    header: 'Miktar',
    cell: ({ row }) => (
      <span className="inline-flex flex-col items-end gap-1 whitespace-nowrap">
        <span className="text-body-md-medium text-text">
          {formatDecimal(row.original.quantity)} {row.original.baseUnit}
        </span>
        <span className="@xl:hidden">
          <StockBadge level={row.original} />
        </span>
      </span>
    ),
    meta: { className: 'text-right tabular-nums', sortKey: 'stock' },
  }),
  column.accessor('minStock', {
    header: 'Kritik eşik',
    cell: ({ row }) =>
      row.original.minStock === null ? (
        <span className="text-text-subtle">—</span>
      ) : (
        <span className="whitespace-nowrap text-text-muted">
          {formatDecimal(row.original.minStock)} {row.original.baseUnit}
        </span>
      ),
    meta: { className: 'hidden text-right tabular-nums @xl:table-cell' },
  }),
  column.accessor('belowMinimum', {
    header: 'Durum',
    cell: ({ row }) => <StockBadge level={row.original} />,
    meta: { className: 'hidden @xl:table-cell' },
  }),
  column.accessor('averageCost', {
    header: 'Ort. maliyet',
    cell: ({ row }) => <span className="whitespace-nowrap text-text-muted">{formatDecimal(row.original.averageCost)} ₺</span>,
    meta: { className: 'hidden text-right tabular-nums @4xl:table-cell' },
  }),
  column.display({
    id: 'movements',
    header: () => <span className="sr-only">Hareketler</span>,
    cell: ({ row }) => (
      <Link
        href={`/products/${row.original.productId}#hareketler`}
        className={buttonVariants({ variant: 'ghost', size: 'sm' })}
        aria-label={`${row.original.name}: hareket geçmişi`}
      >
        <ClockArrowDown aria-hidden />
        Hareketler
      </Link>
    ),
    meta: { className: 'hidden w-0 text-right @4xl:table-cell' },
  }),
]);

/** Depo bazında stok. Çalışan yalnızca yetkili olduğu depoları görür (API'de de denetlenir). */
export function StockList(): JSX.Element {
  return (
    <>
      <PageHeader
        title="Stok durumu"
        description="Depo bazında ürün miktarları. Stok yalnızca onaylanan işlemlerle değişir."
        actions={
          <Link href="/operations/new" className={buttonVariants()}>
            <Plus aria-hidden />
            Yeni stok işlemi
          </Link>
        }
      />
      <OrganizationGate>
        {() => (
          <>
            <PendingNotice />
            <StockBrowser />
          </>
        )}
      </OrganizationGate>
    </>
  );
}

/** Bekleyen işlem varken bu ekrandaki miktarlar henüz onları içermez; şerit bunu söyler ve onay kuyruğuna götürür. */
function PendingNotice(): JSX.Element | null {
  const { count } = usePendingCount();
  return count ? (
    <Notice tone="pending" href="/approvals" linkLabel="Onay kuyruğunu aç">
      {count} işlem onay bekliyor. Onaylanana kadar buradaki stok değişmez.
    </Notice>
  ) : null;
}

function StockBrowser(): JSX.Element {
  const warehouses = useWarehouses();
  // Depolar ekranındaki "Stoğu gör" sayfayı ?warehouse=<id> ile açar; yetkisiz ya da bilinmeyen depo yok sayılır.
  const initialWarehouseId = useSearchParams().get('warehouse') ?? '';
  const [warehouseId, setWarehouseId] = useState(initialWarehouseId);
  const [search, setSearch] = useState('');
  const [stock, setStock] = useState<StockFilter>('all');
  const [order, setOrder] = useState<{ sort: ProductSort; direction: SortDirection }>({ sort: 'name', direction: 'asc' });
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  const debouncedSearch = useDebouncedValue(search.trim());
  const selected = warehouses.permitted.some((warehouse) => warehouse.id === warehouseId)
    ? warehouseId
    : (warehouses.permitted[0]?.id ?? '');

  if (warehouses.isPending) {
    return (
      <p aria-live="polite" className="text-text-muted">
        Depolar yükleniyor…
      </p>
    );
  }
  if (warehouses.error) {
    return <Alert>{warehouses.error}</Alert>;
  }
  if (!selected) {
    return <Alert>Stoğunu görebileceğin bir depo yok. Yöneticin Ekip ekranından sana depo yetkisi verebilir.</Alert>;
  }

  // Süzgeç, sıra ya da depo değişince ilk sayfaya dönülür.
  function resetPage(): void {
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:max-w-md">
          <label htmlFor="stock-search" className="sr-only">
            Stokta ara
          </label>
          <SearchInput
            id="stock-search"
            placeholder="Ad, SKU, barkod ya da alternatif ad"
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <WarehouseStockFilter
            warehouseId={selected}
            search={debouncedSearch}
            value={stock}
            onChange={(next) => {
              setStock(next);
              resetPage();
            }}
          />
          <FilterSelect
            id="stock-warehouse"
            label="Depo"
            value={selected}
            allLabel={null}
            onChange={(next) => {
              setWarehouseId(next);
              resetPage();
            }}
          >
            {warehouses.permitted.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.isActive ? warehouse.name : `${warehouse.name} (pasif)`}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>
      <WarehouseStockTable
        warehouseId={selected}
        search={debouncedSearch}
        stock={stock}
        order={order}
        onOrderChange={(sort, direction) => {
          setOrder({ sort, direction });
          resetPage();
        }}
        pagination={pagination}
        onPaginationChange={setPagination}
      />
    </div>
  );
}

/** Stok süzgeci ve yanındaki sayılar; sayılar seçili depo ve aramayla hesaplanır. */
function WarehouseStockFilter({
  warehouseId,
  search,
  value,
  onChange,
}: {
  warehouseId: string;
  search: string;
  value: StockFilter;
  onChange: (value: StockFilter) => void;
}): JSX.Element {
  return (
    <StockFilterControl
      name="warehouse-stock"
      value={value}
      criticalCount={useWarehouseCount(warehouseId, 'critical', search)}
      outCount={useWarehouseCount(warehouseId, 'out', search)}
      onChange={onChange}
    />
  );
}

/** O stok durumundaki ürün sayısı (listenin `total` alanı). Depo değişince eski deponun sayısı gösterilmez. */
function useWarehouseCount(warehouseId: string, stock: StockFilter, search: string): number | null {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/warehouses/{warehouseId}/stock', {
    params: { path: { warehouseId }, query: { search: search || undefined, stock, pageSize: 1 } },
  });
  return query.data?.total ?? null;
}

function WarehouseStockTable({
  warehouseId,
  search,
  stock,
  order,
  onOrderChange,
  pagination,
  onPaginationChange,
}: {
  warehouseId: string;
  search: string;
  stock: StockFilter;
  order: { sort: ProductSort; direction: SortDirection };
  onOrderChange: (sort: ProductSort, direction: SortDirection) => void;
  pagination: PaginationState;
  onPaginationChange: OnChangeFn<PaginationState>;
}): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery(
    'get',
    '/v1/warehouses/{warehouseId}/stock',
    {
      params: {
        path: { warehouseId },
        query: {
          search: search || undefined,
          stock,
          ...order,
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
        },
      },
    },
    // Süzgeç, sıra ya da sayfa değişince önceki sonuç soluk kalır. Depo değişince kalmaz: başka deponun miktarı, kısa
    // süreliğine de olsa, seçili deponunki sanılmasın.
    { placeholderData: (previous) => (previous?.warehouse.id === warehouseId ? previous : undefined) },
  );

  if (query.isError) {
    return <Alert>{errorMessage(query.error)}</Alert>;
  }
  if (query.isPending) {
    return (
      <p aria-live="polite" className="text-text-muted">
        Stok yükleniyor…
      </p>
    );
  }
  if (query.data.total === 0 && !query.isPlaceholderData) {
    return (
      <Card className="py-6">
        <StockEmptyState search={search} stock={stock} />
      </Card>
    );
  }
  return (
    <div className="@container">
      <DataTable
        label={`${query.data.warehouse.name} stoğu`}
        columns={stockColumns}
        data={query.data.items}
        getRowId={(level) => level.productId}
        emptyMessage="Bu sayfada ürün yok."
        pagination={{ state: pagination, onChange: onPaginationChange, rowCount: query.data.total }}
        sorting={{ ...order, onChange: onOrderChange }}
        isFetching={query.isPlaceholderData}
      />
    </div>
  );
}

function StockEmptyState({ search, stock }: { search: string; stock: StockFilter }): JSX.Element {
  if (search) {
    return (
      <EmptyState
        icon={SearchX}
        title={`“${search}” için ${stock === 'all' ? '' : stock === 'critical' ? 'kritik stokta ' : 'stokta olmayan '}ürün yok`}
        text="Arama ad, SKU, barkod ve alternatif adlara bakar."
      />
    );
  }
  if (stock === 'critical') {
    return (
      <EmptyState
        tone="success"
        icon={Check}
        title="Bu depoda kritik stokta ürün yok"
        text="Stoğu kritik eşiğin altına düşen ürün olunca burada listelenir."
      />
    );
  }
  if (stock === 'out') {
    return (
      <EmptyState
        tone="success"
        icon={Check}
        title="Bu depoda stokta olmayan ürün yok"
        text="Stoğu sıfır olan ya da bu depoya hiç girmemiş ürün olunca burada listelenir."
      />
    );
  }
  return <EmptyState icon={Package} title="Henüz aktif ürün yok" text="Ürün eklenince bu depodaki miktarı burada görünür." />;
}
