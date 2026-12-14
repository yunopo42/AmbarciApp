import { Camera, MessageSquareText, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { Brand } from '@/components/brand';
import { Card } from '@/components/ui/card';
import { PRIVACY_PATH } from '@/lib/privacy';
import { cn } from '@/lib/utils';

// Giriş, kayıt ve şirket kurulumunun ortak düzeni (yenileme maketi, #152): solda lacivert tanıtım paneli, sağda tek
// kart. 1024 px'ten dar ekranda panel yalnızca logoyu gösteren bir şeride iner.

const POINTS: { icon: LucideIcon; text: string }[] = [
  { icon: MessageSquareText, text: 'Çalışanın "24 koli priz geldi" der; asistan işlem kartını hazırlar.' },
  { icon: ShieldCheck, text: 'Stok yalnızca bir insan onaylayınca değişir; yanlış işlem silinmez, ters kayıtla geri alınır.' },
  { icon: Camera, text: 'İrsaliyenin fotoğrafını çek, kalemler okunur; sen kontrol edip onaylarsın.' },
];

export function AuthShell({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <section aria-label="Ambarcı" className="flex flex-col justify-between gap-10 bg-primary px-4 py-4 text-on-primary lg:w-2/5 lg:max-w-xl lg:p-12">
        <Brand inverse />
        <div className="hidden max-w-md flex-col gap-7 lg:flex">
          <p className="text-headline-lg">Sahada konuşarak stok tut, ofiste tek ekrandan yönet.</p>
          <ul className="flex flex-col gap-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-body-lg text-primary-on-dark">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-body-md text-primary-on-dark lg:block">
          Ambarcı bir bitirme projesidir ·{' '}
          <Link href={PRIVACY_PATH} className="text-on-primary underline">
            Gizlilik ve KVKK
          </Link>
        </p>
      </section>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 lg:px-8">
        {children}
        <Link href={PRIVACY_PATH} className="text-body-md text-text-muted underline lg:hidden">
          Gizlilik ve KVKK
        </Link>
      </main>
    </div>
  );
}

/** Sağdaki tek kart: başlık, açıklama ve içerik. Sayfanın tek h1'i buradadır. */
export function AuthCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <Card className="w-full max-w-md gap-5 p-6 sm:p-7">
      <div className="flex flex-col gap-1">
        <h1 className="text-headline-md text-text">{title}</h1>
        {description ? <p className="text-body-md text-text-muted">{description}</p> : null}
      </div>
      {children}
    </Card>
  );
}

const STEPS = ['Hesap', 'Doğrulama', 'Şirket', 'Depo'];

/** Kurulum adımları: biten ve bulunulan adımın çizgisi dolu. `current` 1'den başlar. */
export function SetupSteps({ current }: { current: number }): JSX.Element {
  return (
    <ol aria-label="Kurulum adımları" className="grid w-full max-w-md grid-cols-4 gap-2">
      {STEPS.map((label, index) => {
        const step = index + 1;
        return (
          <li key={label} aria-current={step === current ? 'step' : undefined} className="flex flex-col gap-1.5">
            <span aria-hidden className={cn('h-1 rounded-full', step <= current ? 'bg-primary-action' : 'bg-border')} />
            <span className={cn('text-label-md', step === current ? 'text-primary' : 'font-normal text-text-muted')}>
              {label}
              {step < current ? <span className="sr-only"> (bitti)</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
