'use client';

import type { ProductMovement } from '@ambarci/shared';
import { keepPreviousData } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import type { PaginationState } from '@tanstack/react-table';
import { ChevronRight, History } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { Alert } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { FilterSelect } from '@/components/ui/filter-select';
import { useWarehouses } from '@/components/use-warehouses';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal } from '@/lib/format';
import { formatDateTime, MOVEMENT_TYPE_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

/** Stok durumu ve ürün paneli bu bölümü doğrudan açar: /products/{id}#hareketler. */
const SECTION_ID = 'hareketler';

const column = createColumnHelper<typeof dataTableFeatures, ProductMovement>();

const movementColumns: DataTableColumns<ProductMovement> = column.columns([
  column.accessor('createdAt', {
    header: 'Tarih',
    cell: ({ row }) => (
      <span className="flex flex-col gap-0.5">
        <span className="@xl:whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>
        {/* Dar kartta Hareket ve Depo sütunları çizilmez; bilgi tarihin altına iner. */}
        <span className="text-label-md font-normal text-text-muted @xl:hidden">
          {MOVEMENT_TYPE_LABELS[row.original.type]} · {row.original.warehouse.name}
        </span>
      </span>
    ),
  }),
  column.accessor('type', {
    header: 'Hareket',
    cell: (info) => MOVEMENT_TYPE_LABELS[info.getValue()],
    meta: { className: 'hidden @xl:table-cell' },
  }),
  column.accessor((movement) => movement.warehouse.name, {
    id: 'warehouse',
    header: 'Depo',
    cell: (info) => <span className="text-text-muted">{info.getValue()}</span>,
    meta: { className: 'hidden @xl:table-cell' },
  }),
  column.accessor('quantityChange', {
    header: 'Değişim',
    // İşaret metnin içinde (+ / −): renk tek başına yönü anlatmaz.
    cell: (info) => (
      <span className={cn('text-body-md-medium', info.getValue().startsWith('-') ? 'text-critical' : 'text-applied')}>
        {formatDecimal(info.getValue(), { signed: true })}
      </span>
    ),
    meta: { className: 'text-right tabular-nums' },
  }),
  column.accessor('quantityAfter', {
    header: 'Sonraki stok',
    cell: (info) => formatDecimal(info.getValue()),
    meta: { className: 'hidden text-right tabular-nums @xl:table-cell' },
  }),
  column.accessor('unitCost', {
    header: 'Birim maliyet',
    cell: (info) => <span className="whitespace-nowrap text-text-muted">{formatDecimal(info.getValue())} ₺</span>,
    meta: { className: 'hidden text-right tabular-nums @3xl:table-cell' },
  }),
  column.display({
    id: 'operation',
    header: () => <span className="sr-only">İşlem</span>,
    cell: ({ row }) => (
      <Link
        href={`/operations/${row.original.operationId}`}
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'px-2' })}
        aria-label={`${formatDateTime(row.original.createdAt)} hareketinin işlemini aç`}
      >
        <ChevronRight aria-hidden />
      </Link>
    ),
    meta: { className: 'w-0 text-right' },
  }),
]);

/**
 * Ürünün hareket geçmişi (en yeni önce), isteğe bağlı depo süzgeciyle. Çalışan yalnızca yetkili olduğu depoların
 * hareketlerini görür; süzgeç de yalnızca o depoları listeler.
 */
export function ProductMovements({ productId, baseUnit }: { productId: string; baseUnit: string }): JSX.Element {
  const warehouses = useWarehouses();
  const [warehouseId, setWarehouseId] = useState('');
  const sectionRef = useRef<HTMLDivElement>(null);

  const scrolled = useRef(false);

  // Sayfa açılırken bu bölüm henüz yoktur (ürün yükleniyor); tarayıcı adresteki #hareketler'e kendisi kaydıramaz.
  // Tablo gelince bir kez kaydırılır: daha önce sayfa kısadır, bölüm yukarı çıkamaz.
  const handleLoaded = useCallback(() => {
    if (!scrolled.current && window.location.hash === `#${SECTION_ID}`) {
      sectionRef.current?.scrollIntoView();
    }
    scrolled.current = true;
  }, []);

  return (
    <div ref={sectionRef} id={SECTION_ID} className="min-w-0 scroll-mt-4">
      <Card className="@container">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardHeader>
            <CardTitle>Hareket geçmişi</CardTitle>
            <CardDescription>En yeni hareket önce. Miktarlar ana birimde ({baseUnit}).</CardDescription>
          </CardHeader>
          <FilterSelect id="movement-warehouse" label="Depo" value={warehouseId} onChange={setWarehouseId}>
            {warehouses.permitted.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.isActive ? warehouse.name : `${warehouse.name} (pasif)`}
              </option>
            ))}
          </FilterSelect>
        </div>
        {/* Depo değişince sayfalama baştan başlar. */}
        <MovementTable key={warehouseId} productId={productId} warehouseId={warehouseId} onLoaded={handleLoaded} />
      </Card>
    </div>
  );
}

function MovementTable({
  productId,
  warehouseId,
  onLoaded,
}: {
  productId: string;
  warehouseId: string;
  onLoaded: () => void;
}): JSX.Element {
  const { $api } = useApi();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  const query = $api.useQuery(
    'get',
    '/v1/products/{productId}/movements',
    {
      params: {
        path: { productId },
        query: { warehouseId: warehouseId || undefined, page: pagination.pageIndex + 1, pageSize: pagination.pageSize },
      },
    },
    { placeholderData: keepPreviousData },
  );
  const { isPending } = query;

  useEffect(() => {
    if (!isPending) {
      onLoaded();
    }
  }, [isPending, onLoaded]);

  if (query.isError) {
    return <Alert>{errorMessage(query.error)}</Alert>;
  }
  if (query.isPending) {
    return (
      <p aria-live="polite" className="text-text-muted">
        Hareketler yükleniyor…
      </p>
    );
  }
  if (query.data.total === 0) {
    return (
      <EmptyState
        icon={History}
        title={warehouseId ? 'Bu depoda hareket yok' : 'Henüz hareket yok'}
        text="Bu ürünle açılan bir işlem onaylanınca hareketi burada görünür."
      />
    );
  }
  return (
    <DataTable
      label="Hareket geçmişi"
      columns={movementColumns}
      data={query.data.items}
      getRowId={(movement) => movement.id}
      emptyMessage="Bu sayfada hareket yok."
      pagination={{ state: pagination, onChange: setPagination, rowCount: query.data.total }}
      isFetching={query.isPlaceholderData}
    />
  );
}
