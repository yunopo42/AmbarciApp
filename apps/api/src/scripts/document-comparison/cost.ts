// Ölçümdeki çağrının maliyeti (#112). Uygulamada maliyet SQL'de NUMERIC ile hesaplanır (ai_runs, ADR-003); bu ölçüm
// veritabanına bağlanmadığı için aynı fiyat tablosuyla ve tam sayı (BigInt) aritmetiğiyle hesaplanır, kayan nokta yok.
import type { AiUsage } from '../../modules/ai/ai-provider.js';
import { pricesFor } from '../../modules/ai/pricing.js';

/** Fiyatlar milyon token başına dolar; token başına piko dolar (10⁻¹²) tam sayıdır: 0.125 $/M = 125.000 p$. */
const PICO_DIGITS = 6;

function picoPerToken(price: string): bigint {
  const [whole = '0', fraction = ''] = price.split('.');
  if (fraction.length > PICO_DIGITS) {
    throw new Error(`Fiyat çok hassas: ${price}`);
  }
  return BigInt(whole + fraction.padEnd(PICO_DIGITS, '0'));
}

/** Piko dolar. */
export function costOf(model: string, usage: AiUsage): bigint {
  const prices = pricesFor(model, usage);
  return (
    BigInt(usage.inputTokens) * picoPerToken(prices.input) +
    BigInt(usage.outputTokens) * picoPerToken(prices.output) +
    BigInt(usage.cacheCreationInputTokens) * picoPerToken(prices.cacheWrite) +
    BigInt(usage.cacheReadInputTokens) * picoPerToken(prices.cacheRead)
  );
}

/** Dolar, 6 ondalık (yukarı yuvarlanır): ai_runs.cost_usd ile aynı hassasiyet. */
export function formatUsd(pico: bigint): string {
  const micro = (pico + 999_999n) / 1_000_000n;
  return `${micro / 1_000_000n}.${String(micro % 1_000_000n).padStart(6, '0')}`;
}
