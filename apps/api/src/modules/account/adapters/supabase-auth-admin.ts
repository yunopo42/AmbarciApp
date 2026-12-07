import type { AuthAdmin } from '../auth-admin.js';

const TIMEOUT_MS = 10_000;

/**
 * Supabase yönetici API'si: DELETE /auth/v1/admin/users/{id} (supabase-js'in auth.admin.deleteUser'ının isteği). Service
 * role anahtarı RLS'yi aşar; yalnızca backend'de durur (mimari değişmez 12) ve yalnızca bu istekte kullanılır. Yeni
 * bağımlılık yok: istek fetch ile.
 */
export class SupabaseAuthAdmin implements AuthAdmin {
  constructor(
    private readonly supabaseUrl: string,
    private readonly serviceRoleKey: string | null,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  get configured(): boolean {
    return this.serviceRoleKey !== null;
  }

  async deleteUser(userId: string): Promise<void> {
    if (!this.serviceRoleKey) {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY tanımlı değil.');
    }
    const response = await this.fetchFn(`${this.supabaseUrl.replace(/\/+$/, '')}/auth/v1/admin/users/${userId}`, {
      method: 'DELETE',
      headers: {
        apikey: this.serviceRoleKey,
        authorization: `Bearer ${this.serviceRoleKey}`,
        'content-type': 'application/json',
      },
      // Yumuşak silme istenmez: satır kalırsa yabancı anahtarların silme kuralları çalışmaz, kişisel veri kalırdı.
      body: JSON.stringify({ should_soft_delete: false }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok && response.status !== 404) {
      // Cevap gövdesi günlüğe yazılmaz: kullanıcıya ait bilgi içerebilir.
      throw new Error(`Supabase hesabı silemedi (${response.status}).`);
    }
  }
}
