import type { StockFilter } from '@ambarci/shared';
import type { JSX } from 'react';

import { SegmentedControl } from '@/components/ui/segmented-control';

/**
 * Stok durumu süzgeci (#143): Ürünler ve Stok durumu ekranlarında aynı. Sayılar ekrandaki arama ve diğer süzgeçlerle
 * birlikte hesaplanır, yani seçenek seçilince gelecek kayıt sayısıdır; null henüz okunmadı demektir.
 */
export function StockFilterControl({
  name,
  value,
  criticalCount,
  outCount,
  onChange,
}: {
  name: string;
  value: StockFilter;
  criticalCount: number | null;
  outCount: number | null;
  onChange: (value: StockFilter) => void;
}): JSX.Element {
  return (
    <SegmentedControl
      name={name}
      legend="Stok durumu"
      value={value}
      options={[
        { value: 'all', label: 'Tüm stok' },
        { value: 'critical', label: 'Kritik', count: criticalCount, critical: true },
        { value: 'out', label: 'Stokta yok', count: outCount },
      ]}
      onChange={onChange}
    />
  );
}
