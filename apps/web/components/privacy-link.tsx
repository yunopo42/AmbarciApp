import Link from 'next/link';
import type { JSX } from 'react';

import { PRIVACY_PATH } from '@/lib/privacy';

/** Gizlilik ve KVKK metnine bağlantı: giriş, kayıt ve sol menü (#107). */
export function PrivacyLink(): JSX.Element {
  return (
    <Link href={PRIVACY_PATH} className="self-start text-label-md font-normal text-text-muted underline">
      Gizlilik ve KVKK
    </Link>
  );
}
