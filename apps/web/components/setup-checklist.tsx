'use client';

import { Check, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

// "Kurulumu tamamla" (yenileme maketi, #152): yeni şirketin yöneticisine kalan adımlar. Biten adım sunucudaki kayıttan
// anlaşılır (depo, ürün, ikinci üye var mı). Bütün adımlar bitince ya da kart kapatılınca bu tarayıcıda bir daha
// gösterilmez ve sorguları da çalışmaz. Değer useSyncExternalStore ile okunur (use-chat-panel-open.ts ile aynı neden).

const listeners = new Set<() => void>();
const hiddenInMemory = new Set<string>();

function storageKey(organizationId: string): string {
  return `ambarci.setupHidden.${organizationId}`;
}

function isHidden(organizationId: string): boolean {
  try {
    return hiddenInMemory.has(organizationId) || window.localStorage.getItem(storageKey(organizationId)) === '1';
  } catch {
    return hiddenInMemory.has(organizationId);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useSetupHidden(organizationId: string): [boolean, () => void] {
  const hidden = useSyncExternalStore(
    subscribe,
    () => isHidden(organizationId),
    () => true,
  );
  const hide = useCallback((): void => {
    hiddenInMemory.add(organizationId);
    try {
      window.localStorage.setItem(storageKey(organizationId), '1');
    } catch {
      // Depolama kapalı: kart yalnızca sayfa yenilenene kadar gizli kalır.
    }
    for (const listener of listeners) {
      listener();
    }
  }, [organizationId]);
  return [hidden, hide];
}

export function SetupChecklist({ organizationId }: { organizationId: string }): JSX.Element | null {
  const { $api } = useApi();
  const [hidden, hide] = useSetupHidden(organizationId);
  const enabled = !hidden;
  const warehouses = $api.useQuery('get', '/v1/warehouses', {}, { enabled });
  const products = $api.useQuery('get', '/v1/products', { params: { query: { page: 1, pageSize: 1 } } }, { enabled });
  const members = $api.useQuery('get', '/v1/members', {}, { enabled });

  const ready = Boolean(warehouses.data && products.data && members.data);
  const steps = [
    { label: 'Şirketini kur', done: true, href: null, action: '' },
    { label: 'Depo ekle', done: (warehouses.data?.length ?? 0) > 0, href: '/warehouses', action: 'Depolar' },
    { label: 'Ürünlerini ekle', done: (products.data?.total ?? 0) > 0, href: '/products/import', action: 'İçe aktar' },
    { label: 'Ekibini ekle', done: (members.data?.length ?? 0) > 1, href: '/members', action: 'Davet' },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const complete = ready && doneCount === steps.length;

  useEffect(() => {
    if (complete) {
      hide();
    }
  }, [complete, hide]);

  // Yardımcı bir kart: okunamazsa ya da iş bittiyse hiç çizilmez, panelin kalanını etkilemez.
  if (hidden || !ready || complete) {
    return null;
  }

  return (
    <Card className="@container">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <CardTitle>Kurulumu tamamla</CardTitle>
            <CardDescription>
              {steps.length} adımdan {doneCount} tanesi bitti
            </CardDescription>
          </div>
          <div aria-hidden className="h-1.5 max-w-sm rounded-full bg-divider">
            <div className="h-1.5 rounded-full bg-primary-action" style={{ width: `${String((doneCount / steps.length) * 100)}%` }} />
          </div>
        </div>
        <button
          type="button"
          aria-label="Kurulum kartını gizle"
          onClick={hide}
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <ol className="grid gap-2 @md:grid-cols-2 @4xl:grid-cols-4">
        {steps.map((step) => (
          <li
            key={step.label}
            className={cn(
              'flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-body-md',
              step.done ? 'border-transparent bg-canvas text-text-muted' : 'border-border text-text',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full',
                step.done ? 'bg-applied-soft text-applied' : 'border border-border-strong',
              )}
            >
              {step.done ? <Check className="size-3" /> : null}
            </span>
            <span className="flex-1">
              {step.label}
              {step.done ? <span className="sr-only"> (bitti)</span> : null}
            </span>
            {!step.done && step.href ? (
              <Link href={step.href} className="text-body-md-medium text-primary-action underline">
                {step.action}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
