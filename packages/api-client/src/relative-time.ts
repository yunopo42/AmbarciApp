// Listelerdeki kısa zaman etiketi ("12 dk önce"): onay kuyruğu ve (ileride) mobildeki işlemler listesi. Bir günden eski
// kayıtta null döner; ekran o zaman tarihin kendisini yazar. Cihazın saati ileride kalmışsa gelecek an "Az önce" sayılır.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `value`: ISO tarih. Bir dakikadan yeni "Az önce", bir saatten yeni "N dk önce", bir günden yeni "N sa önce". */
export function relativeTimeLabel(value: string, now: Date): string | null {
  const elapsed = now.getTime() - new Date(value).getTime();
  if (Number.isNaN(elapsed)) {
    return null;
  }
  if (elapsed < MINUTE) {
    return 'Az önce';
  }
  if (elapsed < HOUR) {
    return `${Math.floor(elapsed / MINUTE)} dk önce`;
  }
  if (elapsed < DAY) {
    return `${Math.floor(elapsed / HOUR)} sa önce`;
  }
  return null;
}
