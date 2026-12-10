'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps, JSX } from 'react';

import { cn } from '@/lib/utils';

// docs/tasarim.md "Yan panel (web)": sağdan açılır, 440 px (dar ekranda tam genişlik), card zemin, solda border, gölge
// seviye 3; kapat düğmesi ve Esc ile kapanır. Pencere (dialog.tsx) gibi Radix Dialog üzerine kurulu: odak tuzağı,
// Esc, arka planın kaydırılmaması ve ekran okuyucu rolleri oradan gelir. Arkadaki sayfa pencerelerdeki gibi karartılır.

export const Sheet = DialogPrimitive.Root;

export function SheetContent({ className, children, ...props }: ComponentProps<typeof DialogPrimitive.Content>): JSX.Element {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card shadow-3 focus:outline-none sm:w-110',
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>): JSX.Element {
  return <DialogPrimitive.Title className={cn('text-headline-sm text-text', className)} {...props} />;
}

export function SheetDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>): JSX.Element {
  return <DialogPrimitive.Description className={cn('text-body-md text-text-muted', className)} {...props} />;
}

/** Panelin kapat düğmesi (40 px, yalnızca ikon; adı "Kapat"). */
export function SheetCloseButton(): JSX.Element {
  return (
    <DialogPrimitive.Close
      className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
      aria-label="Kapat"
    >
      <X aria-hidden className="size-5" />
    </DialogPrimitive.Close>
  );
}
