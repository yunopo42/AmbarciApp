'use client';

import { describeSignUpError, MIN_PASSWORD_LENGTH } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { AuthCard, SetupSteps } from '@/components/auth-shell';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Checkbox, Input } from '@/components/ui/input';
import { PRIVACY_PATH } from '@/lib/privacy';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/** Kayıt: hesap formu ve, Supabase e-posta doğrulaması istiyorsa, doğrulama adımı. Sonrası /onboarding. */
export function RegisterForm(): JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  /** Doğrulama bağlantısı gönderilen adres; doluysa ikinci adım gösterilir. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (password !== String(form.get('passwordRepeat') ?? '')) {
      setError('Şifreler birbirini tutmuyor.');
      return;
    }
    setPending(true);
    setError(null);

    const email = String(form.get('email') ?? '').trim();
    const { data, error: signUpError } = await createSupabaseBrowserClient().auth.signUp({ email, password });
    if (signUpError) {
      setError(describeSignUpError(signUpError));
      setPending(false);
      return;
    }
    if (!data.session) {
      // Supabase'de e-posta doğrulaması açıksa oturum hemen açılmaz.
      setSentTo(email);
      setPending(false);
      return;
    }
    // Aynı sekmede önce başka bir hesap açıksa onun şirket listesi önbellekte kalmasın (login-form.tsx ile aynı).
    queryClient.clear();
    // Yeni kullanıcı kurulum sayfasında şirket kurar ya da davet koduyla katılır.
    router.replace('/onboarding');
    router.refresh();
  }

  if (sentTo) {
    return (
      <>
        <SetupSteps current={2} />
        <VerifyEmailCard email={sentTo} />
      </>
    );
  }

  return (
    <>
      <SetupSteps current={1} />
      <AuthCard title="Hesabını aç" description="Şirketini bir sonraki adımda kurarsın ya da davetle katılırsın.">
        <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
          <Field id="email" label="E-posta">
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
          <Field id="password" label="Şifre" hint={`En az ${MIN_PASSWORD_LENGTH} karakter.`}>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              aria-describedby="password-hint"
            />
          </Field>
          <Field id="passwordRepeat" label="Şifre (tekrar)">
            <Input
              id="passwordRepeat"
              name="passwordRepeat"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 text-body-md text-text-muted">
            <Checkbox name="privacyRead" required />
            <span>
              <Link href={PRIVACY_PATH} target="_blank" className="text-primary-action underline">
                Aydınlatma metnini
              </Link>{' '}
              okudum. Verilerimin hangi amaçla işlendiğini biliyorum.
            </span>
          </label>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" disabled={pending}>
            {pending ? 'Hesap açılıyor…' : 'Hesap aç'}
          </Button>
        </form>
        <p className="text-body-md text-text-muted">
          Hesabın var mı?{' '}
          <Link href="/login" className="text-body-md-medium text-primary-action underline">
            Giriş yap
          </Link>
        </p>
      </AuthCard>
    </>
  );
}

/** Doğrulama adımı. Bağlantı başka bir sekmede ya da telefonda açılabilir; sonrasında e-posta ve şifreyle girilir. */
function VerifyEmailCard({ email }: { email: string }): JSX.Element {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function resend(): Promise<void> {
    setState('sending');
    setError(null);
    const { error: resendError } = await createSupabaseBrowserClient().auth.resend({ type: 'signup', email });
    if (resendError) {
      setError(
        resendError.status === 429
          ? 'Çok sık istendi; birkaç dakika sonra yeniden dene.'
          : 'Bağlantı gönderilemedi; internetini kontrol edip yeniden dene.',
      );
      setState('idle');
      return;
    }
    setState('sent');
  }

  return (
    <AuthCard
      title="E-postanı doğrula"
      description={
        <>
          <strong className="font-medium break-all text-text">{email}</strong> adresine bir bağlantı gönderdik. Bağlantıya
          tıkladıktan sonra giriş yapıp kuruluma devam et.
        </>
      }
    >
      <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Mail className="size-6" />
      </span>
      <Link href="/login?next=/onboarding" className={buttonVariants()}>
        Doğruladım, giriş yap
      </Link>
      {error ? <Alert>{error}</Alert> : null}
      <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 text-body-md text-text-muted">
        {state === 'sent' ? (
          'Bağlantı yeniden gönderildi. Gelen kutunu ve istenmeyen klasörünü kontrol et.'
        ) : (
          <>
            E-posta gelmedi mi?
            <Button variant="ghost" size="sm" disabled={state === 'sending'} onClick={() => void resend()}>
              {state === 'sending' ? 'Gönderiliyor…' : 'Yeniden gönder'}
            </Button>
          </>
        )}
      </p>
    </AuthCard>
  );
}
