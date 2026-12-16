import type { JSX } from 'react';

import { Checkbox } from '@/components/ui/input';

/**
 * Ürün, depo ve cari formlarındaki "Aktif" kutusu. Kayıt silinmez, pasife alınır (mimari değişmez 7); pasif olmanın
 * sonucu kutunun altında yazar.
 */
export function ActiveCheckbox({
  checked,
  description,
  onChange,
}: {
  checked: boolean;
  description: string;
  onChange: (checked: boolean) => void;
}): JSX.Element {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 py-1 has-disabled:cursor-not-allowed">
      <Checkbox checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="flex flex-col gap-0.5">
        <span className="text-body-md-medium text-text">Aktif</span>
        <span className="text-label-md font-normal text-text-muted">{description}</span>
      </span>
    </label>
  );
}
