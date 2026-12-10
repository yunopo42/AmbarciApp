import type { JSX } from 'react';
import { Image } from 'react-native';
import type { ColorValue } from 'react-native';

import messageSquare from '../../assets/icons/message-square.png';
import packageIcon from '../../assets/icons/package.png';
import user from '../../assets/icons/user.png';

// Webdeki lucide ikonlarının PNG hâli (scripts/generate-icons.mjs). Dosyalar siyah çizgili ve saydam zeminli; renk
// `tintColor` ile verilir. İkonlar süs: anlamı yanındaki yazı taşır, ekran okuyucu ikonu atlar.
const SOURCES = {
  'message-square': messageSquare,
  package: packageIcon,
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
