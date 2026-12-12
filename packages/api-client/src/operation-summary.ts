import { ACTION_SOURCE_LABELS, OPERATION_TYPE_LABELS } from '@ambarci/shared';

import { relativeTimeLabel } from './relative-time.js';
import type { components } from './schema.js';

// Mobildeki İşlemler sekmesi (#140): işlem listesinin satır metinleri ve onay bekleyenler listesinin sırası. React'ten
// bağımsızdır. İşlemin kalemleri burada yok: liste ucu yalnızca özet döner, kalemleri kart önizleme ucundan okur.

/** GET /v1/operations satırı. */
export type OperationSummary = components['schemas']['OperationSummaryDto'];

export interface OperationSummaryView {
  /** "Giriş · Merkez Depo"; transferde iki depo birden. */
  title: string;
  /** "2 kalem". */
  lines: string;
  /** Kim, nereden, ne zaman: "Sen · Sohbet · 12 dk önce". */
  meta: string;
}

/**
 * Listedeki işlemin metinleri. `userId`: oturumdaki kullanıcı; kendi açtığı işlemde "Sen" yazar. Kullanıcıların görünen
 * adı olmadığı için başkasında e-posta görünür (web onay kuyruğuyla aynı). `formatDate`: bir günden eski kayıtta tarih.
 */
export function operationSummaryView(
  operation: OperationSummary,
  { userId, now, formatDate }: { userId: string | null; now: Date; formatDate: (value: string) => string },
): OperationSummaryView {
  const warehouses = operation.warehouses.map((warehouse) => warehouse.name).join(', ');
  const type = OPERATION_TYPE_LABELS[operation.type];
  const creator = creatorLabel(operation, userId);
  const source = ACTION_SOURCE_LABELS[operation.source];
  const when = relativeTimeLabel(operation.createdAt, now) ?? formatDate(operation.createdAt);
  return {
    title: warehouses ? `${type} · ${warehouses}` : type,
    lines: `${operation.lineCount} kalem`,
    // Sistemin açtığı işlemde kişi de kaynak da "Sistem"; bir kez yazılır.
    meta: (creator === source ? [source, when] : [creator, source, when]).join(' · '),
  };
}

function creatorLabel({ createdBy }: OperationSummary, userId: string | null): string {
  if (!createdBy) {
    return 'Sistem';
  }
  if (createdBy.userId === userId) {
    return 'Sen';
  }
  return createdBy.email ?? 'Bilinmeyen kullanıcı';
}

/** Kullanıcının bu ekranda az önce onayladığı, iptal ettiği ya da geri almaya başladığı işlem. */
export interface ActedOperation {
  operation: OperationSummary;
  /** "Geri al" ile açılan ters kayıt: kart onu kendi altında gösterir, listede ikinci kez durmaz. */
  reversalId: string | null;
}

/** İşlem yapılanlara ekler; aynı işlemde yapılan sonraki iş önceki ters kaydın kimliğini silmez. */
export function withActed(acted: ActedOperation[], operation: OperationSummary, reversalId: string | null): ActedOperation[] {
  const known = acted.find((entry) => entry.operation.id === operation.id);
  return [
    ...acted.filter((entry) => entry.operation.id !== operation.id),
    { operation, reversalId: reversalId ?? known?.reversalId ?? null },
  ];
}

/**
 * Onay bekleyenler listesinde gösterilecek işlemler. Onaylanan işlem sunucunun listesinden hemen düşer; kart o anda
 * kaybolsaydı kullanıcı ne olduğunu (onaylandı mı, hata mı aldı) göremezdi. Bu yüzden ekranda işlem yapılanlar, ekrandan
 * çıkılana kadar yerinde kalır. Sıra sunucununkiyle aynı (en yeni önce), kart yer değiştirmez.
 */
export function pendingRows(items: OperationSummary[], acted: ActedOperation[]): OperationSummary[] {
  const nested = new Set(acted.map((entry) => entry.reversalId));
  const listed = items.filter((item) => !nested.has(item.id));
  const listedIds = new Set(listed.map((item) => item.id));
  const kept = acted.map((entry) => entry.operation).filter((operation) => !listedIds.has(operation.id));
  return [...listed, ...kept].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime() || (left.id < right.id ? -1 : 1),
  );
}

/** Sekme rozetindeki sayı: bekleyen yoksa null (rozet çizilmez), yüzden fazlaysa "99+". */
export function pendingBadge(total: number): string | null {
  if (total <= 0) {
    return null;
  }
  return total > 99 ? '99+' : String(total);
}
