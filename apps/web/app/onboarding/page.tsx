import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { Onboarding } from '@/components/onboarding';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Şirket kurulumu · Ambarcı',
};

// Oturum ister (proxy.ts). Aktif şirkete bağlı değildir: şirketi olmayan kullanıcı da, ikinci bir şirket kuran ya da
// davetle katılan kullanıcı da bu sayfayı kullanır. Kenar menüsü olmadığı için (app) grubunun dışındadır.
export default async function OnboardingPage(): Promise<JSX.Element> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims.email === 'string' ? data.claims.email : null;
  return (
    <AuthShell>
      <Onboarding email={email} />
    </AuthShell>
  );
}
