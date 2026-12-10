'use client';

import type { ApiFailure } from '@ambarci/api-client';
import type { ConfirmOperationResult, OperationPreview, OperationPreviewLine, OperationStatus, StockEffect } from '@ambarci/shared';
import { Plus, RefreshCw, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { JSX, ReactNode } from 'react';

import { OrganizationGate } from '@/components/organization-gate';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useOperationActions } from '@/components/use-operation-actions';
import type { OperationActions } from '@/components/use-operation-actions';
import { formatDecimal } from '@/lib/format';
import { formatDateTime, MOVEMENT_TYPE_LABELS, OPERATION_STATUS_LABELS, OPERATION_TYPE_LABELS } from '@/lib/labels';

// İşlemin özeti ve onayı. Bu dosyadaki parçaları iki ekran paylaşır: işlem özeti sayfası (/operations/{id}) ve onay
// kuyruğunun ayrıntı paneli (approval-queue.tsx). İkisi de aynı kancayı (useOperationActions) kullanır; stok yalnızca
// "Onayla" ile, onay uç noktasında değişir (mimari değişmez 2).

/** Yetersiz stok hatasının (409 INSUFFICIENT_STOCK) kalem ayrıntısı; miktarlar ana birimde. */
export interface Shortage {
  lineNo: number;
  requested: string;
  available: string;
}

function isShortage(value: unknown): value is Shortage {
  const candidate = value as Partial<Shortage> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.lineNo === 'number' &&
    typeof candidate.requested === 'string' &&
    typeof candidate.available === 'string'
  );
}

/** Onay "yetersiz stok" ile reddedildiyse kalem numarasına göre eksikler; başka hatada boş. */
export function shortagesOf(failure: ApiFailure | null): Map<number, Shortage> {
  if (failure?.code !== 'INSUFFICIENT_STOCK' || !Array.isArray(failure.details)) {
    return new Map();
  }
  return new Map(failure.details.filter(isShortage).map((shortage) => [shortage.lineNo, shortage]));
}

/** Özette stoğu yetmeyen kalem var mı (sunucunun hesapladığı önce → sonra). Varsa onay düğmesi kapanır. */
export function hasInsufficientLine(preview: OperationPreview): boolean {
  return preview.lines.some((line) => line.stock?.sufficient === false || line.targetStock?.sufficient === false);
}

const STATUS_BADGE: Partial<Record<OperationStatus, 'pending' | 'applied' | 'muted'>> = {
  PENDING_CONFIRMATION: 'pending',
  APPLIED: 'applied',
  CANCELLED: 'muted',
};

/** İşlemin durum rozeti: onay bekliyor, onaylandı, iptal edildi… */
export function OperationStatusBadge({ status }: { status: OperationStatus }): JSX.Element {
  return <Badge variant={STATUS_BADGE[status] ?? 'muted'}>{OPERATION_STATUS_LABELS[status]}</Badge>;
}

export function OperationReview({ operationId }: { operationId: string }): JSX.Element {
  return <OrganizationGate>{() => <ReviewBody operationId={operationId} />}</OrganizationGate>;
}

function ReviewBody({ operationId }: { operationId: string }): JSX.Element {
  // Bu ekrandaki bütün onay denemeleri aynı anahtarı taşır: çift tıklamada ya da ağ hatasından sonra tekrar denendiğinde
  // API işlemi uygulanmış ve anahtarı aynı bulur, ilk cevabı döner; stok ikinci kez değişmez.
  const actions = useOperationActions(operationId);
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

  return (
    <>
      <PageHeader
        title={`${OPERATION_TYPE_LABELS[preview.type]} işlemi`}
        description={`Oluşturulma: ${formatDateTime(preview.createdAt)}`}
        actions={<OperationStatusBadge status={preview.status} />}
      />

      <OperationStatusNotes preview={preview} result={actions.result} />
      {actions.failure ? <Alert>{actions.failure.message}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Kalemler</CardTitle>
          {pending ? (
            <CardDescription>
              Stoğun önceki ve sonraki hâli şu anki stoktan sunucuda hesaplandı. Onay anında stok yeniden okunur.
            </CardDescription>
          ) : null}
        </CardHeader>
        {preview.partyName || preview.note ? (
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
            {preview.partyName ? (
              <>
                <dt className="text-text-muted">Cari</dt>
                <dd className="text-body-md-medium">{preview.partyName}</dd>
              </>
            ) : null}
            {preview.note ? (
              <>
                <dt className="text-text-muted">Not</dt>
                <dd>{preview.note}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
        <OperationLinesTable preview={preview} shortages={shortagesOf(actions.failure)} />
      </Card>

      {pending ? <PendingActions preview={preview} actions={actions} /> : null}
      {/* Geri al (#78): onay bekleyen ters kaydın özetine geçilir; stok orada, ters kaydın onayıyla değişir. */}
      <ReversalAction preview={preview} actions={actions} onReversal={(reversalId) => router.push(`/operations/${reversalId}`)} />
      {actions.result ? <AppliedMovements result={actions.result} preview={preview} /> : null}

      <div className="flex flex-wrap gap-3">
        <Link href="/operations/new" className={buttonVariants({ variant: 'secondary' })}>
          <Plus aria-hidden />
          Yeni stok işlemi
        </Link>
        <Link href="/stock" className={buttonVariants({ variant: 'ghost' })}>
          Stok listesine dön
        </Link>
      </div>
    </>
  );
}

/** Durum notları: onaylandı, iptal edildi, ters kayıt bağlantıları. */
export function OperationStatusNotes({
  preview,
  result,
}: {
  preview: OperationPreview;
  result: ConfirmOperationResult | null;
}): JSX.Element {
  return (
    <>
      {result ? (
        <Alert variant="applied">İşlem onaylandı; stok güncellendi.</Alert>
      ) : preview.status === 'APPLIED' ? (
        <Alert variant="applied">Bu işlem onaylandı.</Alert>
      ) : null}
      {preview.status === 'CANCELLED' ? <p className="text-text-muted">Bu işlem iptal edildi; stok değişmedi.</p> : null}
      {preview.type === 'REVERSAL' && preview.reversedOperationId ? (
        <p className="text-text-muted">
          Bu ters kayıt bir işlemi geri alır.{' '}
          <Link href={`/operations/${preview.reversedOperationId}`} className="text-primary-action underline">
            Geri alınan işlemi aç
          </Link>
        </p>
      ) : null}
      {preview.reversal ? (
        <p className="text-text-muted">
          {preview.reversal.status === 'APPLIED' ? 'Bu işlem ters kayıtla geri alındı.' : 'Bu işlemin onay bekleyen bir ters kaydı var.'}{' '}
          <Link href={`/operations/${preview.reversal.operationId}`} className="text-primary-action underline">
            Ters kaydı aç
          </Link>
        </p>
      ) : null}
    </>
  );
}

/**
 * Onay bekleyen işlemin düğmeleri: Onayla, İptal et ve stok yetmiyorsa "Stoğu yeniden oku"; altında stoğun ne zaman
 * değişeceğini söyleyen not. `onAct` onaydan ya da iptalden hemen önce çağrılır (kuyruk seçili işlemi sabitler).
 */
export function PendingActions({
  preview,
  actions,
  confirmLabel = 'Onayla',
  extra,
  onAct,
}: {
  preview: OperationPreview;
  actions: OperationActions;
  confirmLabel?: string;
  extra?: ReactNode;
  onAct?: () => void;
}): JSX.Element {
  const { busy } = actions;
  const hasShortage = hasInsufficientLine(preview);
  const isReversal = preview.type === 'REVERSAL';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => {
            onAct?.();
            void actions.confirm(preview.version);
          }}
          disabled={busy || hasShortage}
        >
          {actions.confirming ? 'Onaylanıyor…' : confirmLabel}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onAct?.();
            void actions.cancel();
          }}
          disabled={busy}
        >
          {actions.cancelling ? 'İptal ediliyor…' : 'İptal et'}
        </Button>
        {hasShortage ? (
          // Bu arada depoya giriş yapıldıysa özet yeniden hesaplanır ve onay açılır.
          <Button variant="ghost" onClick={() => void actions.refresh()} disabled={busy || actions.fetching}>
            <RefreshCw aria-hidden />
            Stoğu yeniden oku
          </Button>
        ) : null}
        {extra}
      </div>
      <p className="text-text-muted">
        {hasShortage
          ? isReversal
            ? 'Geri alınacak mal depoda yok; ters kayıt bu hâliyle onaylanamaz. İptal edebilirsiniz.'
            : 'Stoğu yetmeyen kalem var; bu hâliyle onaylanamaz. İşlemi iptal edip miktarı düzelterek yeniden açın.'
          : isReversal
            ? 'Onaylanınca işlemin stoğa etkisi tersine çevrilir. Onaylamadan stok değişmez.'
            : 'Onaylamadan stok değişmez.'}
      </p>
    </div>
  );
}

/** "Geri al" düğmesi ve notu; yalnızca özeti isteyen kullanıcı işlemi şimdi geri alabiliyorsa (API'nin canReverse'ü). */
export function ReversalAction({
  preview,
  actions,
  onReversal,
  onAct,
}: {
  preview: OperationPreview;
  actions: OperationActions;
  onReversal: (reversalId: string) => void;
  onAct?: () => void;
}): JSX.Element | null {
  if (!preview.canReverse) {
    return null;
  }
  async function startReversal(): Promise<void> {
    onAct?.();
    const reversalId = await actions.reverse();
    if (reversalId) {
      onReversal(reversalId);
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button variant="secondary" onClick={() => void startReversal()} disabled={actions.busy}>
          <Undo2 aria-hidden />
          {actions.reversing ? 'Ters kayıt açılıyor…' : 'Geri al'}
        </Button>
      </div>
      <p className="text-text-muted">
        Geri al, onay bekleyen bir ters kayıt açar; stok, ters kaydı onaylayınca eski hâline döner.
        {preview.reversibleUntil ? ` İşlemi açan olarak ${formatDateTime(preview.reversibleUntil)} saatine kadar geri alabilirsiniz.` : ''}
      </p>
    </div>
  );
}

/**
 * İşlemin kalemleri; onay bekleyen işlemde stoğun önceki ve sonraki hâli ve yeterlilik durumuyla. `hideWarehouse`:
 * depo tablonun üstünde yazılıysa ve bütün kalemlerde aynıysa Depo sütunu çizilmez (dar ayrıntı paneli).
 */
export function OperationLinesTable({
  preview,
  shortages,
  hideWarehouse = false,
}: {
  preview: OperationPreview;
  shortages: Map<number, Shortage>;
  hideWarehouse?: boolean;
}): JSX.Element {
  const pending = preview.status === 'PENDING_CONFIRMATION';
  const showCost = preview.type === 'STOCK_IN' || preview.type === 'OPENING';
  const showWarehouse = !hideWarehouse;
  return (
    <Table aria-label="İşlem kalemleri">
      <TableHeader>
        <TableRow className="h-auto border-0">
          <TableHead className="w-0">#</TableHead>
          <TableHead>Ürün</TableHead>
          <TableHead className="text-right">{preview.type === 'COUNT' ? 'Sayılan' : 'Miktar'}</TableHead>
          {showCost ? <TableHead className="text-right">Birim maliyet</TableHead> : null}
          {showWarehouse ? <TableHead>Depo</TableHead> : null}
          {pending ? <TableHead>Stok (önce → sonra)</TableHead> : null}
          {pending ? <TableHead>Durum</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {preview.lines.map((line) => (
          <PreviewRow
            key={line.lineNo}
            line={line}
            pending={pending}
            showCost={showCost}
            showWarehouse={showWarehouse}
            shortage={shortages.get(line.lineNo)}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function PreviewRow({
  line,
  pending,
  showCost,
  showWarehouse,
  shortage,
}: {
  line: OperationPreviewLine;
  pending: boolean;
  showCost: boolean;
  showWarehouse: boolean;
  shortage: Shortage | undefined;
}): JSX.Element {
  const insufficient = Boolean(shortage) || line.stock?.sufficient === false || line.targetStock?.sufficient === false;
  return (
    <TableRow className={insufficient ? 'bg-critical-soft' : undefined}>
      <TableCell className="text-text-muted tabular-nums">{line.lineNo}</TableCell>
      <TableCell className="min-w-44">
        <span className="block text-body-md-medium">{line.productName}</span>
        <span className="block whitespace-nowrap text-label-md font-normal text-text-muted tabular-nums">{line.sku}</span>
      </TableCell>
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        <span className="block">
          {formatDecimal(line.quantity)} {line.unit ?? line.baseUnit}
        </span>
        {line.unit ? (
          <span className="block text-label-md font-normal text-text-muted">
            = {formatDecimal(line.baseQuantity)} {line.baseUnit}
          </span>
        ) : null}
      </TableCell>
      {showCost ? (
        <TableCell className="text-right whitespace-nowrap tabular-nums">
          {line.unitCost === null ? <span className="text-text-subtle">—</span> : `${formatDecimal(line.unitCost)} TL`}
        </TableCell>
      ) : null}
      {showWarehouse ? (
        <TableCell className="whitespace-nowrap">
          {line.warehouse.name}
          {line.targetWarehouse ? ` → ${line.targetWarehouse.name}` : ''}
        </TableCell>
      ) : null}
      {pending ? (
        <TableCell className="whitespace-nowrap tabular-nums">
          {line.stock ? (
            <StockChange label={line.targetWarehouse ? line.warehouse.name : null} effect={line.stock} unit={line.baseUnit} />
          ) : null}
          {line.targetStock && line.targetWarehouse ? (
            <StockChange label={line.targetWarehouse.name} effect={line.targetStock} unit={line.baseUnit} />
          ) : null}
        </TableCell>
      ) : null}
      {pending ? (
        <TableCell>
          {insufficient ? (
            <div className="flex flex-col items-start gap-1">
              <Badge variant="critical">Yetersiz stok</Badge>
              {shortage ? (
                <span className="text-label-md font-normal text-critical tabular-nums">
                  İstenen {formatDecimal(shortage.requested)}, mevcut {formatDecimal(shortage.available)} {line.baseUnit}
                </span>
              ) : null}
            </div>
          ) : (
            <Badge variant="applied">Yeterli</Badge>
          )}
        </TableCell>
      ) : null}
    </TableRow>
  );
}

function StockChange({ label, effect, unit }: { label: string | null; effect: StockEffect; unit: string }): JSX.Element {
  return (
    <span className={effect.sufficient ? 'block' : 'block text-critical'}>
      {label ? <span className="text-text-muted">{label}: </span> : null}
      {formatDecimal(effect.before)} → {formatDecimal(effect.after)} {unit}
    </span>
  );
}

/** Onayla yazılan hareketler: her depoda stoğun yeni miktarı (onay cevabından). */
export function AppliedMovements({ result, preview }: { result: ConfirmOperationResult; preview: OperationPreview }): JSX.Element {
  const lineOf = new Map(preview.lines.map((line) => [line.lineNo, line]));
  const warehouseNames = new Map(
    preview.lines.flatMap((line) => [line.warehouse, ...(line.targetWarehouse ? [line.targetWarehouse] : [])]).map((ref) => [ref.id, ref.name]),
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Yazılan hareketler</CardTitle>
        <CardDescription>Miktarlar ana birimde. Ürünün bütün hareketleri ürün sayfasında.</CardDescription>
      </CardHeader>
      <Table aria-label="Yazılan hareketler">
        <TableHeader>
          <TableRow className="h-auto border-0">
            <TableHead>Ürün</TableHead>
            <TableHead>Depo</TableHead>
            <TableHead>Hareket</TableHead>
            <TableHead className="text-right">Değişim</TableHead>
            <TableHead className="text-right">Yeni stok</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.movements.map((movement) => {
            const line = lineOf.get(movement.lineNo);
            return (
              <TableRow key={`${movement.lineNo}:${movement.warehouseId}`}>
                <TableCell>
                  <Link href={`/products/${movement.productId}`} className="text-body-md-medium text-primary-action underline">
                    {line?.productName ?? movement.productId}
                  </Link>
                </TableCell>
                <TableCell>{warehouseNames.get(movement.warehouseId) ?? '—'}</TableCell>
                <TableCell>{MOVEMENT_TYPE_LABELS[movement.type]}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDecimal(movement.quantityChange, { signed: true })} {line?.baseUnit}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDecimal(movement.quantityAfter)} {line?.baseUnit}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
