import type { OperationType } from '@ambarci/shared';
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardList, PackageOpen, Trash2, Undo2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** İşlem türünün ikonu (gösterge paneli ve onay kuyruğu). İkon süstür; türün adı her zaman yanında yazılır. */
export const OPERATION_ICONS: Record<OperationType, LucideIcon> = {
  STOCK_IN: ArrowDownToLine,
  STOCK_OUT: ArrowUpFromLine,
  TRANSFER: ArrowLeftRight,
  COUNT: ClipboardList,
  WASTE: Trash2,
  OPENING: PackageOpen,
  REVERSAL: Undo2,
};
