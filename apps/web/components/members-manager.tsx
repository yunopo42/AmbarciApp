'use client';

import type { Member, Warehouse } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { UserPlus, Warehouse as WarehouseIcon } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { InvitationDialog, InvitationsCard, RoleBadge } from '@/components/invitations';
import { OrganizationGate } from '@/components/organization-gate';
import { useOrganizations } from '@/components/organization-provider';
import { PageHeader } from '@/components/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { errorMessage } from '@/lib/api-client';
import { WAREHOUSE_TYPE_LABELS } from '@/lib/labels';
import { initialsOf } from '@/lib/utils';

// Ekip (yenileme maketi, #152): üyeler, çalışanların depo yetkileri ve davet kodları. Yalnızca yönetici görür; asıl
// yetki API'dedir. Üyenin adı tutulmadığı için e-postası gösterilir.

export function MembersManager({ currentUserId }: { currentUserId: string | null }): JSX.Element {
  const { active } = useOrganizations();
  const [inviting, setInviting] = useState(false);
  const isAdmin = active?.role === 'ADMIN';

  return (
    <>
      <PageHeader
        title="Ekip"
        description="Yöneticiler her depoda yetkilidir. Çalışanlar yalnızca seçtiğin depolarda işlem yapar."
        actions={
          isAdmin ? (
            <Button onClick={() => setInviting(true)}>
              <UserPlus aria-hidden />
              Davet oluştur
            </Button>
          ) : null
        }
      />
      <OrganizationGate adminOnly>
        {() => (
          <>
            <MembersPanel currentUserId={currentUserId} />
            <InvitationsCard />
            <Dialog open={inviting} onOpenChange={setInviting}>
              {inviting ? <InvitationDialog onDone={() => setInviting(false)} /> : null}
            </Dialog>
          </>
        )}
      </OrganizationGate>
    </>
  );
}

function MembersPanel({ currentUserId }: { currentUserId: string | null }): JSX.Element {
  const { $api } = useApi();
  const members = $api.useQuery('get', '/v1/members');
  const warehouses = $api.useQuery('get', '/v1/warehouses');
  const [editing, setEditing] = useState<Member | null>(null);
  const failed = members.isError ? members.error : warehouses.isError ? warehouses.error : null;

  return (
    <Card className="@container">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <CardTitle>Üyeler</CardTitle>
        {members.data ? <CardDescription>{members.data.length} kişi</CardDescription> : null}
      </div>
      {failed ? <Alert>{errorMessage(failed)}</Alert> : null}
      {!failed && (members.isPending || warehouses.isPending) ? (
        <p aria-live="polite" className="text-text-muted">
          Üyeler yükleniyor…
        </p>
      ) : null}
      {members.data && warehouses.data ? (
        <Table aria-label="Üyeler">
          <TableHeader>
            <TableRow className="h-auto border-0">
              <TableHead>Kişi</TableHead>
              <TableHead className="hidden @xl:table-cell">Rol</TableHead>
              <TableHead className="hidden @xl:table-cell">İşlem yapabildiği depolar</TableHead>
              <TableHead>
                <span className="sr-only">Yetki</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.data.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                warehouses={warehouses.data}
                isSelf={member.userId === currentUserId}
                onEdit={() => setEditing(member)}
              />
            ))}
          </TableBody>
        </Table>
      ) : null}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
      >
        {editing && warehouses.data ? (
          <WarehouseAccessDialog key={editing.id} member={editing} warehouses={warehouses.data} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>
    </Card>
  );
}

function memberName(member: Member): string {
  return member.email ?? 'E-postası okunamayan üye';
}

function MemberRow({
  member,
  warehouses,
  isSelf,
  onEdit,
}: {
  member: Member;
  warehouses: Warehouse[];
  isSelf: boolean;
  onEdit: () => void;
}): JSX.Element {
  const name = memberName(member);
  const access = <WarehouseChips member={member} warehouses={warehouses} />;
  return (
    <TableRow>
      <TableCell>
        <span className="flex items-center gap-3">
          <span
            aria-hidden
            className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-label-md text-primary @xl:flex"
          >
            {member.email ? initialsOf(member.email.split('@')[0] ?? member.email) : '?'}
          </span>
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-body-md-medium break-all text-text">{name}</span>
              {isSelf ? <span className="text-label-md font-normal text-text-muted">(sen)</span> : null}
              {member.isActive ? null : <Badge variant="muted">Pasif</Badge>}
            </span>
            {/* Dar kartta Rol ve Depolar sütunları çizilmez; bilgi adın altına iner. */}
            <span className="flex flex-wrap items-center gap-1.5 @xl:hidden">
              <RoleBadge role={member.role} />
              {access}
            </span>
          </span>
        </span>
      </TableCell>
      <TableCell className="hidden @xl:table-cell">
        <RoleBadge role={member.role} />
      </TableCell>
      <TableCell className="hidden @xl:table-cell">
        <span className="flex flex-wrap gap-1.5">{access}</span>
      </TableCell>
      <TableCell className="w-0 text-right whitespace-nowrap">
        {member.role === 'ADMIN' ? (
          <span className="hidden text-label-md font-normal text-text-muted @xl:inline">Değiştirilemez</span>
        ) : (
          <Button variant="secondary" size="sm" onClick={onEdit} aria-label={`${name}: depoları düzenle`}>
            <WarehouseIcon aria-hidden className="@xl:hidden" />
            <span className="hidden @xl:inline">Depoları düzenle</span>
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

function WarehouseChips({ member, warehouses }: { member: Member; warehouses: Warehouse[] }): JSX.Element {
  if (member.role === 'ADMIN') {
    return <Chip>Tüm depolar</Chip>;
  }
  const granted = warehouses.filter((warehouse) => member.warehouseIds.includes(warehouse.id));
  if (granted.length === 0) {
    return <span className="text-body-md text-text-muted">Depo yetkisi yok; işlem yapamaz</span>;
  }
  return (
    <>
      {granted.map((warehouse) => (
        <Chip key={warehouse.id}>{warehouse.isActive ? warehouse.name : `${warehouse.name} (pasif)`}</Chip>
      ))}
    </>
  );
}

function Chip({ children }: { children: string }): JSX.Element {
  return <span className="rounded-full bg-divider px-2.5 py-0.5 text-body-md text-text">{children}</span>;
}

/**
 * Çalışanın depo yetkileri. Değişiklikler "Kaydet" ile, depo başına bir istekle gider: API yetkiyi tek tek verir ve
 * kaldırır. Yarıda hata olursa liste sunucudan yeniden okunur; hangi yetkinin yazıldığı ekranda doğru görünür.
 */
function WarehouseAccessDialog({
  member,
  warehouses,
  onDone,
}: {
  member: Member;
  warehouses: Warehouse[];
  onDone: () => void;
}): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const grant = $api.useMutation('put', '/v1/members/{memberId}/warehouses/{warehouseId}');
  const revoke = $api.useMutation('delete', '/v1/members/{memberId}/warehouses/{warehouseId}');
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => new Set(member.warehouseIds));
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(member.warehouseIds));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Pasif depo yeni yetkiye kapalı; yalnızca zaten verilmişse (kaldırılabilsin diye) görünür.
  const options = warehouses.filter((warehouse) => warehouse.isActive || member.warehouseIds.includes(warehouse.id));
  const changed = options.filter((warehouse) => selected.has(warehouse.id) !== saved.has(warehouse.id));

  function toggle(warehouseId: string, checked: boolean): void {
    const next = new Set(selected);
    if (checked) {
      next.add(warehouseId);
    } else {
      next.delete(warehouseId);
    }
    setSelected(next);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const written = new Set(saved);
    let failure: string | null = null;
    for (const { id: warehouseId } of changed) {
      const params = { path: { memberId: member.id, warehouseId } };
      try {
        if (selected.has(warehouseId)) {
          await grant.mutateAsync({ params });
          written.add(warehouseId);
        } else {
          await revoke.mutateAsync({ params });
          written.delete(warehouseId);
        }
      } catch (reason) {
        failure = errorMessage(reason);
        break;
      }
    }
    await queryClient.invalidateQueries({ queryKey: $api.queryOptions('get', '/v1/members').queryKey });
    setSaved(written);
    setSaving(false);
    if (failure) {
      setError(failure);
    } else {
      onDone();
    }
  }

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Depo yetkileri</DialogTitle>
        <DialogDescription className="break-all">{memberName(member)}</DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        <fieldset disabled={saving} className="flex flex-col">
          <legend className="mb-1 text-body-md text-text-muted">
            İşaretli depolarda stok işlemi yapar ve onaylar; ötekilerin stoğunu görmez.
          </legend>
          {options.length === 0 ? <p className="py-3 text-body-md text-text-muted">Bu şirkette henüz aktif depo yok.</p> : null}
          {options.map((warehouse) => (
            <label
              key={warehouse.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-divider py-1.5 last:border-0"
            >
              <Checkbox checked={selected.has(warehouse.id)} onChange={(event) => toggle(warehouse.id, event.target.checked)} />
              <span className="flex-1 text-body-md-medium text-text">{warehouse.name}</span>
              <span className="text-label-md font-normal text-text-muted">
                {warehouse.isActive ? WAREHOUSE_TYPE_LABELS[warehouse.type] : 'Pasif'}
              </span>
            </label>
          ))}
        </fieldset>
        {error ? <Alert>{error}</Alert> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Vazgeç</Button>
          </DialogClose>
          <Button type="submit" disabled={saving || changed.length === 0}>
            {saving ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
