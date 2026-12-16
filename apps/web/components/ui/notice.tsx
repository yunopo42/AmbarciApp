import { Info } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Bilgi şeridi (docs/tasarim.md) ve isteğe bağlı bağlantısı. `pending`: yapılacak bir onay var (sarı durum üçlüsü).
 * Hata ve sonuç mesajı için `Alert` kullanılır.
 */
export function Notice({
  tone = 'info',
  href,
  linkLabel,
  children,
}: {
  tone?: 'info' | 'pending';
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md border px-3 py-2 text-body-md',
        tone === 'pending' ? 'border-pending-border bg-pending-soft text-text' : 'border-primary-border bg-primary-soft text-text',
      )}
    >
      <span className="flex items-start gap-2">
        <Info aria-hidden className={cn('mt-0.5 size-4 shrink-0', tone === 'pending' ? 'text-pending' : 'text-primary')} />
        <span>{children}</span>
      </span>
      {href ? (
        <Link href={href} className="text-body-md-medium text-primary-action underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}
