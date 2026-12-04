import { describe, expect, it } from 'vitest';
import {
  analyzeBondSensitivity,
  interpolateYieldCurve,
  modelDemandElasticity,
  priceBond,
  type BondInput,
} from '../src/index.js';

describe('Duration, Convexity, Sensitivity & Demand Elasticity', () => {
  const bond: BondInput = {
    faceValue: 10000,
    couponRate: 0.08,
    issueDate: '2025-01-15',
    settlementDate: '2025-01-15',
    maturityDate: '2030-01-15',
    couponFrequency: 'ANNUAL',
    currency: 'INR',
    dayCountConvention: '30/360',
    paymentCalendar: 'NONE',
    marketYield: 0.08,
  };

  it('computes Macaulay duration, Modified duration, DV01, and Convexity accurately', () => {
    const val = priceBond(bond);
    // Independent closed-form for 5Y 8% annual par bond:
    // MacDur = sum_{k=1..5} k * CF_k / 1.08^k / 10000
    let num = 0;
    let convNum = 0;
    for (let k = 1; k <= 5; k++) {
      const cf = k === 5 ? 10800 : 800;
      num += (k * cf) / Math.pow(1.08, k);
      convNum += (k * (k + 1) * cf) / Math.pow(1.08, k + 2);
    }
    const expectedMac = num / 10000;
    const expectedMod = expectedMac / 1.08;
    const expectedConv = convNum / 10000;

    expect(val.macaulayDuration).toBeCloseTo(expectedMac, 5);
    expect(val.modifiedDuration).toBeCloseTo(expectedMod, 5);
    expect(val.convexity).toBeCloseTo(expectedConv, 5);
    expect(val.dv01).toBeCloseTo(expectedMod * 10000 * 0.0001, 4);
  });

  it('matches zero-coupon Macaulay duration equal to remaining maturity', () => {
    const zero = priceBond({
      faceValue: 10000,
      couponRate: 0,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2032-01-01',
      couponFrequency: 'ZERO',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
      compoundingFrequency: 2,
      marketYield: 0.06,
    });
    expect(zero.macaulayDuration).toBeCloseTo(7, 5);
    expect(zero.modifiedDuration).toBeCloseTo(7 / 1.03, 5);
  });

  it('generates yield shock scenarios with accurate 2nd-order Taylor approximation', () => {
    const sens = analyzeBondSensitivity(bond, { shocksBps: [-100, 0, 100] });
    expect(sens.effectiveDuration).toBeCloseTo(sens.modifiedDuration, 3);
    expect(sens.effectiveConvexity).toBeCloseTo(sens.convexity, 2);

    const plus100 = sens.scenarios.find((s) => s.shockBps === 100)!;
    expect(plus100.priceChange).toBeLessThan(0);
    // 2nd-order Taylor error for 100bps shock on 5Y bond should be tiny (< 0.1% of face)
    expect(Math.abs(plus100.approximationError)).toBeLessThan(2);
    expect(sens.priceYieldCurve.length).toBeGreaterThan(10);
  });

  it('calibrates separate demand elasticity model accurately without confusing with duration', () => {
    // True isoelastic curve: Q = 10000 * (P / 100)^(-1.5)
    const obs = [90, 95, 100, 105, 110].map((p) => ({
      price: p,
      quantity: 10000 * Math.pow(p / 100, -1.5),
    }));

    const demand = modelDemandElasticity({
      mode: 'CALIBRATED_LOG_LOG',
      basePrice: 100,
      baseQuantity: 10000,
      observations: obs,
      priceShockPercents: [-5, 0, 5],
    });

    expect(demand.calibratedElasticity).toBeCloseTo(-1.5, 5);
    expect(demand.rSquared).toBeCloseTo(1, 5);
    const up5 = demand.points.find((pt) => pt.priceChangePercent === 5)!;
    expect(up5.quantityChangePercent).toBeLessThan(0);
  });

  it('interpolates yield curves piecewise linearly', () => {
    const rate = interpolateYieldCurve(
      {
        points: [
          { tenorYears: 1, tenorLabel: '1Y', rate: 0.06 },
          { tenorYears: 5, tenorLabel: '5Y', rate: 0.07 },
        ],
      },
      3
    );
    expect(rate).toBeCloseTo(0.065, 6);
  });
});
