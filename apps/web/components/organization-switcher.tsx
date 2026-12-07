'use client';

import type { OrganizationMembership } from '@ambarci/shared';
import { Check, ChevronsUpDown } from 'lucide-react';
import type { JSX } from 'react';

import { useOrganizations } from '@/components/organization-provider';
import { ROLE_LABELS } from '@/lib/labels';
import { usePopover } from '@/lib/use-popover';
import { cn, initialsOf } from '@/lib/utils';

const LIST_ID = 'organization-switcher-list';

/**
 * Kenar menüsünün üstündeki şirket kartı: aktif şirketin adı ve kullanıcının oradaki rolü. Birden çok şirketi varsa kart
 * bir düğmedir ve şirketler listesini açar; seçilen şirket API'ye X-Organization-Id başlığıyla gider, yetki orada
 * üyelikle doğrulanır.
 */
export function OrganizationSwitcher(): JSX.Element | null {
  const { organizations, active, selectOrganization } = useOrganizations();
  const { open, toggle, close, containerRef, triggerRef, onKeyDown } = usePopover();
  if (!active) {
    return null;
  }

  if (organizations.length < 2) {
    return (
      <div className="flex min-h-13 items-center gap-2.5 rounded-md border border-border px-2.5 py-2">
        <OrganizationSummary organization={active} />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={LIST_ID}
        onClick={toggle}
        className="flex min-h-13 w-full cursor-pointer items-center gap-2.5 rounded-md border border-border bg-card px-2.5 py-2 text-left hover:bg-canvas focus-visible:outline-2 focus-visible:outline-primary-action"
      >
        <OrganizationSummary organization={active} />
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-text-subtle" />
        <span className="sr-only">Şirket değiştir</span>
      </button>
      {open ? (
        <ul
          id={LIST_ID}
          aria-label="Şirketlerin"
          className="absolute inset-x-0 top-full z-30 mt-1 flex flex-col gap-0.5 rounded-md border border-border-strong bg-card p-1 shadow-2"
        >
          {organizations.map((organization) => {
            const current = organization.id === active.id;
            return (
              <li key={organization.id}>
                <button
                  type="button"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => {
                    selectOrganization(organization.id);
                    close();
                  }}
                  className={cn(
                    'flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-left hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary-action',
                    current && 'bg-primary-soft',
                  )}
                >
                  <OrganizationSummary organization={organization} />
                  {current ? <Check aria-hidden className="size-4 shrink-0 text-primary" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function OrganizationSummary({ organization }: { organization: OrganizationMembership }): JSX.Element {
  return (
    <>
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-label-md text-primary"
      >
        {initialsOf(organization.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-md-medium font-semibold text-text">{organization.name}</span>
        <span className="text-label-md font-normal text-text-muted">{ROLE_LABELS[organization.role]}</span>
      </span>
    </>
  );
}
