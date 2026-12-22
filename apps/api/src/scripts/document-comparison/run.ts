// Belge okuma kıyasının (#112) koşusu: aynı belgeler üç kolda okunur. Çağrılar üretimdeki adaptör, prompt, şema ve
// çıktı denetimiyle yapılır; veritabanına ve API'ye bağlanılmaz. Çağrıların kaydı bu yüzden ai_runs'a değil ham
// sonuç dosyasına yazılır (model, prompt sürümü, token, süre): gitignore'da, çünkü belgenin içeriğini taşır.
import { createHash } from 'node:crypto';

import { documentExtractionSchema } from '@ambarci/shared';

import { ClaudeAdapter } from '../../modules/ai/adapters/claude.adapter.js';
import { interpret } from '../../modules/ai/ai-document.service.js';
import { AiProviderError } from '../../modules/ai/ai-provider.js';
import type { AiDocumentResult, AiEffort, AiUsage } from '../../modules/ai/ai-provider.js';
import { DOCUMENT_OCR_PROMPT_V1 } from '../../modules/ai/prompts/document-ocr.v1.js';
import { DOCUMENT_PROMPT_V1 } from '../../modules/ai/prompts/document.v1.js';
import type { DocumentPrompt } from '../../modules/ai/prompts/document.v1.js';
import { toStrictJsonSchema } from '../../modules/assistant/tools/strict-json-schema.js';
import { costOf } from './cost.js';
import { readImage } from './labels.js';
import type { LabelledDocument, LabelSet } from './labels.js';
import { openOcr } from './ocr.js';
import type { OcrReader } from './ocr.js';

export interface Arm {
  title: string;
  model: string;
  prompt: DocumentPrompt;
  /** Modele giden belge: fotoğrafın kendisi ya da OCR'ın çıkardığı yazı. */
  input: 'image' | 'ocr';
}

export const ARMS = {
  sonnet: { title: 'Sonnet 5.5, görüntü', model: 'claude-sonnet-5-5', prompt: DOCUMENT_PROMPT_V1, input: 'image' },
  haiku: { title: 'Haiku 5.5, görüntü', model: 'claude-haiku-5-5', prompt: DOCUMENT_PROMPT_V1, input: 'image' },
  ocr: { title: 'Tesseract + Haiku 5.5', model: 'claude-haiku-5-5', prompt: DOCUMENT_OCR_PROMPT_V1, input: 'ocr' },
} as const satisfies Record<string, Arm>;
export type ArmId = keyof typeof ARMS;
export const ARM_IDS = Object.keys(ARMS) as ArmId[];

export interface RawCall {
  arm: ArmId;
  documentId: string;
  imageSha256: string;
  promptVersion: string;
  /** Cevabı veren model; yedek modele geçildiyse servedByFallback true. */
  model: string;
  servedByFallback: boolean;
  stopReason: string | null;
  usage: AiUsage;
  /** Model çağrısının süresi (OCR hariç). */
  durationMs: number;
  /** OCR süresi, bu bilgisayarda; görüntü kollarında null. */
  ocrMs: number | null;
  ocrText: string | null;
  /** Modelin cevabı: şemaya uyan JSON metni. */
  text: string;
  /** Çağrı başarısızsa ya da cevap kullanılamıyorsa. */
  errorCode: string | null;
}

export interface RawRun {
  measuredAt: string;
  source: string;
  effort: AiEffort;
  calls: RawCall[];
}

const NO_USAGE: AiUsage = { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
const OUTPUT_SCHEMA = toStrictJsonSchema(documentExtractionSchema);

export interface RunOptions {
  apiKey: string;
  effort: AiEffort;
  arms: readonly ArmId[];
  labels: LabelSet;
  documents: readonly LabelledDocument[];
  onCall?: (call: RawCall) => void;
}

/** Çağrılar tek tek, sırayla yapılır: süreler birbirini etkilemesin. */
export async function runComparison(options: RunOptions, calls: RawCall[]): Promise<RawRun> {
  const run: RawRun = {
    measuredAt: new Date().toISOString(),
    source: options.labels.source,
    effort: options.effort,
    calls,
  };
  const ocr = options.arms.some((arm) => ARMS[arm].input === 'ocr') ? await openOcr() : null;
  try {
    for (const arm of options.arms) {
      const provider = new ClaudeAdapter({ apiKey: options.apiKey, model: ARMS[arm].model, effort: options.effort });
      for (const document of options.documents) {
        const call = await readWith(arm, provider, document, ocr);
        calls.push(call);
        options.onCall?.(call);
      }
    }
  } finally {
    await ocr?.close();
  }
  return run;
}

async function readWith(
  armId: ArmId,
  provider: ClaudeAdapter,
  document: LabelledDocument,
  ocr: OcrReader | null,
): Promise<RawCall> {
  const arm: Arm = ARMS[armId];
  const image = readImage(document);
  const recognized = arm.input === 'ocr' && ocr ? await ocr.read(image.bytes) : null;
  const base = {
    arm: armId,
    documentId: document.id,
    imageSha256: createHash('sha256').update(image.bytes).digest('hex'),
    promptVersion: arm.prompt.version,
    ocrMs: recognized?.durationMs ?? null,
    ocrText: recognized?.text ?? null,
  };
  const request = { system: arm.prompt.system, instruction: arm.prompt.instruction, outputSchema: OUTPUT_SCHEMA };
  let result: AiDocumentResult;
  try {
    result = await provider.readDocument(
      recognized
        ? { ...request, text: recognized.text }
        : { ...request, image: { mediaType: image.mediaType, data: image.data } },
    );
  } catch (error) {
    // Anahtar yanlışsa kalan çağrıların da hepsi başarısız olur; ölçüm durur.
    if (!(error instanceof AiProviderError) || error.code === 'AI_NOT_CONFIGURED' || error.code === 'AI_AUTH_FAILED') {
      throw error;
    }
    return {
      ...base,
      model: arm.model,
      servedByFallback: false,
      stopReason: null,
      usage: NO_USAGE,
      durationMs: error.durationMs,
      text: '',
      errorCode: error.code,
    };
  }
  const outcome = interpret(result, documentExtractionSchema);
  return {
    ...base,
    model: result.model,
    servedByFallback: result.servedByFallback,
    stopReason: result.stopReason,
    usage: result.usage,
    durationMs: result.durationMs,
    text: result.text,
    errorCode: outcome.ok ? null : `OUTPUT_${outcome.reason.toUpperCase()}`,
  };
}

// Tahmin için token sayıları. Görüntü: 1500x2000 px, 28 px'lik kareler (Claude'un görüntü belgesi). Metin: sistem
// promptu, yönerge ve şema. Çıktı: 1 Aralık denemesinde 6 kalem 392, 3 kalem 214–286 token tuttu.
const IMAGE_TOKENS = 54 * 72;
const PROMPT_TOKENS = 1_700;
const OCR_TEXT_TOKENS = 1_000;
const OUTPUT_TOKENS = { document: 120, item: 50 };

/**
 * Çağrı yapmadan beklenen maliyet (piko dolar). Belge belge toplanır: Haiku'nun uzun istem fiyatı (100 bin tokenın
 * üstü) tek isteğin boyuna bakar, koşunun toplamına değil.
 */
export function estimateCost(arm: ArmId, documents: readonly LabelledDocument[]): bigint {
  const inputTokens = PROMPT_TOKENS + (ARMS[arm].input === 'image' ? IMAGE_TOKENS : OCR_TEXT_TOKENS);
  return documents.reduce((total, document) => {
    const outputTokens = OUTPUT_TOKENS.document + OUTPUT_TOKENS.item * document.items.length;
    return total + costOf(ARMS[arm].model, { ...NO_USAGE, inputTokens, outputTokens });
  }, 0n);
}
