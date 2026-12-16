'use client';

import { partyInputSchema, partyTypeSchema, recordStatusFilterSchema } from '@ambarci/shared';
import type { Party, PartyType, RecordStatusFilter } from '@ambarci/shared';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import type { PaginationState } from '@tanstack/react-table';
import { ContactRound, Pencil, Plus, SearchX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { FormEvent, JSX, ReactNode } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { OrganizationGate } from '@/components/organization-gate';
import { useOrganizations } from '@/components/organization-provider';
import { PageHeader } from '@/components/page-header';
import { ActiveCheckbox } from '@/components/ui/active-checkbox';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumns, dataTableFeatures } from '@/components/ui/data-table';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldDescriptionIds } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { OptionCard, OptionCardGroup } from '@/components/ui/option-card';
import { SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { SegmentedOption } from '@/components/ui/segmented-control';
import { errorMessage } from '@/lib/api-client';
import { apiErrorToForm, issuesToFieldErrors } from '@/lib/form-errors';
import type { FieldErrors } from '@/lib/form-errors';
import { PARTY_TYPE_LABELS, RECORD_STATUS_LABELS } from '@/lib/labels';
import { useDebouncedValue } from '@/lib/use-debounced-value';

const PAGE_SIZE = 25;
const PARTY_CONFLICT_FIELDS: Record<string, string> = { PARTY_TAX_ID_TAKEN: 'taxId' };

const column = createColumnHelper<typeof dataTableFeatures, Party>();

const partyColumns: DataTableColumns<Party> = column.columns([
  column.accessor('name', {
    header: 'Ad',
    cell: ({ row }) => (
      <span className="flex flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md-medium text-text">
          {row.original.name}
          {row.original.isActive ? null : <Badge variant="muted">Pasif</Badge>}
        </span>
        {/* Dar sayfa alanında Tür ve VKN sütunları çizilmez; bilgi adın altına iner. */}
        <span className="text-label-md font-normal text-text-muted tabular-nums @xl:hidden">
          {[PARTY_TYPE_LABELS[row.original.type], row.original.taxId].filter(Boolean).join(' · ')}
        </span>
      </span>
    ),
  }),
  column.accessor('type', {
    header: 'Tür',
    cell: (info) => <span className="text-text-muted">{PARTY_TYPE_LABELS[info.getValue()]}</span>,
    meta: { className: 'hidden @xl:table-cell' },
  }),
  column.accessor('taxId', {
    header: 'VKN / TCKN',
    cell: (info) => <span className="text-text-muted tabular-nums">{info.getValue() ?? '—'}</span>,
    meta: { className: 'hidden @xl:table-cell' },
  }),
]);

/** İşlemde hangi türün nerede seçildiği (operation-form.tsx). */
const TYPE_DESCRIPTIONS: Record<PartyType, string> = { SUPPLIER: 'Girişte seçilir', CUSTOMER: 'Çıkışta seçilir' };

/** Tür süzgeci: "all" seçiliyken API'ye `type` gönderilmez. */
type PartyTypeFilter = PartyType | 'all';

const TYPE_OPTIONS: SegmentedOption<PartyTypeFilter>[] = [
  { value: 'all', label: 'Tüm cariler' },
  ...partyTypeSchema.options.map((value) => ({ value, label: PARTY_TYPE_LABELS[value] })),
];
const STATUS_OPTIONS = recordStatusFilterSchema.options.map((value) => ({ value, label: RECORD_STATUS_LABELS[value] }));

type Editing = Party | 'new' | null;

/** Cariler (tedarikçi ve müşteri): arama, tür ve durum süzgeci, sayfalama sunucuda. Değiştirme yalnızca yöneticide. */
export function PartyList(): JSX.Element {
  const { active } = useOrganizations();
  const canEdit = active?.role === 'ADMIN';
  const [editing, setEditing] = useState<Editing>(null);
  // Ctrl K aramasındaki cari sonucu sayfayı ?search=<ad> ile açar. Adres değişince tablo o aramayla baştan kurulur.
  const initialSearch = useSearchParams().get('search') ?? '';

  return (
    <>
      <PageHeader
        title="Cariler"
        description="Tedarikçiler ve müşteriler. Giriş ve çıkış işlemlerinde karşı taraf olarak seçilir."
        actions={
          canEdit ? (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              Yeni cari
            </Button>
          ) : null
        }
      />
      <OrganizationGate>
        {() => (
          <>
            <PartyTable
              key={initialSearch}
              initialSearch={initialSearch}
              canEdit={canEdit}
              onEdit={setEditing}
              onCreate={() => setEditing('new')}
            />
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
                  <PartyFormDialog party={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
                ) : null}
              </Dialog>
            ) : null}
          </>
        )}
      </OrganizationGate>
    </>
  );
}

function PartyTable({
  initialSearch,
  canEdit,
  onEdit,
  onCreate,
}: {
  initialSearch: string;
  canEdit: boolean;
  onEdit: (party: Party) => void;
  onCreate: () => void;
}): JSX.Element {
  const { $api } = useApi();
  const [search, setSearch] = useState(initialSearch);
  const [type, setType] = useState<PartyTypeFilter>('all');
  const [status, setStatus] = useState<RecordStatusFilter>('active');
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  const debouncedSearch = useDebouncedValue(search.trim());

  const query = $api.useQuery(
    'get',
    '/v1/parties',
    {
      params: {
        query: {
          search: debouncedSearch || undefined,
          type: type === 'all' ? undefined : type,
          status,
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
        },
      },
    },
    { placeholderData: keepPreviousData },
  );

  const columns = useMemo<DataTableColumns<Party>>(
    () =>
      canEdit
        ? [
            ...partyColumns,
            column.display({
              id: 'actions',
              header: () => <span className="sr-only">İşlemler</span>,
              cell: ({ row }) => (
                <Button variant="ghost" size="sm" onClick={() => onEdit(row.original)} aria-label={`${row.original.name} carisini düzenle`}>
                  <Pencil aria-hidden />
                  <span className="hidden @xl:inline">Düzenle</span>
                </Button>
              ),
              meta: { className: 'w-0 text-right' },
            }),
          ]
        : partyColumns,
    [canEdit, onEdit],
  );

  function resetPage(): void {
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  let content: ReactNode;
  if (query.isError) {
    content = <Alert>{errorMessage(query.error)}</Alert>;
  } else if (query.isPending) {
    content = (
      <p aria-live="polite" className="text-text-muted">
        Cariler yükleniyor…
      </p>
    );
  } else if (query.data.total === 0 && !query.isPlaceholderData) {
    content = (
      <Card className="py-6">
        <PartyEmptyState search={debouncedSearch} type={type} status={status} onCreate={canEdit ? onCreate : null} />
      </Card>
    );
  } else {
    content = (
      <div className="@container">
        <DataTable
          label="Cariler"
          columns={columns}
          data={query.data.items}
          getRowId={(party) => party.id}
          emptyMessage="Bu sayfada cari yok."
          pagination={{ state: pagination, onChange: setPagination, rowCount: query.data.total }}
          isFetching={query.isPlaceholderData}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:max-w-md">
          <label htmlFor="party-search" className="sr-only">
            Cari ara
          </label>
          <SearchInput
            id="party-search"
            placeholder="Ad ya da vergi numarası"
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            name="party-type"
            legend="Cari türü"
            value={type}
            options={TYPE_OPTIONS}
            onChange={(next) => {
              setType(next);
              resetPage();
            }}
          />
          <SegmentedControl
            name="party-status"
            legend="Durum"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(next) => {
              setStatus(next);
              resetPage();
            }}
          />
        </div>
      </div>
      {content}
    </div>
  );
}

function PartyEmptyState({
  search,
  type,
  status,
  onCreate,
}: {
  search: string;
  type: PartyTypeFilter;
  status: RecordStatusFilter;
  /** Yöneticide "Yeni cari" penceresini açar; çalışanda null. */
  onCreate: (() => void) | null;
}): JSX.Element {
  const kind = type === 'all' ? 'cari' : PARTY_TYPE_LABELS[type].toLocaleLowerCase('tr-TR');
  if (search) {
    return <EmptyState icon={SearchX} title={`“${search}” için ${kind} yok`} text="Arama ada ve vergi numarasına bakar." />;
  }
  if (status === 'inactive') {
    return (
      <EmptyState icon={ContactRound} title={`Pasif ${kind} yok`} text="Pasife alınan cariler burada listelenir; geçmiş işlemlerdeki kaydı kalır." />
    );
  }
  return (
    <EmptyState
      icon={ContactRound}
      title={`Henüz ${kind} yok`}
      text={
        onCreate
          ? 'Cari seçmek isteğe bağlıdır; eklersen malın kimden geldiği, kime gittiği işlemde görünür.'
          : 'Carileri şirket yöneticisi ekler.'
      }
      action={
        onCreate ? (
          <Button size="sm" onClick={onCreate}>
            <Plus aria-hidden />
            Yeni cari ekle
          </Button>
        ) : undefined
      }
    />
  );
}

function PartyFormDialog({ party, onDone }: { party: Party | null; onDone: () => void }): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const create = $api.useMutation('post', '/v1/parties');
  const update = $api.useMutation('put', '/v1/parties/{partyId}');
  const [name, setName] = useState(party?.name ?? '');
  const [type, setType] = useState<PartyType>(party?.type ?? 'SUPPLIER');
  const [taxId, setTaxId] = useState(party?.taxId ?? '');
  const [isActive, setIsActive] = useState(party?.isActive ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    const parsed = partyInputSchema.safeParse({ name, type, taxId: taxId.trim() || null, isActive });
    if (!parsed.success) {
      setErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    try {
      if (party) {
        await update.mutateAsync({ params: { path: { partyId: party.id } }, body: parsed.data });
      } else {
        await create.mutateAsync({ body: parsed.data });
      }
      await queryClient.invalidateQueries({ queryKey: $api.queryOptions('get', '/v1/parties').queryKey });
      onDone();
    } catch (reason) {
      const result = apiErrorToForm(reason, PARTY_CONFLICT_FIELDS);
      setErrors(result.fieldErrors);
      setFormError(result.formError);
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{party ? 'Cariyi düzenle' : 'Yeni cari'}</DialogTitle>
        <DialogDescription>Stok girişinde ve çıkışında karşı taraf olarak seçilir.</DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
        {formError ? <Alert>{formError}</Alert> : null}
        <fieldset disabled={saving} className="flex flex-col gap-4">
          <Field id="party-name" label="Ad" error={errors.name}>
            <Input
              id="party-name"
              value={name}
              maxLength={200}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={fieldDescriptionIds('party-name', { error: errors.name })}
            />
          </Field>
          <OptionCardGroup legend="Türü" className="grid gap-2 sm:grid-cols-2">
            {partyTypeSchema.options.map((option) => (
              <OptionCard
                key={option}
                name="party-form-type"
                value={option}
                checked={type === option}
                title={PARTY_TYPE_LABELS[option]}
                description={TYPE_DESCRIPTIONS[option]}
                onChange={setType}
              />
            ))}
          </OptionCardGroup>
          <Field id="party-tax-id" label="VKN / TCKN (isteğe bağlı)" hint="VKN 10, TCKN 11 hane; şirket içinde benzersiz." error={errors.taxId}>
            <Input
              id="party-tax-id"
              value={taxId}
              inputMode="numeric"
              maxLength={11}
              autoComplete="off"
              className="tabular-nums"
              onChange={(event) => setTaxId(event.target.value)}
              aria-invalid={Boolean(errors.taxId)}
              aria-describedby={fieldDescriptionIds('party-tax-id', { hint: true, error: errors.taxId })}
            />
          </Field>
          {party ? (
            <ActiveCheckbox
              checked={isActive}
              description="Pasif cari yeni işlemlerde seçilemez; geçmiş işlemlerdeki kaydı kalır."
              onChange={setIsActive}
            />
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
