// Gösterge panelindeki doluluk çubukları (kritik stok: kalan / eşik; asistan: harcanan / günlük sınır) için oran.
// API'den gelen miktar ve tutarlar metindir ve JS number'a çevrilmez (ADR-003). Oran, iki değer aynı ondalık haneye
// getirilip tam sayıya (BigInt) çevrilerek hesaplanır; float yok. Sonuç yalnızca çubuğun genişliğidir, hiçbir yere
// yazılmaz.

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;
const ZERO = /^-?0+(?:\.0+)?$/;

function toScaledInteger(value: string, scale: number): bigint | null {
  const match = DECIMAL.exec(value);
  if (!match) {
    return null;
  }
  const digits = `${match[2] ?? '0'}${(match[3] ?? '').padEnd(scale, '0')}`;
  const integer = BigInt(digits);
  return match[1] ? -integer : integer;
}

function fractionLength(value: string): number {
  return DECIMAL.exec(value)?.[3]?.length ?? 0;
}

/**
 * `part`, `whole`'un yüzde kaçı: aşağı yuvarlanmış tam sayı, 0–100 aralığına kırpılmış. "18.000" / "40.000" → 45,
 * "0.4335" / "1.00" → 43. Bölen sıfır ya da eksiyse veya değerlerden biri ondalık metin değilse null.
 */
export function decimalPercent(part: string, whole: string): number | null {
  const scale = Math.max(fractionLength(part), fractionLength(whole));
  const numerator = toScaledInteger(part, scale);
  const denominator = toScaledInteger(whole, scale);
  if (numerator === null || denominator === null || denominator <= 0n) {
    return null;
  }
  const percent = (numerator * 100n) / denominator;
  if (percent < 0n) {
    return 0;
  }
  return percent > 100n ? 100 : Number(percent);
}

/** Değer sıfır mı: "0", "0.000", "-0.0". Stok kısıtı eksiye izin vermediği için "stokta yok" demektir. */
export function isZeroDecimal(value: string): boolean {
  return ZERO.test(value);
}
