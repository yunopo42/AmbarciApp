// Hesap silmenin veritabanı gerektirmeyen parçaları (#107): onay metni, Supabase yönetici API'sine giden istek (sahte
// fetch) ve ucun kapalı olduğu hâller. Silinen ve kalan verinin testi test-db/account.db.spec.ts'te.
import { randomUUID } from 'node:crypto';

import { ACCOUNT_DELETION_CONFIRMATION, deleteAccountSchema, isAccountDeletionConfirmed } from '@ambarci/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SupabaseAuthAdmin } from '../src/modules/account/adapters/supabase-auth-admin.js';
import { AUTH_ADMIN } from '../src/modules/account/auth-admin.js';
import { createTestApp } from './create-test-app.js';
import { createTestTokens } from './support/test-tokens.js';

describe('Hesap silme onay metni', () => {
  it('büyük/küçük harf ve boşluk önemsiz; başka metin kabul edilmez', () => {
    for (const text of ['HESABIMI SİL', 'hesabımı sil', '  Hesabımı Sil ']) {
      expect(isAccountDeletionConfirmed(text), text).toBe(true);
    }
    for (const text of ['', 'sil', 'HESABIMI SIL', 'hesabimi sil']) {
      expect(isAccountDeletionConfirmed(text), text).toBe(false);
    }
  });

  it('sunucu yalnızca tam metni kabul eder; kullanıcı kimliği gövdeden alınmaz', () => {
    expect(deleteAccountSchema.safeParse({ confirmation: ACCOUNT_DELETION_CONFIRMATION }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({}).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: 'evet' }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: ACCOUNT_DELETION_CONFIRMATION, userId: randomUUID() }).success).toBe(false);
  });
});

describe('Supabase yönetici API\'si', () => {
  const USER = randomUUID();

  function admin(status: number, key: string | null = 'gizli'): { client: SupabaseAuthAdmin; calls: { url: string; init: RequestInit }[] } {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ email: 'kisi@ornek.com' }), { status });
    }) as unknown as typeof fetch;
    return { client: new SupabaseAuthAdmin('https://proje.supabase.co/', key, fetchFn), calls };
  }

  it('kullanıcıyı kalıcı siler (yumuşak silme değil); anahtar başlıkta gider', async () => {
    const { client, calls } = admin(200);
    await client.deleteUser(USER);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://proje.supabase.co/auth/v1/admin/users/${USER}`);
    expect(calls[0]?.init.method).toBe('DELETE');
    expect(calls[0]?.init.headers).toMatchObject({ apikey: 'gizli', authorization: 'Bearer gizli' });
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ should_soft_delete: false });
  });

  it('hesap zaten yoksa hata vermez; diğer hatalarda cevap gövdesi hataya yazılmaz', async () => {
    await expect(admin(404).client.deleteUser(USER)).resolves.toBeUndefined();
    const failure = await admin(500).client.deleteUser(USER).catch((error: unknown) => String(error));
    expect(failure).toContain('500');
    expect(failure).not.toContain('kisi@ornek.com');
  });

  it('anahtar yoksa istek göndermez', async () => {
    const { client, calls } = admin(200, null);
    expect(client.configured).toBe(false);
    await expect(client.deleteUser(USER)).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(calls).toHaveLength(0);
  });
});

describe('DELETE /v1/auth/me', () => {
  let app: INestApplication<App>;
  let token = '';

  beforeAll(async () => {
    const tokens = await createTestTokens();
    token = await tokens.tokenFor(randomUUID());
    app = await createTestApp({
      accessTokenVerifier: tokens.verifier,
      overrides: [
        {
          provide: AUTH_ADMIN,
          useValue: { configured: false, deleteUser: () => Promise.reject(new Error('Çağrılmamalı.')) },
        },
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('oturumsuz istek reddedilir', async () => {
    await request(app.getHttpServer()).delete('/v1/auth/me').send({ confirmation: ACCOUNT_DELETION_CONFIRMATION }).expect(401);
  });

  it('onay metni olmadan hesap silinmez', async () => {
    await request(app.getHttpServer()).delete('/v1/auth/me').set('Authorization', `Bearer ${token}`).send({}).expect(400);
  });

  it('service role anahtarı yoksa 503 döner, hiçbir şey silinmez', async () => {
    const response = await request(app.getHttpServer())
      .delete('/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmation: ACCOUNT_DELETION_CONFIRMATION })
      .expect(503);
    expect(response.body).toMatchObject({ error: { code: 'ACCOUNT_DELETION_NOT_CONFIGURED' } });
  });
});
