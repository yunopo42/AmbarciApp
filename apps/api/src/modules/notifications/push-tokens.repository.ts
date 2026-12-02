import { pushTokens } from '@ambarci/db';
import type { Database } from '@ambarci/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';

import { DATABASE } from '../../database/database.module.js';

/** push_tokens tablosu (#106). Token şirket üyeliğine bağlıdır: her sorguda şirket kimliği ya da kullanıcı var. */
@Injectable()
export class PushTokensRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * Cihazı bu şirketteki kullanıcı için kaydeder. Aynı cihaz bu şirkette başka bir kullanıcıya kayıtlıysa (telefonda
   * hesap değişti) satır yeni kullanıcıya geçer; eski kullanıcının bildirimi bu telefona artık gitmez.
   */
  async upsert(organizationId: string, userId: string, token: string): Promise<void> {
    await this.db
      .insert(pushTokens)
      .values({ organizationId, userId, token })
      .onConflictDoUpdate({
        target: [pushTokens.organizationId, pushTokens.token],
        set: { userId, updatedAt: sql`now()` },
      });
  }

  /** Çıkışta: bu cihazın bu kullanıcıya ait bütün kayıtları (kullanıcının bütün şirketlerinde). */
  async deleteForUser(userId: string, token: string): Promise<void> {
    await this.db.delete(pushTokens).where(and(eq(pushTokens.userId, userId), eq(pushTokens.token, token)));
  }

  /** Şirketteki bu kullanıcıların cihazları. */
  async tokensFor(organizationId: string, userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) {
      return [];
    }
    const rows = await this.db
      .select({ token: pushTokens.token })
      .from(pushTokens)
      .where(and(eq(pushTokens.organizationId, organizationId), inArray(pushTokens.userId, userIds)));
    return rows.map((row) => row.token);
  }

  /** Expo'nun "artık kayıtlı değil" dediği cihazlar. */
  async deleteTokens(organizationId: string, tokens: string[]): Promise<void> {
    if (tokens.length === 0) {
      return;
    }
    await this.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.organizationId, organizationId), inArray(pushTokens.token, tokens)));
  }
}
