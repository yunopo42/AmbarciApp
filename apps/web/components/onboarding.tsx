'use client';

import { acceptInvitationSchema, createOrganizationSchema, warehouseInputSchema, warehouseTypeSchema } from '@ambarci/shared';
import type { OrganizationMembership, WarehouseType } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { OrganizationApiProvider, useApi } from '@/components/api-provider';
import { AuthCard, SetupSteps } from '@/components/auth-shell';
import { rememberOrganization } from '@/components/organization-provider';
import { SignOutButton } from '@/components/sign-out-button';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, fieldDescriptionIds } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { OptionCard, OptionCardGroup } from '@/components/ui/option-card';
import { errorMessage } from '@/lib/api-client';
import { apiErrorToForm, issuesToFieldErrors } from '@/lib/form-errors';
import type { FieldErrors } from '@/lib/form-errors';
import { ROLE_LABELS, WAREHOUSE_TYPE_LABELS } from '@/lib/labels';

// Şirket kurulumu (yenileme maketi, #152): şirket kur ya da davet koduyla katıl, ardından ilk depo. Şirket kurulduğu
// anda kayıtlıdır; kullanıcı depo adımında sayfayı kapatırsa hiçbir şey kaybolmaz, depoyu panelden ekler.

type Mode = 'create' | 'join';
type Result = { mode: Mode; organization: OrganizationMembership };

export function Onboarding({ email }: { email: string | null }): JSX.Element {
  const router = useRouter();
  const [result, setResult] = useState<Result | null>(null);
  const finish = (): void => router.replace('/');

  return (
    <>
      <SetupSteps current={result ? 4 : 3} />
      {result === null ? <CompanyStep onDone={setResult} /> : null}
      {result?.mode === 'create' ? (
        // Depo, yeni kurulan şirket adına eklenir (X-Organization-Id).
        <OrganizationApiProvider key={result.organization.id} organizationId={result.organization.id}>
          <FirstWarehouseStep organizationName={result.organization.name} onDone={finish} />
        </OrganizationApiProvider>
      ) : null}
      {result?.mode === 'join' ? <JoinedStep organization={result.organization} onDone={finish} /> : null}
      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 text-body-md break-all text-text-muted">{email}</span>
        <SignOutButton />
      </div>
    </>
  );
}

function CompanyStep({ onDone }: { onDone: (result: Result) => void }): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const organizations = $api.useQuery('get', '/v1/organizations');
  const create = $api.useMutation('post', '/v1/organizations');
  const accept = $api.useMutation('post', '/v1/invitations/accept');
  const [mode, setMode] = useState<Mode>('create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = create.isPending || accept.isPending;
  const hasOrganization = (organizations.data?.length ?? 0) > 0;

  function changeMode(next: Mode): void {
    setMode(next);
    setFieldError(null);
    setError(null);
  }

  /** Şirketi kurar ya da davetle katılır; girdi geçersizse null. */
  async function submit(): Promise<OrganizationMembership | null> {
    if (mode === 'create') {
      const parsed = createOrganizationSchema.safeParse({ name });
      if (!parsed.success) {
        setFieldError('Şirket adı 2 ile 100 karakter arasında olmalı.');
        return null;
      }
      return create.mutateAsync({ body: parsed.data });
    }
    const parsed = acceptInvitationSchema.safeParse({ code });
    if (!parsed.success) {
      setFieldError('Davet kodu 10 karakterdir; yöneticinden aldığın kodu eksiksiz yaz.');
      return null;
    }
    return accept.mutateAsync({ body: parsed.data });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFieldError(null);
    setError(null);
    try {
      const organization = await submit();
      if (!organization) {
        return;
      }
      // Panel açılınca bu şirket aktif olsun: seçim hatırlanır ve önbellekteki şirket listesine hemen eklenir.
      rememberOrganization(organization.id);
      const { queryKey } = $api.queryOptions('get', '/v1/organizations');
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<OrganizationMembership[]>(queryKey, (old) =>
        old ? [...old.filter((item) => item.id !== organization.id), organization] : undefined,
      );
      void queryClient.invalidateQueries({ queryKey });
      onDone({ mode, organization });
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  return (
    <AuthCard title="Şirketin" description="Yeni bir şirket kur ya da yöneticinden aldığın kodla katıl.">
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
        <OptionCardGroup legend="Nasıl başlamak istersin?" className="grid gap-2 sm:grid-cols-2" disabled={pending}>
          <OptionCard
            name="company-mode"
            value="create"
            checked={mode === 'create'}
            title="Yeni şirket kur"
            description="Yönetici sen olursun"
            onChange={changeMode}
          />
          <OptionCard
            name="company-mode"
            value="join"
            checked={mode === 'join'}
            title="Davet koduyla katıl"
            description="Kodu yöneticin verir"
            onChange={changeMode}
          />
        </OptionCardGroup>
        {mode === 'create' ? (
          <Field id="organization-name" label="Şirket adı" error={fieldError}>
            <Input
              id="organization-name"
              value={name}
              maxLength={100}
              autoComplete="organization"
              disabled={pending}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldDescriptionIds('organization-name', { error: fieldError })}
            />
          </Field>
        ) : (
          <Field id="invitation-code" label="Davet kodu" hint="Büyük/küçük harf ve tire fark etmez." error={fieldError}>
            <Input
              id="invitation-code"
              value={code}
              maxLength={32}
              autoComplete="off"
              disabled={pending}
              onChange={(event) => setCode(event.target.value)}
              className="tracking-widest uppercase tabular-nums"
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldDescriptionIds('invitation-code', { hint: true, error: fieldError })}
            />
          </Field>
        )}
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" disabled={pending}>
          {mode === 'create' ? (pending ? 'Kuruluyor…' : 'Şirketi kur') : pending ? 'Katılınıyor…' : 'Katıl'}
        </Button>
      </form>
      {hasOrganization ? (
        <Link href="/" className="self-start text-body-md-medium text-primary-action underline">
          Vazgeç, panele dön
        </Link>
      ) : null}
    </AuthCard>
  );
}

const WAREHOUSE_CONFLICT_FIELDS: Record<string, string> = { WAREHOUSE_NAME_TAKEN: 'name' };

function FirstWarehouseStep({ organizationName, onDone }: { organizationName: string; onDone: () => void }): JSX.Element {
  const { $api } = useApi();
  const create = $api.useMutation('post', '/v1/warehouses');
  const [name, setName] = useState('Ana depo');
  const [type, setType] = useState<WarehouseType>('WAREHOUSE');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    const parsed = warehouseInputSchema.safeParse({ name, type });
    if (!parsed.success) {
      setErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    try {
      await create.mutateAsync({ body: parsed.data });
      onDone();
    } catch (reason) {
      const result = apiErrorToForm(reason, WAREHOUSE_CONFLICT_FIELDS);
      setErrors(result.fieldErrors);
      setFormError(result.formError);
    }
  }

  return (
    <AuthCard
      title="İlk deponu ekle"
      description={`${organizationName} kuruldu. Stok depo bazında tutulur; servis aracını da depo olarak ekleyebilirsin.`}
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-4">
        <Field id="first-warehouse-name" label="Depo adı" error={errors.name}>
          <Input
            id="first-warehouse-name"
            value={name}
            maxLength={100}
            disabled={create.isPending}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={fieldDescriptionIds('first-warehouse-name', { error: errors.name })}
          />
        </Field>
        <OptionCardGroup legend="Türü" className="grid gap-2 sm:grid-cols-3" disabled={create.isPending}>
          {warehouseTypeSchema.options.map((option) => (
            <OptionCard
              key={option}
              name="first-warehouse-type"
              value={option}
              checked={type === option}
              title={WAREHOUSE_TYPE_LABELS[option]}
              onChange={setType}
            />
          ))}
        </OptionCardGroup>
        {formError ? <Alert>{formError}</Alert> : null}
        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Ekleniyor…' : 'Bitir, panele geç'}
          </Button>
          <Button variant="ghost" size="sm" disabled={create.isPending} onClick={onDone}>
            Depoyu sonra ekle
          </Button>
        </div>
      </form>
      <p className="text-body-md text-text-muted">Ürünlerini sonra dosyadan toplu aktarabilirsin.</p>
    </AuthCard>
  );
}

function JoinedStep({ organization, onDone }: { organization: OrganizationMembership; onDone: () => void }): JSX.Element {
  return (
    <AuthCard
      title="Şirkete katıldın"
      description={
        <>
          <strong className="font-medium text-text">{organization.name}</strong> · Rolün: {ROLE_LABELS[organization.role]}
        </>
      }
    >
      <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-applied-soft text-applied">
        <CircleCheck className="size-6" />
      </span>
      <p className="text-body-md text-text-muted">
        {organization.role === 'ADMIN'
          ? 'Bütün depolarda yetkilisin; ürünleri, depoları ve ekibi yönetebilirsin.'
          : 'Yöneticin sana depo yetkisi verince o depolarda işlem yapabilirsin.'}
      </p>
      <Button onClick={onDone}>Panele geç</Button>
    </AuthCard>
  );
}
