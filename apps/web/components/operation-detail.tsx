'use client';

import { approvalDeadline } from '@ambarci/api-client';
import type { Movement, OperationEvent, OperationEventKind, OperationHistory, OperationPreview, OperationPreviewLine } from '@ambarci/shared';
import { ChevronRight, Info, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment } from 'react';
import type { JSX, ReactNode } from 'react';

import { useApi } from '@/components/api-provider';
import {
  DetailField,
  OperationLinesTable,
  OperationStatusBadge,
  operationSubject,
  PendingActions,
  ReversalAction,
  shortagesOf,
  warehouseRoutes,
} from '@/components/operation-review';
import { OrganizationGate } from '@/components/organization-gate';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HISTORY_PATH, useOperationActions } from '@/components/use-operation-actions';
import type { OperationActions } from '@/components/use-operation-actions';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal, formatMoney } from '@/lib/format';
import { ACTION_SOURCE_LABELS, formatDateTime, MOVEMENT_TYPE_LABELS, OPERATION_TYPE_LABELS } from '@/lib/labels';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

// İşlem ayrıntısı (/operations/{id}, #150). Solda özet ve kalemler, uygulanmış işlemde yazılan hareketler; sağda
// yapılacak iş (onay ya da geri alma) ve geçmiş. Geçmiş denetim kaydından okunur (GET …/history); özet ve onay, onay
// kuyruğu panelinin kancasını ve parçalarını kullanır. Stok yalnızca onay ucunda değişir (mimari değişmez 2).

/** Son onay anına kalan süre yarım dakikada bir yenilenir. */
const CLOCK_INTERVAL_MS = 30_000;

export function OperationDetail({ operationId }: { operationId: string }): JSX.Element {
  // key: ters kaydın sayfasına geçince onay anahtarı, hata ve sonuç yeni işlemle baştan başlar.
  return <OrganizationGate>{() => <DetailBody key={operationId} operationId={operationId} />}</OrganizationGate>;
}

function DetailBody({ operationId }: { operationId: string }): JSX.Element {
  // Bu ekrandaki bütün onay denemeleri aynı anahtarı taşır: çift tıklamada ya da ağ hatasından sonra tekrar denendiğinde
  // API işlemi uygulanmış ve anahtarı aynı bulur, ilk cevabı döner; stok ikinci kez değişmez.
  const actions = useOperationActions(operationId);
  const { $api } = useApi();
  const history = $api.useQuery('get', HISTORY_PATH, { params: { path: { operationId } } });
  const router = useRouter();

  if (actions.loading) {
    return (
      <p aria-live="polite" className="text-text-muted">
        İşlem yükleniyor…
      </p>
    );
  }
  if (!actions.preview) {
    return <Alert>{actions.loadError ?? 'İşlem okunamadı.'}</Alert>;
  }

  const preview: OperationPreview = actions.preview;
  const pending = preview.status === 'PENDING_CONFIRMATION';
  const applied = preview.status === 'APPLIED' || preview.status === 'REVERSED';

  return (
    // Izgara ekranın değil içeriğin genişliğine göre bölünür (@container): asistan paneli açıkken içerik daralır.
    <div className="@container flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <nav aria-label="Konum" className="flex flex-wrap items-center gap-1.5 text-body-md text-text-muted">
          <Link href="/approvals" className="text-primary-action underline-offset-2 hover:underline">
            Onay kuyruğu
          </Link>
          <ChevronRight aria-hidden className="size-4" />
          <span aria-current="page">
            {OPERATION_TYPE_LABELS[preview.type]}, {formatDateTime(preview.createdAt)}
          </span>
        </nav>
        <PageHeader
          title={`${OPERATION_TYPE_LABELS[preview.type]} · ${operationSubject(preview)}`}
          badge={<OperationStatusBadge status={preview.status} />}
          actions={
            <Link href="/operations/new" className={buttonVariants({ variant: 'secondary' })}>
              <Plus aria-hidden />
              Yeni stok işlemi
            </Link>
          }
        />
      </div>

      <Notices preview={preview} actions={actions} />

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 @4xl:col-span-2">
          <SummaryCard preview={preview} history={history.data} />
          {applied ? (
            <MovementsCard
              preview={preview}
              // Onayın cevabı hareketleri taşır; geçmiş yeniden okunana kadar o gösterilir.
              movements={actions.result?.movements ?? appliedMovements(history.data, history.isFetching)}
              error={history.isError ? errorMessage(history.error) : null}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Kalemler</CardTitle>
                {pending ? (
                  <CardDescription>
                    Stoğun önceki ve sonraki hâli şu anki stoktan sunucuda hesaplandı. Onay anında stok yeniden okunur.
                  </CardDescription>
                ) : null}
              </CardHeader>
              <OperationLinesTable preview={preview} shortages={shortagesOf(actions.failure)} hideWarehouse={warehouseRoutes(preview).length === 1} />
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {pending ? (
            <Card>
              <CardTitle>Onay</CardTitle>
              <PendingActions preview={preview} actions={actions} confirmLabel="Onayla ve stoğa işle" />
            </Card>
          ) : null}
          {preview.canReverse ? (
            <Card>
              <CardTitle>Geri alma</CardTitle>
              {/* Geri al (#78): onay bekleyen ters kaydın sayfasına geçilir; stok orada, ters kaydın onayıyla değişir. */}
              <ReversalAction preview={preview} actions={actions} onReversal={(reversalId) => router.push(`/operations/${reversalId}`)} />
            </Card>
          ) : null}
          <HistoryCard history={history.data} error={history.isError ? errorMessage(history.error) : null} />
        </div>
      </div>
    </div>
  );
}

/**
 * Yazılmış hareketler. Onaydan hemen sonra özet "Uygulandı" olmuş, geçmiş henüz yeniden okunmamış olabilir; o arada
 * eldeki eski geçmişin boş listesi "stok değişmedi" sanılmasın diye null döner (yükleniyor).
 */
function appliedMovements(history: OperationHistory | undefined, fetching: boolean): Movement[] | null {
  if (!history) {
    return null;
  }
  return fetching && !history.events.some((event) => event.kind === 'APPLIED') ? null : history.movements;
}

/** Sayfanın üstündeki durum notları: onay sonucu, hata ve ters kayıt bağlantıları. */
function Notices({ preview, actions }: { preview: OperationPreview; actions: OperationActions }): JSX.Element | null {
  const { reversal } = preview;
  const notices = [
    actions.result ? <Alert variant="applied">İşlem onaylandı; stok güncellendi.</Alert> : null,
    actions.failure ? <Alert>{actions.failure.message}</Alert> : null,
    preview.status === 'CANCELLED' ? <Notice>Bu işlem iptal edildi; stok değişmedi.</Notice> : null,
    preview.status === 'EXPIRED' ? <Notice>Bu önerinin onay süresi doldu; stok değişmedi.</Notice> : null,
    preview.type === 'REVERSAL' && preview.reversedOperationId ? (
      <Notice href={`/operations/${preview.reversedOperationId}`} linkLabel="Geri alınan işlemi aç">
        Bu ters kayıt bir işlemi geri alır.
      </Notice>
    ) : null,
    reversal?.status === 'APPLIED' ? (
      <Notice href={`/operations/${reversal.operationId}`} linkLabel="Ters kaydı aç">
        Bu işlem geri alındı. Kayıt silinmedi; stok, bağlı bir ters kayıtla geri çevrildi.
      </Notice>
    ) : null,
    reversal && reversal.status !== 'APPLIED' ? (
      <Notice tone="pending" href={`/operations/${reversal.operationId}`} linkLabel="Ters kaydı aç">
        Bu işlemin onay bekleyen bir ters kaydı var. Ters kayıt onaylanana kadar stok değişmez.
      </Notice>
    ) : null,
  ].filter((notice) => notice !== null);
  if (notices.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      {notices.map((notice, index) => (
        <Fragment key={index}>{notice}</Fragment>
      ))}
    </div>
  );
}

/** Bilgi şeridi ve isteğe bağlı bağlantısı. `pending`: yapılacak bir onay var (sarı durum üçlüsü). */
function Notice({
  tone = 'info',
  href,
  linkLabel,
  children,
}: {
  tone?: 'info' | 'pending';
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md border px-3 py-2 text-body-md',
        tone === 'pending' ? 'border-pending-border bg-pending-soft text-text' : 'border-primary-border bg-primary-soft text-text',
      )}
    >
      <span className="flex items-start gap-2">
        <Info aria-hidden className={cn('mt-0.5 size-4 shrink-0', tone === 'pending' ? 'text-pending' : 'text-primary')} />
        {children}
      </span>
      {href ? (
        <Link href={href} className="text-body-md-medium text-primary-action underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function SummaryCard({ preview, history }: { preview: OperationPreview; history: OperationHistory | undefined }): JSX.Element {
  const waiting = preview.status === 'PENDING_CONFIRMATION' && preview.expiresAt !== null;
  const now = useNow(CLOCK_INTERVAL_MS, waiting);
  const deadline = approvalDeadline(preview.expiresAt, now);
  return (
    <Card className="@container">
      <h2 className="sr-only">Özet</h2>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 @sm:grid-cols-2 @xl:grid-cols-3">
        <DetailField label="Depo">{warehouseRoutes(preview).join(', ')}</DetailField>
        <DetailField label="Cari">
          {preview.partyName ? (
            <Link href={`/parties?search=${encodeURIComponent(preview.partyName)}`} className="text-primary-action underline">
              {preview.partyName}
            </Link>
          ) : (
            '—'
          )}
        </DetailField>
        <DetailField label="Kaynak">{history ? ACTION_SOURCE_LABELS[history.source] : '—'}</DetailField>
        {history?.costTotal ? (
          <DetailField label="Tutar (maliyet)">
            <span className="tabular-nums">{formatMoney(history.costTotal)} ₺</span>
          </DetailField>
        ) : null}
        {waiting && preview.expiresAt && deadline.label ? (
          <DetailField label="Son onay">
            <span className="flex flex-wrap items-center gap-2">
              <Badge variant={deadline.expired ? 'muted' : 'pending'}>{deadline.label}</Badge>
              <span className="tabular-nums">{formatDateTime(preview.expiresAt)}</span>
            </span>
          </DetailField>
        ) : null}
        <DetailField label="Not">{preview.note ?? '—'}</DetailField>
      </dl>
    </Card>
  );
}

/**
 * Uygulanmış işlemin stoğa yazılan hareketleri, kalem kalem. Transferin kalemi iki satırdır (çıkan ve giren depo);
 * sayımda fark çıkmayan kalem de görünür ("Fark yok"). Hareketler okunamazsa kalemler gösterilir.
 */
function MovementsCard({
  preview,
  movements,
  error,
}: {
  preview: OperationPreview;
  movements: Movement[] | null;
  error: string | null;
}): JSX.Element {
  if (!movements) {
    return (
      <Card>
        <CardTitle>Kalemler</CardTitle>
        {error ? <Alert>Hareketler okunamadı. {error}</Alert> : null}
        <OperationLinesTable preview={preview} shortages={new Map()} />
      </Card>
    );
  }
  const warehouseNames = new Map(
    preview.lines.flatMap((line) => [line.warehouse, ...(line.targetWarehouse ? [line.targetWarehouse] : [])]).map((ref) => [ref.id, ref.name]),
  );
  const showWarehouse = warehouseNames.size > 1;
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle>Stok hareketleri</CardTitle>
        <CardDescription>Onayla stoğa yazılanlar. Miktar ve maliyetler ana birimde.</CardDescription>
      </CardHeader>
      {/* Altı sütun 2/3'lük karta sığsın diye hücre boşluğu 12 px, uzun başlıklar iki satır. */}
      <Table aria-label="Stok hareketleri" className="[&_td]:px-3 [&_th]:px-3 [&_th]:align-bottom">
        <TableHeader>
          <TableRow className="h-auto border-0">
            <TableHead>Ürün</TableHead>
            {showWarehouse ? <TableHead>Depo</TableHead> : null}
            <TableHead className="text-right">Değişim</TableHead>
            <TableHead className="hidden text-right whitespace-normal @lg:table-cell">Birim maliyet</TableHead>
            <TableHead className="text-right whitespace-normal">Sonraki stok</TableHead>
            <TableHead className="hidden text-right whitespace-normal @2xl:table-cell">Sonraki ort. maliyet</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {preview.lines.flatMap((line) => {
            const own = movements.filter((movement) => movement.lineNo === line.lineNo);
            if (own.length === 0) {
              return [<UnchangedRow key={line.lineNo} line={line} preview={preview} showWarehouse={showWarehouse} />];
            }
            return own.map((movement) => (
              <MovementRow
                key={`${line.lineNo}:${movement.warehouseId}`}
                line={line}
                movement={movement}
                preview={preview}
                warehouseName={showWarehouse ? (warehouseNames.get(movement.warehouseId) ?? '—') : null}
              />
            ));
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

/** Ürün adı (ürün sayfasına), SKU ve farklı birimde ya da sayımda girilen miktar: "2 koli olarak girildi". */
function ProductCell({ line, preview }: { line: OperationPreviewLine; preview: OperationPreview }): JSX.Element {
  const entered = `${formatDecimal(line.quantity)} ${line.unit ?? line.baseUnit}`;
  const note = preview.type === 'COUNT' ? `${entered} sayıldı` : line.unit ? `${entered} olarak girildi` : null;
  return (
    <TableCell className="min-w-40">
      <Link href={`/products/${line.productId}`} className="block text-body-md-medium text-primary-action underline">
        {line.productName}
      </Link>
      <span className="block text-label-md font-normal text-text-muted tabular-nums">{note ? `${line.sku} · ${note}` : line.sku}</span>
    </TableCell>
  );
}

function MovementRow({
  line,
  movement,
  preview,
  warehouseName,
}: {
  line: OperationPreviewLine;
  movement: Movement;
  preview: OperationPreview;
  warehouseName: string | null;
}): JSX.Element {
  // Giriş, çıkış ve firede hareketin türü işlemin türüyle aynı; yalnızca farklı olduğunda yazılır.
  const typed = preview.type === 'TRANSFER' || preview.type === 'COUNT';
  return (
    <TableRow>
      <ProductCell line={line} preview={preview} />
      {warehouseName ? <TableCell className="whitespace-nowrap">{warehouseName}</TableCell> : null}
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        {/* İşaret metnin içinde (+ / −): renk tek başına yönü anlatmaz. */}
        <span className={cn('block text-body-md-medium', movement.quantityChange.startsWith('-') ? 'text-critical' : 'text-applied')}>
          {formatDecimal(movement.quantityChange, { signed: true })} {line.baseUnit}
        </span>
        {typed ? <span className="block text-label-md font-normal text-text-muted">{MOVEMENT_TYPE_LABELS[movement.type]}</span> : null}
      </TableCell>
      <TableCell className="hidden text-right whitespace-nowrap tabular-nums @lg:table-cell">{formatMoney(movement.unitCost)} ₺</TableCell>
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        {formatDecimal(movement.quantityAfter)} {line.baseUnit}
      </TableCell>
      <TableCell className="hidden text-right whitespace-nowrap tabular-nums @2xl:table-cell">{formatMoney(movement.averageCostAfter)} ₺</TableCell>
    </TableRow>
  );
}

/** Stoğu değiştirmeyen kalem: sayımda sayılan miktar sistemdekiyle aynı çıkmıştır. */
function UnchangedRow({
  line,
  preview,
  showWarehouse,
}: {
  line: OperationPreviewLine;
  preview: OperationPreview;
  showWarehouse: boolean;
}): JSX.Element {
  return (
    <TableRow>
      <ProductCell line={line} preview={preview} />
      {showWarehouse ? <TableCell className="whitespace-nowrap">{line.warehouse.name}</TableCell> : null}
      <TableCell className="text-right whitespace-nowrap text-text-muted">{preview.type === 'COUNT' ? 'Fark yok' : 'Stok değişmedi'}</TableCell>
      <TableCell className="hidden text-right text-text-subtle @lg:table-cell">—</TableCell>
      <TableCell className="text-right text-text-subtle">—</TableCell>
      <TableCell className="hidden text-right text-text-subtle @2xl:table-cell">—</TableCell>
    </TableRow>
  );
}

const EVENT_LABELS: Record<OperationEventKind, string> = {
  CREATED: 'İşlem açıldı',
  REVISED: 'Sohbette düzenlendi',
  APPLIED: 'Onaylandı, stoğa işlendi',
  CANCELLED: 'İptal edildi',
  EXPIRED: 'Onay süresi doldu',
  REVERSED: 'Ters kayıtla geri alındı',
};

const EVENT_DOTS: Record<OperationEventKind, string> = {
  CREATED: 'bg-border-strong',
  REVISED: 'bg-border-strong',
  APPLIED: 'bg-applied-fill',
  CANCELLED: 'bg-text-subtle',
  EXPIRED: 'bg-text-subtle',
  REVERSED: 'bg-primary-action',
};

/** Adımı atan. Hesabı silinen kullanıcının bağlantısı boşaldığı için "Sistem" denmez; açılış betiği de burada boştur. */
function actorLabel(event: OperationEvent): string {
  if (event.kind === 'EXPIRED') {
    return 'Kendiliğinden';
  }
  return event.actor ? (event.actor.email ?? 'Şirketten ayrılmış kullanıcı') : 'Kullanıcı bilgisi yok';
}

/** Zaman çizelgesi: kim, ne zaman, ne yaptı. Eskiden yeniye. */
function HistoryCard({ history, error }: { history: OperationHistory | undefined; error: string | null }): JSX.Element {
  return (
    <Card>
      <CardTitle>Geçmiş</CardTitle>
      {history ? (
        <ol className="flex flex-col">
          {history.events.map((event, index) => (
            <li key={`${event.kind}:${event.at}`} className="flex gap-3">
              <span aria-hidden className="flex w-2.5 shrink-0 flex-col items-center">
                <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', EVENT_DOTS[event.kind])} />
                {index < history.events.length - 1 ? <span className="mt-1 w-px grow bg-border" /> : null}
              </span>
              <span className={cn('flex min-w-0 flex-col gap-0.5', index < history.events.length - 1 && 'pb-4')}>
                <span className="text-body-md-medium text-text">
                  {event.kind === 'CREATED' && history.source === 'CHAT' ? 'Sohbette öneri açıldı' : EVENT_LABELS[event.kind]}
                </span>
                <span className="text-label-md font-normal break-words text-text-muted">{actorLabel(event)}</span>
                <time dateTime={event.at} className="text-label-md font-normal text-text-muted tabular-nums">
                  {formatDateTime(event.at)}
                </time>
              </span>
            </li>
          ))}
        </ol>
      ) : error ? (
        <Alert>Geçmiş okunamadı. {error}</Alert>
      ) : (
        <p aria-live="polite" className="text-text-muted">
          Geçmiş yükleniyor…
        </p>
      )}
      <CardDescription>Adımlar denetim kaydından okunur.</CardDescription>
    </Card>
  );
}
