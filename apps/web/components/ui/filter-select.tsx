import { ChevronDown } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

/**
 * Sıkı süzgeç (docs/tasarim.md): "Depo: Tümü" biçiminde, süzgecin adı seçimin yanında. Tarayıcının kendi açılır
 * listesidir; klavye ve ekran okuyucu kendiliğinden çalışır. `allLabel` null ise "Tümü" seçeneği yoktur (her zaman bir
 * depo seçili olan Stok durumu).
 */
export function FilterSelect({
  id,
  label,
  value,
  disabled = false,
  onChange,
  allLabel = 'Tümü',
  children,
}: {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  allLabel?: string | null;
  children: ReactNode;
}): JSX.Element {
  return (
    <label
      htmlFor={id}
      className="relative flex min-h-10 max-w-full cursor-pointer items-center rounded-md border border-border-strong bg-card pl-3 text-label-md text-text focus-within:outline-2 focus-within:outline-primary-action has-disabled:cursor-not-allowed has-disabled:opacity-50"
    >
      <span className="font-normal text-text-muted">{label}:</span>
      <select
        id={id}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-8 pl-1 text-label-md text-text focus:outline-none disabled:cursor-not-allowed"
      >
        {allLabel === null ? null : <option value="">{allLabel}</option>}
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 size-4 text-text-muted" />
    </label>
  );
}
