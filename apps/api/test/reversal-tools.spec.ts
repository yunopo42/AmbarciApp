// Sohbetten geri alma araçları (#105), veritabanı olmadan: list_recent_operations'ın modele verdiği özet (Türkçe tür,
// Türkiye saati, binlik ayırıcısız miktar, geri alınamama nedeni), propose_reversal'ın servis yolu (sohbet mesajına
// bağlı ters kayıt isteği, kart olayı, bekleyen ters kaydın yeniden kullanılması, Türkçe ret) ve chat-v4'ün araç
// listesi. Gerçek kurallar ve stok test-db/reversal-tools.db.spec.ts'te.
import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ALL_CHAT_PROMPTS, chatPrompt } from '../src/modules/ai/prompts/index.js';
import {
  adminContext,
  employeeContext,
  fullRegistry,
  RECENT_OLD,
  RECENT_OWN,
  RECENT_REVERSED,
  REVERSAL,
} from './support/assistant-fakes.js';

interface ListResult {
  operations: Record<string, unknown>[];
  scope?: string;
}

describe('list_recent_operations', () => {
  it('işlemleri Türkçe tür, Türkiye saati, binlik ayırıcısız miktar ve geri alınabilirlikle verir', async () => {
    const { registry, reversals } = fullRegistry();
    const outcome = await registry.execute('list_recent_operations', {}, employeeContext);

    expect(outcome.isError).toBe(false);
    const result = JSON.parse(outcome.content) as ListResult;
    expect(result.operations[0]).toEqual({
      operation_id: RECENT_OWN,
      type: 'Çıkış',
      // 09:58 UTC = 12:58 Türkiye saati.
      applied_at: '01.12.2026 12:58',
      source: 'Sohbet',
      created_by_you: true,
      party: 'Yıldız Yapı İnşaat',
      note: null,
      lines: [{ product: 'NYM kablo 3x2,5 mm²', sku: 'KBL-NYM-25', quantity: '1250 metre', warehouse: 'Merkez Depo' }],
      reversible: true,
    });
    expect(result.operations[1]).toMatchObject({
      operation_id: RECENT_OLD,
      reversible: false,
      reason: 'İşlem uygulanalı 15 dakikadan fazla oldu; artık yalnızca yönetici geri alabilir.',
    });
    expect(result.operations[2]).toMatchObject({ operation_id: RECENT_REVERSED, reason: 'Bu işlem zaten geri alınmış.' });
    // Varsayılan 10 işlem (üst sınır); şirket ve kullanıcı oturumdan.
    expect(reversals).toEqual([{ kind: 'list', actor: { kind: 'user', userId: employeeContext.userId, role: 'EMPLOYEE' }, limit: 10 }]);
  });

  it('çalışana yalnızca kendi işlemlerinin listelendiği söylenir; yöneticiye söylenmez', async () => {
    const { registry } = fullRegistry();
    const employee = JSON.parse((await registry.execute('list_recent_operations', {}, employeeContext)).content) as ListResult;
    const admin = JSON.parse((await registry.execute('list_recent_operations', { limit: 2 }, adminContext)).content) as ListResult;
    expect(employee.scope).toMatch(/^Yalnızca kullanıcının kendi açtığı/);
    expect(admin.scope).toBeUndefined();
    expect(admin.operations).toHaveLength(2);
  });

  it('limit en fazla 10', async () => {
    const { registry } = fullRegistry();
    const outcome = await registry.execute('list_recent_operations', { limit: 50 }, employeeContext);
    expect(outcome).toMatchObject({ isError: true });
    expect(outcome.content).toMatch(/en fazla 10/);
  });
});

describe('propose_reversal', () => {
  it('ters kaydı sohbet mesajına bağlı olarak ister; kart olayı ve onay bekleyen özet döner, stok değişmez', async () => {
    const { registry, reversals } = fullRegistry();
    const messageId = randomUUID();
    const outcome = await registry.execute('propose_reversal', { operation_id: RECENT_OWN.toUpperCase() }, { ...employeeContext, messageId });

    expect(outcome.isError).toBe(false);
    expect(outcome.operation).toEqual({ operationId: REVERSAL, version: 1 });
    expect(JSON.parse(outcome.content)).toMatchObject({
      operation_id: REVERSAL,
      type: 'Ters kayıt',
      status: 'Onay bekliyor',
      lines: [{ product: 'NYM kablo 3x2,5 mm²', quantity: '1250 metre', stock_change: '162.5 metre → 1412.5 metre' }],
      next_step: expect.stringMatching(/stok henüz değişmedi/),
    });
    // Kimlik küçük harfe çevrilir; mesaj kimliği bağlamdan (modelden değil).
    expect(reversals.at(-1)).toMatchObject({ kind: 'reverse', operationId: RECENT_OWN, sourceMessageId: messageId });
  });

  it('aynı işlem için ikinci istekte bekleyen ters kayıt döner ve model bunu öğrenir', async () => {
    const { registry } = fullRegistry();
    await registry.execute('propose_reversal', { operation_id: RECENT_OWN }, employeeContext);
    const second = await registry.execute('propose_reversal', { operation_id: RECENT_OWN }, employeeContext);
    expect(JSON.parse(second.content)).toMatchObject({ next_step: expect.stringMatching(/^Bu işlemin onay bekleyen bir ters kaydı zaten vardı/) });
    expect(second.operation).toEqual({ operationId: REVERSAL, version: 1 });
  });

  it('geri alınamayan işlemde servisin Türkçe nedeni modele hata olarak gider, kart açılmaz', async () => {
    const { registry } = fullRegistry();
    const outcome = await registry.execute('propose_reversal', { operation_id: RECENT_OLD }, employeeContext);
    expect(outcome).toEqual({
      isError: true,
      content: 'İşlem uygulanalı 15 dakikadan fazla oldu; artık yalnızca yönetici geri alabilir.',
    });
  });

  it('geçersiz kimlik şemada reddedilir', async () => {
    const { registry } = fullRegistry();
    const outcome = await registry.execute('propose_reversal', { operation_id: 'son-işlem' }, employeeContext);
    expect(outcome.isError).toBe(true);
    expect(outcome.content).toMatch(/list_recent_operations/);
  });
});

describe('chat-v4 araç listesi', () => {
  it('chat-v4 chat-v3\'ün araçlarını aynı sırayla taşır, geri alma araçları sonda; chat-v3 değişmedi', () => {
    const { registry } = fullRegistry();
    const v3 = chatPrompt('chat-v3');
    const v4 = chatPrompt('chat-v4');
    expect(v4.tools).toEqual([...v3.tools, 'list_recent_operations', 'propose_reversal']);
    expect(v4.requiredFieldsFirst).toBe(true);
    const names = (version: string): string[] =>
      registry.definitions(chatPrompt(version).tools, { requiredFirst: chatPrompt(version).requiredFieldsFirst }).map((tool) => tool.name);
    expect(names('chat-v4')).toEqual(v4.tools);
    expect(names('chat-v3')).toEqual(v3.tools);
    expect(ALL_CHAT_PROMPTS.map((prompt) => prompt.version)).toContain('chat-v4');
  });

  it('chat-v4 metni chat-v3\'ten yalnızca geri alma bölümüyle ayrılır', () => {
    const v3 = chatPrompt('chat-v3').text.split('\n');
    const v4 = chatPrompt('chat-v4').text.split('\n');
    const removed = v3.filter((line) => !v4.includes(line));
    const added = v4.filter((line) => !v3.includes(line));
    expect(removed).toEqual(['- Geri alma (ters kayıt) istenirse bunun asistanda henüz yapılamadığını söyle.']);
    expect(added.every((line) => line === '' || line.startsWith('Geri alma istenirse') || line.startsWith('- '))).toBe(true);
    expect(added.join('\n')).toMatch(/list_recent_operations/);
    expect(added.join('\n')).toMatch(/İşlemin geri alındığını asla söyleme/);
  });
});
