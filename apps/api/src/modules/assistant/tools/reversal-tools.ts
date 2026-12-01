import {
  ACTION_SOURCE_LABELS,
  listRecentOperationsToolInputSchema,
  OPERATION_TYPE_LABELS,
  proposeReversalToolInputSchema,
} from '@ambarci/shared';

import type { OperationActor, OperationsService, RecentOperation } from '../../operations/operations.service.js';
import { modelNumber } from './model-number.js';
import { summarize } from './propose-tools.js';
import type { ProposalSummary } from './propose-tools.js';
import { defineTool } from './registry.js';
import type { RegisteredTool, ToolContext } from './registry.js';

// Sohbetten geri alma (#105, chat-v4). Okuma aracı kullanıcının geri alabileceği son işlemleri ve geri alınamıyorsa
// nedenini verir; öneri aracı ekrandaki "Geri al" ile aynı servis yolundan (OperationsService.requestReversal) onay
// bekleyen bir ters kayıt açar. Stok yalnızca kullanıcı ters kaydın kartında "Onayla"ya basınca, onay ucunda değişir
// (mimari değişmez 1, 2 ve 7). Kurallar (15 dakika, yalnızca kendi işlemi, ters kayıt geri alınmaz) sunucuda ve onayda
// kilit altında yeniden denetlenir; modelin söylediğine güvenilmez.

const EVERY_ROLE = ['ADMIN', 'EMPLOYEE'] as const;
/**
 * Varsayılan liste boyu, üst sınırla aynı. Kullanıcı genellikle kısa süre önceki bir işlemi geri almak ister; ama
 * sahada bir çalışan bir saatte beşten fazla işlem yapabilir ve aradığı işlem listenin dışında kalmamalı. On işlemin
 * özeti modele birkaç bin token tutar ve yalnızca geri alma istenince çağrılır.
 */
const DEFAULT_LIMIT = 10;

const dateTime = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Ters kayıt zaten açıksa modele söylenen. #79'daki tekrar korumasının karşılığı: aynı işlem için ikinci ters kayıt
 * açılmaz, onay bekleyen kart döner.
 */
const NEXT_STEP_REUSED =
  'Bu işlemin onay bekleyen bir ters kaydı zaten vardı; yenisi açılmadı, kullanıcının ekranındaki kart o. Kullanıcıya o kartı onaylamasını ya da iptal etmesini söyle.';

export interface ReversalToolServices {
  operations: OperationsService;
}

function actorOf(context: ToolContext): Extract<OperationActor, { kind: 'user' }> {
  return { kind: 'user', userId: context.userId, role: context.organization.role };
}

/** Okuma aracının bir işlemi: kullanıcıya söylenecek özet; iç kimlik yalnızca operation_id. */
function describe(operation: RecentOperation): Record<string, unknown> {
  return {
    operation_id: operation.id,
    type: OPERATION_TYPE_LABELS[operation.type],
    applied_at: dateTime.format(operation.appliedAt),
    source: ACTION_SOURCE_LABELS[operation.source],
    created_by_you: operation.createdByMe,
    party: operation.partyName,
    note: operation.note,
    lines: operation.lines.map((line) => ({
      product: line.productName,
      sku: line.sku,
      quantity: `${modelNumber(line.quantity)} ${line.unit}`,
      warehouse: line.warehouseName,
      ...(line.targetWarehouseName ? { target_warehouse: line.targetWarehouseName } : {}),
    })),
    reversible: operation.reversible,
    ...(operation.reason ? { reason: operation.reason } : {}),
    ...(operation.pendingReversal ? { reversal_pending: true } : {}),
  };
}

/** Kayıt defterindeki sırayla (sıra modele giden araç listesini belirler ve sabit kalmalı). */
export function createReversalTools({ operations }: ReversalToolServices): RegisteredTool[] {
  const listRecentOperations = defineTool({
    name: 'list_recent_operations',
    description:
      'Kullanıcının geri alabileceği son uygulanmış işlemleri en yeni önce listeler: tür, uygulanma zamanı (Türkiye saati), kalemler, depo, cari ve geri alınabilir mi. Geri alınamıyorsa reason nedenini söyler. Çalışan yalnızca kendi açtığı işlemleri, yönetici şirketin bütün işlemlerini görür. Kullanıcı bir işlemi geri almak, iptal etmek ya da yanlış girdiğini düzeltmek isteyince önce bunu çağır.',
    statusLabel: 'Son işlemler getiriliyor',
    toolClass: 'read',
    allowedRoles: EVERY_ROLE,
    input: listRecentOperationsToolInputSchema,
    async run(input, context) {
      const recent = await operations.listRecentForReversal(
        context.organization.id,
        actorOf(context),
        input.limit ?? DEFAULT_LIMIT,
      );
      return {
        operations: recent.map(describe),
        ...(context.organization.role === 'ADMIN'
          ? {}
          : { scope: 'Yalnızca kullanıcının kendi açtığı işlemler listelenir; başkasının işlemini yalnızca yönetici geri alabilir.' }),
      };
    },
  });

  const proposeReversal = defineTool({
    name: 'propose_reversal',
    description:
      'Uygulanmış bir işlemi geri almak için onay bekleyen bir ters kayıt önerir; stok hemen değişmez, kullanıcı kartta Onayla\'ya basınca eski hâline döner. operation_id\'yi list_recent_operations sonucundan al. İşlemi açan kullanıcı uygulandıktan sonraki 15 dakika içinde, yönetici her zaman geri alabilir; ters kayıt geri alınamaz. Henüz onaylanmamış bir öneriyi geri almak gerekmez: o kartta İptal ile iptal edilir.',
    statusLabel: 'Geri alma hazırlanıyor',
    toolClass: 'propose',
    allowedRoles: EVERY_ROLE,
    input: proposeReversalToolInputSchema,
    async run(input, context) {
      const organizationId = context.organization.id;
      const actor = actorOf(context);
      const { operation, created } = await operations.requestReversal(organizationId, actor, input.operation_id.toLowerCase(), {
        sourceMessageId: context.messageId ?? null,
      });
      const summary = summarize(await operations.preview(organizationId, actor, operation.id));
      return created ? summary : { ...summary, next_step: `${NEXT_STEP_REUSED} ${String(summary.next_step)}` };
    },
    // Akışa kart olayı (#75): ters kaydın kimliği ve sürümü; kart güncel hâli önizleme ucundan okur.
    operationOf: (result) => {
      const { operation_id: operationId, version } = result as ProposalSummary;
      return { operationId, version };
    },
  });

  return [listRecentOperations, proposeReversal];
}
