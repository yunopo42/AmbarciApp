import type { OperationType } from '@ambarci/shared';

import type { IconName } from '@/components/icon';

/** İşlem türünün ikonu; webdeki operation-icons.ts ile aynı lucide ikonları. İkon süs, türün adı yanında yazılı. */
export const OPERATION_ICONS: Record<OperationType, IconName> = {
  STOCK_IN: 'arrow-down-to-line',
  STOCK_OUT: 'arrow-up-from-line',
  TRANSFER: 'arrow-left-right',
  COUNT: 'clipboard-list',
  WASTE: 'trash-2',
  OPENING: 'package-open',
  REVERSAL: 'undo-2',
};
