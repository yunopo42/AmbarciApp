import type { OrganizationRole } from '@ambarci/shared';
import { Boxes, ClipboardCheck, Contact, LayoutDashboard, Package, Users, Warehouse } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Yalnızca yöneticiye gösterilir. Asıl yetki API'de denetlenir; menü yalnızca gereksiz bağlantıyı gizler. */
  adminOnly?: boolean;
  /** Bu bölüme ait sayılan diğer adresler (ör. yeni stok işlemi Stok durumu, işlem ayrıntısı Onay kuyruğu altında). */
  also?: string[];
  /** `also` altında olup başka bölüme ait adresler. */
  except?: string[];
  /** Yanında onay bekleyen işlem sayısı gösterilir. */
  pendingBadge?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Kenar menüsünün grupları (docs/tasarim.md, kenar menüsü). Yalnızca sayfası olan öğeler yer alır; sayfa adresleri
 * yenilemeden önceki adreslerle aynıdır. Ctrl K araması "Sayfalar" sonuçlarını da buradan alır.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Genel',
    items: [
      { href: '/', label: 'Gösterge paneli', icon: LayoutDashboard },
      { href: '/approvals', label: 'Onay kuyruğu', icon: ClipboardCheck, pendingBadge: true, also: ['/operations'], except: ['/operations/new'] },
    ],
  },
  {
    label: 'Stok',
    items: [
      { href: '/products', label: 'Ürünler', icon: Package },
      { href: '/stock', label: 'Stok durumu', icon: Boxes, also: ['/operations/new'] },
      { href: '/warehouses', label: 'Depolar ve araçlar', icon: Warehouse },
    ],
  },
  { label: 'Ticari', items: [{ href: '/parties', label: 'Cariler', icon: Contact }] },
  { label: 'Yönetim', items: [{ href: '/members', label: 'Ekip', icon: Users, adminOnly: true }] },
];

/** Rolün görebildiği gruplar; boş kalan grup gösterilmez. */
export function visibleNavGroups(role: OrganizationRole): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || role === 'ADMIN'),
  })).filter((group) => group.items.length > 0);
}

export function isCurrentPath(pathname: string, item: NavItem): boolean {
  if (item.href === '/') {
    return pathname === '/';
  }
  const under = (href: string): boolean => pathname === href || pathname.startsWith(`${href}/`);
  return [item.href, ...(item.also ?? [])].some(under) && !(item.except ?? []).some(under);
}
