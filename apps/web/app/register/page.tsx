import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { RegisterForm } from '@/components/register-form';

export const metadata: Metadata = {
  title: 'Kayıt · Ambarcı',
};

// Hesap açan kişi ardından kurulum sayfasında (/onboarding) şirket kurar ya da aldığı davet koduyla katılır.
export default function RegisterPage(): JSX.Element {
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
