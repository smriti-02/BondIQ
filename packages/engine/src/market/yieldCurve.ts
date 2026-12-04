import type { YieldCurve, YieldCurvePoint } from '../types/bond.js';
import { BondValidationError } from '../types/errors.js';

/**
 * Piecewise-linear interpolation along a yield curve with flat extrapolation at endpoints.
 */
export function interpolateYieldCurve(curve: Pick<YieldCurve, 'points'>, tenorYears: number): number {
  if (!Number.isFinite(tenorYears) || tenorYears < 0) {
    throw new BondValidationError('INVALID_TENOR', 'tenorYears must be a non-negative finite number');
  }
  if (!curve.points || curve.points.length === 0) {
    throw new BondValidationError('EMPTY_YIELD_CURVE', 'Yield curve must contain at least one point');
  }

  const sorted: YieldCurvePoint[] = [...curve.points].sort((a, b) => a.tenorYears - b.tenorYears);
  if (sorted.length === 1 || tenorYears <= sorted[0]!.tenorYears) {
    return sorted[0]!.rate;
  }
  const last = sorted[sorted.length - 1]!;
  if (tenorYears >= last.tenorYears) {
    return last.rate;
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const left = sorted[i]!;
    const right = sorted[i + 1]!;
    if (tenorYears >= left.tenorYears && tenorYears <= right.tenorYears) {
      const span = right.tenorYears - left.tenorYears;
      if (span <= 0) return left.rate;
      const weight = (tenorYears - left.tenorYears) / span;
      return Number((left.rate + weight * (right.rate - left.rate)).toFixed(8));
    }
  }

  return last.rate;
}

export function computeSpreadAdjustedYield(
  curve: Pick<YieldCurve, 'points'>,
  tenorYears: number,
  creditSpreadBps: number,
  marketLiquiditySpreadBps = 0
): { benchmarkRate: number; totalSpreadDecimal: number; allInYield: number } {
  const benchmarkRate = interpolateYieldCurve(curve, tenorYears);
  const totalSpreadDecimal = (creditSpreadBps + marketLiquiditySpreadBps) / 10000;
  return {
    benchmarkRate,
    totalSpreadDecimal: Number(totalSpreadDecimal.toFixed(8)),
    allInYield: Number((benchmarkRate + totalSpreadDecimal).toFixed(8)),
  };
}
