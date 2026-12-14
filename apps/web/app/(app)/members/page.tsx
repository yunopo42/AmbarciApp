import type { Metadata } from 'next';
import type { JSX } from 'react';

import { MembersManager } from '@/components/members-manager';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Ekip · Ambarcı',
};

// Yetki API'de denetlenir (yalnızca yönetici); bu sayfa çalışana yalnızca bilgi mesajı gösterir. Kullanıcı kimliği
// yalnızca listede "(sen)" yazmak içindir.
export default async function MembersPage(): Promise<JSX.Element> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return <MembersManager currentUserId={data?.claims.sub ?? null} />;
}
