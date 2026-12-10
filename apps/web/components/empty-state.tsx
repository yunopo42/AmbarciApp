import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Boş durum (docs/tasarim.md): ortada ikon, başlık (title-md), tek cümle açıklama ve varsa tek eylem. `success`, boş
 * olmanın iyi haber olduğu yerde (bekleyen onay yok, kritik stok yok) ikonu yeşil daire içinde gösterir.
 */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  tone = 'neutral',
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
  tone?: 'neutral' | 'success';
}): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
      <span
        className={cn(
          'flex size-10 items-center justify-center rounded-full',
          tone === 'success' ? 'bg-applied-soft text-applied' : 'bg-divider text-text-subtle',
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="text-title-md text-text">{title}</p>
      <p className="max-w-md text-body-md text-text-muted">{text}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
