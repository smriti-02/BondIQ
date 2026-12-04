import { BondDecimal, type DecimalValue } from '../config/precision.js';
import {
  actualDaysBetween,
  compareDates,
  daysInMonth,
  isLeapYear,
  parseIsoDate,
  type UtcDateParts,
} from '../dates/utcDate.js';
import type { DayCountConvention } from '../types/bond.js';
import { BondValidationError } from '../types/errors.js';

export interface ReferencePeriod {
  refStartDate: string;
  refEndDate: string;
  frequency: number; // 1, 2, 4 (or 0 for zero coupon)
}

function adjust30360UsDays(p1: UtcDateParts, p2: UtcDateParts): number {
  let d1 = p1.day;
  let d2 = p2.day;

  const isFeb1LastDay = p1.month === 2 && p1.day === daysInMonth(p1.year, 2);
  const isFeb2LastDay = p2.month === 2 && p2.day === daysInMonth(p2.year, 2);

  if (isFeb1LastDay && isFeb2LastDay) {
    d2 = 30;
  }
  if (isFeb1LastDay) {
    d1 = 30;
  }
  if (d2 === 31 && (d1 === 30 || d1 === 31)) {
    d2 = 30;
  }
  if (d1 === 31) {
    d1 = 30;
  }

  return (p2.year - p1.year) * 360 + (p2.month - p1.month) * 30 + (d2 - d1);
}

function adjust30E360Days(p1: UtcDateParts, p2: UtcDateParts): number {
  const d1 = p1.day === 31 ? 30 : p1.day;
  const d2 = p2.day === 31 ? 30 : p2.day;
  return (p2.year - p1.year) * 360 + (p2.month - p1.month) * 30 + (d2 - d1);
}

function computeActActIsdaFraction(p1: UtcDateParts, p2: UtcDateParts): DecimalValue {
  if (p1.year === p2.year) {
    const days = actualDaysBetween(p1, p2);
    const basis = isLeapYear(p1.year) ? 366 : 365;
    return new BondDecimal(days).div(basis);
  }

  let total = new BondDecimal(0);
  // First partial year: [p1, Jan 1 of year+1)
  const firstYearEnd: UtcDateParts = { year: p1.year + 1, month: 1, day: 1 };
  const firstDays = actualDaysBetween(p1, firstYearEnd);
  total = total.plus(new BondDecimal(firstDays).div(isLeapYear(p1.year) ? 366 : 365));

  // Full intermediate years
  for (let y = p1.year + 1; y < p2.year; y++) {
    total = total.plus(1);
  }

  // Final partial year: [Jan 1 of p2.year, p2)
  const lastYearStart: UtcDateParts = { year: p2.year, month: 1, day: 1 };
  const lastDays = actualDaysBetween(lastYearStart, p2);
  total = total.plus(new BondDecimal(lastDays).div(isLeapYear(p2.year) ? 366 : 365));

  return total;
}

/**
 * Computes day count and year fraction between startDate and endDate under
 * the specified convention.
 *
 * Conventions implemented:
 * - ACT/ACT: ICMA bond basis when reference period & frequency > 0 are provided:
 *     actualDays(start, end) / (frequency * actualDays(refStart, refEnd))
 *     Falls back to ACT/ACT_ISDA when no coupon reference period applies (e.g. zero-coupon).
 * - ACT/ACT_ISDA: Splits interval across calendar years using 365 or 366 denominator per year.
 * - ACT/360: actualDays(start, end) / 360.
 * - ACT/365: ACT/365 Fixed = actualDays(start, end) / 365.
 * - 30/360: US Bond Basis (NASD/SIA 30/360 with Feb EOM & 31st-day rules) / 360.
 * - 30E/360: Eurobond Basis (31 -> 30 independently) / 360.
 */
export function dayCountDays(
  startDate: string,
  endDate: string,
  convention: DayCountConvention
): number {
  const cmp = compareDates(startDate, endDate);
  if (cmp === 0) return 0;
  if (cmp > 0) {
    throw new BondValidationError(
      'INVALID_DATE_ORDER',
      `Day count startDate (${startDate}) cannot be after endDate (${endDate})`
    );
  }

  const p1 = parseIsoDate(startDate);
  const p2 = parseIsoDate(endDate);

  switch (convention) {
    case '30/360':
      return adjust30360UsDays(p1, p2);
    case '30E/360':
      return adjust30E360Days(p1, p2);
    case 'ACT/360':
    case 'ACT/365':
    case 'ACT/ACT':
    case 'ACT/ACT_ISDA':
      return actualDaysBetween(p1, p2);
  }
}

export function yearFraction(
  startDate: string,
  endDate: string,
  convention: DayCountConvention,
  referencePeriod?: ReferencePeriod
): DecimalValue {
  const cmp = compareDates(startDate, endDate);
  if (cmp === 0) {
    return new BondDecimal(0);
  }
  if (cmp > 0) {
    throw new BondValidationError(
      'INVALID_DATE_ORDER',
      `yearFraction startDate (${startDate}) cannot be after endDate (${endDate})`
    );
  }

  const p1 = parseIsoDate(startDate);
  const p2 = parseIsoDate(endDate);

  switch (convention) {
    case 'ACT/360':
      return new BondDecimal(actualDaysBetween(p1, p2)).div(360);

    case 'ACT/365':
      return new BondDecimal(actualDaysBetween(p1, p2)).div(365);

    case '30/360':
      return new BondDecimal(adjust30360UsDays(p1, p2)).div(360);

    case '30E/360':
      return new BondDecimal(adjust30E360Days(p1, p2)).div(360);

    case 'ACT/ACT_ISDA':
      return computeActActIsdaFraction(p1, p2);

    case 'ACT/ACT': {
      if (referencePeriod && referencePeriod.frequency > 0) {
        const refDays = actualDaysBetween(referencePeriod.refStartDate, referencePeriod.refEndDate);
        if (refDays <= 0) {
          throw new BondValidationError(
            'INVALID_REFERENCE_PERIOD',
            'Reference coupon period must have positive length'
          );
        }
        const actDays = actualDaysBetween(p1, p2);
        return new BondDecimal(actDays).div(new BondDecimal(referencePeriod.frequency).mul(refDays));
      }
      return computeActActIsdaFraction(p1, p2);
    }
  }
}

/**
 * Computes the period-relative fraction in [0, 1] (or > 1 for long stub) for
 * accrued interest and street-convention fractional first period discounting.
 */
export function couponPeriodRatio(
  subStart: string,
  subEnd: string,
  periodStart: string,
  periodEnd: string,
  convention: DayCountConvention,
  frequency: number
): DecimalValue {
  if (compareDates(subStart, subEnd) === 0) {
    return new BondDecimal(0);
  }
  if (convention === '30/360' || convention === '30E/360') {
    const subDays = dayCountDays(subStart, subEnd, convention);
    const fullDays = dayCountDays(periodStart, periodEnd, convention);
    if (fullDays <= 0) return new BondDecimal(0);
    return new BondDecimal(subDays).div(fullDays);
  }
  if (convention === 'ACT/ACT') {
    const subDays = actualDaysBetween(subStart, subEnd);
    const fullDays = actualDaysBetween(periodStart, periodEnd);
    if (fullDays <= 0) return new BondDecimal(0);
    return new BondDecimal(subDays).div(fullDays);
  }
  // ACT/360 and ACT/365: ratio relative to contractual period or day-count year fraction * frequency
  // For fractional discounting period w, remaining / fullDays keeps par-bond consistency on coupon dates,
  // while accrued interest uses yearFraction * couponRate * faceValue directly.
  void frequency;
  const subDays = actualDaysBetween(subStart, subEnd);
  const fullDays = actualDaysBetween(periodStart, periodEnd);
  if (fullDays <= 0) return new BondDecimal(0);
  return new BondDecimal(subDays).div(fullDays);
}
