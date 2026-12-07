// İrsaliye okuma (#104), veritabanı olmadan: modelin çıktısının işlem diline çevrilmesi (okunamayan alan boş kalır,
// hiçbir değer tahminle düzeltilmez), modele giden strict şema, çıktının yorumlanması ve AiDocumentService'in kaydı ve
// hataları. Claude çağrılmaz; yerine sıralı cevap veren sahte sağlayıcı kullanılır. Gerçek veritabanı: test-db/.
import { documentExtractionSchema } from '@ambarci/shared';
import type { DocumentExtraction } from '@ambarci/shared';
import { describe, expect, it } from 'vitest';

import { ApiException } from '../src/common/api-exception.js';
import { AiDocumentService, interpret } from '../src/modules/ai/ai-document.service.js';
import { AiProviderError } from '../src/modules/ai/ai-provider.js';
import type { AiImageInput } from '../src/modules/ai/ai-provider.js';
import type { AiRunsRepository } from '../src/modules/ai/ai-runs.repository.js';
import { DOCUMENT_PROMPT_V1 } from '../src/modules/ai/prompts/document.v1.js';
import { toStrictJsonSchema } from '../src/modules/assistant/tools/strict-json-schema.js';
import {
  cleanText,
  normalizeDate,
  normalizeExtraction,
  normalizeQuantity,
  supplierQueries,
} from '../src/modules/documents/document-normalize.js';
import type { Database } from '@ambarci/db';
import { adminContext, InMemoryAiRuns, testAiService } from './support/assistant-fakes.js';
import { documentResult, ScriptedAiProvider } from './support/scripted-ai-provider.js';

const IMAGE: AiImageInput = { mediaType: 'image/jpeg', data: 'aGVsbG8=' };
const CONTEXT = { organizationId: adminContext.organization.id, userId: adminContext.userId };
const SCHEMA = toStrictJsonSchema(documentExtractionSchema);

function extraction(overrides: Partial<DocumentExtraction> = {}): DocumentExtraction {
  return {
    is_delivery_note: true,
    document_number: 'A-004512',
    document_date: '2026-12-01',
    supplier_name: 'ABC Elektrik San. ve Tic. Ltd. Şti.',
    items: [{ name: 'NYM 3x2,5 kablo', code: null, quantity: '250', unit: 'm', unreadable: false }],
    ...overrides,
  };
}

async function apiError(promise: Promise<unknown>): Promise<{ status: number; code: string }> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiException) {
      return { status: error.getStatus(), code: error.code };
    }
    throw error;
  }
  throw new Error('Hata bekleniyordu.');
}

describe('Belge okuma: modelin çıktısının işlem diline çevrilmesi', () => {
  it('miktar işlem biçiminde ve sıfırdan büyükse aynen kalır; Türkçe yazım çevrilmez, boş kalır', () => {
    expect(normalizeQuantity('250')).toBe('250');
    expect(normalizeQuantity(' 12.5 ')).toBe('12.5');
    expect(normalizeQuantity('0.125')).toBe('0.125');
    // "1.250" bin iki yüz elli mi, bir virgül yirmi beş mi: buradan bilinemez, tahmin edilmez.
    expect(normalizeQuantity('1.250,5')).toBeNull();
    expect(normalizeQuantity('12,5')).toBeNull();
    expect(normalizeQuantity('1.2345')).toBeNull();
    expect(normalizeQuantity('0')).toBeNull();
    expect(normalizeQuantity('-3')).toBeNull();
    expect(normalizeQuantity('on iki')).toBeNull();
    expect(normalizeQuantity(null)).toBeNull();
  });

  it('tarih YYYY-AA-GG ve takvimde varsa kalır; değilse boş', () => {
    expect(normalizeDate('2026-12-01')).toBe('2026-12-01');
    expect(normalizeDate('2028-02-29')).toBe('2028-02-29');
    expect(normalizeDate('2026-02-31')).toBeNull();
    expect(normalizeDate('01.12.2026')).toBeNull();
    expect(normalizeDate(null)).toBeNull();
  });

  it('boşluklar sadeleşir, boş metin null olur', () => {
    expect(cleanText('  NYM   3x2,5 \n kablo ')).toBe('NYM 3x2,5 kablo');
    expect(cleanText('   ')).toBeNull();
  });

  it('kalem; model işaretlediyse ya da adı veya miktarı okunamadıysa okunamadı sayılır, yalnızca birim boşsa sayılmaz', () => {
    const document = normalizeExtraction(
      extraction({
        items: [
          { name: 'Topraklı priz', code: '8690000000017', quantity: '40', unit: 'adet', unreadable: false },
          { name: 'Sigorta 16A', code: null, quantity: '12,5', unit: 'adet', unreadable: false },
          { name: null, code: null, quantity: '3', unit: 'koli', unreadable: false },
          { name: 'Buat', code: null, quantity: '20', unit: null, unreadable: false },
          { name: 'Kanal 40x40', code: null, quantity: '15', unit: 'boy', unreadable: true },
        ],
      }),
    );
    expect(document.items.map((item) => item.unreadable)).toEqual([false, true, true, false, true]);
    expect(document.items[1]?.quantity).toBeNull();
    expect(document.items[3]?.unit).toBeNull();
    expect(document.items[0]?.code).toBe('8690000000017');
  });

  it('irsaliye olmayan görüntüde kalem döndürülmez (model kalem yazmış olsa da)', () => {
    const document = normalizeExtraction(extraction({ is_delivery_note: false }));
    expect(document.isDeliveryNote).toBe(false);
    expect(document.items).toEqual([]);
  });

  it('tedarikçi araması unvan eklerini atar: ilk iki kelime, sonra ilk kelime', () => {
    expect(supplierQueries('ABC Elektrik San. ve Tic. Ltd. Şti.')).toEqual(['ABC Elektrik', 'ABC']);
    expect(supplierQueries('Yıldız Kablo A.Ş.')).toEqual(['Yıldız Kablo', 'Yıldız']);
    expect(supplierQueries('Ay')).toEqual([]);
    expect(supplierQueries(null)).toEqual([]);
  });
});

describe('Belge okuma: modele giden şema', () => {
  it('strict: her nesnede additionalProperties false, bütün alanlar zorunlu (boş değer null), uzunluk kuralı yok', () => {
    const json = JSON.stringify(SCHEMA);
    expect(json).not.toMatch(/"(minLength|maxLength|pattern|minItems|maxItems)"/);
    expect(SCHEMA).toMatchObject({
      type: 'object',
      additionalProperties: false,
      required: ['is_delivery_note', 'document_number', 'document_date', 'supplier_name', 'items'],
    });
    const items = (SCHEMA.properties as { items: { items: Record<string, unknown> } }).items.items;
    expect(items).toMatchObject({
      additionalProperties: false,
      required: ['name', 'code', 'quantity', 'unit', 'unreadable'],
    });
    // Okunamayan alan null olabilmeli: model tahmin etmek zorunda kalmasın.
    expect((items.properties as Record<string, unknown>).quantity).toMatchObject({
      anyOf: [{ type: 'string' }, { type: 'null' }],
    });
  });

  it('alan sırası: önce irsaliye mi kararı, en son kalemler; kalemde en son okunamadı işareti', () => {
    expect(Object.keys(SCHEMA.properties as object)).toEqual([
      'is_delivery_note',
      'document_number',
      'document_date',
      'supplier_name',
      'items',
    ]);
    const items = (SCHEMA.properties as { items: { items: { properties: object } } }).items.items;
    expect(Object.keys(items.properties).at(-1)).toBe('unreadable');
  });
});

describe('Belge okuma: modelin cevabının yorumlanması', () => {
  it('ret, yarım cevap, JSON olmayan ve şemaya uymayan cevap kullanılmaz', () => {
    const valid = JSON.stringify(extraction());
    expect(interpret({ stopReason: 'end_turn', text: valid }, documentExtractionSchema)).toMatchObject({ ok: true });
    expect(interpret({ stopReason: 'refusal', text: valid }, documentExtractionSchema)).toEqual({ ok: false, reason: 'refusal' });
    expect(interpret({ stopReason: 'max_tokens', text: '{"is_delivery' }, documentExtractionSchema)).toEqual({
      ok: false,
      reason: 'max_tokens',
    });
    expect(interpret({ stopReason: 'end_turn', text: 'Kalemler şunlar:' }, documentExtractionSchema)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(
      interpret({ stopReason: 'end_turn', text: JSON.stringify({ ...extraction(), items: 'yok' }) }, documentExtractionSchema),
    ).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('AiDocumentService', () => {
  function setup(): { service: AiDocumentService; provider: ScriptedAiProvider; runs: InMemoryAiRuns } {
    const provider = new ScriptedAiProvider('claude-sonnet-5-5');
    const runs = new InMemoryAiRuns();
    const ai = testAiService(new ScriptedAiProvider(), runs);
    const service = new AiDocumentService({} as unknown as Database, provider, runs as unknown as AiRunsRepository, ai);
    return { service, provider, runs };
  }

  it('görüntüyü prompt ve şemayla gönderir; çağrıyı sürümüyle, mesaja bağlamadan ai_runs\'a yazar', async () => {
    const { service, provider, runs } = setup();
    provider.pushDocument(documentResult(extraction()));

    const outcome = await service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA);

    expect(outcome.output.items[0]?.name).toBe('NYM 3x2,5 kablo');
    expect(outcome.model).toBe('claude-sonnet-5-5');
    expect(provider.documentRequests[0]).toMatchObject({
      system: DOCUMENT_PROMPT_V1.system,
      instruction: DOCUMENT_PROMPT_V1.instruction,
      image: IMAGE,
      outputSchema: SCHEMA,
    });
    expect(runs.entries).toHaveLength(1);
    expect(runs.entries[0]).toMatchObject({
      organizationId: CONTEXT.organizationId,
      userId: CONTEXT.userId,
      messageId: null,
      roundNo: 1,
      model: 'claude-sonnet-5-5',
      promptVersion: 'document-v1',
      toolCalls: [],
      errorCode: null,
    });
  });

  it('günlük bütçe dolduysa model çağrılmaz', async () => {
    const { service, provider, runs } = setup();
    runs.budget = { user: { usedUsd: '0.0100', exceeded: false }, organization: { usedUsd: '1.0100', exceeded: true } };

    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 429,
      code: 'AI_BUDGET_EXCEEDED',
    });
    expect(provider.documentRequests).toHaveLength(0);
    expect(runs.entries).toHaveLength(0);
  });

  it('şemaya uymayan cevap kaydedilir (hata koduyla) ve kullanıcıya "elle gir" denir', async () => {
    const { service, provider, runs } = setup();
    provider.pushDocument(documentResult(null, { text: 'Bu bir irsaliye.' }));

    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 502,
      code: 'DOCUMENT_OUTPUT_INVALID',
    });
    expect(runs.entries[0]).toMatchObject({ promptVersion: 'document-v1', errorCode: 'DOCUMENT_OUTPUT_INVALID' });
  });

  it('modelin reddi ve yarım cevap ayrı hatalar; ikisi de kaydedilir', async () => {
    const { service, provider, runs } = setup();
    provider.pushDocument(
      documentResult(extraction(), { stopReason: 'refusal' }),
      documentResult(null, { stopReason: 'max_tokens', text: '{"is_delivery_note":tr' }),
    );

    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 422,
      code: 'DOCUMENT_REFUSED',
    });
    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 502,
      code: 'AI_RESPONSE_TRUNCATED',
    });
    expect(runs.entries.map((entry) => entry.errorCode)).toEqual(['DOCUMENT_REFUSED', 'AI_RESPONSE_TRUNCATED']);
  });

  it('sağlayıcı hatası kaydedilir ve Türkçe hataya çevrilir; anahtar yoksa istek gönderilmediği için kayıt yok', async () => {
    const { service, provider, runs } = setup();
    provider.pushDocument(
      new AiProviderError('AI_OVERLOADED', 'Claude API aşırı yüklü (529).', 1200),
      new AiProviderError('AI_NOT_CONFIGURED', 'ANTHROPIC_API_KEY tanımlı değil.', 0),
    );

    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 503,
      code: 'AI_OVERLOADED',
    });
    await expect(apiError(service.read(CONTEXT, DOCUMENT_PROMPT_V1, IMAGE, documentExtractionSchema, SCHEMA))).resolves.toEqual({
      status: 503,
      code: 'AI_NOT_CONFIGURED',
    });
    expect(runs.entries).toHaveLength(1);
    expect(runs.entries[0]).toMatchObject({ errorCode: 'AI_OVERLOADED', durationMs: 1200 });
  });
});
