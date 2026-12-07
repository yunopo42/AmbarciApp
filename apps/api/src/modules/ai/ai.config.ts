import { z } from 'zod';

import { AI_EFFORTS } from './ai-provider.js';
import type { AiEffort } from './ai-provider.js';
import { hasPricing } from './pricing.js';
import { hasChatPrompt } from './prompts/index.js';

/** ai modülünün ayarları. Değerler ortam değişkenlerinden okunur (ADR-001: model ve effort env'de). */
export interface AiConfig {
  /**
   * Boşsa asistan kapalıdır: model çağrısı AI_NOT_CONFIGURED (503) döner, API'nin geri kalanı çalışmaya devam eder.
   * Anahtar yalnızca backend'de tutulur (mimari değişmez 12).
   */
  apiKey: string | null;
  chatModel: string;
  chatEffort: AiEffort;
  /**
   * Yeni sohbetlerin prompt sürümü. Boşsa (null) güncel sürüm (prompts/index.ts, CURRENT_CHAT_PROMPT). Süren sohbet
   * her zaman başladığı sürümle devam eder. Değerlendirmede sürümleri kıyaslamak ve gerekirse deploy etmeden eski
   * sürüme dönmek için.
   */
  chatPromptVersion: string | null;
  /**
   * Belge (irsaliye) okuma modeli (#104). 1. hafta kararı: sohbet Haiku, belge Sonnet (ADR-001). Sonnet ile Haiku'nun
   * belge okumadaki kıyası 8. haftada ölçülür (#112); model deploy etmeden buradan değişir.
   */
  documentModel: string;
  documentEffort: AiEffort;
  /**
   * Kullanıcı başına günlük bütçe, dolar (#109). Sohbet ve belge okuma aynı bütçeden harcar; harcama ai_runs.cost_usd
   * toplamıdır. Metin olarak tutulur ve SQL'de NUMERIC olarak karşılaştırılır (ADR-003).
   */
  dailyCostLimitPerUserUsd: string;
  /** Şirket başına günlük bütçe, dolar. */
  dailyCostLimitPerOrganizationUsd: string;
}

export const AI_CONFIG = Symbol('AI_CONFIG');

// Boş bırakılmış değişken (ANTHROPIC_API_KEY=) tanımsız sayılır.
const optionalText = z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), z.string().trim().optional());
// Dolar tutarı: ondalık ayırıcı nokta, en fazla 8 hane (ai_runs.cost_usd'nin ölçeği), sıfırdan büyük. Sayıya
// çevrilmez: karşılaştırma SQL'de NUMERIC ile yapılır.
const costLimit = (fallback: string): z.ZodType<string> =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined),
    z
      .string()
      .regex(/^\d{1,6}(\.\d{1,8})?$/)
      .refine((value) => !/^0+(\.0+)?$/.test(value))
      .default(fallback),
  );

const effort = (fallback: AiEffort): z.ZodType<AiEffort> =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined),
    z.enum(AI_EFFORTS).default(fallback),
  );

const envSchema = z.object({
  ANTHROPIC_API_KEY: optionalText,
  CLAUDE_CHAT_MODEL: optionalText,
  CLAUDE_CHAT_EFFORT: effort('low'),
  CLAUDE_DOC_MODEL: optionalText,
  // Belge okumada düşünme azdır: iş görüntüyü okumak, akıl yürütmek değil. low ile başlanır; ilk denemede kalem
  // hataları görülürse medium (#104, docs/belge-okuma.md).
  CLAUDE_DOC_EFFORT: effort('low'),
  CLAUDE_CHAT_PROMPT: optionalText.refine((value) => value === undefined || hasChatPrompt(value)),
  // Varsayılanlar ai_runs'taki gerçek kullanıma göre (7 Aralık): sohbet mesajı ortalama 0,00107 $, irsaliye okuma
  // 0,0114 $, en yoğun kullanıcı-günü 0,073 $. Kullanıcı 0,25 $ ≈ 230 mesaj ya da 22 okuma; şirket 1 $ ≈ dört yoğun
  // kullanıcı. Gerekçe: docs/asistan.md.
  AI_DAILY_COST_LIMIT_USER_USD: costLimit('0.25'),
  AI_DAILY_COST_LIMIT_ORG_USD: costLimit('1.00'),
});

/**
 * Ortam değişkenlerini okur. Geçersiz değer açılışta hata verir: yanlış yazılmış bir effort ya da fiyatı bilinmeyen
 * bir model, ilk sohbette değil deploy sırasında görünür. Model tanımlı değilse ADR-001'deki seçim kullanılır.
 */
export function readAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Asistan ayarları geçersiz: ${fields}. .env.example dosyasındaki Claude bölümüne bakın.`);
  }
  const chatModel = parsed.data.CLAUDE_CHAT_MODEL ?? 'claude-haiku-5-5';
  const documentModel = parsed.data.CLAUDE_DOC_MODEL ?? 'claude-sonnet-5-5';
  for (const [variable, model] of [
    ['CLAUDE_CHAT_MODEL', chatModel],
    ['CLAUDE_DOC_MODEL', documentModel],
  ] as const) {
    if (!hasPricing(model)) {
      throw new Error(
        `${variable}=${model} için fiyat tanımlı değil (modules/ai/pricing.ts). Maliyet ai_runs'a yazılamayacağı için API açılmıyor.`,
      );
    }
  }
  return {
    apiKey: parsed.data.ANTHROPIC_API_KEY ?? null,
    chatModel,
    chatEffort: parsed.data.CLAUDE_CHAT_EFFORT,
    chatPromptVersion: parsed.data.CLAUDE_CHAT_PROMPT ?? null,
    documentModel,
    documentEffort: parsed.data.CLAUDE_DOC_EFFORT,
    dailyCostLimitPerUserUsd: parsed.data.AI_DAILY_COST_LIMIT_USER_USD,
    dailyCostLimitPerOrganizationUsd: parsed.data.AI_DAILY_COST_LIMIT_ORG_USD,
  };
}
