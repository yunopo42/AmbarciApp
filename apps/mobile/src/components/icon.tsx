import type { JSX } from 'react';
import { Image } from 'react-native';
import type { ColorValue } from 'react-native';

import arrowDownToLine from '../../assets/icons/arrow-down-to-line.png';
import arrowLeftRight from '../../assets/icons/arrow-left-right.png';
import arrowUpFromLine from '../../assets/icons/arrow-up-from-line.png';
import arrowUp from '../../assets/icons/arrow-up.png';
import building2 from '../../assets/icons/building-2.png';
import camera from '../../assets/icons/camera.png';
import check from '../../assets/icons/check.png';
import chevronDown from '../../assets/icons/chevron-down.png';
import chevronRight from '../../assets/icons/chevron-right.png';
import circleAlert from '../../assets/icons/circle-alert.png';
import circleCheck from '../../assets/icons/circle-check.png';
import clipboardList from '../../assets/icons/clipboard-list.png';
import clock from '../../assets/icons/clock.png';
import flashlightOff from '../../assets/icons/flashlight-off.png';
import flashlight from '../../assets/icons/flashlight.png';
import history from '../../assets/icons/history.png';
import messageSquarePlus from '../../assets/icons/message-square-plus.png';
import messageSquare from '../../assets/icons/message-square.png';
import mic from '../../assets/icons/mic.png';
import packageOpen from '../../assets/icons/package-open.png';
import packageIcon from '../../assets/icons/package.png';
import pencil from '../../assets/icons/pencil.png';
import scanBarcode from '../../assets/icons/scan-barcode.png';
import search from '../../assets/icons/search.png';
import square from '../../assets/icons/square.png';
import trash2 from '../../assets/icons/trash-2.png';
import undo2 from '../../assets/icons/undo-2.png';
import user from '../../assets/icons/user.png';

// Webdeki lucide ikonlarının PNG hâli (scripts/generate-icons.mjs). Dosyalar siyah çizgili ve saydam zeminli; renk
// `tintColor` ile verilir. İkonlar süs: anlamı yanındaki yazı ya da düğmenin erişilebilirlik adı taşır, ekran okuyucu
// ikonu atlar.
const SOURCES = {
  'arrow-down-to-line': arrowDownToLine,
  'arrow-left-right': arrowLeftRight,
  'arrow-up': arrowUp,
  'arrow-up-from-line': arrowUpFromLine,
  'building-2': building2,
  camera,
  check,
  'chevron-down': chevronDown,
  'chevron-right': chevronRight,
  'circle-alert': circleAlert,
  'circle-check': circleCheck,
  'clipboard-list': clipboardList,
  clock,
  flashlight,
  'flashlight-off': flashlightOff,
  history,
  'message-square': messageSquare,
  'message-square-plus': messageSquarePlus,
  mic,
  package: packageIcon,
  'package-open': packageOpen,
  pencil,
  'scan-barcode': scanBarcode,
  search,
  square,
  'trash-2': trash2,
  'undo-2': undo2,
  user,
} as const;

export type IconName = keyof typeof SOURCES;

export function Icon({ name, color, size = 22 }: { name: IconName; color: ColorValue; size?: number }): JSX.Element {
  return (
    <Image
      source={SOURCES[name]}
      style={{ width: size, height: size, tintColor: color }}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
