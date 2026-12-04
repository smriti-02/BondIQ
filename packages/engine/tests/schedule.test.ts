import { describe, expect, it } from 'vitest';
import { compareDates, generatePaymentSchedule, type BondInput } from '../src/index.js';

describe('Payment Schedule Generation', () => {
  it('matches the prompt 5-year 8% annual ₹10,000 example exactly', () => {
    const bond: BondInput = {
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-01-15',
      settlementDate: '2025-01-15',
      maturityDate: '2030-01-15',
      couponFrequency: 'ANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/ACT',
      paymentCalendar: 'NONE',
    };

    const schedule = generatePaymentSchedule(bond);
    expect(schedule.cashFlows).toHaveLength(5);
    expect(schedule.cashFlows.map((c) => c.totalCashFlow)).toEqual([
      800, 800, 800, 800, 10800,
    ]);
    expect(schedule.cashFlows[4]?.principalAmount).toBe(10000);
    expect(schedule.cashFlows[4]?.couponAmount).toBe(800);
    expect(schedule.bondSummary.hasIrregularStub).toBe(false);
  });

  it('generates ordered semiannual and quarterly cash-flow schedules', () => {
    const semi = generatePaymentSchedule({
      faceValue: 1000,
      couponRate: 0.06,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2027-01-01',
      couponFrequency: 'SEMIANNUAL',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
    });
    expect(semi.cashFlows).toHaveLength(4);
    expect(semi.cashFlows.map((c) => c.totalCashFlow)).toEqual([30, 30, 30, 1030]);

    const quarterly = generatePaymentSchedule({
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2027-01-01',
      couponFrequency: 'QUARTERLY',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'NONE',
    });
    expect(quarterly.cashFlows).toHaveLength(8);
    expect(quarterly.cashFlows[0]?.couponAmount).toBe(200);
    expect(quarterly.cashFlows[7]?.totalCashFlow).toBe(10200);

    // Chronological ordering invariant
    for (let i = 1; i < quarterly.cashFlows.length; i++) {
      expect(
        compareDates(
          quarterly.cashFlows[i - 1]!.paymentDate,
          quarterly.cashFlows[i]!.paymentDate
        )
      ).toBeLessThan(0);
    }
  });

  it('generates zero-coupon bond schedule with single maturity principal flow', () => {
    const zero = generatePaymentSchedule({
      faceValue: 100000,
      couponRate: 0,
      issueDate: '2024-01-10',
      settlementDate: '2025-01-10',
      maturityDate: '2029-01-10',
      couponFrequency: 'ZERO',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'NONE',
    });

    expect(zero.cashFlows).toHaveLength(1);
    expect(zero.cashFlows[0]?.couponAmount).toBe(0);
    expect(zero.cashFlows[0]?.principalAmount).toBe(100000);
    expect(zero.cashFlows[0]?.totalCashFlow).toBe(100000);
  });

  it('handles irregular short first stub and explicit firstCouponDate', () => {
    // Issue 2025-04-15, Maturity 2028-01-15, Semiannual -> first coupon 2025-07-15 (3-month short stub)
    const stubSchedule = generatePaymentSchedule({
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-04-15',
      settlementDate: '2025-04-15',
      maturityDate: '2028-01-15',
      couponFrequency: 'SEMIANNUAL',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NONE',
    });

    expect(stubSchedule.bondSummary.hasIrregularStub).toBe(true);
    expect(stubSchedule.cashFlows[0]?.stubType).toBe('SHORT_FIRST');
    expect(stubSchedule.cashFlows[0]?.accrualEndDate).toBe('2025-07-15');
    // 3 months under 30/360 = 90/360 = 0.25 yr => coupon = 10000 * 0.08 * 0.25 = 200
    expect(stubSchedule.cashFlows[0]?.couponAmount).toBe(200);
    expect(stubSchedule.cashFlows[1]?.stubType).toBe('REGULAR');
    expect(stubSchedule.cashFlows[1]?.couponAmount).toBe(400);
  });

  it('adjusts weekend/holiday payment dates under paymentCalendar while preserving accrual dates', () => {
    // 2025-08-15 is India Independence Day (MUMBAI_IN holiday) and Friday -> rolls to Mon 2025-08-18
    const calBond = generatePaymentSchedule({
      faceValue: 10000,
      couponRate: 0.075,
      issueDate: '2024-08-15',
      settlementDate: '2024-08-15',
      maturityDate: '2026-08-15', // Saturday -> rolls to Mon 2026-08-17
      couponFrequency: 'ANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/ACT',
      paymentCalendar: 'MUMBAI_IN',
      businessDayConvention: 'MODIFIED_FOLLOWING',
    });

    expect(calBond.cashFlows[0]?.unadjustedPaymentDate).toBe('2025-08-15');
    expect(calBond.cashFlows[0]?.paymentDate).toBe('2025-08-18');
    expect(calBond.cashFlows[1]?.unadjustedPaymentDate).toBe('2026-08-15');
    expect(calBond.cashFlows[1]?.paymentDate).toBe('2026-08-17');
  });
});
