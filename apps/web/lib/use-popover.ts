import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';

export interface Popover {
  open: boolean;
  toggle: () => void;
  close: () => void;
  /** Düğmeyi ve açılan listeyi saran öğe: dışına tıklanınca liste kapanır. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** Listeyi açan düğme: Esc ile kapanınca odak ona döner. */
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** Kapsayıcının onKeyDown'ı: Esc listeyi kapatır. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

/**
 * Kenar menüsündeki küçük açılır listeler (şirket seçici, hesap menüsü) için aç/kapa durumu. Dışarı tıklanınca ve Esc
 * ile kapanır; Esc'te odak açan düğmeye döner. Radix'in açılır menü paketi kurulu değil; iki basit liste için yeni
 * bağımlılık eklemek yerine bu kanca yazıldı.
 */
export function usePopover(): Popover {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handlePointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const toggle = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => setOpen(false), []);
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (open && event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    },
    [open],
  );

  return { open, toggle, close, containerRef, triggerRef, onKeyDown };
}
