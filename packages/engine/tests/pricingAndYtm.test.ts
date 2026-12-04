import { describe, expect, it } from 'vitest';
import {
  priceBond,
  solveYieldToMaturity,
  BondValidationError,
  type BondInput,
} from '../src/index.js';

// Independent textbook closed-form reference pricer (plain JS)
function referenceRegularBondPrice(
  face: number,
  couponRate: number,
  freq: number,
  periods: number,
  yieldRate: number
): number {
  const c = (face * couponRate) / freq;
  const r = yieldRate / freq;
  let pv = 0;
  for (let k = 1; k <= periods; k++) {
    pv += c / Math.pow(1 + r, k);
  }
  pv += face / Math.pow(1 + r, periods);
  return pv;
}

describe('Bond Pricing Engine & YTM Solver', () => {
  const baseAnnual: BondInput = {
    faceValue: 10000,
    couponRate: 0.08,
    issueDate: '2025-01-15',
    settlementDate: '2025-01-15',
    maturityDate: '2030-01-15',
    couponFrequency: 'ANNUAL',
    currency: 'INR',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'NONE',
    marketYield: 0.08,
  };

  it('prices a par bond accurately at exact face value', () => {
    const res = priceBond(baseAnnual);
    expect(res.cleanPrice).toBeCloseTo(10000, 6);
    expect(res.dirtyPrice).toBeCloseTo(10000, 6);
    expect(res.accruedInterest).toBe(0);
    expect(res.pricingStatus).toBe('PAR');
  });

  it('prices premium and discount bonds against independent reference formula', () => {
    const premium = priceBond({ ...baseAnnual, marketYield: 0.06 });
    const refPrem = referenceRegularBondPrice(10000, 0.08, 1, 5, 0.06);
    expect(premium.cleanPrice).toBeCloseTo(refPrem, 5);
    expect(premium.pricingStatus).toBe('PREMIUM');

    const discount = priceBond({ ...baseAnnual, marketYield: 0.10 });
    const refDisc = referenceRegularBondPrice(10000, 0.08, 1, 5, 0.10);
    expect(discount.cleanPrice).toBeCloseTo(refDisc, 5);
    expect(discount.pricingStatus).toBe('DISCOUNT');
  });

  it('prices semiannual and quarterly bonds accurately', () => {
    const semi = priceBond({
      ...baseAnnual,
      couponFrequency: 'SEMIANNUAL',
      marketYield: 0.0725,
    });
    expect(semi.cleanPrice).toBeCloseTo(
      referenceRegularBondPrice(10000, 0.08, 2, 10, 0.0725),
      5
    );

    const quarterly = priceBond({
      ...baseAnnual,
      couponFrequency: 'QUARTERLY',
      marketYield: 0.095,
    });
    expect(quarterly.cleanPrice).toBeCloseTo(
      referenceRegularBondPrice(10000, 0.08, 4, 20, 0.095),
      5
    );
  });

  it('prices zero-coupon bonds accurately', () => {
    const zero = priceBond({
      faceValue: 10000,
      couponRate: 0,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2030-01-01',
      couponFrequency: 'ZERO',
      currency: 'INR',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
      compoundingFrequency: 1,
      marketYield: 0.07,
    });
    const expected = 10000 / Math.pow(1.07, 5);
    expect(zero.cleanPrice).toBeCloseTo(expected, 5);
    expect(zero.dirtyPrice).toBeCloseTo(expected, 5);
    expect(zero.accruedInterest).toBe(0);
  });

  it('supports continuously compounded discounting', () => {
    const cont = priceBond({
      faceValue: 10000,
      couponRate: 0.06,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2028-01-01',
      couponFrequency: 'ANNUAL',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
      compounding: 'CONTINUOUS',
      marketYield: 0.05,
    });
    const expected =
      600 * Math.exp(-0.05 * 1) +
      600 * Math.exp(-0.05 * 2) +
      10600 * Math.exp(-0.05 * 3);
    expect(cont.dirtyPrice).toBeCloseTo(expected, 5);
  });

  it('computes accrued interest and satisfies Clean + Accrued = Dirty invariant mid-period', () => {
    const midPeriod = priceBond({
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-01-15',
      settlementDate: '2025-04-15', // 90 days in 30/360
      maturityDate: '2030-01-15',
      couponFrequency: 'SEMIANNUAL',
      currency: 'INR',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
      marketYield: 0.08,
    });

    // 90 / 360 * 800 = 200
    expect(midPeriod.accruedInterest).toBeCloseTo(200, 6);
    expect(midPeriod.cleanPrice + midPeriod.accruedInterest).toBeCloseTo(
      midPeriod.dirtyPrice,
      6
    );
    expect(Number(midPeriod.breakdown.reconciliationDiffExact)).toBe(0);
  });

  it('handles settlement ON coupon date and ON maturity date cleanly', () => {
    const onCoupon = priceBond({
      ...baseAnnual,
      settlementDate: '2027-01-15',
    });
    expect(onCoupon.accruedInterest).toBe(0);
    expect(onCoupon.cleanPrice).toBeCloseTo(onCoupon.dirtyPrice, 6);
    expect(onCoupon.cleanPrice).toBeCloseTo(10000, 6);

    const onMaturity = priceBond({
      ...baseAnnual,
      settlementDate: '2030-01-15',
    });
    expect(onMaturity.pricingStatus).toBe('MATURED');
    expect(onMaturity.accruedInterest).toBe(0);
    expect(onMaturity.cleanPrice).toBe(10000);
    expect(onMaturity.dirtyPrice).toBe(10000);
  });

  it('converges YTM solver across par, premium, discount, mid-coupon, very high, and negative yields', () => {
    const testYields = [-0.02, 0.001, 0.045, 0.08, 0.145, 0.75, 1.8];

    for (const targetY of testYields) {
      const priced = priceBond({
        ...baseAnnual,
        couponFrequency: 'SEMIANNUAL',
        settlementDate: '2025-04-15',
        marketYield: targetY,
      });
      const solved = solveYieldToMaturity({
        bond: {
          faceValue: 10000,
          couponRate: 0.08,
          issueDate: '2025-01-15',
          settlementDate: '2025-04-15',
          maturityDate: '2030-01-15',
          couponFrequency: 'SEMIANNUAL',
          currency: 'INR',
          dayCountConvention: 'ACT/ACT',
          paymentCalendar: 'NONE',
        },
        targetPrice: priced.cleanPrice,
        priceType: 'CLEAN',
      });

      expect(solved.converged).toBe(true);
      expect(solved.yieldToMaturity).toBeCloseTo(targetY, 6);
      expect(solved.residualPriceError).toBeLessThan(1e-7);
    }
  });

  it('enforces monotonicity (higher yield reduces conventional fixed-rate price) and determinism', () => {
    const yLow = priceBond({ ...baseAnnual, marketYield: 0.04 });
    const yMid = priceBond({ ...baseAnnual, marketYield: 0.08 });
    const yHigh = priceBond({ ...baseAnnual, marketYield: 0.12 });
    expect(yLow.cleanPrice).toBeGreaterThan(yMid.cleanPrice);
    expect(yMid.cleanPrice).toBeGreaterThan(yHigh.cleanPrice);

    const repeat = priceBond({ ...baseAnnual, marketYield: 0.08 });
    expect(repeat.cleanPrice).toBe(yMid.cleanPrice);
    expect(repeat.dirtyPrice).toBe(yMid.dirtyPrice);
    expect(repeat.macaulayDuration).toBe(yMid.macaulayDuration);
  });

  it('explicitly rejects invalid dates, frequencies, and invalid yields', () => {
    expect(() =>
      priceBond({ ...baseAnnual, maturityDate: '2024-01-01' })
    ).toThrow(BondValidationError);

    expect(() =>
      priceBond({ ...baseAnnual, settlementDate: '2024-01-01' })
    ).toThrow(BondValidationError);

    expect(() =>
      priceBond({ ...baseAnnual, couponFrequency: 'WEEKLY' as unknown as 'ANNUAL' })
    ).toThrow(BondValidationError);

    expect(() =>
      priceBond({ ...baseAnnual, marketYield: -1.0 })
    ).toThrow(BondValidationError);
  });
});
