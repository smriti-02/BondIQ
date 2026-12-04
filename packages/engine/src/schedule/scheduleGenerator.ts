import { adjustBusinessDay } from '../calendar/paymentCalendar.js';
import { BondDecimal, roundDecimal } from '../config/precision.js';
import {
  actualDaysBetween,
  addMonthsUtc,
  compareDates,
  formatIsoDate,
  isEndOfMonth,
  parseIsoDate,
} from '../dates/utcDate.js';
import { yearFraction } from '../daycount/dayCount.js';
import type {
  BondInput,
  CashFlowItem,
  PaymentScheduleResult,
} from '../types/bond.js';
import { BondValidationError } from '../types/errors.js';
import { validateBondInput, type ValidatedBondInput } from '../validation/bondValidator.js';

interface PeriodBoundary {
  start: string;
  end: string;
  stubType: CashFlowItem['stubType'];
  refStart: string;
  refEnd: string;
}

function buildRegularBackwardDates(
  startLimit: string,
  endAnchor: string,
  monthsPerPeriod: number
): string[] {
  const anchorParts = parseIsoDate(endAnchor);
  const preserveEom = isEndOfMonth(anchorParts);
  const dates: string[] = [endAnchor];

  let step = 1;
  while (true) {
    const nextBack = formatIsoDate(
      addMonthsUtc(anchorParts, -step * monthsPerPeriod, preserveEom ? undefined : anchorParts.day, preserveEom)
    );
    const cmp = compareDates(nextBack, startLimit);
    if (cmp <= 0) {
      dates.push(nextBack);
      break;
    }
    dates.push(nextBack);
    step++;
  }

  dates.reverse();
  return dates;
}

function buildPeriodBoundaries(bond: ValidatedBondInput): PeriodBoundary[] {
  if (bond.couponFrequency === 'ZERO' || bond.periodsPerYear === 0) {
    return [
      {
        start: bond.issueDate,
        end: bond.maturityDate,
        stubType: 'ZERO',
        refStart: bond.issueDate,
        refEnd: bond.maturityDate,
      },
    ];
  }

  const monthsPerPeriod = 12 / bond.periodsPerYear;
  const boundaries: PeriodBoundary[] = [];

  // Case 1: Explicit lastCouponDate (back stub) and/or firstCouponDate (front stub)
  if (bond.firstCouponDate || bond.lastCouponDate) {
    const regularStart = bond.firstCouponDate ?? bond.issueDate;
    const regularEnd = bond.lastCouponDate ?? bond.maturityDate;

    // Front stub if firstCouponDate is specified
    if (bond.firstCouponDate) {
      const firstParts = parseIsoDate(bond.firstCouponDate);
      const preserveEom = isEndOfMonth(firstParts);
      const quasiPrev = formatIsoDate(
        addMonthsUtc(firstParts, -monthsPerPeriod, preserveEom ? undefined : firstParts.day, preserveEom)
      );
      const cmp = compareDates(bond.issueDate, quasiPrev);
      const stubType: CashFlowItem['stubType'] =
        cmp === 0 ? 'REGULAR' : cmp > 0 ? 'SHORT_FIRST' : 'LONG_FIRST';

      boundaries.push({
        start: bond.issueDate,
        end: bond.firstCouponDate,
        stubType,
        refStart: quasiPrev,
        refEnd: bond.firstCouponDate,
      });
    }

    // Middle regular grid between regularStart and regularEnd
    if (compareDates(regularStart, regularEnd) < 0) {
      const rolled = buildRegularBackwardDates(regularStart, regularEnd, monthsPerPeriod);
      const firstRolled = rolled[0];
      if (!firstRolled) {
        throw new BondValidationError('SCHEDULE_ERROR', 'Failed to generate regular coupon grid');
      }

      if (compareDates(firstRolled, regularStart) < 0) {
        // Irregular alignment inside middle grid -> first segment is front stub
        const secondRolled = rolled[1];
        if (!secondRolled) {
          throw new BondValidationError('SCHEDULE_ERROR', 'Invalid coupon grid alignment');
        }
        const cmp = compareDates(regularStart, firstRolled);
        boundaries.push({
          start: regularStart,
          end: secondRolled,
          stubType: cmp > 0 ? 'SHORT_FIRST' : 'REGULAR',
          refStart: firstRolled,
          refEnd: secondRolled,
        });
        for (let i = 1; i < rolled.length - 1; i++) {
          const s = rolled[i]!;
          const e = rolled[i + 1]!;
          boundaries.push({ start: s, end: e, stubType: 'REGULAR', refStart: s, refEnd: e });
        }
      } else {
        for (let i = 0; i < rolled.length - 1; i++) {
          const s = rolled[i]!;
          const e = rolled[i + 1]!;
          boundaries.push({ start: s, end: e, stubType: 'REGULAR', refStart: s, refEnd: e });
        }
      }
    }

    // Back stub if lastCouponDate is specified
    if (bond.lastCouponDate) {
      const lastParts = parseIsoDate(bond.lastCouponDate);
      const preserveEom = isEndOfMonth(lastParts);
      const quasiNext = formatIsoDate(
        addMonthsUtc(lastParts, monthsPerPeriod, preserveEom ? undefined : lastParts.day, preserveEom)
      );
      const cmp = compareDates(bond.maturityDate, quasiNext);
      const stubType: CashFlowItem['stubType'] =
        cmp === 0 ? 'REGULAR' : cmp < 0 ? 'SHORT_LAST' : 'LONG_LAST';

      boundaries.push({
        start: bond.lastCouponDate,
        end: bond.maturityDate,
        stubType,
        refStart: bond.lastCouponDate,
        refEnd: quasiNext,
      });
    }

    return boundaries;
  }

  // Case 2: Standard backward roll from maturityDate to issueDate
  const rolled = buildRegularBackwardDates(bond.issueDate, bond.maturityDate, monthsPerPeriod);
  const firstQuasiStart = rolled[0]!;
  const firstCouponEnd = rolled[1];

  if (!firstCouponEnd) {
    // Entire bond is shorter than one regular period
    boundaries.push({
      start: bond.issueDate,
      end: bond.maturityDate,
      stubType: compareDates(firstQuasiStart, bond.issueDate) === 0 ? 'REGULAR' : 'SHORT_FIRST',
      refStart: firstQuasiStart,
      refEnd: bond.maturityDate,
    });
    return boundaries;
  }

  if (compareDates(firstQuasiStart, bond.issueDate) < 0) {
    // Issue date falls inside the quasi-period -> short first stub
    boundaries.push({
      start: bond.issueDate,
      end: firstCouponEnd,
      stubType: 'SHORT_FIRST',
      refStart: firstQuasiStart,
      refEnd: firstCouponEnd,
    });
    for (let i = 1; i < rolled.length - 1; i++) {
      const s = rolled[i]!;
      const e = rolled[i + 1]!;
      boundaries.push({ start: s, end: e, stubType: 'REGULAR', refStart: s, refEnd: e });
    }
  } else {
    // Exact alignment!
    for (let i = 0; i < rolled.length - 1; i++) {
      const s = rolled[i]!;
      const e = rolled[i + 1]!;
      boundaries.push({ start: s, end: e, stubType: 'REGULAR', refStart: s, refEnd: e });
    }
  }

  return boundaries;
}

/**
 * Generates the complete, chronologically ordered payment schedule for a bond.
 */
export function generatePaymentSchedule(
  rawInput: BondInput | ValidatedBondInput
): PaymentScheduleResult {
  const bond = 'periodsPerYear' in rawInput ? rawInput : validateBondInput(rawInput);
  const boundaries = buildPeriodBoundaries(bond);

  const cashFlows: CashFlowItem[] = [];
  let hasIrregularStub = false;
  let previousCouponDate: string | null = null;
  let nextCouponDate: string | null = null;
  let totalCouponsRemaining = new BondDecimal(0);
  let totalPrincipalRemaining = new BondDecimal(0);

  for (let i = 0; i < boundaries.length; i++) {
    const b = boundaries[i]!;
    const isLast = i === boundaries.length - 1;
    const isStub = b.stubType !== 'REGULAR' && b.stubType !== 'ZERO';
    if (isStub) hasIrregularStub = true;

    const paymentDate = adjustBusinessDay(
      b.end,
      bond.paymentCalendar,
      bond.businessDayConvention
    );

    const daysInPeriod = actualDaysBetween(b.start, b.end);
    const yf =
      bond.couponFrequency === 'ZERO'
        ? yearFraction(b.start, b.end, bond.dayCountConvention)
        : isStub
          ? yearFraction(b.start, b.end, bond.dayCountConvention, {
              refStartDate: b.refStart,
              refEndDate: b.refEnd,
              frequency: bond.periodsPerYear,
            })
          : new BondDecimal(1).div(bond.periodsPerYear);

    // For regular periods of fixed-rate bonds, contractual coupon = faceValue * couponRate / freq.
    // For irregular stub periods, prorate using stub yearFraction * periodsPerYear * regularCoupon
    // (which equals faceValue * couponRate * stubYearFraction for ICMA / 30-360).
    let couponDec = new BondDecimal(0);
    if (bond.couponFrequency !== 'ZERO') {
      if (isStub) {
        couponDec = bond.faceValue.mul(bond.couponRate).mul(yf);
      } else {
        couponDec = bond.faceValue.mul(bond.couponRate).div(bond.periodsPerYear);
      }
    }

    const principalDec = isLast ? bond.faceValue : new BondDecimal(0);
    const totalDec = couponDec.plus(principalDec);

    const isFuture = compareDates(b.end, bond.settlementDate) > 0;
    if (isFuture) {
      totalCouponsRemaining = totalCouponsRemaining.plus(couponDec);
      totalPrincipalRemaining = totalPrincipalRemaining.plus(principalDec);
      if (nextCouponDate === null) {
        nextCouponDate = b.end;
      }
    }

    if (compareDates(b.end, bond.settlementDate) <= 0) {
      previousCouponDate = b.end;
    }

    cashFlows.push({
      periodIndex: i + 1,
      accrualStartDate: b.start,
      accrualEndDate: b.end,
      unadjustedPaymentDate: b.end,
      paymentDate,
      daysInPeriod,
      yearFraction: roundDecimal(yf, 8),
      isStub,
      stubType: b.stubType,
      isFuture,
      couponAmount: roundDecimal(couponDec, 6),
      principalAmount: roundDecimal(principalDec, 6),
      totalCashFlow: roundDecimal(totalDec, 6),
    });
  }

  // If settlement is inside the very first period, previousCouponDate is issueDate
  if (previousCouponDate === null && compareDates(bond.settlementDate, bond.maturityDate) < 0) {
    previousCouponDate = bond.issueDate;
  }

  const futureCashFlows = cashFlows.filter((cf) => cf.isFuture);

  return {
    bondSummary: {
      faceValue: roundDecimal(bond.faceValue, 6),
      couponRate: roundDecimal(bond.couponRate, 8),
      couponFrequency: bond.couponFrequency,
      periodsPerYear: bond.periodsPerYear,
      dayCountConvention: bond.dayCountConvention,
      paymentCalendar: bond.paymentCalendar,
      businessDayConvention: bond.businessDayConvention,
      currency: bond.currency,
      issueDate: bond.issueDate,
      settlementDate: bond.settlementDate,
      maturityDate: bond.maturityDate,
      hasIrregularStub,
    },
    cashFlows,
    futureCashFlows,
    previousCouponDate,
    nextCouponDate,
    totalCouponsRemaining: roundDecimal(totalCouponsRemaining, 6),
    totalPrincipalRemaining: roundDecimal(totalPrincipalRemaining, 6),
  };
}
