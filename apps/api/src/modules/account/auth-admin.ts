/**
 * Supabase Auth'taki hesabı silen dış servisin portu (#107, mimari değişmez 9). Uygulamada Supabase yönetici API'si
 * (adapters/supabase-auth-admin.ts); testlerde kullanıcıyı aynı veritabanından silen sahte sürüm.
 */
export interface AuthAdmin {
  /** Anahtar tanımlı mı; değilse hesap silme kapalıdır ve hiçbir şey değişmeden hata döner. */
  readonly configured: boolean;
  /** Hesabı kalıcı olarak siler. Hesap zaten yoksa hata vermez: yarıda kalmış bir silme yeniden denenebilir. */
  deleteUser(userId: string): Promise<void>;
}

export const AUTH_ADMIN = Symbol('AUTH_ADMIN');
