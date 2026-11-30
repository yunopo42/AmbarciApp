import type { Database } from '@ambarci/db';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';

import { ApiException } from '../../common/api-exception.js';
import { DATABASE } from '../../database/database.module.js';
import { AIProvider, AiProviderError } from './ai-provider.js';
import type { AiDocumentResult, AiImageInput, AiUsage } from './ai-provider.js';
import { AiRunsRepository } from './ai-runs.repository.js';
import { AiService, NO_USAGE, PROVIDER_ERRORS } from './ai.service.js';
import { pricesFor } from './pricing.js';
import type { DocumentPrompt } from './prompts/document.v1.js';

/** Belge okuma sağlayıcısının enjeksiyon anahtarı: sohbetten ayrı model ve effort (CLAUDE_DOC_MODEL). */
export const DOCUMENT_AI_PROVIDER = Symbol('DOCUMENT_AI_PROVIDER');

/** Okumadan sonra işlem açılabilecek süre. Ertesi gün aynı okumayla işlem açılmaz; fotoğraf yeniden okutulur. */
export const DOCUMENT_READ_MAX_AGE_HOURS = 24;

/** Kimin adına okunduğu. Şirket ve kullanıcı oturumdan gelir. */
export interface DocumentReadContext {
  organizationId: string;
  userId: string;
}

export interface DocumentReadOutcome<T> {
  /** Okumanın ai_runs kaydı. İşlem açılırken bu kimlikle doğrulanır. */
  runId: string;
  /** Cevabı veren model (yedek modele geçildiyse o). */
  model: string;
  output: T;
}

// Modelin cevabı kullanılamadığında kullanıcıya gösterilen mesaj. Hepsi "elle girebilirsin" der: okuma bir kolaylık,
// stok girişinin tek yolu değil.
const UNUSABLE_OUTPUT: Record<string, { status: HttpStatus; code: string; message: string }> = {
  refusal: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    code: 'DOCUMENT_REFUSED',
    message: 'Belge okunamadı. Fotoğrafın bir irsaliye olduğundan emin ol ya da kalemleri elle gir.',
  },
  max_tokens: {
    status: HttpStatus.BAD_GATEWAY,
    code: 'AI_RESPONSE_TRUNCATED',
    message: 'Belgenin okunması yarım kaldı. Tekrar dene; belge çok uzunsa sayfaları ayrı ayrı çek.',
  },
  invalid: {
    status: HttpStatus.BAD_GATEWAY,
    code: 'DOCUMENT_OUTPUT_INVALID',
    message: 'Belge okunamadı. Tekrar dene ya da kalemleri elle gir.',
  },
};

/**
 * Görüntüden yapılandırılmış veri çıkaran tek yer (#104). Sohbetteki AiService gibi: günlük bütçeyi denetler, modeli
 * bir kez çağırır, başarılı ya da başarısız her çağrıyı ai_runs'a yazar (mimari değişmez 10) ve modelin cevabını
 * verilen Zod şemasıyla doğrular. Görüntü yalnızca bellekte, modele giden istekte bulunur; kayda ve loga girmez.
 */
@Injectable()
export class AiDocumentService {
  private readonly logger = new Logger(AiDocumentService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(DOCUMENT_AI_PROVIDER) private readonly provider: AIProvider,
    @Inject(AiRunsRepository) private readonly runs: AiRunsRepository,
    @Inject(AiService) private readonly ai: AiService,
  ) {}

  /**
   * Görüntüyü okur. `outputSchema`, `schema`'dan üretilmiş strict JSON şemasıdır (modele gider); cevap yine `schema`
   * ile doğrulanır: structured outputs JSON'un biçimini garanti eder, uzunluk gibi kuralları değil.
   */
  async read<T>(
    context: DocumentReadContext,
    prompt: DocumentPrompt,
    image: AiImageInput,
    schema: z.ZodType<T>,
    outputSchema: Record<string, unknown>,
  ): Promise<DocumentReadOutcome<T>> {
    // Belge okuma da sohbetle aynı günlük bütçeden harcar.
    await this.ai.assertWithinBudget(context.organizationId, context.userId);

    let result: AiDocumentResult;
    try {
      result = await this.provider.readDocument({ system: prompt.system, instruction: prompt.instruction, image, outputSchema });
    } catch (error) {
      if (!(error instanceof AiProviderError)) {
        throw error;
      }
      this.logger.warn(`${error.code}: ${error.message}`);
      // Anahtar tanımlı değilse istek gönderilmedi; kaydedilecek bir çağrı yok.
      if (error.code !== 'AI_NOT_CONFIGURED') {
        await this.record(context, prompt.version, {
          model: this.provider.model,
          usage: NO_USAGE,
          durationMs: error.durationMs,
          stopReason: null,
          errorCode: error.code,
        });
      }
      const mapped = PROVIDER_ERRORS[error.code];
      throw new ApiException(mapped.status, error.code, mapped.message);
    }

    if (result.servedByFallback) {
      this.logger.log(`Belge okuması yedek modelde tamamlandı: ${result.model}`);
    }
    const outcome = interpret(result, schema);
    const { id } = await this.record(context, prompt.version, {
      model: result.model,
      usage: result.usage,
      durationMs: result.durationMs,
      stopReason: result.stopReason,
      errorCode: outcome.ok ? null : UNUSABLE_OUTPUT[outcome.reason]?.code ?? 'DOCUMENT_OUTPUT_INVALID',
    });
    if (!outcome.ok) {
      const unusable = UNUSABLE_OUTPUT[outcome.reason] ?? UNUSABLE_OUTPUT.invalid!;
      throw new ApiException(unusable.status, unusable.code, unusable.message);
    }
    return { runId: id, model: result.model, output: outcome.output };
  }

  /** Bu kullanıcının bu şirketteki, süresi geçmemiş ve başarılı bir okuması mı? */
  hasRecentRead(context: DocumentReadContext, runId: string): Promise<boolean> {
    return this.runs.hasDocumentRead(this.db, context.organizationId, context.userId, runId, DOCUMENT_READ_MAX_AGE_HOURS);
  }

  private record(
    context: DocumentReadContext,
    promptVersion: string,
    run: { model: string; usage: AiUsage; durationMs: number; stopReason: string | null; errorCode: string | null },
  ): Promise<{ id: string; costUsd: string }> {
    return this.runs.insert(this.db, {
      organizationId: context.organizationId,
      userId: context.userId,
      // Okuma bir sohbet mesajına bağlı değil; tek çağrıdır.
      messageId: null,
      roundNo: 1,
      model: run.model,
      promptVersion,
      effort: this.provider.effort,
      toolCalls: [],
      usage: run.usage,
      durationMs: run.durationMs,
      firstTokenMs: null,
      stopReason: run.stopReason,
      errorCode: run.errorCode,
      // Fiyat, yapılandırılan modele göre: Sonnet 5.5'in yedeği Sonnet 5 aynı fiyattadır.
      prices: pricesFor(this.provider.model, run.usage),
    });
  }
}

type Interpretation<T> = { ok: true; output: T } | { ok: false; reason: 'refusal' | 'max_tokens' | 'invalid' };

/** Modelin cevabından kullanılabilir çıktı: reddedilen ya da yarım kalan cevap ve şemaya uymayan JSON kullanılmaz. */
export function interpret<T>(result: Pick<AiDocumentResult, 'stopReason' | 'text'>, schema: z.ZodType<T>): Interpretation<T> {
  if (result.stopReason === 'refusal') {
    return { ok: false, reason: 'refusal' };
  }
  if (result.stopReason === 'max_tokens') {
    return { ok: false, reason: 'max_tokens' };
  }
  let json: unknown;
  try {
    json = JSON.parse(result.text);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? { ok: true, output: parsed.data } : { ok: false, reason: 'invalid' };
}
