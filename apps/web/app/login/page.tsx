import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { LoginForm } from '@/components/login-form';
import { safeNextPath } from '@/lib/safe-next-path';

export const metadata: Metadata = {
  title: 'Giriş · Ambarcı',
};

export default async function LoginPage(props: PageProps<'/login'>): Promise<JSX.Element> {
  const { next } = await props.searchParams;
  return (
    <AuthShell>
      <LoginForm next={safeNextPath(next)} />
    </AuthShell>
  );
}
