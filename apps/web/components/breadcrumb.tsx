import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

/** Konum satırı (docs/tasarim.md "İşlem ayrıntısı"): alt sayfanın başlığının üstünde "Onay kuyruğu › Giriş, 14 Ara". */
export function Breadcrumb({ href, parent, current }: { href: string; parent: string; current: string }): JSX.Element {
  return (
    <nav aria-label="Konum" className="flex flex-wrap items-center gap-1.5 text-body-md text-text-muted">
      <Link href={href} className="text-primary-action underline-offset-2 hover:underline">
        {parent}
      </Link>
      <ChevronRight aria-hidden className="size-4" />
      <span aria-current="page">{current}</span>
    </nav>
  );
}
