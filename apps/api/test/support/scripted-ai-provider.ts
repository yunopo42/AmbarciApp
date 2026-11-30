import { AIProvider, AiProviderError } from '../../src/modules/ai/ai-provider.js';
import type { AiDocumentRequest, AiDocumentResult, AiTurnRequest, AiTurnResult } from '../../src/modules/ai/ai-provider.js';

// Testlerde Claude'un yerine geçen sağlayıcı: sıraya konan cevapları (ya da hataları) sırayla döner ve gelen istekleri
// saklar. Gerçek model çağrısı yapılmaz; ajan döngüsü ve SSE testleri de bunu kullanır.

/** Varsayılanları dolu bir model cevabı; testler yalnızca değişen alanları verir. */
export function aiResult(overrides: Partial<AiTurnResult> = {}): AiTurnResult {
  const text = overrides.text ?? 'Merkez depoda 120 metre var.';
  return {
    model: 'claude-haiku-5-5',
    effort: 'low',
    content: [{ type: 'text', text }],
    stopReason: 'end_turn',
    toolCalls: [],
    usage: { inputTokens: 1200, outputTokens: 85, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
    durationMs: 1500,
    firstTokenMs: 600,
    ...overrides,
    text,
  };
}

/** Belge okumanın varsayılanları dolu cevabı; `output` verilirse JSON metnine çevrilir. */
export function documentResult(output: unknown, overrides: Partial<AiDocumentResult> = {}): AiDocumentResult {
  return {
    model: 'claude-sonnet-5-5',
    effort: 'low',
    stopReason: 'end_turn',
    text: JSON.stringify(output),
    servedByFallback: false,
    usage: { inputTokens: 3200, outputTokens: 640, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
    durationMs: 9000,
    ...overrides,
  };
}

export class ScriptedAiProvider extends AIProvider {
  readonly model: string;
  readonly effort = 'low' as const;
  /** Sağlayıcıya gelen istekler, sırasıyla. */
  readonly requests: AiTurnRequest[] = [];
  /** Belge okuma istekleri, sırasıyla. */
  readonly documentRequests: AiDocumentRequest[] = [];
  private readonly script: (AiTurnResult | AiProviderError)[] = [];
  private readonly documentScript: (AiDocumentResult | AiProviderError)[] = [];

  constructor(model = 'claude-haiku-5-5') {
    super();
    this.model = model;
  }

  /** Sıradaki çağrıların cevaplarını ekler. */
  push(...steps: (AiTurnResult | AiProviderError)[]): this {
    this.script.push(...steps);
    return this;
  }

  /** Sıradaki belge okumalarının cevaplarını ekler. */
  pushDocument(...steps: (AiDocumentResult | AiProviderError)[]): this {
    this.documentScript.push(...steps);
    return this;
  }

  async createTurn(request: AiTurnRequest): Promise<AiTurnResult> {
    this.requests.push(request);
    const step = this.script.shift();
    if (!step) {
      throw new Error('ScriptedAiProvider: sırada cevap yok.');
    }
    if (step instanceof AiProviderError) {
      throw step;
    }
    // Metin, kelime kelime parça olarak akar (boşluklar korunur).
    for (const delta of step.text.match(/\S+\s*/g) ?? []) {
      request.onTextDelta?.(delta);
    }
    return step;
  }

  async readDocument(request: AiDocumentRequest): Promise<AiDocumentResult> {
    this.documentRequests.push(request);
    const step = this.documentScript.shift();
    if (!step) {
      throw new Error('ScriptedAiProvider: sırada belge cevabı yok.');
    }
    if (step instanceof AiProviderError) {
      throw step;
    }
    return step;
  }
}
