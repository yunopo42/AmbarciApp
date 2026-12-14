'use client';

import { describeSignInError } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { AuthCard } from '@/components/auth-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function LoginForm({ next }: { next: string }): JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    const { error: signInError } = await createSupabaseBrowserClient().auth.signInWithPassword({
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    });
    if (signInError) {
      setError(describeSignInError(signInError));
      setPending(false);
      return;
    }
    // Aynı sekmede önce başka bir hesap açıksa onun şirket listesi ve rolü önbellekte kalmasın.
    queryClient.clear();
    // Sunucu bileşenleri yeni oturum çerezleriyle yeniden çizilsin.
    router.replace(next);
    router.refresh();
  }

  return (
    <AuthCard title="Giriş yap" description="Yönetim paneline e-postan ve şifrenle gir.">
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        <Field id="email" label="E-posta">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field id="password" label="Şifre">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" disabled={pending}>
          {pending ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </Button>
      </form>
      <p className="text-body-md text-text-muted">
        Hesabın yok mu?{' '}
        <Link href="/register" className="text-body-md-medium text-primary-action underline">
          Hesap aç
        </Link>
      </p>
    </AuthCard>
  );
}
