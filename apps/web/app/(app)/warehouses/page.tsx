import type { Metadata } from 'next';
import type { JSX } from 'react';

import { WarehouseList } from '@/components/warehouse-list';

export const metadata: Metadata = {
  title: 'Depolar ve araçlar · Ambarcı',
};

export default function WarehousesPage(): JSX.Element {
  return <WarehouseList />;
}
