import { z } from 'zod';

// Asistanın bugünkü kullanımı (#124). Tutarlar dolar, metin olarak taşınır ve sayıya çevrilmez (ADR-003).

/** Bir bütçenin bugünkü durumu: harcanan ve günlük sınır. */
export const usageBudgetSchema = z.object({
  /** Bugün (Türkiye saatiyle gece yarısından beri) harcanan, ai_runs.cost_usd toplamı; sohbet ve belge okuma birlikte. */
  usedUsd: z.string(),
  /** Günlük sınır (ortam değişkeninden). */
  limitUsd: z.string(),
});
export type UsageBudget = z.infer<typeof usageBudgetSchema>;

/** GET /v1/assistant/usage: oturumdaki kullanıcının ve şirketinin bugünkü asistan kullanımı. */
export const assistantUsageSchema = z.object({
  user: usageBudgetSchema,
  organization: usageBudgetSchema,
});
export type AssistantUsage = z.infer<typeof assistantUsageSchema>;
