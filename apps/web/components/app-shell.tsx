'use client';

import type { OrganizationRole } from '@ambarci/shared';
import { Menu, MessageSquareText, Search, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ComponentProps, JSX, ReactNode } from 'react';

import { AccountMenu } from '@/components/account-menu';
import { Brand } from '@/components/brand';
import { CHAT_PANEL_ID, ChatPanel } from '@/components/chat/chat-panel';
import { useChatPanelOpen } from '@/components/chat/use-chat-panel-open';
import { CommandSearch } from '@/components/command-search';
import { isCurrentPath, visibleNavGroups } from '@/components/navigation';
import { useOrganizations } from '@/components/organization-provider';
import { OrganizationSwitcher } from '@/components/organization-switcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { usePendingCount } from '@/components/use-pending-count';
import { cn } from '@/lib/utils';

const MENU_ID = 'app-menu';

/**
 * Oturumlu sayfaların iskeleti (docs/tasarim.md, kenar menüsü): solda 248 px sabit menü, sağda en fazla 1280 px
 * genişlikte ortalanan içerik.
 *
 * Menü yukarıdan aşağı: şirket kartı, arama (Ctrl K), gruplu bağlantılar, asistan düğmesi, hesap. Dar ekranda menü
 * içeriğin üstüne geçer ve bir düğmeyle açılıp kapanır.
 *
 * Aktif şirket varsa asistan düğmesi sağdaki sohbet panelini açıp kapatır; geniş ekranda panel açıkken içerik onun
 * solunda kalır.
 */
export function AppShell({ email, children }: { email: string | null; children: ReactNode }): JSX.Element {
  const { active } = useOrganizations();
  const [chatOpen, setChatOpen] = useChatPanelOpen();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const showChat = active !== null && chatOpen;
  const canSearch = active !== null;

  // Ctrl K (Mac'te ⌘ K) aramayı her sayfadan açar.
  useEffect(() => {
    if (!canSearch) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent): void {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase('en-US') === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSearch]);

  return (
    <div className={cn('min-h-screen lg:pl-62', showChat && 'xl:pr-96')}>
      <aside className="border-b border-border bg-card lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-62 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2 px-3 py-3 lg:px-4 lg:pt-4 lg:pb-0">
          <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-primary-action">
            <Brand />
          </Link>
          <div className="flex items-center gap-1 lg:hidden">
            {canSearch ? (
              <IconButton label="Ara" onClick={() => setSearchOpen(true)}>
                <Search aria-hidden className="size-5" />
              </IconButton>
            ) : null}
            <IconButton
              label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              aria-expanded={menuOpen}
              aria-controls={MENU_ID}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
            </IconButton>
          </div>
        </div>

        <div id={MENU_ID} className={cn('flex-col gap-4 px-3 pb-3 lg:flex lg:flex-1 lg:pt-4', menuOpen ? 'flex' : 'hidden')}>
          <OrganizationSwitcher />

          {canSearch ? (
            <button
              type="button"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={() => setSearchOpen(true)}
              className="hidden min-h-10 w-full cursor-pointer items-center gap-2 rounded-md border border-border bg-canvas px-2.5 text-body-md text-text-muted hover:border-border-strong focus-visible:outline-2 focus-visible:outline-primary-action lg:flex"
            >
              <Search aria-hidden className="size-4 shrink-0" />
              <span className="flex-1 text-left">Ara</span>
              <Kbd>Ctrl K</Kbd>
            </button>
          ) : null}

          {active ? <MainNav role={active.role} onNavigate={() => setMenuOpen(false)} /> : null}

          {active ? (
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={chatOpen}
              aria-controls={CHAT_PANEL_ID}
              onClick={() => setChatOpen(!chatOpen)}
            >
              <MessageSquareText aria-hidden />
              {chatOpen ? 'Asistanı kapat' : 'Asistana sor'}
            </Button>
          ) : null}

          <div className="border-t border-divider pt-2 lg:mt-auto">
            <AccountMenu email={email} />
          </div>
        </div>
      </aside>

      <main className="mx-auto flex w-full max-w-page flex-col gap-6 px-4 py-6 lg:px-8 lg:py-8">{children}</main>

      {/* Panel ve arama şirket katmanının içinde: aktif şirketin istemcisiyle çalışır. */}
      {active ? <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} /> : null}
      {active ? <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} role={active.role} /> : null}
    </div>
  );
}

/** Gruplu menü: grup başlığı küçük büyük harfle, seçili satır primary-soft zeminle (docs/tasarim.md). */
function MainNav({ role, onNavigate }: { role: OrganizationRole; onNavigate: () => void }): JSX.Element {
  const pathname = usePathname();
  return (
    <nav aria-label="Ana menü" className="flex flex-col gap-4">
      {visibleNavGroups(role).map((group) => {
        const headingId = `nav-group-${group.label}`;
        return (
          <div key={group.label} className="flex flex-col gap-0.5">
            <span id={headingId} className="px-2.5 pb-1 text-label-sm uppercase text-text-subtle">
              {group.label}
            </span>
            <ul aria-labelledby={headingId} className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const current = isCurrentPath(pathname, item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      onClick={onNavigate}
                      className={cn(
                        'flex min-h-10 items-center gap-2.5 rounded-md px-2.5 text-body-md-medium text-text hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action',
                        current && 'bg-primary-soft font-semibold text-primary hover:bg-primary-soft',
                      )}
                    >
                      <Icon aria-hidden className={cn('size-4.5 shrink-0', !current && 'text-text-muted')} />
                      {item.label}
                      {item.pendingBadge ? <PendingBadge /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & Omit<ComponentProps<'button'>, 'aria-label' | 'type'>): JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-md text-text-muted hover:bg-divider focus-visible:outline-2 focus-visible:outline-primary-action"
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Menüdeki onay bekleyen işlem sayısı. Şirket katmanının içinde çizilir (menü yalnızca aktif şirket varken görünür);
 * gösterge panelindeki kutuyla aynı sorguyu paylaşır. Bekleyen yoksa ya da sayı okunamadıysa görünmez.
 */
function PendingBadge(): JSX.Element | null {
  const { count } = usePendingCount();
  if (!count) {
    return null;
  }
  return (
    <Badge variant="pending" className="ml-auto tabular-nums">
      {count}
      <span className="sr-only"> işlem onay bekliyor</span>
    </Badge>
  );
}
