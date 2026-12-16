'use client';

import { warehouseInputSchema, warehouseTypeSchema } from '@ambarci/shared';
import type { Warehouse, WarehouseType } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { Boxes, Pencil, Plus, Store, Truck, Warehouse as WarehouseIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { OrganizationGate } from '@/components/organization-gate';
import { useOrganizations } from '@/components/organization-provider';
import { PageHeader } from '@/components/page-header';
import { ActiveCheckbox } from '@/components/ui/active-checkbox';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldDescriptionIds } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { OptionCard, OptionCardGroup } from '@/components/ui/option-card';
import { useWarehouses } from '@/components/use-warehouses';
import { apiErrorToForm, issuesToFieldErrors } from '@/lib/form-errors';
import type { FieldErrors } from '@/lib/form-errors';
import { WAREHOUSE_TYPE_LABELS } from '@/lib/labels';

const WAREHOUSE_CONFLICT_FIELDS: Record<string, string> = { WAREHOUSE_NAME_TAKEN: 'name' };

/** Depo türünün ikonu süstür; türün adı her zaman yanında yazılır. */
const WAREHOUSE_ICONS: Record<WarehouseType, LucideIcon> = { WAREHOUSE: WarehouseIcon, BRANCH: Store, VEHICLE: Truck };

const column = createColumnHelper<typeof dataTableFeatures, Warehouse>();

const warehouseColumns: DataTableColumns<Warehouse> = column.columns([
  column.accessor('name', {
    header: 'Ad',
    cell: ({ row }) => {
      const { name, type, isActive } = row.original;
      const Icon = WAREHOUSE_ICONS[type];
      return (
        <span className="flex items-center gap-3">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
            <Icon className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md-medium text-text">
              {name}
              {isActive ? null : <Badge variant="muted">Pasif</Badge>}
            </span>
            <span className="text-label-md font-normal text-text-muted @xl:hidden">{WAREHOUSE_TYPE_LABELS[type]}</span>
          </span>
        </span>
      );
    },
  }),
  column.accessor('type', {
    header: 'Tür',
    cell: (info) => <span className="text-text-muted">{WAREHOUSE_TYPE_LABELS[info.getValue()]}</span>,
    meta: { className: 'hidden @xl:table-cell' },
  }),
]);

/** "Yeni depo" ya da düzenlenen depo; null iken pencere kapalı. */
type Editing = Warehouse | 'new' | null;

/**
 * Depolar, şubeler ve araç depoları. Liste kısa olduğu için sayfalamasız; pasif depolar da rozetle görünür.
 * Ekleme ve düzenleme yalnızca yöneticiye görünür; çalışan hangi depoda yetkili olduğunu satırda görür.
 */
export function WarehouseList(): JSX.Element {
  const { active } = useOrganizations();
  const canEdit = active?.role === 'ADMIN';
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <>
      <PageHeader
        title="Depolar ve araçlar"
        description="Depo, şube ve araç depoları. Asistan depoyu adıyla bulur."
        actions={
          canEdit ? (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              Yeni depo
            </Button>
          ) : null
        }
      />
      <OrganizationGate>
        {() => (
          <>
            <WarehouseTable canEdit={canEdit} onEdit={setEditing} onCreate={() => setEditing('new')} />
            {canEdit ? (
              <Dialog
                open={editing !== null}
                onOpenChange={(open) => {
                  if (!open) {
                    setEditing(null);
                  }
                }}
              >
                {editing !== null ? (
                  <WarehouseFormDialog warehouse={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
                ) : null}
              </Dialog>
            ) : null}
          </>
        )}
      </OrganizationGate>
    </>
  );
}

function WarehouseTable({
  canEdit,
  onEdit,
  onCreate,
}: {
  canEdit: boolean;
  onEdit: (warehouse: Warehouse) => void;
  onCreate: () => void;
}): JSX.Element {
  const { all, permitted, isPending, error } = useWarehouses();

  // Düzenle düğmesi pencereyi açan fonksiyona bağlı; kolonlar yalnızca o ya da yetki değişince yeniden kurulur.
  const columns = useMemo<DataTableColumns<Warehouse>>(
    () => [
      ...warehouseColumns,
      column.display({
        id: 'actions',
        header: () => <span className="sr-only">İşlemler</span>,
        cell: ({ row: { original: warehouse } }) => (
          <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
            {permitted.includes(warehouse) ? (
              <Link
                href={`/stock?warehouse=${warehouse.id}`}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                aria-label={`${warehouse.name}: stoğu gör`}
              >
                <Boxes aria-hidden />
                <span className="hidden @xl:inline">Stoğu gör</span>
              </Link>
            ) : (
              <span className="text-label-md font-normal text-text-muted">Yetkin yok</span>
            )}
            {canEdit ? (
              <Button variant="ghost" size="sm" onClick={() => onEdit(warehouse)} aria-label={`${warehouse.name} deposunu düzenle`}>
                <Pencil aria-hidden />
                <span className="hidden @xl:inline">Düzenle</span>
              </Button>
            ) : null}
          </span>
        ),
        meta: { className: 'w-0 text-right' },
      }),
    ],
    [canEdit, onEdit, permitted],
  );

  if (isPending) {
    return (
      <p aria-live="polite" className="text-text-muted">
        Depolar yükleniyor…
      </p>
    );
  }
  if (error) {
    return <Alert>{error}</Alert>;
  }
  if (all.length === 0) {
    return (
      <Card className="py-6">
        <EmptyState
          icon={WarehouseIcon}
          title="Henüz depo yok"
          text={canEdit ? 'Stok depoda tutulur; işlem açmak için en az bir depo gerekir.' : 'Depoları şirket yöneticisi ekler.'}
          action={
            canEdit ? (
              <Button size="sm" onClick={onCreate}>
                <Plus aria-hidden />
                İlk depoyu ekle
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }
  return (
    <div className="@container">
      <DataTable label="Depolar" columns={columns} data={all} getRowId={(warehouse) => warehouse.id} emptyMessage="Henüz depo yok." />
    </div>
  );
}

function WarehouseFormDialog({ warehouse, onDone }: { warehouse: Warehouse | null; onDone: () => void }): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const create = $api.useMutation('post', '/v1/warehouses');
  const update = $api.useMutation('put', '/v1/warehouses/{warehouseId}');
  const [name, setName] = useState(warehouse?.name ?? '');
  const [type, setType] = useState<WarehouseType>(warehouse?.type ?? 'WAREHOUSE');
  const [isActive, setIsActive] = useState(warehouse?.isActive ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    const parsed = warehouseInputSchema.safeParse({ name, type, isActive });
    if (!parsed.success) {
      setErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    try {
      if (warehouse) {
        await update.mutateAsync({ params: { path: { warehouseId: warehouse.id } }, body: parsed.data });
      } else {
        await create.mutateAsync({ body: parsed.data });
      }
      // Depo listesini kullanan her ekran (depolar, üyelerin depo yetkileri) sunucudan yeniden okur.
      await queryClient.invalidateQueries({ queryKey: $api.queryOptions('get', '/v1/warehouses').queryKey });
      onDone();
    } catch (reason) {
      const result = apiErrorToForm(reason, WAREHOUSE_CONFLICT_FIELDS);
      setErrors(result.fieldErrors);
      setFormError(result.formError);
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{warehouse ? 'Depoyu düzenle' : 'Yeni depo'}</DialogTitle>
        <DialogDescription>Asistan depoyu bu adla bulur; ad şirket içinde tekrar edemez.</DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
        {formError ? <Alert>{formError}</Alert> : null}
        <fieldset disabled={saving} className="flex flex-col gap-4">
          <Field id="warehouse-name" label="Ad" error={errors.name}>
            <Input
              id="warehouse-name"
              value={name}
              maxLength={100}
              placeholder="Merkez Depo"
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={fieldDescriptionIds('warehouse-name', { error: errors.name })}
            />
          </Field>
          <OptionCardGroup legend="Türü" className="grid gap-2 sm:grid-cols-3">
            {warehouseTypeSchema.options.map((option) => (
              <OptionCard
                key={option}
                name="warehouse-type"
                value={option}
                checked={type === option}
                title={WAREHOUSE_TYPE_LABELS[option]}
                onChange={setType}
              />
            ))}
          </OptionCardGroup>
          {warehouse ? (
            <ActiveCheckbox checked={isActive} description="Pasif depo yeni işlemlerde seçilemez; kaydı silinmez." onChange={setIsActive} />
          ) : null}
        </fieldset>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Vazgeç</Button>
          </DialogClose>
          <Button type="submit" disabled={saving}>
            {saving ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
