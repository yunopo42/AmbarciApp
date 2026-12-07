import { formatDecimal } from '@ambarci/shared';

// Ondalık biçimlendirme web ve mobilde ortak: packages/shared/src/decimal-format.ts.
export { decimalToInput, formatDecimal, inputToDecimal } from '@ambarci/shared';

/**
 * Tutar: en az iki ondalık hane ("72.00" → "72,00", "412380.5" → "412.380,50", "0.4335" → "0,4335"). Yuvarlama
 * yapılmaz; API'nin verdiği haneler korunur, eksikse sıfırla tamamlanır.
 */
export function formatMoney(value: string): string {
  const [whole, fraction = ''] = formatDecimal(value).split(',');
  return `${whole},${fraction.padEnd(2, '0')}`;
}
