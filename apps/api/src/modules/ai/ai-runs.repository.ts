import { aiRuns } from '@ambarci/db';
import type { DbExecutor } from '@ambarci/db';
import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import type { AiUsage } from './ai-provider.js';
import type { TokenPrices } from './pricing.js';

export interface AiRunEntry {
  organizationId: string;
  /** Hesap silinince boşalır; yazılırken her zaman doludur. */
  userId: string;
  messageId: string | null;
  roundNo: number;
  model: string;
  promptVersion: string;
  effort: string | null;
  toolCalls: string[];
  usage: AiUsage;
  durationMs: number;
  firstTokenMs: number | null;
  /** Çağrıya uygulanan fiyatlar (pricing.ts). */
  prices: TokenPrices;
  stopReason: string | null;
  errorCode: string | null;
}

// interface değil type: Drizzle'ın execute<T>() satır tipi indeks imzası ister.
type DailyCostRow = { userUsedUsd: string; organizationUsedUsd: string; userExceeded: boolean; organizationExceeded: boolean };

/** Bir kapsamın (kullanıcı ya da şirket) bugünkü harcaması ve sınırı aşıp aşmadığı. Tutar metin (NUMERIC). */
export interface BudgetState {
  usedUsd: string;
  exceeded: boolean;
}

export interface DailyBudget {
  /** Kullanıcının bu şirketteki bugünkü harcaması. */
  user: BudgetState;
  organization: BudgetState;
}

export interface BudgetLimits {
  userUsd: string;
  organizationUsd: string;
}

/** Model çağrısı kayıtları (ai_runs) yalnızca eklenir; güncelleme ve silme yolu bilerek yoktur. */
@Injectable()
export class AiRunsRepository {
  async insert(executor: DbExecutor, entry: AiRunEntry): Promise<{ id: string; costUsd: string }> {
    const { usage, prices } = entry;
    const [row] = await executor
      .insert(aiRuns)
      .values({
        organizationId: entry.organizationId,
        userId: entry.userId,
        messageId: entry.messageId,
        roundNo: entry.roundNo,
        model: entry.model,
        promptVersion: entry.promptVersion,
        effort: entry.effort,
        toolCalls: entry.toolCalls,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cacheReadInputTokens: usage.cacheReadInputTokens,
        cacheCreationInputTokens: usage.cacheCreationInputTokens,
        durationMs: entry.durationMs,
        firstTokenMs: entry.firstTokenMs,
        // Maliyet SQL'de NUMERIC ile hesaplanır (ADR-003): her token türü kendi milyon token fiyatıyla çarpılır,
        // toplam 1.000.000'a bölünür ve kolonun ölçeğinde (8 hane) yuvarlanır.
        costUsd: sql`round((
            ${usage.inputTokens}::numeric * ${prices.input}::numeric
          + ${usage.cacheCreationInputTokens}::numeric * ${prices.cacheWrite}::numeric
          + ${usage.cacheReadInputTokens}::numeric * ${prices.cacheRead}::numeric
          + ${usage.outputTokens}::numeric * ${prices.output}::numeric
        ) / 1000000, 8)`,
        stopReason: entry.stopReason,
        errorCode: entry.errorCode,
      })
      .returning({ id: aiRuns.id, costUsd: aiRuns.costUsd });
    if (!row) {
      throw new Error('ai_runs kaydı yazılamadı.');
    }
    return row;
  }

  /** Verilen mesajlara bağlı ilk model çağrısının prompt sürümü; çağrı yoksa null. */
  async firstPromptVersion(executor: DbExecutor, organizationId: string, messageIds: string[]): Promise<string | null> {
    if (messageIds.length === 0) {
      return null;
    }
    const [row] = await executor.execute<{ promptVersion: string }>(sql`
      select prompt_version as "promptVersion"
      from ${aiRuns}
      where organization_id = ${organizationId}::uuid
        and message_id in (${sql.join(
          messageIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
      order by created_at
      limit 1`);
    return row?.promptVersion ?? null;
  }

  /**
   * Belge okumasının kaydı var mı: bu şirkette, bu kullanıcının, son `maxAgeHours` saatte yapılmış, hatasız bir
   * "document-…" çağrısı. İrsaliyeden açılan işlem, kaynağını (DOCUMENT) bu kayıtla kanıtlar (#104).
   */
  async hasDocumentRead(
    executor: DbExecutor,
    organizationId: string,
    userId: string,
    runId: string,
    maxAgeHours: number,
  ): Promise<boolean> {
    const rows = await executor.execute<{ id: string }>(sql`
      select id
      from ${aiRuns}
      where organization_id = ${organizationId}::uuid
        and id = ${runId}::uuid
        and user_id = ${userId}::uuid
        and prompt_version like 'document-%'
        and error_code is null
        and created_at > now() - make_interval(hours => ${maxAgeHours}::int)
      limit 1`);
    return rows.length > 0;
  }

  /**
   * Bugün (Türkiye saatiyle gece yarısından beri) harcanan para (#109): ai_runs.cost_usd toplamı, sohbet ve belge okuma
   * birlikte. Sınırla karşılaştırma da SQL'de NUMERIC ile yapılır (ADR-003); JS'te para hesabı yok. Tutar "sınıra
   * ulaştı" demek için >= ile karşılaştırılır. (şirket, zaman) indeksiyle tek sorgu; kullanıcının payı aynı satırlardan
   * süzülür. Hesabı silinmiş kişinin bugünkü harcaması şirkette sayılmaya devam eder (user_id boşalır).
   */
  async dailyBudget(executor: DbExecutor, organizationId: string, userId: string, limits: BudgetLimits): Promise<DailyBudget> {
    const [row] = await executor.execute<DailyCostRow>(sql`
      select round(user_used, 4)::text as "userUsedUsd",
             round(organization_used, 4)::text as "organizationUsedUsd",
             user_used >= ${limits.userUsd}::numeric as "userExceeded",
             organization_used >= ${limits.organizationUsd}::numeric as "organizationExceeded"
      from (
        select coalesce(sum(cost_usd) filter (where user_id = ${userId}::uuid), 0) as user_used,
               coalesce(sum(cost_usd), 0) as organization_used
        from ${aiRuns}
        where organization_id = ${organizationId}::uuid
          and created_at >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
      ) as today`);
    return {
      user: { usedUsd: row?.userUsedUsd ?? '0', exceeded: row?.userExceeded ?? false },
      organization: { usedUsd: row?.organizationUsedUsd ?? '0', exceeded: row?.organizationExceeded ?? false },
    };
  }
}
