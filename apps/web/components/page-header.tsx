import type { JSX, ReactNode } from 'react';

/** Sayfa başlığı (headline-lg, primary), isteğe bağlı durum rozeti, kısa açıklama ve sağda sayfanın ana işlemleri. */
export function PageHeader({
  title,
  badge,
  description,
  actions,
}: {
  title: string;
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}): JSX.Element {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        {badge ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-headline-lg text-primary">{title}</h1>
            {badge}
          </div>
        ) : (
          <h1 className="text-headline-lg text-primary">{title}</h1>
        )}
        {description ? <p className="text-body-lg text-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
