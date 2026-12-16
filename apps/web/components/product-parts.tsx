'use client';

import type { Product } from '@ambarci/shared';
import type { JSX } from 'react';

import { useApi } from '@/components/api-provider';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { errorMessage } from '@/lib/api-client';
import { formatDecimal } from '@/lib/format';
import { cn } from '@/lib/utils';

// Ürünün salt okunur parçaları: Ürünler'deki yan panel ve ürün sayfası aynı görünümü kullanır.

/** Ana birim ve ek birimler: ana birim karşılığı ve barkod. */
export function ProductUnitsTable({ product }: { product: Pick<Product, 'baseUnit' | 'barcode' | 'units'> }): JSX.Element {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-left text-body-md">
        <thead>
          <tr className="border-b border-border bg-canvas text-label-sm text-text-muted uppercase">
            <th scope="col" className="px-3 py-2">
              Birim
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Karşılığı
            </th>
            <th scope="col" className="px-3 py-2">
              Barkod
            </th>
          </tr>
        </thead>
        <tbody className="[&_tr:last-child]:border-0">
          <UnitRow unit={`${product.baseUnit} (ana birim)`} factor={`1 ${product.baseUnit}`} barcode={product.barcode} />
          {product.units.map((unit) => (
            <UnitRow
              key={unit.unit}
              unit={unit.unit}
              factor={`${formatDecimal(unit.factor)} ${product.baseUnit}`}
              barcode={unit.barcode}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UnitRow({ unit, factor, barcode }: { unit: string; factor: string; barcode: string | null }): JSX.Element {
  return (
    <tr className="border-b border-divider">
      <td className="px-3 py-2 text-body-md-medium">{unit}</td>
      <td className="px-3 py-2 text-right whitespace-nowrap text-text-muted tabular-nums">{factor}</td>
      <td className="px-3 py-2 text-text-muted tabular-nums">{barcode ?? '—'}</td>
    </tr>
  );
}

export function ProductAliases({ aliases }: { aliases: string[] }): JSX.Element {
  if (aliases.length === 0) {
    return (
      <p className="text-body-md text-text-muted">Alternatif ad tanımlı değil; asistan ürünü adı, SKU&apos;su ve barkoduyla bulur.</p>
    );
  }
  return (
    <>
      <p className="text-body-md text-text-muted">Sahada bu adlarla sorulduğunda asistan bu ürünü bulur.</p>
      <ul className="flex flex-wrap gap-1.5">
        {aliases.map((alias) => (
          <li key={alias} className="rounded-full bg-divider px-2.5 py-1 text-label-md font-normal text-text">
            {alias}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Depolara göre stok (GET /v1/products/{id}/stock); eşiğin altındaki depo "Kritik" rozetli. Yönetici bütün depoları,
 * çalışan yetkili olduklarını görür; toplam yalnızca görünen depoların toplamıdır (API'de).
 */
export function ProductStockList({ productId }: { productId: string }): JSX.Element {
  const { $api } = useApi();
  const query = $api.useQuery('get', '/v1/products/{productId}/stock', { params: { path: { productId } } });

  if (query.isError) {
    return <Alert>{errorMessage(query.error)}</Alert>;
  }
  if (query.isPending) {
    return (
      <p aria-live="polite" className="text-body-md text-text-muted">
        Stok yükleniyor…
      </p>
    );
  }
  const { warehouses, total, baseUnit } = query.data;
  if (warehouses.length === 0) {
    return <p className="text-body-md text-text-muted">Görebildiğin bir depo yok.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-divider rounded-md border border-border">
      {warehouses.map((row) => (
        <li key={row.warehouse.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
          <span className="min-w-0 text-body-md text-text-muted">
            {row.warehouse.name}
            {row.warehouse.isActive ? '' : ' (pasif)'}
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            {row.belowMinimum ? <Badge variant="critical">Kritik</Badge> : null}
            <span className={cn('text-body-md-medium tabular-nums', row.belowMinimum ? 'text-critical' : 'text-text')}>
              {formatDecimal(row.quantity)} {baseUnit}
            </span>
          </span>
        </li>
      ))}
      <li className="flex items-center justify-between gap-3 bg-canvas px-3 py-2.5">
        <span className="text-body-md-medium text-text">Toplam</span>
        <span className="text-body-md-medium text-text tabular-nums">
          {formatDecimal(total)} {baseUnit}
        </span>
      </li>
    </ul>
  );
}
