// Shared EUR and percentage contract. Every monetary input in Atlas is parsed here so that
// previews, saves, imports and validations agree on precision, separators and limits.

/** Largest amount accepted anywhere in the demo: 9,999,999.99 EUR, kept within safe integers. */
export const MAX_EUR_CENTS = 999_999_999;

const plain = /^(\d{1,7})(?:[.,](\d{1,2}))?$/;
// Inputs that a person could reasonably have meant in two ways (3.500 = 3500 or 3.5).
const grouped = /^\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/;
const longFraction = /^\d+[.,]\d{3,}$/;

/**
 * Parse a non-negative EUR amount into integer cents.
 * Accepts one decimal separator (dot or comma) and up to two decimals; rejects thousands
 * separators instead of guessing which convention was used.
 */
export function parseEurCents(input: string, options: {positive?: boolean} = {}): number {
  const s = input.trim();
  const m = plain.exec(s);
  if (!m) {
    if (grouped.test(s) || longFraction.test(s))
      throw Error(
        `Ambiguous EUR amount "${s}": write it without thousands separators, e.g. 3500 or 3500,50.`,
      );
    if (/^\d{8,}(?:[.,]\d{1,2})?$/.test(s)) throw Error('Amounts are limited to 9,999,999.99 EUR.');
    throw Error('Enter a EUR amount such as 3500 or 3500,50 (up to two decimals).');
  }
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  if (options.positive && cents <= 0) throw Error('The amount must be greater than zero.');
  return cents;
}

/** Parse a percentage between 0 and 100 into basis points (17,5 → 1750). */
export function parsePercentBasisPoints(input: string): number {
  const s = input.trim();
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) {
    if (/^\d{1,3}[.,]\d{3,}$/.test(s))
      throw Error(
        `Percentages accept up to two decimals; ${s}% cannot be applied without rounding.`,
      );
    throw Error('Enter a percentage between 0 and 100 with up to two decimals.');
  }
  const bp = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  if (bp > 10000) throw Error('Rates must be between 0 and 100%.');
  return bp;
}

/** Basis points of a stored percentage, or null when it cannot be represented exactly. */
export function basisPointsOf(percent: number): number | null {
  if (!Number.isFinite(percent)) return null;
  const bp = Math.round(percent * 100);
  if (Math.abs(percent * 100 - bp) > 1e-9 || bp < 0 || bp > 10000) return null;
  return bp;
}

/** Plain decimal string for a basis-point rate, suitable for re-parsing (1750 → "17.50"). */
export function basisPointsText(bp: number): string {
  return (bp / 100).toFixed(2);
}
