'use client';

import { Building2, ChevronUp, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { SignOutButton } from '@/components/sign-out-button';
import { PRIVACY_PATH } from '@/lib/privacy';
import { usePopover } from '@/lib/use-popover';
import { initialsOf } from '@/lib/utils';

const MENU_ID = 'account-menu';

/**
 * Kenar menüsünün altındaki hesap düğmesi: oturumdaki e-posta. Açılınca başka bir şirket kurma ya da davetle katılma,
 * gizlilik ve KVKK metni ile çıkış. Kullanıcının görünen adı tutulmadığı için e-posta gösterilir.
 */
export function AccountMenu({ email }: { email: string | null }): JSX.Element {
  const { open, toggle, close, containerRef, triggerRef, onKeyDown } = usePopover();
  const label = email ?? 'Hesabın';

  return (
    <div ref={containerRef} className="relative" onKeyDown={onKeyDown}>
      {open ? (
        <div
          id={MENU_ID}
          className="absolute inset-x-0 bottom-full z-30 mb-1 flex flex-col gap-1 rounded-md border border-border-strong bg-card p-2 shadow-2"
        >
          <Link
            href="/onboarding"
            onClick={close}
            className="flex min-h-10 items-center gap-2 rounded-sm px-2 text-body-md text-text hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
          >
            <Building2 aria-hidden className="size-4 shrink-0 text-text-muted" />
            Şirket kur ya da katıl
          </Link>
          <Link
            href={PRIVACY_PATH}
            onClick={close}
            className="flex min-h-10 items-center gap-2 rounded-sm px-2 text-body-md text-text hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
          >
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-text-muted" />
            Gizlilik ve KVKK
          </Link>
          <SignOutButton />
        </div>
      ) : null}
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={MENU_ID}
        onClick={toggle}
        className="flex min-h-13 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-label-md text-on-primary"
        >
          {email ? initialsOf(email.split('@')[0] ?? email) : '?'}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body-md-medium text-text">{label}</span>
          <span className="text-label-md font-normal text-text-muted">Hesap ve gizlilik</span>
        </span>
        <ChevronUp aria-hidden className="size-4 shrink-0 text-text-subtle" />
        <span className="sr-only">Hesap menüsünü aç</span>
      </button>
    </div>
  );
}
