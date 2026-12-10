import type { JSX } from 'react';

// docs/tasarim.md "Bölümlü seçim": 2–4 seçenek (Aktif / Pasif / Tümü). 40 px yükseklikte divider zeminli kutu; seçili
// seçenek card zemin, gölge seviye 1, label-md. Altta gerçek radyo düğmeleri var: ok tuşlarıyla seçenekler arasında
// gezilir, ekran okuyucu "Durum, 3 seçenekten 1'i" diye okur.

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
  options: { value: T; label: string }[];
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
          <span className="flex min-h-9 items-center rounded-sm px-3 text-label-md text-text-muted transition-colors peer-checked:bg-card peer-checked:text-text peer-checked:shadow-1 peer-focus-visible:outline-2 peer-focus-visible:outline-primary-action peer-disabled:opacity-50">
            {option.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
