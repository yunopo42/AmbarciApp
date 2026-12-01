// Sohbetten geri alma (#105) gerçek veritabanında: list_recent_operations çalışana yalnızca kendi işlemlerini,
// yöneticiye şirketinkileri gösterir ve geri alınamama nedenini "Geri al" düğmesinin kuralıyla verir; propose_reversal
// ters kaydı CHAT kaynaklı ve isteyen mesaja bağlı, onay bekleyen olarak açar, stok değişmez; aynı işlem için ikinci
// istek aynı ters kaydı döner; ters kayıt onaylanınca stok eski hâline döner. 15 dakika kuralı, başkasının işlemi ve
// başka şirketin işlemi reddedilir. Model çağrılmaz: araçlar kayıt defterinden, API'nin gerçek servisleriyle çalışır.
import { randomUUID } from 'node:crypto';

import type { Operation } from '@ambarci/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ToolRegistry } from '../src/modules/assistant/tools/registry.js';
import type { ToolContext } from '../src/modules/assistant/tools/registry.js';
import { OperationsService } from '../src/modules/operations/operations.service.js';
import type { OperationActor } from '../src/modules/operations/operations.service.js';
import { createStockFixture } from './support/stock-fixture.js';
import type { StockFixture } from './support/stock-fixture.js';

interface Listed {
  operation_id: string;
  type: string;
  created_by_you: boolean;
  reversible: boolean;
  reason?: string;
  reversal_pending?: boolean;
}

describe('Sohbetten geri alma (gerçek veritabanı)', () => {
  let fx: StockFixture;
  let other: StockFixture;
  let tools: ToolRegistry;
  let operations: OperationsService;
  let admin: ToolContext;
  let employee: ToolContext;
  let employeeActor: Extract<OperationActor, { kind: 'user' }>;
  let adminActor: Extract<OperationActor, { kind: 'user' }>;
  let employeeId = '';
  const cable = randomUUID();

  /** İşlemi açar ve onaylar (ekrandaki gibi); uygulanmış işlemi döner. */
  async function applied(actor: Extract<OperationActor, { kind: 'user' }>, type: 'STOCK_IN' | 'STOCK_OUT', quantity: string): Promise<Operation> {
    const operation = await operations.create(fx.org, actor, { type, items: [{ productId: cable, warehouseId: fx.main, quantity }] });
    await operations.confirm(fx.org, actor, operation.id, { version: operation.version }, randomUUID());
    return operation;
  }

  /** Uygulanma anını geriye alır (15 dakika kuralı için). */
  async function appliedMinutesAgo(operationId: string, minutes: number): Promise<void> {
    await fx.db.execute(sql`update operations set applied_at = now() - make_interval(mins => ${minutes}::int) where id = ${operationId}`);
  }

  async function userMessage(userId: string): Promise<string> {
    const conversation = randomUUID();
    const message = randomUUID();
    await fx.db.execute(sql`insert into conversations (id, organization_id, user_id) values (${conversation}, ${fx.org}, ${userId})`);
    await fx.db.execute(sql`insert into messages (id, organization_id, conversation_id, user_id, position, role, content, client_message_id, status)
      values (${message}, ${fx.org}, ${conversation}, ${userId}, 1, 'USER',
              ${JSON.stringify([{ type: 'text', text: 'Az önceki çıkışı geri al' }])}::jsonb, ${randomUUID()}, 'IN_PROGRESS')`);
    return message;
  }

  async function list(context: ToolContext): Promise<Listed[]> {
    const outcome = await tools.execute('list_recent_operations', { limit: 10 }, context);
    expect(outcome.isError, outcome.content).toBe(false);
    return (JSON.parse(outcome.content) as { operations: Listed[] }).operations;
  }

  async function row(id: string): Promise<{ type: string; status: string; source: string; sourceMessageId: string | null; reversedOperationId: string | null } | undefined> {
    const [found] = await fx.db.execute<{ type: string; status: string; source: string; sourceMessageId: string | null; reversedOperationId: string | null }>(sql`
      select type, status, source, source_message_id as "sourceMessageId", reversed_operation_id as "reversedOperationId"
      from operations where id = ${id}`);
    return found;
  }

  beforeAll(async () => {
    fx = await createStockFixture({ label: 'Geri alma araçları' });
    other = await createStockFixture({ label: 'Geri alma araçları B' });
    tools = fx.app.get(ToolRegistry, { strict: false });
    operations = fx.app.get(OperationsService, { strict: false });

    await fx.db.execute(sql`insert into products (id, organization_id, sku, name, base_unit) values
      (${cable}, ${fx.org}, 'KBL-NYM-25', 'NYM kablo 3x2,5 mm²', 'metre')`);
    employeeId = await fx.addMember('EMPLOYEE');
    const memberships = await fx.db.execute<{ id: string; userId: string }>(sql`
      select id, user_id as "userId" from organization_users where organization_id = ${fx.org}`);
    const membershipOf = (userId: string): string => memberships.find((found) => found.userId === userId)?.id ?? '';
    await fx.db.execute(sql`insert into user_warehouse_access (organization_id, organization_user_id, warehouse_id)
      values (${fx.org}, ${membershipOf(employeeId)}, ${fx.main})`);
    admin = { organization: { id: fx.org, role: 'ADMIN', membershipId: membershipOf(fx.admin) }, userId: fx.admin };
    employee = { organization: { id: fx.org, role: 'EMPLOYEE', membershipId: membershipOf(employeeId) }, userId: employeeId };
    adminActor = { kind: 'user', userId: fx.admin, role: 'ADMIN' };
    employeeActor = { kind: 'user', userId: employeeId, role: 'EMPLOYEE' };

    // Merkez'de 1.000 metre kablo (yöneticinin girişi).
    await applied(adminActor, 'STOCK_IN', '1000');
  });

  afterAll(async () => {
    await fx?.close();
    await other?.close();
  });

  it('çalışan yalnızca kendi işlemlerini görür, yönetici şirketinkileri; neden düğmenin kuralıyla', async () => {
    const own = await applied(employeeActor, 'STOCK_OUT', '10');
    const old = await applied(employeeActor, 'STOCK_OUT', '20');
    await appliedMinutesAgo(old.id, 30);

    const employeeList = await list(employee);
    expect(employeeList.map((item) => item.operation_id)).toEqual([own.id, old.id]);
    expect(employeeList[0]).toMatchObject({ type: 'Çıkış', created_by_you: true, reversible: true });
    expect(employeeList[1]).toMatchObject({ reversible: false, reason: expect.stringMatching(/15 dakikadan fazla/) });

    const adminList = await list(admin);
    // Yöneticinin girişi ve çalışanın iki çıkışı; yönetici süreden bağımsız geri alabilir.
    expect(adminList.map((item) => item.operation_id)).toEqual(expect.arrayContaining([own.id, old.id]));
    expect(adminList.find((item) => item.operation_id === old.id)).toMatchObject({ created_by_you: false, reversible: true });
    expect(adminList.find((item) => item.type === 'Giriş')).toMatchObject({ created_by_you: true, reversible: true });
  });

  it('ters kayıt CHAT kaynaklı, isteyen mesaja bağlı ve onay bekler; stok değişmez; ikinci istek aynı ters kaydı döner', async () => {
    const beforeOut = await fx.stockOf(fx.main, cable);
    const target = await applied(employeeActor, 'STOCK_OUT', '5');
    const stockBefore = await fx.stockOf(fx.main, cable);
    const messageId = await userMessage(employeeId);

    const first = await tools.execute('propose_reversal', { operation_id: target.id }, { ...employee, messageId });
    expect(first.isError, first.content).toBe(false);
    const reversalId = first.operation?.operationId ?? '';
    expect(await row(reversalId)).toEqual({
      type: 'REVERSAL',
      status: 'PENDING_CONFIRMATION',
      source: 'CHAT',
      sourceMessageId: messageId,
      reversedOperationId: target.id,
    });
    expect(await fx.stockOf(fx.main, cable)).toEqual(stockBefore);
    expect((await list(employee)).find((item) => item.operation_id === target.id)).toMatchObject({ reversal_pending: true });

    const second = await tools.execute('propose_reversal', { operation_id: target.id }, { ...employee, messageId: await userMessage(employeeId) });
    expect(second.operation?.operationId).toBe(reversalId);
    expect(JSON.parse(second.content)).toMatchObject({ next_step: expect.stringMatching(/zaten vardı/) });

    // Ters kayıt kartında onay: stok eski hâline döner, işlem geri alındı olur ve listede nedeniyle görünür.
    await fx.confirm({ id: reversalId, version: 1 } as Operation).expect(200);
    expect((await fx.stockOf(fx.main, cable))?.quantity).toBe(beforeOut?.quantity);
    expect(await row(target.id)).toMatchObject({ status: 'REVERSED' });
    const listed = await list(employee);
    expect(listed.find((item) => item.operation_id === target.id)).toMatchObject({ reversible: false, reason: 'Bu işlem zaten geri alınmış.' });
    expect(listed.find((item) => item.operation_id === reversalId)).toMatchObject({ type: 'Ters kayıt', reversible: false });
  });

  it('çalışan başkasının ve 15 dakikası geçmiş işlemini geri alamaz; yönetici alabilir; ters kayıt açılmaz', async () => {
    const adminsOwn = await applied(adminActor, 'STOCK_OUT', '3');
    const old = await applied(employeeActor, 'STOCK_OUT', '4');
    await appliedMinutesAgo(old.id, 20);
    const count = async (): Promise<number> => {
      const [found] = await fx.db.execute<{ count: number }>(sql`
        select count(*)::int as count from operations where organization_id = ${fx.org} and type = 'REVERSAL'`);
      return found?.count ?? -1;
    };
    const before = await count();

    expect(await tools.execute('propose_reversal', { operation_id: adminsOwn.id }, employee)).toEqual({
      isError: true,
      content: 'İşlemi yalnızca açan kişi geri alabilir; yönetici her işlemi geri alabilir.',
    });
    expect(await tools.execute('propose_reversal', { operation_id: old.id }, employee)).toMatchObject({
      isError: true,
      content: expect.stringMatching(/15 dakikadan fazla oldu; artık yalnızca yönetici/),
    });
    expect(await count()).toBe(before);

    const byAdmin = await tools.execute('propose_reversal', { operation_id: old.id }, admin);
    expect(byAdmin.isError, byAdmin.content).toBe(false);
    expect(await count()).toBe(before + 1);
  });

  it('başka şirketin işlemi bulunamaz', async () => {
    const product = randomUUID();
    await other.db.execute(sql`insert into products (id, organization_id, sku, name, base_unit)
      values (${product}, ${other.org}, 'KBL-NYM-25', 'NYM kablo 3x2,5 mm²', 'metre')`);
    const foreign = await other.apply('STOCK_IN', [{ productId: product, warehouseId: other.main, quantity: '10' }]);
    expect(await tools.execute('propose_reversal', { operation_id: foreign.operation.id }, admin)).toEqual({
      isError: true,
      content: 'İşlem bulunamadı.',
    });
    expect((await list(admin)).map((item) => item.operation_id)).not.toContain(foreign.operation.id);
  });
});
