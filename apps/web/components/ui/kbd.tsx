import type { ComponentProps, JSX } from 'react';

import { cn } from '@/lib/utils';

/** Klavye kısayolu etiketi ("Ctrl K"): label-sm, card zemin, border-strong kenarlık, köşe 4 px (docs/tasarim.md). */
export function Kbd({ className, ...props }: ComponentProps<'kbd'>): JSX.Element {
  return (
    <kbd
      className={cn('rounded-sm border border-border-strong bg-card px-1.5 py-px font-sans text-label-sm text-text-muted', className)}
      {...props}
    />
  );
}
