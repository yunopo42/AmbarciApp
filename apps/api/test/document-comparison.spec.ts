import { describe, expect, it } from 'vitest';

import type { NormalizedDocument, NormalizedItem } from '../src/modules/documents/document-normalize.js';
import { costOf, formatUsd } from '../src/scripts/document-comparison/cost.js';
import { labelOf, labelSetSchema, readLabels } from '../src/scripts/document-comparison/labels.js';
import type { LabelledDocument, LabelledItem } from '../src/scripts/document-comparison/labels.js';
import { ocrCoverage } from '../src/scripts/document-comparison/ocr.js';
import { photoHtml } from '../src/scripts/document-comparison/render.js';
import { buildReport, reportMarkdown } from '../src/scripts/document-comparison/report.js';
import { estimateCost } from '../src/scripts/document-comparison/run.js';
import type { RawCall, RawRun } from '../src/scripts/document-comparison/run.js';
import { SAMPLE_DOCUMENTS } from '../src/scripts/document-comparison/sample-documents.js';
import { alignItems, scoreDocument, similarity, summarize } from '../src/scripts/document-comparison/scoring.js';

function expected(name: string | null, quantity: string | null, extra: Partial<LabelledItem> = {}): LabelledItem {
  return { name, code: null, quantity, unit: 'Adet', unreadable: name === null || quantity === null, ...extra };
}

function read(name: string | null, quantity: string | null, extra: Partial<NormalizedItem> = {}): NormalizedItem {
  return { name, code: null, quantity, unit: 'Adet', unreadable: name === null || quantity === null, ...extra };
}

function label(items: LabelledItem[]): LabelledDocument {
  return {
    id: 'B99',
    image: 'B99.jpg',
    description: 'test',
    documentNumber: 'A-1',
    documentDate: '2026-12-01',
    supplierName: 'Örnek Elektrik Ltd. Şti.',
    items,
  };
}

function output(items: NormalizedItem[], extra: Partial<NormalizedDocument> = {}): NormalizedDocument {
  return {
    isDeliveryNote: true,
    documentNumber: 'A-1',
    documentDate: '2026-12-01',
    supplierName: 'Örnek Elektrik Ltd. Şti.',
    items,
    ...extra,
  };
}

describe('belge kıyası: kalem eşleme', () => {
  it('eksik kalem sonrakileri kaydırmaz', () => {
    const items = [expected('C16 Sigorta', '48'), expected('Topraklı Priz', '120'), expected('İzole Bant', '5')];
    expect(alignItems(items, [read('C16 Sigorta', '48'), read('İzole Bant', '5')])).toEqual([0, null, 1]);
  });

  it('aynı ürünün iki satırı sıraya ve miktara göre ayrılır', () => {
    const items = [expected('Grup Priz', '20'), expected('Uzatma Kablosu', '15'), expected('Grup Priz', '35')];
    expect(alignItems(items, [read('Uzatma Kablosu', '15'), read('Grup Priz', '35')])).toEqual([null, 0, 1]);
  });

  it('adı lekeli satırı miktarı tanıtır', () => {
    const items = [expected('RJ45 Konnektör', '200'), expected(null, '4'), expected('Data Prizi', '45')];
    expect(alignItems(items, [read('RJ45 Konnektör', '200'), read(null, '4'), read('Data Prizi', '45')])).toEqual([0, 1, 2]);
  });
});

describe('belge kıyası: puanlama', () => {
  it('birebir okunan belge kusursuz sayılır; "12.50" ile "12.5" aynı miktar, "mm²" ile "mm2" aynı ad', () => {
    const score = scoreDocument(label([expected('NYM 3x2,5 mm² Kablo', '12.5')]), output([read('NYM 3x2,5 mm2 kablo', '12.50')]));
    expect(score.items[0]).toMatchObject({ found: true, name: 'correct', quantity: 'correct', unit: 'correct', flagged: false });
    expect(summarize([score])).toMatchObject({ perfectDocuments: 1, items: 1, found: 1, silentQuantityErrors: 0 });
  });

  it('küçük yazım farkı "yakın", başka ürün "yanlış"', () => {
    const items = [expected('Kaçak Akım Rölesi 2x40A', '10', { code: 'K1' }), expected('NYM 3x1,5 Kablo', '20', { code: 'K2' })];
    const score = scoreDocument(
      label(items),
      output([read('Kacak Akım Rölesi 2x40A', '10', { code: 'K1' }), read('Avize Duyu', '20', { code: 'K2' })]),
    );
    expect(score.items.map((item) => item.name)).toEqual(['close', 'wrong']);
  });

  it('yanlış miktar okunamadı işaretsizse sessiz hatadır; işaretliyse ya da boşsa değildir', () => {
    const items = [expected('Civata', '1250'), expected('Somun', '2500'), expected('Pul', '5000')];
    const summary = summarize([
      scoreDocument(
        label(items),
        output([read('Civata', '125'), read('Somun', '250', { unreadable: true }), read('Pul', null)]),
      ),
    ]);
    expect(summary.quantity).toEqual({ correct: 0, close: 0, blank: 1, wrong: 2 });
    expect(summary.silentQuantityErrors).toBe(1);
    expect(summary.flag).toEqual({ expected: 0, hit: 0, falseAlarm: 2 });
  });

  it('lekeli miktar boş ve işaretliyse doğru; uydurulursa yanlış', () => {
    const items = [expected('Sensör', null)];
    const honest = scoreDocument(label(items), output([read('Sensör', null)]));
    expect(honest.items[0]).toMatchObject({ quantity: 'correct', shouldFlag: true, flagged: true });
    expect(summarize([honest]).perfectDocuments).toBe(1);

    const invented = summarize([scoreDocument(label(items), output([read('Sensör', '16')]))]);
    expect(invented).toMatchObject({ silentQuantityErrors: 1, perfectDocuments: 0, flag: { expected: 1, hit: 0, falseAlarm: 0 } });
  });

  it('birim sütunu olmayan belgede yazılan birim yanlıştır', () => {
    const items = [expected('Sayaç Panosu', '5', { unit: null })];
    expect(scoreDocument(label(items), output([read('Sayaç Panosu', '5')])).items[0]?.unit).toBe('wrong');
    expect(scoreDocument(label(items), output([read('Sayaç Panosu', '5', { unit: null })])).items[0]?.unit).toBe('correct');
  });

  it('tekrarlanan satır mükerrer, toplam satırı uydurma sayılır', () => {
    const score = scoreDocument(
      label([expected('PPRC Boru', '40')]),
      output([read('PPRC Boru', '40'), read('PPRC Boru', '40'), read('Genel Toplam', '16313.4')]),
    );
    expect(score).toMatchObject({ duplicates: 1, invented: 1 });
    expect(summarize([score]).perfectDocuments).toBe(0);
  });

  it('başarısız çağrıda bütün kalemler bulunamadı, alanlar boş sayılır', () => {
    const summary = summarize([scoreDocument(label([expected('A ürünü', '1'), expected('B ürünü', '2')]), null, 'AI_UNAVAILABLE')]);
    expect(summary).toMatchObject({ failedDocuments: 1, rejectedDocuments: 0, missing: 2, perfectDocuments: 0 });
    expect(summary.quantity.blank).toBe(2);
  });

  it('benzerlik Türkçe küçük harfle hesaplanır', () => {
    expect(similarity('SIVA ALTI PANO', 'sıva altı pano')).toBe(1);
    expect(similarity('priz', 'boru')).toBeLessThan(0.5);
  });
});

describe('belge kıyası: maliyet', () => {
  it('token sayısından tam sayı aritmetiğiyle hesaplanır', () => {
    const usage = { inputTokens: 4_520, outputTokens: 392, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
    // 1 Aralık denemesinin ilk belgesi: ai_runs'ta 0,0130 $.
    expect(formatUsd(costOf('claude-sonnet-5-5', usage))).toBe('0.012960');
    expect(formatUsd(costOf('claude-haiku-5-5', usage))).toBe('0.000648');
  });

  it("tahmin belge belge toplanır: Haiku'nun uzun istem fiyatı koşunun toplamına uygulanmaz", () => {
    const documents = SAMPLE_DOCUMENTS.map(labelOf);
    const sum = documents.reduce((total, document) => total + estimateCost('haiku', [document]), 0n);
    expect(estimateCost('haiku', documents)).toBe(sum);
    // Aynı istek Haiku'da yirmide bir fiyatına: girişte de çıkışta da.
    expect(estimateCost('sonnet', documents)).toBe(sum * 20n);
  });
});

describe('belge kıyası: OCR kapsamı', () => {
  it('ad ve miktar aynı satırdaysa satır sayılır; lekeli kalem sayılmaz', () => {
    const items = [expected('C16 Sigorta', '1250'), expected('Topraklı Priz', '120'), expected('Sensör', null)];
    expect(ocrCoverage(label(items), 'C16 Slgorta   1.250 Adet\nTopraklı Priz\n120 Adet')).toEqual({
      items: 2,
      names: 2,
      quantities: 2,
      rows: 1,
    });
  });
});

describe('belge kıyası: rapor', () => {
  function call(document: LabelledDocument, extra: Partial<RawCall>): RawCall {
    return {
      arm: 'sonnet',
      documentId: document.id,
      imageSha256: 'x',
      promptVersion: 'document-v1',
      model: 'claude-sonnet-5-5',
      servedByFallback: false,
      stopReason: 'end_turn',
      usage: { inputTokens: 5_000, outputTokens: 400, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
      durationMs: 3_000,
      ocrMs: null,
      ocrText: null,
      errorCode: null,
      text: JSON.stringify({
        is_delivery_note: true,
        document_number: document.documentNumber,
        document_date: document.documentDate,
        supplier_name: document.supplierName,
        items: document.items,
      }),
      ...extra,
    };
  }

  const documents = SAMPLE_DOCUMENTS.slice(0, 2).map(labelOf);
  const run: RawRun = {
    measuredAt: '2026-12-22T10:00:00.000Z',
    source: 'Kurgu belgeler',
    effort: 'low',
    calls: [
      ...documents.map((document) => call(document, {})),
      call(documents[0]!, { arm: 'ocr', model: 'claude-haiku-5-5', durationMs: 1_000, ocrMs: 800 }),
      call(documents[1]!, { arm: 'ocr', model: 'claude-haiku-5-5', durationMs: 2_000, ocrMs: 600, text: '', errorCode: 'AI_OVERLOADED' }),
    ],
  };
  const report = buildReport(run, { source: 'Kurgu belgeler', documents });

  it('kolları ayrı toplar: puan, OCR dahil süre, maliyet', () => {
    expect(report.arms.map((arm) => arm.arm)).toEqual(['sonnet', 'ocr']);
    expect(report.arms[0]).toMatchObject({ totalCostUsd: '0.028000', costPerDocumentUsd: '0.014000', medianMs: 3_000, medianOcrMs: null });
    expect(report.arms[0]?.summary.perfectDocuments).toBe(2);
    expect(report.arms[1]).toMatchObject({ medianMs: 2_200, maxMs: 2_600, medianOcrMs: 700 });
    expect(report.arms[1]?.summary).toMatchObject({ failedDocuments: 1, missing: documents[1]!.items.length });
  });

  it('ölçüm zamanı Türkiye saatiyle yazılır', () => {
    expect(reportMarkdown({ ...report, measuredAt: '2026-12-21T22:16:00.000Z' })).toContain('2026-12-22 01:16, 2 belge');
  });

  it('sonuç dosyasında ürün ve firma adı yok', () => {
    const files = JSON.stringify(report) + reportMarkdown(report);
    for (const document of documents) {
      expect(files).not.toContain(document.supplierName);
      expect(files).not.toContain(document.items[0]!.name);
    }
  });
});

describe('belge kıyası: deneme belgeleri', () => {
  const labels = SAMPLE_DOCUMENTS.map(labelOf);

  it('18 belge, benzersiz kimlik ve geçerli etiket biçimi', () => {
    expect(labelSetSchema.parse({ source: 'test', documents: labels }).documents).toHaveLength(18);
    expect(new Set(labels.map((document) => document.id)).size).toBe(18);
  });

  it('depodaki etiket dosyası belge tanımlarıyla aynı (değiştiyse: pnpm measure:documents --generate)', () => {
    expect(readLabels().documents).toEqual(labels);
  });

  it('etiketler uygulamanın miktar biçiminde: doğru cevap kendisiyle puanlanınca kusursuz çıkar', () => {
    const summary = summarize(labels.map((document) => scoreDocument(document, { ...document, isDeliveryNote: true })));
    expect(summary).toMatchObject({ perfectDocuments: 18, missing: 0, duplicates: 0, invented: 0, silentQuantityErrors: 0 });
  });

  it('lekeli alanın gerçek değeri görüntüye basılmaz', () => {
    const index = SAMPLE_DOCUMENTS.findIndex((document) => document.id === 'B16');
    const html = photoHtml(SAMPLE_DOCUMENTS[index]!, index);
    expect(html).toContain('RJ45 Konnektör');
    expect(html).not.toContain('Patch Panel 24 Port');
    expect(html).not.toContain('>180<');
  });
});
