'use client';

import type { OrganizationMembership } from '@ambarci/shared';
import { Building2, Lock } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { EmptyState } from '@/components/empty-state';
import { useOrganizations } from '@/components/organization-provider';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Aktif şirket isteyen ekranların ortak kapısı: şirketler yüklenirken, yüklenemezken ya da kullanıcının şirketi
 * yokken bilgi gösterir; aktif şirket varsa içeriği onunla çizer. Şirket değişince içerik şirket katmanıyla birlikte
 * baştan kurulur (organization-provider.tsx), önceki şirketin verisi görünmez.
 */
export function OrganizationGate({
  adminOnly = false,
  children,
}: {
  adminOnly?: boolean;
  children: (organization: OrganizationMembership) => ReactNode;
}): JSX.Element {
  const { status, error, active, reload } = useOrganizations();

  if (status === 'loading') {
    return (
      <p aria-live="polite" className="text-text-muted">
        Şirketler yükleniyor… Sunucu uykudaysa ilk istek bir dakika sürebilir.
      </p>
    );
  }
  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={() => void reload()}>
          Tekrar dene
        </Button>
      </div>
    );
  }
  if (!active) {
    return (
      <Card className="py-6">
        <EmptyState
          icon={Building2}
          title="Henüz bir şirkete üye değilsin"
          text="Stok, ürün ve işlemler bir şirkete bağlıdır. Yeni bir şirket kur ya da yöneticinden aldığın kodla katıl."
          action={
            <Link href="/onboarding" className={buttonVariants({ size: 'sm' })}>
              Şirket kur ya da katıl
            </Link>
          }
        />
      </Card>
    );
  }
  if (adminOnly && active.role !== 'ADMIN') {
    return (
      <Card className="py-6">
        <EmptyState
          icon={Lock}
          title="Bu sayfa yöneticilere açık"
          text={`${active.name} şirketinde çalışan olarak giriş yaptın. Buradaki ayarları şirket yöneticisi değiştirir.`}
        />
      </Card>
    );
  }
  return <>{children(active)}</>;
}
