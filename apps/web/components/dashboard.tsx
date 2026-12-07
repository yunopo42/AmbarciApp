'use client';

import { decimalPercent, isZeroDecimal } from '@ambarci/api-client';
import type { CriticalStockItem, MovementType, OperationSummary, OperationType, RecentMovement } from '@ambarci/shared';
import { createColumnHelper } from '@tanstack/react-table';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Check,
  ChevronRight,
  ClipboardList,
  MessageSquareText,
  PackageOpen,
  Plus,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { useApi } from '@/components/api-provider';
import { CHAT_PANEL_ID } from '@/components/chat/chat-panel';
import { useChatPanelOpen } from '@/components/chat/use-chat-panel-open';
import { CreateOrganizationForm } from '@/components/create-organization-form';
import { JoinOrganizationForm } from '@/components/join-organization-form';
import { OrganizationGate } from '@/components/organization-gate';
import { useOrganizations } from '@/components/organization-provider';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { usePendingCount } from '@/components/use-pending-count';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal, formatMoney } from '@/lib/format';
import {
  ACTION_SOURCE_LABELS,
  formatDateTime,
  MOVEMENT_TYPE_LABELS,
  OPERATION_TYPE_LABELS,
  operationCreatorLabel,
} from '@/lib/labels';
import { cn } from '@/lib/utils';

// Gösterge paneli (#87, yenileme maketi #128): dört gösterge kartı (onay bekleyen, kritik stok, bugünkü hareket, stok
// değeri), onay bekleyen işlemler, son hareketler, kritik stok ve bugünkü asistan kullanımı. Hepsi yalnızca okur;
// çalışan yalnızca yetkili olduğu depoları görür (API). Maketteki "Kurulumu tamamla" kartı kayıt ve kurulum adımında
// gelecek. Maketteki satır içi "Onayla" alınmadı: onay, kalemleri ve stok değişimini gösteren işlem özetinde verilir.

const RECENT_MOVEMENTS = 10;
const PENDING_SHOWN = 5;
const CRITICAL_FETCHED = 20;
const CRITICAL_SHOWN = 6;

const todayFormat = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Istanbul',
});

/** "Pazartesi, 7 Aralık": Türkiye saatine göre bugün. */
function todayLabel(): string {
  const parts = todayFormat.formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('weekday')}, ${part('day')} ${part('month')}`;
}

export function Dashboard(): JSX.Element {
  const { status, active } = useOrganizations();
  const [chatOpen, setChatOpen] = useChatPanelOpen();

  if (status === 'ready' && !active) {
    return (
      <>
        <PageHeader title="Hoş geldin" description="Başlamak için şirketini kur ya da yöneticinden aldığın davet koduyla katıl." />
        <div className="grid gap-4 md:grid-cols-2">
          <CreateOrganizationForm />
          <JoinOrganizationForm />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Gösterge paneli"
        description={
          active ? `${todayLabel()} · ${active.role === 'ADMIN' ? 'Tüm depolar' : 'Yetkili olduğun depolar'}` : undefined
        }
        actions={
          active ? (
            <>
              <Button
                variant="secondary"
                aria-expanded={chatOpen}
                aria-controls={CHAT_PANEL_ID}
                onClick={() => setChatOpen(!chatOpen)}
              >
                <MessageSquareText aria-hidden />
                {chatOpen ? 'Asistanı kapat' : 'Asistana sor'}
              </Button>
              <Link href="/operations/new" className={buttonVariants()}>
                <Plus aria-hidden />
                Yeni stok işlemi
              </Link>
            </>
          ) : null
        }
      />
      <OrganizationGate>
        {(organization) => (
          <>
            <DashboardBody isAdmin={organization.role === 'ADMIN'} />
            <details className="rounded-lg border border-border bg-card p-4 shadow-1">
              <summary className="cursor-pointer text-body-md-medium text-primary">
                Başka bir şirkete katıl ya da yeni şirket kur
              </summary>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <JoinOrganizationForm />
                <CreateOrganizationForm />
              </div>
            </details>
          </>
        )}
      </OrganizationGate>
    </>
  );
}

function DashboardBody({ isAdmin }: { isAdmin: boolean }): JSX.Element {
  const { $api } = useApi();
  const pending = usePendingCount();
  const summary = $api.useQuery('get', '/v1/stock/summary');
  const critical = $api.useQuery('get', '/v1/stock/critical', {
    params: { query: { page: 1, pageSize: CRITICAL_FETCHED } },
  });

  // Izgara ekranın değil içeriğin genişliğine göre bölünür (@container): asistan paneli açıkken içerik daralır, ekran
  // genişliği aynı kalır.
  return (
    <div className="@container flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @5xl:grid-cols-4">
        <KpiCard
          label="Onay bekleyen"
          dotClassName="bg-pending-fill"
          value={pending.count === null ? null : String(pending.count)}
          error={pending.error ? errorMessage(pending.error) : null}
          note="Onaylanana kadar stok değişmez"
          href="/approvals"
        />
        <KpiCard
          label="Kritik stok"
          dotClassName="bg-critical-fill"
          value={critical.data ? String(critical.data.total) : null}
          error={critical.isError ? errorMessage(critical.error) : null}
          note={criticalNote(critical.data?.items ?? null, critical.data?.total ?? 0)}
          href="/stock"
        />
        <KpiCard
          label="Bugünkü hareket"
          dotClassName="bg-primary-action"
          value={summary.data ? String(summary.data.movementsToday) : null}
          error={summary.isError ? errorMessage(summary.error) : null}
          note="Bugün, depo ve kalem başına"
        />
        <KpiCard
          label="Stok değeri"
          dotClassName="bg-applied-fill"
          value={summary.data ? `${formatMoney(summary.data.stockValue)} ₺` : null}
          error={summary.isError ? errorMessage(summary.error) : null}
          note="Hareketli ortalama maliyetle"
        />
      </div>

      {/* grid-cols-1 ve min-w-0: dar ekranda geniş tablo sütunu büyütüp sayfayı yatay kaydırmasın. */}
      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 @4xl:col-span-2">
          <PendingOperationsPanel />
          <RecentMovementsPanel />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <CriticalStockPanel
            items={critical.data?.items ?? null}
            total={critical.data?.total ?? 0}
            error={critical.isError ? errorMessage(critical.error) : null}
          />
          <AssistantUsagePanel isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  );
}

/** Kritik stok kartının alt satırı. Stokta olmayanlar yalnızca bütün satırlar okunduysa sayılır. */
function criticalNote(items: CriticalStockItem[] | null, total: number): string {
  if (!items) {
    return 'Depo bazında sayılır';
  }
  if (total === 0) {
    return 'Eşiğin altında ürün yok';
  }
  if (items.length < total) {
    return 'Depo bazında sayılır';
  }
  const empty = items.filter((item) => isZeroDecimal(item.quantity)).length;
  return empty > 0 ? `Depo bazında; ${empty} tanesi stokta yok` : 'Depo bazında sayılır';
}

/**
 * Gösterge kartı (docs/tasarim.md): başlık, büyük sayı ve tek satır açıklama. Renkli nokta yalnızca süs; anlamı başlık
 * taşır. Bağlantısı olan kart bütünüyle tıklanır.
 */
function KpiCard({
  label,
  dotClassName,
  value,
  error,
  note,
  href,
}: {
  label: string;
  dotClassName: string;
  value: string | null;
  error: string | null;
  note: string;
  href?: string;
}): JSX.Element {
  const body = (
    <>
      <span className="flex items-center gap-2 text-body-md-medium text-text-muted">
        <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dotClassName)} />
        {label}
      </span>
      {error ? (
        <Alert>{error}</Alert>
      ) : (
        <span aria-live="polite" className="text-headline-lg text-text tabular-nums">
          {value ?? '…'}
        </span>
      )}
      <span className="text-body-md text-text-muted">{note}</span>
    </>
  );
  const className = 'flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-card p-4 shadow-1';

  if (!href) {
    return <div className={className}>{body}</div>;
  }
  return (
    <Link
      href={href}
      className={cn(
        className,
        'hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-action',
      )}
    >
      {body}
    </Link>
  );
}

/** Başlık satırında başlık ve sağda tek bağlantı olan kart. */
function Panel({
  id,
  title,
  link,
  children,
}: {
  id: string;
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
}): JSX.Element {
  return (
    <Card aria-labelledby={id} className="min-w-0 gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-body-lg-bold text-text">
          {title}
        </h2>
        {link ? (
          <Link
            href={link.href}
            className="flex items-center gap-1 rounded-md text-label-md text-primary-action hover:underline focus-visible:outline-2 focus-visible:outline-primary-action"
          >
            {link.label}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

/** Boş durum (docs/tasarim.md): ikon, başlık ve tek cümle. */
function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-applied-soft text-applied">
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="text-title-md text-text">{title}</p>
      <p className="text-body-md text-text-muted">{text}</p>
    </div>
  );
}

const OPERATION_ICONS: Record<OperationType, LucideIcon> = {
  STOCK_IN: ArrowDownToLine,
  STOCK_OUT: ArrowUpFromLine,
  TRANSFER: ArrowLeftRight,
  COUNT: ClipboardList,
  WASTE: Trash2,
  OPENING: PackageOpen,
  REVERSAL: Undo2,
};

/**
 * Onay bekleyen işlemlerin ilk beşi. Onay burada verilmez: "İncele" işlem özetini açar, onay orada kalemler ve stok
 * değişimi görülerek verilir. Çalışan yalnızca bütün depolarında yetkili olduğu işlemleri görür (API).
 */
function PendingOperationsPanel(): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/operations', {
    params: { query: { status: 'PENDING_CONFIRMATION', page: 1, pageSize: PENDING_SHOWN } },
  });

  let content: ReactNode;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        İşlemler yükleniyor…
      </p>
    );
  } else if (query.data.items.length === 0) {
    content = <EmptyState icon={Check} title="Bekleyen onay yok" text="Yeni bir öneri ya da fiş açılınca burada görünür." />;
  } else {
    content = (
      <ul className="flex flex-col divide-y divide-divider">
        {query.data.items.map((operation) => (
          <PendingRow key={operation.id} operation={operation} />
        ))}
      </ul>
    );
  }

  return (
    <Panel id="dashboard-pending" title="Onay bekleyen işlemler" link={{ href: '/approvals', label: 'Tümünü gör' }}>
      {content}
    </Panel>
  );
}

function PendingRow({ operation }: { operation: OperationSummary }): JSX.Element {
  const Icon = OPERATION_ICONS[operation.type];
  const warehouses = operation.warehouses.map((warehouse) => warehouse.name).join(', ');
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
        <Icon className="size-4.5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-md-medium text-text">
          {OPERATION_TYPE_LABELS[operation.type]} · {operation.lineCount} kalem
          {warehouses ? <span className="text-text-muted"> · {warehouses}</span> : null}
        </span>
        <span className="truncate text-label-md font-normal text-text-muted">
          {ACTION_SOURCE_LABELS[operation.source]} · {operationCreatorLabel(operation.createdBy)} ·{' '}
          {formatDateTime(operation.createdAt)}
        </span>
      </span>
      <Link
        href={`/operations/${operation.id}`}
        className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        aria-label={`${OPERATION_TYPE_LABELS[operation.type]} işlemini incele`}
      >
        İncele
      </Link>
    </li>
  );
}

/** Hareket türünün rozeti: giriş yönü bilgi, çıkış yönü sönük, ters kayıt bekleyen tonunda. */
const MOVEMENT_BADGE: Record<MovementType, 'info' | 'muted' | 'pending'> = {
  IN: 'info',
  TRANSFER_IN: 'info',
  COUNT_SURPLUS: 'info',
  OUT: 'muted',
  TRANSFER_OUT: 'muted',
  COUNT_SHORTAGE: 'muted',
  WASTE: 'muted',
  REVERSAL: 'pending',
};

const movementColumn = createColumnHelper<typeof dataTableFeatures, RecentMovement>();

const movementColumns: DataTableColumns<RecentMovement> = movementColumn.columns([
  movementColumn.accessor('createdAt', {
    header: 'Tarih',
    cell: (info) => <span className="whitespace-nowrap text-text-muted tabular-nums">{formatDateTime(info.getValue())}</span>,
  }),
  movementColumn.accessor('type', {
    header: 'Tür',
    cell: (info) => <Badge variant={MOVEMENT_BADGE[info.getValue()]}>{MOVEMENT_TYPE_LABELS[info.getValue()]}</Badge>,
  }),
  movementColumn.accessor((movement) => movement.product.name, {
    id: 'product',
    header: 'Ürün',
    cell: ({ row }) => (
      <Link href={`/products/${row.original.product.id}`} className="flex flex-col hover:underline">
        <span className="text-body-md-medium text-text">{row.original.product.name}</span>
        <span className="text-label-md font-normal text-text-muted tabular-nums">{row.original.product.sku}</span>
      </Link>
    ),
  }),
  movementColumn.accessor('quantityChange', {
    header: 'Miktar',
    // İşaret metnin içinde (+ / −): renk tek başına yönü anlatmaz.
    cell: ({ row }) => (
      <span
        className={cn(
          'whitespace-nowrap text-body-md-medium',
          row.original.quantityChange.startsWith('-') ? 'text-critical' : 'text-applied',
        )}
      >
        {formatDecimal(row.original.quantityChange, { signed: true })} {row.original.product.baseUnit}
      </span>
    ),
    meta: { className: 'text-right tabular-nums' },
  }),
  movementColumn.accessor((movement) => movement.warehouse.name, { id: 'warehouse', header: 'Depo' }),
  movementColumn.display({
    id: 'operation',
    header: () => <span className="sr-only">İşlem</span>,
    cell: ({ row }) => (
      <Link href={`/operations/${row.original.operationId}`} className="text-primary-action underline">
        İşlem
      </Link>
    ),
    meta: { className: 'w-0 text-right' },
  }),
]);

/** Şirketin son hareketleri (onaylanmış işlemlerin yazdığı); çalışan yalnızca yetkili olduğu depolarınkini görür. */
function RecentMovementsPanel(): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/movements', { params: { query: { page: 1, pageSize: RECENT_MOVEMENTS } } });

  let content: ReactNode;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        Hareketler yükleniyor…
      </p>
    );
  } else {
    content = (
      <>
        <DataTable
          label="Son hareketler"
          columns={movementColumns}
          data={query.data.items}
          getRowId={(movement) => movement.id}
          emptyMessage="Henüz stok hareketi yok. Hareket, bir işlem onaylanınca yazılır."
        />
        {query.data.total > query.data.items.length ? (
          <p className="text-body-md text-text-muted">
            Toplam {query.data.total} hareketten en yeni {query.data.items.length} tanesi. Ürünün bütün geçmişi ürün
            sayfasında.
          </p>
        ) : null}
      </>
    );
  }

  return (
    <Panel id="dashboard-movements" title="Son hareketler">
      {content}
    </Panel>
  );
}

/**
 * Kritik stok, depo bazında: API depo adına, sonra en ağır eksiğe göre sıralar. Çubuk kalanın eşiğe oranıdır; oran
 * metinden tam sayıyla hesaplanır (decimalPercent), miktar sayıya çevrilmez.
 */
function CriticalStockPanel({
  items,
  total,
  error,
}: {
  items: CriticalStockItem[] | null;
  total: number;
  error: string | null;
}): JSX.Element {
  let content: ReactNode;
  if (error) {
    content = <Alert>{error}</Alert>;
  } else if (!items) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        Kritik stok yükleniyor…
      </p>
    );
  } else if (items.length === 0) {
    content = <EmptyState icon={Check} title="Kritik stok yok" text="Eşiğin altına düşen ürün olunca burada görünür." />;
  } else {
    const shown = items.slice(0, CRITICAL_SHOWN);
    content = (
      <>
        <ul className="flex flex-col divide-y divide-divider">
          {shown.map((item) => (
            <CriticalRow key={`${item.warehouse.id}:${item.product.id}`} item={item} />
          ))}
        </ul>
        {total > shown.length ? (
          <p className="text-body-md text-text-muted">
            Toplam {total} kayıttan {shown.length} tanesi. Depoyu seçip Stok durumu sayfasında hepsine bakabilirsin.
          </p>
        ) : null}
      </>
    );
  }

  return (
    <Panel id="dashboard-critical" title="Kritik stok" link={{ href: '/stock', label: 'Stok durumu' }}>
      {content}
    </Panel>
  );
}

function CriticalRow({ item }: { item: CriticalStockItem }): JSX.Element {
  const empty = isZeroDecimal(item.quantity);
  const percent = decimalPercent(item.quantity, item.minStock) ?? 0;
  return (
    <li>
      <Link
        href={`/products/${item.product.id}`}
        className="flex flex-col gap-1.5 rounded-md px-1 py-2.5 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary-action"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-md-medium text-text">{item.product.name}</span>
            <span className="truncate text-label-md font-normal text-text-muted">{item.warehouse.name}</span>
          </span>
          {empty ? (
            <span className="whitespace-nowrap text-body-md-medium text-critical">Stokta yok</span>
          ) : (
            <span className="whitespace-nowrap text-body-md text-text-muted tabular-nums">
              {formatDecimal(item.quantity)} / {formatDecimal(item.minStock)} {item.product.baseUnit}
            </span>
          )}
        </span>
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-critical-soft">
          <span className="block h-full rounded-full bg-critical-fill" style={{ width: `${percent}%` }} />
        </span>
        <span className="sr-only">
          Kalan {formatDecimal(item.quantity)}, eşik {formatDecimal(item.minStock)} {item.product.baseUnit}
        </span>
      </Link>
    </li>
  );
}

/**
 * Bugünkü asistan harcaması (ai_runs, bütçe denetimiyle aynı sorgu). Yönetici şirketin toplamını, çalışan kendi
 * payını büyük görür; ikisi de kendi sınırını altta okur.
 */
function AssistantUsagePanel({ isAdmin }: { isAdmin: boolean }): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/assistant/usage');

  let content: ReactNode;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        Kullanım yükleniyor…
      </p>
    );
  } else {
    const { user, organization } = query.data;
    const main = isAdmin ? organization : user;
    const percent = decimalPercent(main.usedUsd, main.limitUsd) ?? 0;
    const full = percent >= 100;
    content = (
      <>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-headline-sm text-text tabular-nums">{formatMoney(main.usedUsd)} $</span>
          <span className="text-body-md text-text-muted tabular-nums">
            {isAdmin ? 'Şirket sınırı' : 'Senin sınırın'} {formatMoney(main.limitUsd)} $ / gün
          </span>
        </div>
        <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-divider">
          <span
            className={cn('block h-full rounded-full', full ? 'bg-critical-fill' : 'bg-primary-action')}
            style={{ width: `${percent}%` }}
          />
        </span>
        {full ? (
          <p className="text-body-md-medium text-critical">Günlük sınır doldu.</p>
        ) : null}
        {isAdmin ? (
          <p className="text-body-md text-text-muted tabular-nums">
            Senin payın {formatMoney(user.usedUsd)} $ (kişi sınırı {formatMoney(user.limitUsd)} $).
          </p>
        ) : null}
        <p className="text-body-md text-text-muted">
          Sınır dolunca asistan ertesi güne kadar yanıt vermez; form ekranları çalışmaya devam eder.
        </p>
      </>
    );
  }

  return (
    <Panel id="dashboard-usage" title="Bugünkü asistan kullanımı">
      {content}
    </Panel>
  );
}
