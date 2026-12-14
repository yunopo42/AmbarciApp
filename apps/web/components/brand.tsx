import { Warehouse } from 'lucide-react';
import type { JSX } from 'react';

import { cn } from '@/lib/utils';

/** Uygulamanın adı ve işareti; kenar menüsünde ve giriş, kayıt, kurulum sayfalarında. `inverse`: lacivert zeminde. */
export function Brand({ inverse = false }: { inverse?: boolean }): JSX.Element {
  return (
    <span className="flex items-center gap-3">
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-md',
          inverse ? 'bg-card text-primary' : 'bg-primary text-on-primary',
        )}
      >
        <Warehouse aria-hidden className="size-5" />
      </span>
      <span className={cn('text-headline-sm', inverse ? 'text-on-primary' : 'text-primary')}>Ambarcı</span>
    </span>
  );
}
