import { describe, expect, it } from 'vitest';
import {
  priceBond,
  solveYieldToMaturity,
  BondValidationError,
  type BondInput,
  type DayCountConvention,
} from '../src/index.js';

describe('Extended Edge Cases & Convention Matrix', () => {
  it('reconciles Clean + Accrued = Dirty across ACT/ACT, ACT/360, ACT/365, and 30/360 mid-period', () => {
    const conventions: DayCountConvention[] = ['ACT/ACT', 'ACT/360', 'ACT/365', '30/360'];

    for (const dayCountConvention of conventions) {
      const res = priceBond({
        faceValue: 100000,
        couponRate: 0.0825,
        issueDate: '2024-01-15',
        settlementDate: '2024-05-20', // Crosses leap day 2024-02-29
        maturityDate: '2029-01-15',
        couponFrequency: 'SEMIANNUAL',
        currency: 'INR',
        dayCountConvention,
        paymentCalendar: 'NONE',
        marketYield: 0.078,
      });

      expect(res.accruedInterest).toBeGreaterThan(0);
      expect(res.cleanPrice + res.accruedInterest).toBeCloseTo(res.dirtyPrice, 6);
      expect(Number(res.breakdown.reconciliationDiffExact)).toBe(0);
    }
  });

  it('prices irregular LONG_FIRST and SHORT_LAST coupon schedules and converges YTM', () => {
    const longFirst: BondInput = {
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-01-15',
      settlementDate: '2025-03-01',
      maturityDate: '2028-04-15',
      firstCouponDate: '2025-10-15', // 9-month long first stub on semiannual bond
      lastCouponDate: '2028-01-15', // 3-month short last stub
      couponFrequency: 'SEMIANNUAL',
      currency: 'USD',
      dayCountConvention: 'ACT/ACT',
      paymentCalendar: 'NONE',
      marketYield: 0.075,
    };

    const val = priceBond(longFirst);
    expect(val.schedule.bondSummary.hasIrregularStub).toBe(true);
    expect(val.schedule.cashFlows[0]?.stubType).toBe('LONG_FIRST');
    expect(val.schedule.cashFlows[val.schedule.cashFlows.length - 1]?.stubType).toBe('SHORT_LAST');

    const ytm = solveYieldToMaturity({
      bond: { ...longFirst },
      targetPrice: val.cleanPrice,
      priceType: 'CLEAN',
    });
    expect(ytm.converged).toBe(true);
    expect(ytm.yieldToMaturity).toBeCloseTo(0.075, 6);
  });

  it('handles extreme very high (300%) and very low (-85%) yields cleanly', () => {
    const base: BondInput = {
      faceValue: 10000,
      couponRate: 0.06,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2028-01-01',
      couponFrequency: 'ANNUAL',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
      marketYield: 3.0,
    };

    const ultraHigh = priceBond(base);
    expect(ultraHigh.cleanPrice).toBeGreaterThan(0);
    expect(ultraHigh.cleanPrice).toBeLessThan(1000);

    const ultraLow = priceBond({ ...base, marketYield: -0.85 });
    expect(ultraLow.cleanPrice).toBeGreaterThan(100000);
    expect(ultraLow.warnings.length).toBeGreaterThan(0);
  });

  it('rejects invalid dates and invalid numeric coupon frequencies', () => {
    const base: BondInput = {
      faceValue: 10000,
      couponRate: 0.05,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2028-01-01',
      couponFrequency: 'ANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'NONE',
      marketYield: 0.05,
    };

    expect(() => priceBond({ ...base, issueDate: '2025-02-29' })).toThrow(BondValidationError);
    expect(() => priceBond({ ...base, maturityDate: '2025-04-31' })).toThrow(BondValidationError);
    expect(() =>
      priceBond({ ...base, couponFrequency: 3 as unknown as 'ANNUAL' })
    ).toThrow(BondValidationError);
    expect(() =>
      priceBond({ ...base, couponRate: 0.05, couponFrequency: 'ZERO' })
    ).toThrow(BondValidationError);
  });
});
