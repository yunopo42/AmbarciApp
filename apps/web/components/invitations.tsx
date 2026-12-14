'use client';

import type { Invitation, OrganizationRole } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Ticket } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { EmptyState } from '@/components/empty-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/input';
import { OptionCard, OptionCardGroup } from '@/components/ui/option-card';
import { errorMessage } from '@/lib/api-client';
import { formatDateTime, ROLE_LABELS } from '@/lib/labels';

// Davet kodları (#152): yeni kod penceresi ve hâlâ kullanılabilen kodların listesi. Kod tek kullanımlık ve sürelidir;
// kullanılınca ya da süresi dolunca listeden düşer. Yetki API'de denetlenir (yalnızca yönetici).

const ROLE_DESCRIPTIONS: Record<OrganizationRole, string> = {
  EMPLOYEE: 'Yetkili olduğu depolarda asistanla ve formlarla işlem yapar.',
  ADMIN: 'Bütün depolar, ürünler, ekip ve geri alma yetkisi.',
};

const VALID_DAYS = [1, 7, 14, 30];
const DEFAULT_DAYS = 7;

/** "K7Q4M2XP9R" → "K7Q4M-2XP9R": okuması ve söylemesi kolay olsun. API tireyi ve boşluğu yok sayar. */
function displayCode(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)}-${code.slice(half)}`;
}

export function InvitationsCard(): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/invitations');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Geçerli davet kodları</CardTitle>
        <CardDescription>
          Davet edilen kişi hesabını açar ve kodu &quot;Davet koduyla katıl&quot; ekranına girer. Depo yetkisini katıldıktan sonra
          verirsin.
        </CardDescription>
      </CardHeader>
      {query.isError ? <Alert>Davet kodları okunamadı. {errorMessage(query.error)}</Alert> : null}
      {query.isPending ? (
        <p aria-live="polite" className="text-text-muted">
          Davet kodları yükleniyor…
        </p>
      ) : null}
      {query.data?.length === 0 ? (
        <EmptyState icon={Ticket} title="Geçerli davet kodu yok" text="Kullanılan ve süresi dolan kodlar burada görünmez." />
      ) : null}
      {query.data && query.data.length > 0 ? (
        <ul className="flex flex-col">
          {query.data.map((invitation) => (
            <li
              key={invitation.code}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-divider py-3 first:pt-0 last:border-0 last:pb-0"
            >
              <strong className="text-body-lg-bold tracking-wider text-text tabular-nums">{displayCode(invitation.code)}</strong>
              <RoleBadge role={invitation.role} />
              <span className="min-w-48 flex-1 text-body-md text-text-muted">{formatDateTime(invitation.expiresAt)} tarihine kadar geçerli</span>
              <CopyCodeButton code={invitation.code} size="sm" />
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

export function RoleBadge({ role }: { role: OrganizationRole }): JSX.Element {
  return <Badge variant={role === 'ADMIN' ? 'info' : 'muted'}>{ROLE_LABELS[role]}</Badge>;
}

/** Kodu panoya kopyalar; pano kapalıysa (izin yok) kullanıcı kodu elle seçer. */
function CopyCodeButton({ code, size }: { code: string; size?: 'sm' | 'md' }): JSX.Element {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(displayCode(code));
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  return (
    <Button variant="secondary" size={size} onClick={() => void copy()} aria-label={`${displayCode(code)} kodunu kopyala`}>
      {state === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{state === 'copied' ? 'Kopyalandı' : state === 'failed' ? 'Kopyalanamadı' : 'Kopyala'}</span>
    </Button>
  );
}

/** İki adımlı pencere: rol ve süre, sonra üretilen kod. `onDone` pencereyi kapatır. */
export function InvitationDialog({ onDone }: { onDone: () => void }): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const create = $api.useMutation('post', '/v1/invitations');
  const [role, setRole] = useState<OrganizationRole>('EMPLOYEE');
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    try {
      setInvitation(await create.mutateAsync({ body: { role, expiresInDays: days } }));
      await queryClient.invalidateQueries({ queryKey: $api.queryOptions('get', '/v1/invitations').queryKey });
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  if (invitation) {
    return (
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Davet kodu hazır</DialogTitle>
          <DialogDescription>
            Kodu yalnızca davet ettiğin kişiye ilet. Hesabını açtıktan sonra &quot;Davet koduyla katıl&quot; ekranına girer.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-1 rounded-md border border-dashed border-border-strong bg-canvas px-4 py-5 text-center">
          <strong className="text-headline-md tracking-widest text-primary tabular-nums">{displayCode(invitation.code)}</strong>
          <span className="text-body-md text-text-muted">
            {ROLE_LABELS[invitation.role]} · {formatDateTime(invitation.expiresAt)} tarihine kadar, bir kez
          </span>
        </div>
        <DialogFooter>
          <CopyCodeButton code={invitation.code} />
          <Button onClick={onDone}>Tamam</Button>
        </DialogFooter>
      </DialogContent>
    );
  }

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Davet oluştur</DialogTitle>
        <DialogDescription>Kod tek kullanımlıktır ve seçtiğin sürenin sonunda geçersiz olur.</DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        <OptionCardGroup legend="Rol" disabled={create.isPending}>
          {(['EMPLOYEE', 'ADMIN'] as const).map((option) => (
            <OptionCard
              key={option}
              name="invitation-role"
              value={option}
              checked={role === option}
              title={ROLE_LABELS[option]}
              description={ROLE_DESCRIPTIONS[option]}
              onChange={setRole}
            />
          ))}
        </OptionCardGroup>
        <Field id="invitation-days" label="Geçerlilik">
          <NativeSelect
            id="invitation-days"
            value={days}
            disabled={create.isPending}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            {VALID_DAYS.map((option) => (
              <option key={option} value={option}>
                {option} gün
              </option>
            ))}
          </NativeSelect>
        </Field>
        {error ? <Alert>{error}</Alert> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Vazgeç</Button>
          </DialogClose>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Oluşturuluyor…' : 'Kod oluştur'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
