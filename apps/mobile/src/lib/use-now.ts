import { useEffect, useState } from 'react';

/** Şu anki zaman; "12 dk önce" gibi etiketler ekran açıkken de güncellensin diye verilen aralıkla yenilenir. */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
