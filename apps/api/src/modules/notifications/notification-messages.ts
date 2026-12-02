import { formatDecimal, OPERATION_TYPE_LABELS, PROPOSAL_REMINDER_MINUTES } from '@ambarci/shared';
import type { OperationType, PushData } from '@ambarci/shared';

// Bildirim metinleri (#106). Yalnızca metin kurar; miktarlar veritabanından gelen NUMERIC metnidir, burada hesap
// yapılmaz, yalnızca Türkçe yazıma çevrilir (formatDecimal). Ekte kişisel veri yok: kimlikler ve ürün/depo adları.

export interface NotificationContent {
  title: string;
  body: string;
  data: PushData;
}

/** Eşiğin altına düşen bir depo-ürün satırı, depo adıyla. */
export interface CriticalStockLine {
  productId: string;
  productName: string;
  warehouseName: string;
  baseUnit: string;
  minStock: string;
  after: string;
}

/** Bildirimde adı yazılan en fazla ürün; gerisi "ve N ürün daha". */
const LISTED_PRODUCTS = 3;

export function criticalStockNotification(organizationId: string, lines: CriticalStockLine[]): NotificationContent {
  const productIds = [...new Set(lines.map((line) => line.productId))];
  const productId = productIds.length === 1 ? productIds[0] : undefined;
  const data: PushData = { kind: 'critical-stock', organizationId, ...(productId ? { productId } : {}) };
  const [first] = lines;
  if (lines.length === 1 && first) {
    return {
      title: `Kritik stok: ${first.productName}`,
      body: `${first.warehouseName}: ${formatDecimal(first.after)} ${first.baseUnit} kaldı, eşik ${formatDecimal(first.minStock)} ${first.baseUnit}.`,
      data,
    };
  }
  const listed = lines.slice(0, LISTED_PRODUCTS).map((line) => `${line.productName} (${line.warehouseName})`);
  const rest = lines.length - listed.length;
  return {
    title: `Kritik stok: ${lines.length} ürün`,
    body: `${listed.join(', ')}${rest > 0 ? ` ve ${rest} ürün daha` : ''} kritik eşiğin altına düştü.`,
    data,
  };
}

export interface ReminderInput {
  organizationId: string;
  operationId: string;
  type: OperationType;
  expiresAt: Date;
  conversationId: string | null;
  now: Date;
}

export function proposalReminderNotification(input: ReminderInput): NotificationContent {
  const minutesLeft = Math.max(1, Math.ceil((input.expiresAt.getTime() - input.now.getTime()) / 60_000));
  return {
    title: 'Onay bekleyen öneri',
    body: `${OPERATION_TYPE_LABELS[input.type]} önerin ${PROPOSAL_REMINDER_MINUTES} dakikadır onay bekliyor. ${minutesLeft} dakika içinde onaylamazsan süresi dolacak.`,
    data: {
      kind: 'proposal-reminder',
      organizationId: input.organizationId,
      operationId: input.operationId,
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    },
  };
}
