// İrsaliye okuma gerçek veritabanında (#104): okuma ai_runs'a yazılır ve işlem açmaz; okunan kalemlere yalnızca bu
// şirketin katalogundan aday bulunur (kodla tam eşleşme önce); incelenmiş kalemlerden açılan giriş işlemi DOCUMENT
// kaynaklı ve onay bekler, stok yalnızca onayla değişir; işlem ancak bu kullanıcının bu şirketteki son 24 saatlik
// başarılı okumasıyla açılır. Claude çağrılmaz: belge okuma sağlayıcısının yerine sıralı cevap veren sahte sağlayıcı
// kullanılır. Oluşturulan her şey sonunda silinir.
import { randomUUID } from 'node:crypto';

import { documentReadResultSchema, operationSchema } from '@ambarci/shared';
import type { DocumentExtraction, DocumentReadResult } from '@ambarci/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DOCUMENT_AI_PROVIDER } from '../src/modules/ai/ai-document.service.js';
import { documentResult, ScriptedAiProvider } from '../test/support/scripted-ai-provider.js';
import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

const IMAGE = { mediaType: 'image/jpeg', data: 'aGVsbG8=' };

const EXTRACTION: DocumentExtraction = {
  is_delivery_note: true,
  document_number: 'A-004512',
  document_date: '2026-12-01',
  supplier_name: 'ABC Elektrik San. ve Tic. Ltd. Şti.',
  items: [
    { name: 'NYM 3x2,5 kablo', code: null, quantity: '250', unit: 'm', unreadable: false },
    { name: 'Priz', code: 'BRK-PRZ-0017', quantity: '40', unit: 'adet', unreadable: false },
    { name: null, code: null, quantity: '3', unit: 'koli', unreadable: true },
  ],
};

describe('İrsaliye okuma (gerçek veritabanı)', () => {
  const provider = new ScriptedAiProvider('claude-sonnet-5-5');
  let fx: StockFixture;
  let other: StockFixture;
  let employee = '';
  let cable = '';
  let socket = '';
  let otherCable = '';
  let supplier = '';

  async function read(extraction: DocumentExtraction = EXTRACTION): Promise<DocumentReadResult> {
    provider.pushDocument(documentResult(extraction));
    const response = await fx.call('post', '/v1/documents/read').send({ image: IMAGE }).expect(200);
    return documentReadResultSchema.parse(response.body);
  }

  async function operationCount(): Promise<number> {
    const [row] = await fx.db.execute<{ count: number }>(sql`
      select count(*)::int as count from operations where organization_id = ${fx.org}`);
    return row?.count ?? -1;
  }

  /** ai_runs'a doğrudan bir kayıt yazar (okuma kanıtı denetimi için); kimliğini döner. */
  async function insertRun(promptVersion: string, extra: { errorCode?: string; hoursAgo?: number } = {}): Promise<string> {
    const id = randomUUID();
    await fx.db.execute(sql`
      insert into ai_runs (id, organization_id, user_id, round_no, model, prompt_version, duration_ms, cost_usd, error_code, created_at)
      values (${id}, ${fx.org}, ${fx.admin}, 1, 'claude-sonnet-5-5', ${promptVersion}, 1000, 0, ${extra.errorCode ?? null},
              now() - make_interval(hours => ${extra.hoursAgo ?? 0}::int))`);
    return id;
  }

  beforeAll(async () => {
    fx = await createStockFixture({ label: 'Belge', overrides: [{ provide: DOCUMENT_AI_PROVIDER, useValue: provider }] });
    other = await createStockFixture({ label: 'Belge B' });
    employee = await fx.addMember('EMPLOYEE');

    const product = async (target: StockFixture, body: Record<string, unknown>): Promise<string> =>
      ((await target.call('post', '/v1/products').send(body).expect(201)).body as { id: string }).id;
    cable = await product(fx, {
      sku: 'KBL-325',
      name: 'NYM kablo 3x2,5',
      baseUnit: 'metre',
      units: [{ unit: 'makara', factor: '100' }],
    });
    socket = await product(fx, { sku: 'PRZ-01', name: 'Topraklı priz, beyaz', baseUnit: 'adet', barcode: 'BRK-PRZ-0017' });
    // Başka şirkette aynı adlı ürün: aday olarak hiç görünmemeli.
    otherCable = await product(other, { sku: 'KBL-325', name: 'NYM kablo 3x2,5', baseUnit: 'metre' });
    supplier = ((await fx.call('post', '/v1/parties').send({ name: 'ABC Elektrik', type: 'SUPPLIER' }).expect(201)).body as { id: string })
      .id;
  });

  afterAll(async () => {
    await fx?.close();
    await other?.close();
  });

  it('okuma kalemlere yalnızca bu şirketten aday bulur (kodla tam eşleşme önce); ai_runs\'a yazılır, işlem açmaz', async () => {
    const before = await operationCount();
    const result = await read();

    expect(result).toMatchObject({
      isDeliveryNote: true,
      documentNumber: 'A-004512',
      documentDate: '2026-12-01',
      supplierName: 'ABC Elektrik San. ve Tic. Ltd. Şti.',
      supplierCandidates: [{ partyId: supplier, name: 'ABC Elektrik' }],
    });
    expect(result.items[0]).toMatchObject({ name: 'NYM 3x2,5 kablo', quantity: '250', unit: 'm', unreadable: false });
    expect(result.items[0]?.candidates[0]).toMatchObject({ productId: cable, sku: 'KBL-325', units: ['metre', 'makara'] });
    expect(result.items[1]?.candidates[0]).toMatchObject({ productId: socket, score: 1 });
    expect(result.items[2]).toMatchObject({ name: null, quantity: '3', unreadable: true, candidates: [] });
    const candidateIds = result.items.flatMap((item) => item.candidates.map((candidate) => candidate.productId));
    expect(candidateIds).not.toContain(otherCable);
    expect(new Set(candidateIds)).toEqual(new Set([cable, socket]));

    // Görüntü modele olduğu gibi gitti; veritabanında görüntü tutan bir kolon yok, kayıt yalnızca çağrının ölçüsü.
    expect(provider.documentRequests.at(-1)?.image).toEqual(IMAGE);
    const [run] = await fx.db.execute<{ promptVersion: string; messageId: string | null; model: string; errorCode: string | null; userId: string; cost: string }>(sql`
      select prompt_version as "promptVersion", message_id as "messageId", model, error_code as "errorCode",
             user_id as "userId", cost_usd::text as cost
      from ai_runs where id = ${result.readId}`);
    expect(run).toMatchObject({ promptVersion: 'document-v1', messageId: null, model: 'claude-sonnet-5-5', errorCode: null, userId: fx.admin });
    expect(Number(run?.cost)).toBeGreaterThan(0);
    expect(await operationCount()).toBe(before);
  });

  it('şemaya uymayan cevap 502 alır ve hata koduyla kaydedilir', async () => {
    provider.pushDocument(documentResult(null, { text: 'Bu bir irsaliyedir.' }));
    const response = await fx.call('post', '/v1/documents/read').send({ image: IMAGE }).expect(502);
    expect(response.body).toMatchObject({ error: { code: 'DOCUMENT_OUTPUT_INVALID' } });

    const [row] = await fx.db.execute<{ count: number }>(sql`
      select count(*)::int as count from ai_runs
      where organization_id = ${fx.org} and prompt_version = 'document-v1' and error_code = 'DOCUMENT_OUTPUT_INVALID'`);
    expect(row?.count).toBe(1);
  });

  it('incelenmiş kalemlerden DOCUMENT kaynaklı, onay bekleyen giriş açılır; stok yalnızca onayla değişir', async () => {
    const { readId } = await read();
    const response = await fx
      .call('post', '/v1/documents/operations')
      .send({
        readId,
        partyId: supplier,
        note: 'İrsaliye A-004512',
        items: [
          { productId: cable, warehouseId: fx.main, quantity: '2.5', unit: 'makara' },
          { productId: socket, warehouseId: fx.main, quantity: '40' },
        ],
      })
      .expect(201);
    const operation = operationSchema.parse(response.body);
    expect(operation).toMatchObject({
      type: 'STOCK_IN',
      status: 'PENDING_CONFIRMATION',
      source: 'DOCUMENT',
      partyId: supplier,
      note: 'İrsaliye A-004512',
      createdBy: fx.admin,
      // Süre aşımı yalnızca sohbet önerisinde.
      expiresAt: null,
    });
    expect(await fx.stockOf(fx.main, cable)).toBeNull();

    await fx.confirm(operation).expect(200);
    expect(await fx.stockOf(fx.main, cable)).toMatchObject({ quantity: '250.000' });
    expect(await fx.stockOf(fx.main, socket)).toMatchObject({ quantity: '40.000' });
  });

  it('işlem yalnızca bu kullanıcının bu şirketteki son 24 saatlik başarılı okumasıyla açılır', async () => {
    const { readId } = await read();
    const before = await operationCount();
    const items = [{ productId: cable, warehouseId: fx.main, quantity: '1' }];
    const attempt = (id: string, userId?: string): Promise<unknown> =>
      fx
        .call('post', '/v1/documents/operations', userId)
        .send({ readId: id, items })
        .expect(404)
        .then((response) => expect(response.body).toMatchObject({ error: { code: 'DOCUMENT_READ_NOT_FOUND' } }));

    // Başka kullanıcının okuması (aynı şirket).
    await attempt(readId, employee);
    // Olmayan kayıt, sohbetin model çağrısı, hatalı okuma ve 24 saatten eski okuma.
    await attempt(randomUUID());
    await attempt(await insertRun('chat-v3'));
    await attempt(await insertRun('document-v1', { errorCode: 'DOCUMENT_OUTPUT_INVALID' }));
    await attempt(await insertRun('document-v1', { hoursAgo: 25 }));
    // Başka şirket: aynı okuma kimliği diğer şirketin bağlamında bulunmaz.
    await other.call('post', '/v1/documents/operations').send({ readId, items }).expect(404);

    expect(await operationCount()).toBe(before);
  });

  it('kalemler ekrandaki işlem formunun kurallarından geçer: sıfır miktar 400, başka şirketin ürünü reddedilir', async () => {
    const { readId } = await read();
    const before = await operationCount();

    const zero = await fx
      .call('post', '/v1/documents/operations')
      .send({ readId, items: [{ productId: cable, warehouseId: fx.main, quantity: '0' }] })
      .expect(400);
    expect(zero.body).toMatchObject({ error: { code: 'VALIDATION_FAILED' } });

    const foreign = await fx
      .call('post', '/v1/documents/operations')
      .send({ readId, items: [{ productId: otherCable, warehouseId: fx.main, quantity: '5' }] });
    expect(foreign.status).toBe(422);
    expect(await operationCount()).toBe(before);
  });

  it('görüntü biçimi doğrulanır; geçersiz görüntüde model çağrılmaz', async () => {
    const calls = provider.documentRequests.length;
    await fx.call('post', '/v1/documents/read').send({ image: { mediaType: 'image/gif', data: 'aGVsbG8=' } }).expect(400);
    await fx.call('post', '/v1/documents/read').send({ image: { mediaType: 'image/jpeg', data: 'merhaba dünya' } }).expect(400);
    expect(provider.documentRequests).toHaveLength(calls);
  });
});
