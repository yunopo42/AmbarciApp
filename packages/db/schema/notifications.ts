import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import { timestamps } from './common.ts';
import { organizations, organizationUsers } from './organizations.ts';
import { ownerCanRead } from './rls.ts';

/**
 * Push bildirimi için cihaz token'ı (#106). Token şirket üyeliğine bağlıdır (şirket + kullanıcı): uygulama aktif şirket
 * için kaydeder, bildirim yalnızca o şirketin olayları için gider. Üyelik pasife alınınca gönderimde süzülür; hesap
 * silinince üyelikle birlikte silinir (bileşik yabancı anahtar, cascade). Ayrıntı: docs/veritabani.md.
 *
 * Aynı cihaz aynı şirkette tek satırdır: telefonda başka bir kullanıcı giriş yaparsa satır yeni kullanıcıya geçer,
 * eski kullanıcının bildirimi o telefona gitmez.
 */
export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id),
    userId: uuid('user_id').notNull(),
    // Expo'nun verdiği token: "ExponentPushToken[…]".
    token: text('token').notNull(),
    ...timestamps,
  },
  (t) => [
    foreignKey({
      name: 'push_tokens_membership_fkey',
      columns: [t.organizationId, t.userId],
      foreignColumns: [organizationUsers.organizationId, organizationUsers.userId],
    }).onDelete('cascade'),
    unique('push_tokens_org_token_key').on(t.organizationId, t.token),
    // Gönderim: "bu şirketteki şu kullanıcıların token'ları"; çıkış: "bu kullanıcının bu token'ı".
    index('push_tokens_org_user_idx').on(t.organizationId, t.userId),
    index('push_tokens_user_token_idx').on(t.userId, t.token),
    check('push_tokens_token_format', sql`${t.token} ~ '^Expo(nent)?PushToken\\[[^]]+\\]$' and char_length(${t.token}) <= 200`),
    ownerCanRead('push_tokens', t.organizationId, t.userId),
  ],
).enableRLS();
