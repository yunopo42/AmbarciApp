'use client';

import { approvalDeadline, bulkConfirmSummary, confirmEach, nextDeadline, randomUuid, relativeTimeLabel } from '@ambarci/api-client';
import type { BulkConfirmOutcome, CardConfirmKey } from '@ambarci/api-client';
import { operationTypeSchema } from '@ambarci/shared';
import type { ActionSource, OperationPreview, OperationStatus, OperationSummary, OperationType } from '@ambarci/shared';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { OPERATION_ICONS } from '@/components/operation-icons';
import {
  AppliedMovements,
  OperationLinesTable,
  OperationStatusBadge,
  OperationStatusNotes,
  PendingActions,
  ReversalAction,
  shortagesOf,
} from '@/components/operation-review';
import { OrganizationGate } from '@/components/organization-gate';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/input';
import { refreshOperationQueries, useOperationActions } from '@/components/use-operation-actions';
import { usePendingCount } from '@/components/use-pending-count';
import { useWarehouses } from '@/components/use-warehouses';
import { errorMessage } from '@/lib/api-client';
import { ACTION_SOURCE_LABELS, formatDateTime, OPERATION_TYPE_LABELS, operationCreatorLabel } from '@/lib/labels';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

// Onay kuyruğu (#87, yenileme #130): solda işlemler, sağda seçilen işlemin ayrıntısı (kalemler, stoğun önce → sonra
// hâli, Onayla ve İptal et). Ayrıntı paneli işlem özeti sayfasıyla aynı parçaları ve aynı kancayı (useOperationActions)
// kullanır; stok yalnızca onay ucunda değişir (mimari değişmez 2). Toplu onay için ayrı bir uç yoktur, seçilen her
// işlem kendi onay isteği ve kendi Idempotency-Key'iyle gider (packages/api-client/src/bulk-confirm.ts). Çalışan
// yalnızca bütün depolarında yetkili olduğu işlemleri görür; süresi dolmuş sohbet önerisi listeye gelmez (ikisi de API'de).

const PAGE_SIZE = 25;
const NO_ITEMS: OperationSummary[] = [];

/** Sekmeler: liste ucunun durum süzgeci. Onaylanan ve iptal edilenler de en yeni açılan önce sıralanır. */
type QueueStatus = Extract<OperationStatus, 'PENDING_CONFIRMATION' | 'APPLIED' | 'CANCELLED'>;

interface StatusTab {
  value: QueueStatus;
  label: string;
  listLabel: string;
}

const PENDING_TAB: StatusTab = { value: 'PENDING_CONFIRMATION', label: 'Bekleyen', listLabel: 'Onay bekleyen işlemler' };
const STATUS_TABS: StatusTab[] = [
  PENDING_TAB,
  { value: 'APPLIED', label: 'Onaylanan', listLabel: 'Onaylanan işlemler' },
  { value: 'CANCELLED', label: 'İptal edilen', listLabel: 'İptal edilen işlemler' },
];

/** Kaynak süzgeci: sohbet, ekran, içe aktarma ve belge. Sistemin açtığı işlemler "Tümü"nde görünür. */
const SOURCE_OPTIONS: { value: ActionSource; label: string }[] = [
  { value: 'CHAT', label: ACTION_SOURCE_LABELS.CHAT },
  { value: 'SCREEN', label: ACTION_SOURCE_LABELS.SCREEN },
  { value: 'IMPORT', label: ACTION_SOURCE_LABELS.IMPORT },
  { value: 'DOCUMENT', label: ACTION_SOURCE_LABELS.DOCUMENT },
];

interface QueueFilters {
  type: OperationType | '';
  warehouseId: string;
  source: ActionSource | '';
}

const NO_FILTERS: QueueFilters = { type: '', warehouseId: '', source: '' };

/**
 * Ayrıntı panelindeki işlem. Kullanıcı seçmediyse panel listenin ilk işlemini gösterir. Onay, iptal ya da geri al
 * düğmesine basılınca seçim sabitlenir: işlem listeden düşse de panel sonucu göstermeye devam eder. Özet (açan, kaynak)
 * listeden gelir; ters kayıt gibi listede olmayan işlemde yoktur.
 */
interface Selection {
  id: string;
  summary: OperationSummary | null;
}

/** Toplu onayın bir satırı: işlemin gönderildiği andaki özeti ve sonucu (uygulanan işlem listeden düşer). */
interface BulkResultRow {
  operation: OperationSummary;
  outcome: BulkConfirmOutcome;
}

function warehouseNames(operation: OperationSummary): string {
  return operation.warehouses.map((warehouse) => warehouse.name).join(', ');
}

/** Kaynak ve açan: "Sohbet · ali@ornek.com". Sistemin açtığı işlemde (açılış betiği) yalnızca kaynak yazılır. */
function sourceAndCreator(operation: OperationSummary): string {
  const source = ACTION_SOURCE_LABELS[operation.source];
  return operation.createdBy ? `${source} · ${operationCreatorLabel(operation.createdBy)}` : source;
}

export function ApprovalQueue(): JSX.Element {
  return (
    <>
      <PageHeader
        title="Onay kuyruğu"
        description="Ekibin açtığı işlemler. Onayladığında stok tek seferde değişir; iptal edilen işlem stoğa dokunmaz."
      />
      <OrganizationGate>{(organization) => <QueueBody isAdmin={organization.role === 'ADMIN'} />}</OrganizationGate>
    </>
  );
}

function QueueBody({ isAdmin }: { isAdmin: boolean }): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const warehouses = useWarehouses();
  const { count: pendingCount } = usePendingCount();
  const [status, setStatus] = useState<QueueStatus>('PENDING_CONFIRMATION');
  const [filters, setFilters] = useState<QueueFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(() => new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<BulkResultRow[] | null>(null);
  // İşlem başına son onay anahtarı, sayfa açık kaldıkça: ağ hatasından sonra aynı işlem aynı sürümle yeniden
  // gönderilirse aynı anahtar gider ve API ilk isteği tanır (stok bir kez değişir).
  const keys = useRef(new Map<string, CardConfirmKey>());
  const confirmMutation = $api.useMutation('post', '/v1/operations/{operationId}/confirm');

  const query = $api.useQuery(
    'get',
    '/v1/operations',
    {
      params: {
        query: {
          status,
          type: filters.type || undefined,
          source: filters.source || undefined,
          warehouseId: filters.warehouseId || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      },
    },
    // Başka bir kullanıcının ya da sohbetin açtığı işlem de görünsün diye dakikada bir yeniden okunur.
    { placeholderData: keepPreviousData, refetchInterval: 60_000 },
  );
  const items = query.data?.items ?? NO_ITEMS;
  const total = query.data?.total ?? 0;
  const pending = status === 'PENDING_CONFIRMATION';
  const running = progress !== null;

  // Göreli zaman ("12 dk önce") ve kalan süre yarım dakikada bir güncellenir; en yakın son onay anı gelince liste
  // yeniden okunur ve süresi dolan öneri listeden düşer (API onu artık onay bekleyen saymaz).
  const now = useNow(30_000);
  const { refetch } = query;
  useEffect(() => {
    const next = nextDeadline(
      items.map((item) => item.expiresAt),
      new Date(),
    );
    if (!next) {
      return undefined;
    }
    const timer = setTimeout(() => void refetch(), next.getTime() - Date.now() + 1_000);
    return () => clearTimeout(timer);
  }, [items, refetch]);

  const selectable = useMemo(
    () => (pending ? items.filter((item) => !approvalDeadline(item.expiresAt, now).expired) : NO_ITEMS),
    [pending, items, now],
  );
  const chosen = useMemo(() => selectable.filter((item) => chosenIds.has(item.id)), [selectable, chosenIds]);

  // Önceki sekmenin ya da sayfanın listesi (yer tutucu) gösterilirken panel kendiliğinden işlem seçmez.
  const firstItem = query.isPlaceholderData ? undefined : items[0];
  const active: Selection | null = selection ?? (firstItem ? { id: firstItem.id, summary: firstItem } : null);
  const activeSummary = active ? (items.find((item) => item.id === active.id) ?? active.summary) : null;
  const nextItem = items.find((item) => item.id !== active?.id) ?? null;

  function changeView(next: { status?: QueueStatus; filters?: Partial<QueueFilters> }): void {
    if (next.status) {
      setStatus(next.status);
    }
    if (next.filters) {
      setFilters((current) => ({ ...current, ...next.filters }));
    }
    setPage(1);
    setSelection(null);
    setChosenIds(new Set());
  }

  // Toplu seçim yalnızca görünen sayfadadır: sayfa değişince temizlenir, kullanıcı görmediği işlemi onaylamaz.
  function changePage(nextPage: number): void {
    setPage(nextPage);
    setSelection(null);
    setChosenIds(new Set());
  }

  function select(operation: OperationSummary): void {
    setSelection({ id: operation.id, summary: operation });
  }

  function toggleChosen(id: string): void {
    setChosenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function runBulkConfirm(): Promise<void> {
    // Gönderilen işlemlerin o anki hâli: uygulananlar listeden düşse de sonuçta türü ve depoları görünsün.
    const batch = chosen;
    setConfirmOpen(false);
    setResults(null);
    setProgress({ done: 0, total: batch.length });
    const outcomes = await confirmEach(
      batch.map((operation) => ({ id: operation.id, version: operation.version })),
      {
        confirm: (target, idempotencyKey) =>
          confirmMutation.mutateAsync({
            params: { path: { operationId: target.id }, header: { 'Idempotency-Key': idempotencyKey } },
            body: { version: target.version },
          }),
        keys: keys.current,
        makeKey: randomUuid,
        onProgress: (_outcome, done, total) => setProgress({ done, total }),
      },
    );
    const byId = new Map(batch.map((operation) => [operation.id, operation]));
    setResults(
      outcomes.flatMap((outcome) => {
        const operation = byId.get(outcome.operationId);
        return operation ? [{ operation, outcome }] : [];
      }),
    );
    setChosenIds(new Set());
    setProgress(null);
    // Uygulanan, süresi dolan ya da değişen işlemlerin yeni hâli; stok, hareketler ve gösterge paneli de eskidi.
    await refreshOperationQueries(queryClient);
  }

  const typeOptions = operationTypeSchema.options.filter((type) => isAdmin || type !== 'OPENING');
  const filtered = filters.type !== '' || filters.source !== '' || filters.warehouseId !== '';
  const tab = STATUS_TABS.find((candidate) => candidate.value === status) ?? PENDING_TAB;
  const allChosen = selectable.length > 0 && selectable.every((item) => chosenIds.has(item.id));
  const someChosen = selectable.some((item) => chosenIds.has(item.id));

  let content: ReactNode;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        İşlemler yükleniyor…
      </p>
    );
  } else if (total === 0 && !active) {
    content = (
      <Card className="py-6">
        <QueueEmptyState status={status} filtered={filtered} onClearFilters={() => changeView({ filters: NO_FILTERS })} />
      </Card>
    );
  } else {
    content = (
      <div className="@container">
        <div className="grid items-start gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className={cn('flex min-w-0 flex-col gap-3', query.isPlaceholderData && 'opacity-60')}>
            {pending && selectable.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-card py-1 pr-2">
                <label className="flex min-h-10 cursor-pointer items-center pr-1 text-label-md text-text">
                  <span className="flex w-12 justify-center">
                    <Checkbox
                      checked={allChosen}
                      ref={(element) => {
                        if (element) {
                          element.indeterminate = someChosen && !allChosen;
                        }
                      }}
                      disabled={running}
                      onChange={() => setChosenIds(allChosen ? new Set() : new Set(selectable.map((item) => item.id)))}
                    />
                  </span>
                  Sayfadakileri seç
                </label>
                <p aria-live="polite" className="text-label-md font-normal text-text-muted tabular-nums">
                  {progress ? `Onaylanıyor: ${progress.done} / ${progress.total}` : chosen.length > 0 ? `${chosen.length} seçili` : ''}
                </p>
                <Button size="sm" className="ml-auto" disabled={chosen.length === 0 || running} onClick={() => setConfirmOpen(true)}>
                  <CheckCheck aria-hidden />
                  {running ? 'Onaylanıyor…' : 'Seçilenleri onayla'}
                </Button>
              </div>
            ) : null}

            {items.length > 0 ? (
              <ul aria-label={tab.listLabel} className="flex flex-col gap-2">
                {items.map((operation) => {
                  const expired = approvalDeadline(operation.expiresAt, now).expired;
                  return (
                    <QueueItem
                      key={operation.id}
                      operation={operation}
                      active={operation.id === active?.id}
                      now={now}
                      onSelect={() => select(operation)}
                      bulk={
                        pending
                          ? {
                              checked: !expired && chosenIds.has(operation.id),
                              disabled: running || expired,
                              onToggle: () => toggleChosen(operation.id),
                            }
                          : null
                      }
                    />
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-lg border border-border bg-card px-4 py-3 text-body-md text-text-muted">
                {page > 1 ? 'Bu sayfada işlem kalmadı.' : pending ? 'Onay bekleyen işlem kalmadı.' : 'Bu listede işlem yok.'}
              </p>
            )}

            {total > PAGE_SIZE || page > 1 ? (
              <nav aria-label={`${tab.listLabel}: sayfalar`} className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-label-md font-normal text-text-muted tabular-nums">
                  {total === 0 ? '0' : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} / ${total}`}
                </p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1 || running} onClick={() => changePage(page - 1)}>
                    <ChevronLeft aria-hidden />
                    Önceki
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page * PAGE_SIZE >= total || running}
                    onClick={() => changePage(page + 1)}
                  >
                    Sonraki
                    <ChevronRight aria-hidden />
                  </Button>
                </div>
              </nav>
            ) : null}
          </div>

          {/* Dar ekranda panel gösterilmez: satır işlem özeti sayfasını açar (aynı onay ve iptal düğmeleri orada). Geniş
              ekranda panel yapışkandır; liste kaydırılırken görünür kalır. */}
          <section
            aria-labelledby="queue-detail-title"
            className="@container hidden min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-1 @4xl:sticky @4xl:top-4 @4xl:block @4xl:max-h-[calc(100dvh-2rem)] @4xl:overflow-y-auto"
          >
            {active ? (
              <QueueDetail
                key={active.id}
                operationId={active.id}
                summary={activeSummary}
                now={now}
                onPin={() => setSelection({ id: active.id, summary: activeSummary })}
                onNext={nextItem ? () => select(nextItem) : null}
                onReversal={(reversalId) => {
                  // Ters kayıt onay bekler: Bekleyen sekmesine geçilir ve ters kayıt seçilir; stok onun onayıyla değişir.
                  changeView({ status: 'PENDING_CONFIRMATION', filters: NO_FILTERS });
                  setSelection({ id: reversalId, summary: null });
                }}
              />
            ) : (
              <p id="queue-detail-title" aria-live="polite" className="p-5 text-text-muted">
                {query.isPlaceholderData ? 'İşlemler yükleniyor…' : 'Ayrıntısını görmek için listeden bir işlem seçin.'}
              </p>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-b border-border">
        <div role="group" aria-label="Durum" className="-mb-px flex gap-1">
          {STATUS_TABS.map((option) => {
            const selected = option.value === status;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                disabled={running}
                onClick={() => changeView({ status: option.value })}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-1.5 border-b-2 px-3 text-body-md-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary-action disabled:cursor-not-allowed',
                  selected ? 'border-primary-action text-primary' : 'border-transparent text-text-muted hover:text-text',
                )}
              >
                {option.label}
                {option.value === 'PENDING_CONFIRMATION' && pendingCount ? (
                  <span className="rounded-full bg-pending-soft px-1.5 text-label-sm text-pending tabular-nums">{pendingCount}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2 pb-2">
          <FilterSelect
            id="queue-warehouse"
            label="Depo"
            value={filters.warehouseId}
            disabled={running || warehouses.isPending}
            onChange={(value) => changeView({ filters: { warehouseId: value } })}
          >
            {warehouses.permitted.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.isActive ? warehouse.name : `${warehouse.name} (pasif)`}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            id="queue-type"
            label="Tür"
            value={filters.type}
            disabled={running}
            onChange={(value) => {
              const parsed = operationTypeSchema.safeParse(value);
              changeView({ filters: { type: parsed.success ? parsed.data : '' } });
            }}
          >
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {OPERATION_TYPE_LABELS[type]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            id="queue-source"
            label="Kaynak"
            value={filters.source}
            disabled={running}
            onChange={(value) => changeView({ filters: { source: SOURCE_OPTIONS.find((option) => option.value === value)?.value ?? '' } })}
          >
            {SOURCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>

      {results ? <BulkResults results={results} onClose={() => setResults(null)} /> : null}

      {content}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{chosen.length} işlemi onayla</DialogTitle>
            <DialogDescription>
              Her işlem ayrı bir onay isteğiyle gönderilir ve stoğu kendi başına değiştirir. Stoğu yetmeyen, süresi dolan
              ya da bu arada değişen işlem uygulanmaz; ötekiler bundan etkilenmez.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex max-h-64 flex-col divide-y divide-divider overflow-y-auto rounded-md border border-border">
            {chosen.map((operation) => (
              <li key={operation.id} className="flex flex-wrap gap-x-2 px-3 py-2">
                <span className="text-body-md-medium">{OPERATION_TYPE_LABELS[operation.type]}</span>
                <span className="text-text-muted">
                  {operation.lineCount} kalem · {warehouseNames(operation)} · {formatDateTime(operation.createdAt)}
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Vazgeç</Button>
            </DialogClose>
            <Button onClick={() => void runBulkConfirm()} disabled={chosen.length === 0}>
              <CheckCheck aria-hidden />
              Onayla
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Sıkı süzgeç: "Depo: Tümü" biçiminde küçük açılır liste. Görünen ad "Depo:" yazısıdır; seçenek listesinin başında
 * "Tümü" bulunur.
 */
function FilterSelect({
  id,
  label,
  value,
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}): JSX.Element {
  return (
    <label
      htmlFor={id}
      className="relative flex min-h-10 cursor-pointer items-center rounded-md border border-border-strong bg-card pl-3 text-label-md text-text focus-within:outline-2 focus-within:outline-primary-action has-disabled:cursor-not-allowed has-disabled:opacity-50"
    >
      <span className="font-normal text-text-muted">{label}:</span>
      <select
        id={id}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 cursor-pointer appearance-none bg-transparent pr-8 pl-1 text-label-md text-text focus:outline-none disabled:cursor-not-allowed"
      >
        <option value="">Tümü</option>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 size-4 text-text-muted" />
    </label>
  );
}

/**
 * Listenin bir satırı: tür ikonu, tür ve zaman, depolar ve kalem sayısı, kaynak ve açan. Geniş ekranda satır bir
 * düğmedir ve işlemi yandaki panelde açar (seçili satır vurgulu); dar ekranda panel olmadığı için işlem özeti
 * sayfasına giden bağlantıdır. İkisinden yalnızca biri görünür (container query).
 */
function QueueItem({
  operation,
  active,
  now,
  onSelect,
  bulk,
}: {
  operation: OperationSummary;
  active: boolean;
  now: Date;
  onSelect: () => void;
  bulk: { checked: boolean; disabled: boolean; onToggle: () => void } | null;
}): JSX.Element {
  const Icon = OPERATION_ICONS[operation.type];
  const typeLabel = OPERATION_TYPE_LABELS[operation.type];
  const when = relativeTimeLabel(operation.createdAt, now) ?? formatDateTime(operation.createdAt);
  const deadline = approvalDeadline(operation.expiresAt, now);
  const targetClasses = cn(
    'min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-lg py-3 pr-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-action',
    bulk ? 'pl-0' : 'pl-3.5',
  );
  const body = (
    <>
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary',
          active && '@4xl:bg-card',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-label-md text-text-muted">{typeLabel}</span>
          <span className="whitespace-nowrap text-label-md font-normal text-text-muted tabular-nums">{when}</span>
        </span>
        <span className="truncate text-body-md-medium text-text">
          {warehouseNames(operation)} · {operation.lineCount} kalem
        </span>
        <span className="truncate text-label-md font-normal text-text-muted">{sourceAndCreator(operation)}</span>
        {deadline.label ? (
          <span className="mt-1">
            <Badge variant={deadline.expired ? 'muted' : 'pending'}>Son onay: {deadline.label}</Badge>
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <li
      className={cn(
        'flex rounded-lg border border-border bg-card transition-colors hover:border-border-strong',
        active && '@4xl:border-primary-border @4xl:bg-primary-soft',
      )}
    >
      {bulk ? (
        <label className="flex w-12 shrink-0 cursor-pointer justify-center pt-4">
          <Checkbox
            aria-label={`${typeLabel} işlemini toplu onaya ekle (${formatDateTime(operation.createdAt)})`}
            checked={bulk.checked}
            disabled={bulk.disabled}
            onChange={bulk.onToggle}
          />
        </label>
      ) : null}
      <button type="button" aria-current={active ? 'true' : undefined} onClick={onSelect} className={cn(targetClasses, 'hidden @4xl:flex')}>
        {body}
      </button>
      <Link href={`/operations/${operation.id}`} className={cn(targetClasses, 'flex @4xl:hidden')}>
        {body}
      </Link>
    </li>
  );
}

/** Başlıktaki kısa ad: ilk kalemin ürünü, birden çok kalem varsa "ve N kalem daha". */
function detailTitle(preview: OperationPreview): string {
  const [first, ...rest] = preview.lines;
  if (!first) {
    return OPERATION_TYPE_LABELS[preview.type];
  }
  return rest.length > 0 ? `${first.productName} ve ${rest.length} kalem daha` : first.productName;
}

/** Kalemlerin depoları; transferde "çıkış → hedef". Aynı depo bir kez yazılır. */
function warehouseRoutes(preview: OperationPreview): string[] {
  const routes = new Set(
    preview.lines.map((line) => (line.targetWarehouse ? `${line.warehouse.name} → ${line.targetWarehouse.name}` : line.warehouse.name)),
  );
  return [...routes];
}

/**
 * Seçilen işlemin ayrıntısı. Her işlem için ayrı çizilir (key): kancanın onay anahtarı, hata ve sonuç durumu işleme
 * özeldir. `onPin` onay, iptal ya da geri alden hemen önce çağrılır; işlem listeden düşse de panel sonucu gösterir.
 */
function QueueDetail({
  operationId,
  summary,
  now,
  onPin,
  onNext,
  onReversal,
}: {
  operationId: string;
  summary: OperationSummary | null;
  now: Date;
  onPin: () => void;
  onNext: (() => void) | null;
  onReversal: (reversalId: string) => void;
}): JSX.Element {
  const actions = useOperationActions(operationId);
  const [acted, setActed] = useState(false);

  if (actions.loading) {
    return (
      <p id="queue-detail-title" aria-live="polite" className="p-5 text-text-muted">
        İşlem yükleniyor…
      </p>
    );
  }
  if (!actions.preview) {
    return (
      <div className="p-5">
        <Alert>
          <span id="queue-detail-title">{actions.loadError ?? 'İşlem okunamadı.'}</span>
        </Alert>
      </div>
    );
  }

  const preview: OperationPreview = actions.preview;
  const pending = preview.status === 'PENDING_CONFIRMATION';
  const deadline = approvalDeadline(preview.expiresAt, now);
  const routes = warehouseRoutes(preview);
  const pin = (): void => {
    setActed(true);
    onPin();
  };
  const summaryLink = (
    <Link href={`/operations/${preview.operationId}`} className={buttonVariants({ variant: 'ghost' })}>
      Özeti aç
      <ChevronRight aria-hidden />
    </Link>
  );

  return (
    <>
      <header className="flex flex-col gap-1 border-b border-divider px-5 pt-4 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <h2 id="queue-detail-title" className="min-w-0 text-headline-sm text-text">
            {OPERATION_TYPE_LABELS[preview.type]} · {detailTitle(preview)}
          </h2>
          <OperationStatusBadge status={preview.status} />
        </div>
        <p className="text-body-md text-text-muted">
          {summary?.createdBy
            ? `${operationCreatorLabel(summary.createdBy)} açtı · ${ACTION_SOURCE_LABELS[summary.source]} · ${formatDateTime(preview.createdAt)}`
            : summary
              ? `${ACTION_SOURCE_LABELS[summary.source]} · ${formatDateTime(preview.createdAt)}`
              : formatDateTime(preview.createdAt)}
        </p>
      </header>

      <div className="flex flex-col gap-4 p-5">
        <OperationStatusNotes preview={preview} result={actions.result} />
        {actions.failure ? <Alert>{actions.failure.message}</Alert> : null}
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
          <DetailField label="Depo">{routes.join(', ')}</DetailField>
          <DetailField label="Cari">{preview.partyName ?? '—'}</DetailField>
          <DetailField label="Not">{preview.note ?? '—'}</DetailField>
          {pending && preview.expiresAt && deadline.label ? (
            <DetailField label="Son onay">
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant={deadline.expired ? 'muted' : 'pending'}>{deadline.label}</Badge>
                <span className="tabular-nums">{formatDateTime(preview.expiresAt)}</span>
              </span>
            </DetailField>
          ) : null}
        </dl>
        {pending ? (
          <p className="text-body-md text-text-muted">
            Stoğun önceki ve sonraki hâli şu anki stoktan sunucuda hesaplandı. Onay anında stok yeniden okunur.
          </p>
        ) : null}
        {/* Bütün kalemler aynı depodaysa depo yukarıda yazılı; panel dar olduğu için tablo Depo sütununu çizmez. */}
        <OperationLinesTable preview={preview} shortages={shortagesOf(actions.failure)} hideWarehouse={routes.length === 1} />
      </div>

      <div className="flex flex-col gap-4 border-t border-divider px-5 py-4">
        {pending ? (
          <PendingActions preview={preview} actions={actions} confirmLabel="Onayla ve stoğa işle" extra={summaryLink} onAct={pin} />
        ) : null}
        <ReversalAction preview={preview} actions={actions} onReversal={onReversal} onAct={pin} />
        {!pending ? (
          <div className="flex flex-wrap items-center gap-3">
            {acted && onNext ? (
              <Button onClick={onNext}>
                Sıradaki işleme geç
                <ChevronRight aria-hidden />
              </Button>
            ) : null}
            {summaryLink}
          </div>
        ) : null}
      </div>

      {actions.result ? (
        <div className="border-t border-divider p-5">
          <AppliedMovements result={actions.result} preview={preview} />
        </div>
      ) : null}
    </>
  );
}

function DetailField({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-label-md font-normal text-text-muted">{label}</dt>
      <dd className="text-body-md-medium break-words text-text">{children}</dd>
    </div>
  );
}

/** Liste boşken: bekleyen yoksa "Kuyruk boş", süzgeç varsa temizleme düğmesi. */
function QueueEmptyState({
  status,
  filtered,
  onClearFilters,
}: {
  status: QueueStatus;
  filtered: boolean;
  onClearFilters: () => void;
}): JSX.Element {
  if (filtered) {
    return (
      <EmptyState
        icon={SearchX}
        title="Süzgece uyan işlem yok"
        text="Depo, tür ya da kaynak süzgecini değiştirin."
        action={
          <Button variant="secondary" size="sm" onClick={onClearFilters}>
            Süzgeçleri temizle
          </Button>
        }
      />
    );
  }
  if (status === 'PENDING_CONFIRMATION') {
    return (
      <EmptyState
        tone="success"
        icon={ClipboardCheck}
        title="Kuyruk boş"
        text="Ekipten ya da asistandan yeni bir işlem gelince burada görünür."
        action={
          <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Gösterge paneline dön
          </Link>
        }
      />
    );
  }
  return status === 'APPLIED' ? (
    <EmptyState icon={ClipboardCheck} title="Onaylanan işlem yok" text="Onaylanan işlemler burada, en yeni açılan önce listelenir." />
  ) : (
    <EmptyState icon={ClipboardCheck} title="İptal edilen işlem yok" text="İptal edilen işlemler stoğa dokunmaz; burada listelenir." />
  );
}

/** Toplu onayın sonucu, işlem işlem: rozet (renk ve metin), açıklama ve özete bağlantı. */
function BulkResults({ results, onClose }: { results: BulkResultRow[]; onClose: () => void }): JSX.Element {
  const outcomes = results.map((row) => row.outcome);
  const retryable = outcomes.some((outcome) => outcome.retryable);
  return (
    <Card aria-labelledby="bulk-results-title">
      <CardHeader>
        <CardTitle id="bulk-results-title">Toplu onay sonucu</CardTitle>
        <CardDescription role="status">{bulkConfirmSummary(outcomes)}</CardDescription>
      </CardHeader>
      <ul className="flex flex-col divide-y divide-divider">
        {results.map(({ operation, outcome }) => (
          <li key={operation.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <Badge variant={outcome.tone}>{outcome.label}</Badge>
            <span className="text-body-md-medium">{OPERATION_TYPE_LABELS[operation.type]}</span>
            <span className="text-text-muted tabular-nums">
              {warehouseNames(operation)} · {formatDateTime(operation.createdAt)}
            </span>
            <Link
              href={`/operations/${operation.id}`}
              className="ml-auto flex items-center gap-1 rounded-md text-label-md text-primary-action hover:underline focus-visible:outline-2 focus-visible:outline-primary-action"
            >
              Özeti aç
              <ChevronRight aria-hidden className="size-4" />
            </Link>
            <p className="w-full text-text-muted">{outcome.message}</p>
          </li>
        ))}
      </ul>
      {retryable ? (
        <p className="text-text-muted">
          Gönderilemeyen işlemleri yeniden seçip onaylayabilirsiniz; aynı işlem aynı anahtarla gider, stok iki kez değişmez.
        </p>
      ) : null}
      <div>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Sonucu kapat
        </Button>
      </div>
    </Card>
  );
}
