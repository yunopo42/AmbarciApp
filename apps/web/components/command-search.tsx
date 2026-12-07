'use client';

import type { OrganizationRole } from '@ambarci/shared';
import { keepPreviousData } from '@tanstack/react-query';
import { Contact, CornerDownLeft, Package } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { JSX, KeyboardEvent } from 'react';

import { useApi } from '@/components/api-provider';
import { visibleNavGroups } from '@/components/navigation';
import { Alert } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/search-input';
import { errorMessage } from '@/lib/api-client';
import { PARTY_TYPE_LABELS } from '@/lib/labels';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { cn } from '@/lib/utils';

const RESULT_LIMIT = 5;
/** Ürün ve cari araması bu kadar harften sonra başlar; tek harfte yüzlerce sonuç anlamsız. */
const MIN_SEARCH_LENGTH = 2;
const LIST_ID = 'command-search-results';

interface SearchResult {
  key: string;
  group: 'Sayfalar' | 'Ürünler' | 'Cariler';
  label: string;
  detail: string | null;
  href: string;
  icon: LucideIcon;
}

/**
 * Ctrl K araması (docs/tasarim.md, kenar menüsü): sayfalar, ürünler ve cariler tek kutuda. Ürün ve cari sonuçları var
 * olan liste uçlarından gelir (ad, SKU, barkod ya da alternatif adda arama); yeni uç yok. Ok tuşlarıyla gezilir, Enter
 * seçili sonucu açar. Cari sonucu, cariler sayfasını o adla süzülmüş açar.
 */
export function CommandSearch({
  open,
  onOpenChange,
  role,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: OrganizationRole;
}): JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DialogContent className="top-24 max-w-xl translate-y-0 gap-3 p-4">
          <DialogTitle className="sr-only">Ara</DialogTitle>
          <DialogDescription className="sr-only">
            Sayfa, ürün ya da cari ara. Ok tuşlarıyla sonuçlar arasında gez, Enter ile aç.
          </DialogDescription>
          <SearchBody role={role} onClose={() => onOpenChange(false)} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function SearchBody({ role, onClose }: { role: OrganizationRole; onClose: () => void }): JSX.Element {
  const { $api } = useApi();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const term = search.trim();
  const debouncedTerm = useDebouncedValue(term);
  const searching = debouncedTerm.length >= MIN_SEARCH_LENGTH;

  const products = $api.useQuery(
    'get',
    '/v1/products',
    { params: { query: { search: debouncedTerm, status: 'active', pageSize: RESULT_LIMIT } } },
    { enabled: searching, placeholderData: keepPreviousData },
  );
  const parties = $api.useQuery(
    'get',
    '/v1/parties',
    { params: { query: { search: debouncedTerm, status: 'active', pageSize: RESULT_LIMIT } } },
    { enabled: searching, placeholderData: keepPreviousData },
  );

  const needle = term.toLocaleLowerCase('tr-TR');
  const results: SearchResult[] = [
    ...visibleNavGroups(role)
      .flatMap((group) => group.items)
      .filter((item) => item.label.toLocaleLowerCase('tr-TR').includes(needle))
      .map((item) => ({
        key: `page:${item.href}`,
        group: 'Sayfalar' as const,
        label: item.label,
        detail: null,
        href: item.href,
        icon: item.icon,
      })),
    ...(searching && products.data
      ? products.data.items.map((product) => ({
          key: `product:${product.id}`,
          group: 'Ürünler' as const,
          label: product.name,
          detail: product.sku,
          href: `/products/${product.id}`,
          icon: Package,
        }))
      : []),
    ...(searching && parties.data
      ? parties.data.items.map((party) => ({
          key: `party:${party.id}`,
          group: 'Cariler' as const,
          label: party.name,
          detail: PARTY_TYPE_LABELS[party.type],
          href: `/parties?search=${encodeURIComponent(party.name)}`,
          icon: Contact,
        }))
      : []),
  ];
  // Liste değişince seçim listenin içinde kalsın.
  const selected = results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1);
  const loading = term.length >= MIN_SEARCH_LENGTH && (term !== debouncedTerm || products.isFetching || parties.isFetching);
  const error = products.error ?? parties.error;

  function openResult(result: SearchResult | undefined): void {
    if (!result) {
      return;
    }
    onClose();
    router.push(result.href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((selected + step + results.length) % results.length);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      openResult(results[selected]);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        autoFocus
        role="combobox"
        aria-label="Ara"
        aria-expanded={results.length > 0}
        aria-controls={LIST_ID}
        aria-autocomplete="list"
        aria-activedescendant={selected >= 0 ? optionId(selected) : undefined}
        value={search}
        maxLength={100}
        placeholder="Sayfa, ürün ya da cari ara"
        className="pr-10"
        onChange={(event) => {
          setSearch(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
      />
      {error ? <Alert>{errorMessage(error)}</Alert> : null}
      <p aria-live="polite" className="sr-only">
        {loading ? 'Aranıyor…' : `${results.length} sonuç`}
      </p>
      {results.length > 0 ? (
        <ul id={LIST_ID} role="listbox" aria-label="Sonuçlar" className="flex max-h-96 flex-col gap-0.5 overflow-y-auto">
          {results.map((result, index) => {
            const Icon = result.icon;
            const firstOfGroup = index === 0 || results[index - 1]?.group !== result.group;
            return (
              <li key={result.key} role="presentation" className="flex flex-col">
                {firstOfGroup ? (
                  <span aria-hidden className="px-2 pt-2 pb-1 text-label-sm uppercase text-text-subtle">
                    {result.group}
                  </span>
                ) : null}
                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === selected}
                  tabIndex={-1}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => openResult(result)}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 text-body-md text-text',
                    index === selected && 'bg-primary-soft text-primary',
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-text-muted" />
                  <span className="min-w-0 flex-1 truncate">
                    {result.label}
                    <span className="sr-only">, {result.group}</span>
                  </span>
                  {result.detail ? (
                    <span className="shrink-0 text-label-md font-normal text-text-muted tabular-nums">{result.detail}</span>
                  ) : null}
                  {index === selected ? <CornerDownLeft aria-hidden className="size-4 shrink-0" /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-2 py-6 text-center text-body-md text-text-muted">
          {loading ? 'Aranıyor…' : `“${term}” için sonuç yok.`}
        </p>
      )}
      {term.length > 0 && term.length < MIN_SEARCH_LENGTH ? (
        <p className="px-2 text-label-md font-normal text-text-muted">Ürün ve cari araması için en az iki harf yaz.</p>
      ) : null}
    </div>
  );
}

function optionId(index: number): string {
  return `${LIST_ID}-${index}`;
}
