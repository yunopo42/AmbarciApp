import type { JSX } from 'react';

import { cn } from '@/lib/utils';

// docs/tasarim.md "Bölümlü seçim": 2–4 seçenek (Aktif / Pasif / Tümü). 40 px yükseklikte divider zeminli kutu; seçili
// seçenek card zemin, gölge seviye 1, label-md. Altta gerçek radyo düğmeleri var: ok tuşlarıyla seçenekler arasında
// gezilir, ekran okuyucu "Durum, 3 seçenekten 1'i" diye okur. Seçeneğin yanında o seçenekteki kayıt sayısı gösterilebilir.

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Seçenekteki kayıt sayısı; null henüz okunmadı. Verilmezse sayı gösterilmez. */
  count?: number | null;
  /** Sayı sıfırdan büyükse kritik renkte yazılır; anlamı yine etiket taşır. */
  critical?: boolean;
}

export function SegmentedControl<T extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  disabled = false,
}: {
  /** Radyo grubunun adı; sayfada tekil olmalı. */
  name: string;
  /** Ekran okuyucuya okunan grup adı (görünmez). */
  legend: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}): JSX.Element {
  return (
    <fieldset className="flex min-h-10 items-center gap-0.5 rounded-md bg-divider p-0.5" disabled={disabled}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="cursor-pointer has-disabled:cursor-not-allowed">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer sr-only"
          />
          <span className="flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-sm px-3 text-label-md text-text-muted transition-colors peer-checked:bg-card peer-checked:text-text peer-checked:shadow-1 peer-focus-visible:outline-2 peer-focus-visible:outline-primary-action peer-disabled:opacity-50">
            {option.label}
            {option.count === undefined || option.count === null ? null : (
              <span
                className={cn(
                  'tabular-nums',
                  option.critical && option.count > 0
                    ? 'rounded-full bg-critical-soft px-1.5 text-label-sm text-critical'
                    : 'font-normal text-text-muted',
                )}
              >
                {option.count}
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
