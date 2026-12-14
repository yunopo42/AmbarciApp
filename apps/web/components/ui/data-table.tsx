'use client';

import { rowPaginationFeature, tableFeatures, useTable } from '@tanstack/react-table';
import type { ColumnDef, OnChangeFn, PaginationState, RowData } from '@tanstack/react-table';
import type { ProductSort, SortDirection } from '@ambarci/shared';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

/** Kolon başına ek bilgi: başlık ve hücreye birlikte verilen sınıf (ör. sağa yaslama, dar kolon). */
interface DataTableColumnMeta {
  className?: string;
  /** Kolon başlığına basınca istenecek sıra. Tablo satırları kendisi sıralamaz; sıra API sorgusuna gider. */
  sortKey?: ProductSort;
}

/**
 * Liste tablolarının TanStack Table özellikleri. Yalnızca sayfalama kayıtlıdır ve o da elle (manualPagination):
 * arama, süzme ve sayfalama sunucuda yapılır; tablo gelen sayfayı çizer, sayfa sayısını toplam kayıttan hesaplar.
 * Modül düzeyinde tanımlanır; her çizimde yeniden kurulursa tablo modelini boşuna baştan hesaplar.
 */
export const dataTableFeatures = tableFeatures({ rowPaginationFeature, columnMeta: {} as DataTableColumnMeta });

export type DataTableColumns<TData extends RowData> = ColumnDef<typeof dataTableFeatures, TData>[];

/** Sunucu tarafı sayfalama: sayfa durumu çağıran bileşende tutulur ve API sorgusuna da o verir. */
export interface ServerPagination {
  state: PaginationState;
  onChange: OnChangeFn<PaginationState>;
  /** Süzgece uyan bütün kayıtların sayısı (API'nin `total` alanı). */
  rowCount: number;
}

/**
 * Sunucu tarafı sıralama: yalnızca görünen sayfa değil, süzgece uyan bütün kayıtlar sıralanır. Durum çağıran
 * bileşende tutulur.
 */
export interface ServerSorting {
  sort: ProductSort;
  direction: SortDirection;
  onChange: (sort: ProductSort, direction: SortDirection) => void;
}

/**
 * shadcn/ui'ın "data table" kalıbı: TanStack Table satır ve kolon modelini üretir, işaretleme ve stil bizde.
 * `pagination` verilmezse bütün satırlar tek sayfada gösterilir (ör. depolar).
 */
export function DataTable<TData extends RowData>({
  label,
  columns,
  data,
  getRowId,
  emptyMessage,
  pagination,
  sorting,
  isFetching = false,
  onRowClick,
}: {
  /** Tablonun ekran okuyucudaki adı. */
  label: string;
  columns: DataTableColumns<TData>;
  data: TData[];
  getRowId: (row: TData) => string;
  emptyMessage: string;
  pagination?: ServerPagination;
  /** Verilirse `sortKey`li kolonların başlığı sıralama düğmesi olur. */
  sorting?: ServerSorting;
  /** Yeni sayfa yüklenirken önceki sayfa soluk gösterilir. */
  isFetching?: boolean;
  /**
   * Satıra tıklanınca (ör. ürün ayrıntı paneli). Yalnızca fare kolaylığıdır: aynı eylem satırın içinde klavyeyle
   * erişilen bir düğme olarak da bulunmalı.
   */
  onRowClick?: (row: TData) => void;
}): JSX.Element {
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    manualPagination: true,
    rowCount: pagination?.rowCount ?? data.length,
    ...(pagination ? { state: { pagination: pagination.state }, onPaginationChange: pagination.onChange } : {}),
  });
  const rows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-3">
      <Table aria-label={label} aria-busy={isFetching}>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="h-auto border-0">
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const label = header.isPlaceholder ? null : <table.FlexRender header={header} />;
                const sortKey = sorting ? meta?.sortKey : undefined;
                return (
                  <TableHead
                    key={header.id}
                    className={meta?.className}
                    aria-sort={
                      sorting && sortKey === sorting.sort ? (sorting.direction === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {sorting && sortKey ? (
                      <SortButton sorting={sorting} sortKey={sortKey}>
                        {label}
                      </SortButton>
                    ) : (
                      label
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className={cn(isFetching && 'opacity-60')}>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="text-center text-text-muted">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={onRowClick ? 'cursor-pointer hover:bg-canvas' : undefined}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      {pagination && pagination.rowCount > 0 ? (
        <nav aria-label={`${label}: sayfalar`} className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-md text-text-muted tabular-nums">{rangeText(pagination)}</p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              <ChevronLeft aria-hidden />
              Önceki
            </Button>
            <span className="text-body-md-medium tabular-nums">
              Sayfa {pagination.state.pageIndex + 1} / {Math.max(table.getPageCount(), 1)}
            </span>
            <Button variant="secondary" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Sonraki
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

/** Sıralama başlığı: ilk basışta artan, aynı başlığa yeniden basınca ters yön. Yönü ekran okuyucuya `aria-sort` söyler. */
function SortButton({
  sorting,
  sortKey,
  children,
}: {
  sorting: ServerSorting;
  sortKey: ProductSort;
  children: ReactNode;
}): JSX.Element {
  const active = sorting.sort === sortKey;
  const Icon = !active ? ChevronsUpDown : sorting.direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => sorting.onChange(sortKey, active && sorting.direction === 'asc' ? 'desc' : 'asc')}
      className={cn(
        '-my-1.5 inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-sm uppercase hover:text-text focus-visible:outline-2 focus-visible:outline-primary-action',
        active && 'text-text',
      )}
    >
      {children}
      <Icon aria-hidden className={cn('size-3.5 shrink-0', !active && 'opacity-60')} />
    </button>
  );
}

function rangeText({ state, rowCount }: ServerPagination): string {
  const from = state.pageIndex * state.pageSize + 1;
  const to = Math.min(rowCount, (state.pageIndex + 1) * state.pageSize);
  return `Toplam ${rowCount} kayıttan ${from}–${to} arası gösteriliyor`;
}
