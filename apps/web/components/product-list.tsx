'use client';

import { recordStatusFilterSchema } from '@ambarci/shared';
import { stockFilterSchema } from '@ambarci/shared';
import type { ProductListItem, ProductSort, RecordStatusFilter, SortDirection, StockFilter } from '@ambarci/shared';
import { keepPreviousData } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import type { PaginationState } from '@tanstack/react-table';
import { Check, ChevronRight, Package, Pencil, Plus, SearchX, Upload } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { OrganizationGate } from '@/components/organization-gate';
import { useOrganizations } from '@/components/organization-provider';
import { PageHeader } from '@/components/page-header';
import { StockFilterControl } from '@/components/stock-filter-control';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet, SheetCloseButton, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal } from '@/lib/format';
import { RECORD_STATUS_LABELS } from '@/lib/labels';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { cn } from '@/lib/utils';

// Ürünler (#132, yenileme): arama, durum ve stok süzgeci, sıralama (#143) ve sayfalama sunucuda. Satırda görünen depolardaki stok toplamı ve
// kritik işareti (#124'teki stockTotal ve belowMinimum; toplam ve eşik karşılaştırması SQL'de, miktar sayıya
// çevrilmez). Satıra tıklanınca sağdan ürün paneli açılır: depolara göre stok, birimler ve barkodlar, alternatif adlar
// ve eşik. Ekleme, içe aktarma ve düzenleme yalnızca yöneticiye görünür; asıl yetki API'de.

const PAGE_SIZE = 25;

const STATUS_OPTIONS = recordStatusFilterSchema.options.map((value) => ({ value, label: RECORD_STATUS_LABELS[value] }));

const column = createColumnHelper<typeof dataTableFeatures, ProductListItem>();

/** Ürünün barkod sayısı: ana birimin barkodu ve ek birimlerin barkodları. */
function barcodeCount(product: ProductListItem): number {
  return (product.barcode ? 1 : 0) + product.units.filter((unit) => unit.barcode).length;
}

/** "adet · koli (50 adet)": ana birim ve ek birimler, ana birim karşılığıyla. */
function unitSummary(product: ProductListItem): string {
  return [product.baseUnit, ...product.units.map((unit) => `${unit.unit} (${formatDecimal(unit.factor)} ${product.baseUnit})`)].join(' · ');
}

/**
 * Kolonlar ürün paneli açma işlevine ve stok başlığına (yönetici: tüm depolar, çalışan: yetkili depolar) bağlı.
 * Dar sayfa alanında (container query) birimler, barkod, SKU ve eşik gizlenir; hepsi ürün panelinde var.
 */
function productColumns(stockHeader: string, open: (product: ProductListItem) => void): DataTableColumns<ProductListItem> {
  return column.columns([
    column.accessor('name', {
      header: 'Ürün',
      cell: ({ row }) => (
        <button
          type="button"
          data-product-id={row.original.id}
          onClick={() => open(row.original)}
          className="flex min-w-36 cursor-pointer flex-col items-start gap-0.5 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-action"
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md-medium text-text">
            {row.original.name}
            {row.original.isActive ? null : <Badge variant="muted">Pasif</Badge>}
          </span>
          {row.original.aliases.length > 0 ? (
            <span className="text-label-md font-normal text-text-muted">{row.original.aliases.length} alternatif ad</span>
          ) : null}
        </button>
      ),
      meta: { sortKey: 'name' },
    }),
    column.accessor('sku', {
      header: 'SKU',
      cell: (info) => <span className="whitespace-nowrap text-text-muted tabular-nums">{info.getValue()}</span>,
      meta: { className: 'hidden @xl:table-cell', sortKey: 'sku' },
    }),
    column.display({
      id: 'units',
      header: 'Birimler',
      cell: ({ row }) => <span className="text-text-muted">{unitSummary(row.original)}</span>,
      meta: { className: 'hidden @4xl:table-cell' },
    }),
    column.display({
      id: 'barcodes',
      header: 'Barkod',
      // Barkodu olmayan ürün mobilde taranamaz; yöneticinin görmesi için "Eksik" uyarısı (maketteki gibi).
      cell: ({ row }) => {
        const count = barcodeCount(row.original);
        return count === 0 ? (
          <Badge variant="pending">Eksik</Badge>
        ) : (
          <span className="whitespace-nowrap text-text-muted">{count} barkod</span>
        );
      },
      meta: { className: 'hidden @3xl:table-cell' },
    }),
    column.accessor('stockTotal', {
      header: stockHeader,
      // Kritik kuralı depo başınadır (bir depoda eşiğin altı); toplam eşiğin üstünde olabilir. Bu yüzden toplam
      // kırmızı yazılmaz; rozetin altında hangi depoda eşiğin altına inildiği yazar.
      cell: ({ row }) => (
        <span className="inline-flex flex-col items-end gap-1">
          {/* Dar sayfa alanında rozet miktarın altına iner; tablo 390 px'te yatay kaymaz. */}
          <span className="inline-flex flex-col-reverse items-end gap-1 whitespace-nowrap @xl:flex-row @xl:items-center @xl:gap-2">
            {row.original.belowMinimum ? <Badge variant="critical">Kritik</Badge> : null}
            <span className="text-body-md-medium text-text tabular-nums">
              {formatDecimal(row.original.stockTotal)} {row.original.baseUnit}
            </span>
          </span>
          {row.original.belowMinimum ? (
            <span className="max-w-36 text-label-md font-normal text-balance text-text-muted @xl:max-w-56">
              Eşik altı: {warehouseSummary(row.original.criticalWarehouses)}
            </span>
          ) : null}
        </span>
      ),
      meta: { className: 'text-right', sortKey: 'stock' },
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
    column.display({
      id: 'open',
      header: () => <span className="sr-only">Ayrıntı</span>,
      cell: () => <ChevronRight aria-hidden className="size-4 text-text-subtle" />,
      meta: { className: 'hidden w-0 pl-0 @xl:table-cell' },
    }),
  ]);
}

/** "Merkez Depo, Servis Aracı 1"; ikiden fazla depoda "Merkez Depo ve 2 depo daha" (hepsi ürün panelinde). */
function warehouseSummary(names: string[]): string {
  return names.length > 2 ? `${names[0]} ve ${names.length - 1} depo daha` : names.join(', ');
}

export function ProductList(): JSX.Element {
  const { active } = useOrganizations();
  const canEdit = active?.role === 'ADMIN';
  return (
    <>
      <PageHeader
        title="Ürünler"
        description="Stok kartları, birimleri, barkodları ve sahada kullanılan adları."
        actions={
          canEdit ? (
            <>
              <Link href="/products/import" className={buttonVariants({ variant: 'secondary' })}>
                <Upload aria-hidden />
                İçe aktar
              </Link>
              <Link href="/products/new" className={buttonVariants()}>
                <Plus aria-hidden />
                Yeni ürün
              </Link>
            </>
          ) : null
        }
      />
      <OrganizationGate>{(organization) => <ProductTable canEdit={organization.role === 'ADMIN'} />}</OrganizationGate>
    </>
  );
}

function ProductTable({ canEdit }: { canEdit: boolean }): JSX.Element {
  const { $api } = useApi();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<RecordStatusFilter>('active');
  // Stok süzgeci adreste durur: gösterge paneli listeyi süzülmüş açar, yenilemede ve ürün sayfasından geri dönünce
  // süzgeç korunur. Bilinmeyen değer yok sayılır.
  const stock = stockFilterSchema.catch('all').parse(useSearchParams().get('stock'));
  const [order, setOrder] = useState<{ sort: ProductSort; direction: SortDirection }>({ sort: 'name', direction: 'asc' });
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  // Paneldeki ürün: tıklandığı andaki satır. Liste bu arada yeniden okunsa da panel kapanmaz.
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());

  const query = $api.useQuery(
    'get',
    '/v1/products',
    {
      params: {
        query: {
          search: debouncedSearch || undefined,
          status,
          stock,
          ...order,
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
        },
      },
    },
    // Yeni sayfa ya da arama sonucu gelene kadar önceki sonuç ekranda kalır; tablo boşalıp dolmaz.
    { placeholderData: keepPreviousData },
  );

  const criticalCount = useProductCount('critical', debouncedSearch, status);
  const outCount = useProductCount('out', debouncedSearch, status);

  // Çalışan yalnızca yetkili olduğu depoları görür; toplam da o depoların toplamıdır (API'de).
  const stockHeader = canEdit ? 'Stok, tüm depolar' : 'Stok, yetkili depolar';
  const columns = useMemo(() => productColumns(stockHeader, setSelected), [stockHeader]);

  // Süzgeç değişince ilk sayfaya dönülür; aksi hâlde 3. sayfadayken yapılan arama boş sayfa gösterebilirdi.
  function resetPage(): void {
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  let content: ReactNode = null;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        Ürünler yükleniyor…
      </p>
    );
  } else if (query.data.total === 0 && !query.isPlaceholderData) {
    content = (
      <Card className="py-6">
        <ProductEmptyState search={debouncedSearch} status={status} stock={stock} canEdit={canEdit} />
      </Card>
    );
  } else {
    content = (
      <div className="@container">
        <DataTable
          label="Ürünler"
          columns={columns}
          data={query.data.items}
          getRowId={(product) => product.id}
          emptyMessage="Bu sayfada ürün yok."
          pagination={{ state: pagination, onChange: setPagination, rowCount: query.data.total }}
          sorting={{
            ...order,
            onChange: (sort, direction) => {
              setOrder({ sort, direction });
              resetPage();
            },
          }}
          isFetching={query.isPlaceholderData}
          onRowClick={setSelected}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:max-w-md">
          <label htmlFor="product-search" className="sr-only">
            Ürün ara
          </label>
          <SearchInput
            id="product-search"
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
          <StockFilterControl
            name="product-stock"
            value={stock}
            criticalCount={criticalCount}
            outCount={outCount}
            onChange={(next) => {
              window.history.replaceState(null, '', next === 'all' ? '/products' : `/products?stock=${next}`);
              resetPage();
            }}
          />
          <SegmentedControl
            name="product-status"
            legend="Durum"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(next) => {
              setStatus(next);
              resetPage();
            }}
          />
        </div>
      </div>

      {content}

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
          }
        }}
      >
        {selected ? <ProductSheet product={selected} canEdit={canEdit} /> : null}
      </Sheet>
    </div>
  );
}

/** Süzgeç seçeneğinin yanındaki sayı: aynı arama ve durumla, o stok durumundaki ürün sayısı (listenin `total` alanı). */
function useProductCount(stock: StockFilter, search: string, status: RecordStatusFilter): number | null {
  const { $api } = useApi();
  const query = $api.useQuery(
    'get',
    '/v1/products',
    { params: { query: { search: search || undefined, status, stock, pageSize: 1 } } },
    { placeholderData: keepPreviousData },
  );
  return query.data?.total ?? null;
}

function ProductEmptyState({
  search,
  status,
  stock,
  canEdit,
}: {
  search: string;
  status: RecordStatusFilter;
  stock: StockFilter;
  canEdit: boolean;
}): JSX.Element {
  const newProduct = canEdit ? (
    <Link href="/products/new" className={buttonVariants({ size: 'sm' })}>
      <Plus aria-hidden />
      Yeni ürün ekle
    </Link>
  ) : undefined;
  if (stock !== 'all') {
    const critical = stock === 'critical';
    return search ? (
      <EmptyState
        icon={SearchX}
        title={`“${search}” aramasında ${critical ? 'kritik stokta' : 'stokta olmayan'} ürün yok`}
        text="Aramayı değiştir ya da stok süzgecinde “Tüm stok”u seç."
      />
    ) : (
      <EmptyState
        tone="success"
        icon={Check}
        title={critical ? 'Kritik stokta ürün yok' : 'Stokta olmayan ürün yok'}
        text={
          critical
            ? 'Bir depoda kritik eşiğin altına düşen ürün olunca burada listelenir.'
            : 'Görünen bütün depolarda stoğu sıfır olan ürün olunca burada listelenir.'
        }
      />
    );
  }
  if (search) {
    return (
      <EmptyState
        icon={SearchX}
        title={`“${search}” için ürün yok`}
        text="Arama ad, SKU, barkod ve alternatif adlara bakar."
        action={newProduct}
      />
    );
  }
  if (status === 'inactive') {
    return <EmptyState icon={Package} title="Pasif ürün yok" text="Pasife alınan ürünler burada listelenir; hareketleri silinmez." />;
  }
  return (
    <EmptyState
      icon={Package}
      title="Henüz ürün yok"
      text={canEdit ? 'Ürünleri tek tek ekleyin ya da bir dosyadan içe aktarın.' : 'Ürünleri şirket yöneticisi ekler.'}
      action={newProduct}
    />
  );
}

/**
 * Ürün paneli: depolara göre stok (GET /v1/products/{id}/stock; yönetici bütün depoları, çalışan yetkili olduklarını
 * görür), birimler ve barkodlar, alternatif adlar ve kritik stok eşiği. Düzenleme ve hareket geçmişi ürün sayfasında.
 */
function ProductSheet({ product, canEdit }: { product: ProductListItem; canEdit: boolean }): JSX.Element {
  return (
    <SheetContent
      // Panel bir tetikleyici düğmeden açılmadığı için Radix odağı kendisi geri veremez; kapanınca odak ürünün
      // satırındaki düğmeye döner, klavyeyle gezen kullanıcı listede kaldığı yeri kaybetmez.
      onCloseAutoFocus={(event) => {
        const opener = document.querySelector<HTMLElement>(`[data-product-id="${product.id}"]`);
        if (opener) {
          event.preventDefault();
          opener.focus();
        }
      }}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border py-4 pr-3 pl-5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <SheetTitle>{product.name}</SheetTitle>
          <SheetDescription className="tabular-nums">
            {product.sku} · ana birim {product.baseUnit}
            {product.isActive ? '' : ' · pasif'}
          </SheetDescription>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canEdit ? (
            <Link href={`/products/${product.id}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <Pencil aria-hidden />
              Düzenle
            </Link>
          ) : null}
          <SheetCloseButton />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pt-4 pb-6">
        <ProductStockSection product={product} />

        <section aria-labelledby="sheet-units-title" className="flex flex-col gap-2">
          <h3 id="sheet-units-title" className="text-body-md-medium text-text">
            Birimler ve barkodlar
          </h3>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-body-md">
              <thead>
                <tr className="border-b border-border bg-canvas text-label-sm text-text-muted uppercase">
                  <th scope="col" className="px-3 py-2">
                    Birim
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    Karşılığı
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Barkod
                  </th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                <UnitRow unit={`${product.baseUnit} (ana birim)`} factor={`1 ${product.baseUnit}`} barcode={product.barcode} />
                {product.units.map((unit) => (
                  <UnitRow
                    key={unit.unit}
                    unit={unit.unit}
                    factor={`${formatDecimal(unit.factor)} ${product.baseUnit}`}
                    barcode={unit.barcode}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="sheet-aliases-title" className="flex flex-col gap-2">
          <h3 id="sheet-aliases-title" className="text-body-md-medium text-text">
            Alternatif adlar
          </h3>
          {product.aliases.length > 0 ? (
            <>
              <p className="text-body-md text-text-muted">Sahada bu adlarla sorulduğunda asistan bu ürünü bulur.</p>
              <ul className="flex flex-wrap gap-1.5">
                {product.aliases.map((alias) => (
                  <li key={alias} className="rounded-full bg-divider px-2.5 py-1 text-label-md font-normal text-text">
                    {alias}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-body-md text-text-muted">Alternatif ad tanımlı değil; asistan ürünü adı, SKU&apos;su ve barkoduyla bulur.</p>
          )}
        </section>

        <section aria-labelledby="sheet-min-title" className="flex flex-col gap-1">
          <h3 id="sheet-min-title" className="text-body-md-medium text-text">
            Kritik stok eşiği
          </h3>
          <p className="text-body-md text-text tabular-nums">
            {product.minStock === null ? 'Tanımlı değil' : `${formatDecimal(product.minStock)} ${product.baseUnit}`}
          </p>
          <p className="text-body-md text-text-muted">
            {product.minStock === null
              ? 'Eşik tanımlı değilse kritik stok uyarısı yapılmaz.'
              : 'Bir depoda stok bu miktarın altına inince ürün kritik stok listesine girer ve yöneticilere telefon bildirimi gider.'}
          </p>
        </section>
      </div>
    </SheetContent>
  );
}

function UnitRow({ unit, factor, barcode }: { unit: string; factor: string; barcode: string | null }): JSX.Element {
  return (
    <tr className="border-b border-divider">
      <td className="px-3 py-2 text-body-md-medium">{unit}</td>
      <td className="px-3 py-2 text-right whitespace-nowrap text-text-muted tabular-nums">{factor}</td>
      <td className="px-3 py-2 text-text-muted tabular-nums">{barcode ?? '—'}</td>
    </tr>
  );
}

/** Depolara göre stok; eşiğin altındaki depo "Kritik" rozetli. Toplam yalnızca görünen depoların toplamı (API'de). */
function ProductStockSection({ product }: { product: ProductListItem }): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/products/{productId}/stock', { params: { path: { productId: product.id } } });

  let body: ReactNode;
  if (query.isError) {
    body = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    body = (
      <p aria-live="polite" className="text-body-md text-text-muted">
        Stok yükleniyor…
      </p>
    );
  } else if (query.data.warehouses.length === 0) {
    body = <p className="text-body-md text-text-muted">Görebildiğiniz bir depo yok.</p>;
  } else {
    const { warehouses, total, baseUnit } = query.data;
    body = (
      <ul className="flex flex-col divide-y divide-divider rounded-md border border-border">
        {warehouses.map((row) => (
          <li key={row.warehouse.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <span className="min-w-0 text-body-md text-text-muted">
              {row.warehouse.name}
              {row.warehouse.isActive ? '' : ' (pasif)'}
            </span>
            <span className="flex items-center gap-2 whitespace-nowrap">
              {row.belowMinimum ? <Badge variant="critical">Kritik</Badge> : null}
              <span className={cn('text-body-md-medium tabular-nums', row.belowMinimum ? 'text-critical' : 'text-text')}>
                {formatDecimal(row.quantity)} {baseUnit}
              </span>
            </span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 bg-canvas px-3 py-2.5">
          <span className="text-body-md-medium text-text">Toplam</span>
          <span className="text-body-md-medium text-text tabular-nums">
            {formatDecimal(total)} {baseUnit}
          </span>
        </li>
      </ul>
    );
  }

  return (
    <section aria-labelledby="sheet-stock-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id="sheet-stock-title" className="text-body-md-medium text-text">
          Depolardaki stok
        </h3>
        <Link
          href={`/products/${product.id}#hareketler`}
          className="flex min-h-10 items-center gap-1 rounded-md px-1 text-label-md text-primary-action hover:underline focus-visible:outline-2 focus-visible:outline-primary-action"
        >
          Hareketler
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      </div>
      {body}
    </section>
  );
}
