import { Decimal } from 'decimal.js';

/**
 * Isolated high-precision Decimal constructor for BondIQ financial arithmetic.
 * Uses 40 significant digits with IEEE/banker's half-even rounding to eliminate
 * binary floating-point drift across multi-period discounting and root finding.
 */
export const BondDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -18,
  toExpPos: 30,
});

export type DecimalValue = Decimal;

export function toDecimal(value: number | string | DecimalValue): DecimalValue {
  return new BondDecimal(value);
}

export function roundDecimal(value: DecimalValue, dp = 6): number {
  return Number(value.toDecimalPlaces(dp, Decimal.ROUND_HALF_EVEN).toString());
}

export function decimalToString(value: DecimalValue, dp = 8): string {
  return value.toDecimalPlaces(dp, Decimal.ROUND_HALF_EVEN).toFixed(dp);
}
