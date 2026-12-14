import type { JSX, ReactNode } from 'react';

// docs/tasarim.md "Seçenek kartı": tek seçimli kart (davette rol, kurulumda şirket kur ya da katıl, depo türü). Kenarlık
// border-strong; seçiliyken primary-border kenarlık ve primary-soft zemin. Altta gerçek radyo düğmesi var: ok tuşlarıyla
// gezilir, ekran okuyucu grup adını ve seçimi okur. Seçimi yalnızca renk değil, radyo işareti de gösterir.

/** Aynı `name` ile yan yana ya da alt alta kullanılır; `OptionCardGroup` içinde durur. */
export function OptionCard<T extends string>({
  name,
  value,
  checked,
  title,
  description,
  onChange,
}: {
  name: string;
  value: T;
  checked: boolean;
  title: string;
  description?: string;
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-2.5 rounded-md border border-border-strong bg-card p-3 hover:bg-canvas has-checked:border-primary-border has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-primary-action has-disabled:cursor-not-allowed has-disabled:opacity-60">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary outline-none disabled:cursor-not-allowed"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body-md-medium text-text">{title}</span>
        {description ? <span className="text-body-md text-text-muted">{description}</span> : null}
      </span>
    </label>
  );
}

export function OptionCardGroup({
  legend,
  className,
  disabled = false,
  children,
}: {
  legend: string;
  /** Kartların dizilişi (ör. yan yana iki kolon). */
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}): JSX.Element {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-body-md-medium text-text">{legend}</legend>
      <div className={className ?? 'flex flex-col gap-2'}>{children}</div>
    </fieldset>
  );
}
