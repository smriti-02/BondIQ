import { describe, expect, it } from 'vitest';
import {
  actualDaysBetween,
  dayCountDays,
  isLeapYear,
  parseIsoDate,
  yearFraction,
  BondValidationError,
} from '../src/index.js';

describe('UTC Dates & Leap-Year Handling', () => {
  it('identifies leap years including century rules', () => {
    expect(isLeapYear(2020)).toBe(true);
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2025)).toBe(false);
  });

  it('rejects invalid calendar dates like non-leap Feb 29 and Apr 31', () => {
    expect(() => parseIsoDate('2025-02-29')).toThrow(BondValidationError);
    expect(() => parseIsoDate('2025-04-31')).toThrow(BondValidationError);
    expect(() => parseIsoDate('2025-13-01')).toThrow(BondValidationError);
    expect(() => parseIsoDate('2024/02/29')).toThrow(BondValidationError);
    expect(parseIsoDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
  });

  it('computes exact UTC days across leap year Feb 29', () => {
    expect(actualDaysBetween('2024-01-01', '2025-01-01')).toBe(366);
    expect(actualDaysBetween('2023-01-01', '2024-01-01')).toBe(365);
    expect(actualDaysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(actualDaysBetween('2025-02-28', '2025-03-01')).toBe(1);
  });
});

describe('Day-Count Conventions', () => {
  it('computes ACT/360 accurately', () => {
    // 90 actual days -> 90/360 = 0.25
    expect(yearFraction('2025-01-01', '2025-04-01', 'ACT/360').toNumber()).toBeCloseTo(90 / 360, 12);
    // Full non-leap year = 365/360 > 1
    expect(yearFraction('2025-01-01', '2026-01-01', 'ACT/360').toNumber()).toBeCloseTo(365 / 360, 12);
  });

  it('computes ACT/365 Fixed accurately across leap and non-leap years', () => {
    expect(yearFraction('2025-01-01', '2026-01-01', 'ACT/365').toNumber()).toBeCloseTo(1, 12);
    // Leap year has 366 actual days over fixed 365 denominator
    expect(yearFraction('2024-01-01', '2025-01-01', 'ACT/365').toNumber()).toBeCloseTo(366 / 365, 12);
  });

  it('computes ACT/ACT (ICMA) with reference period and ACT/ACT_ISDA across leap boundaries', () => {
    // ICMA semiannual period Jan 15 -> Jul 15 in 2024 (leap): 182 days
    // 91 days elapsed => 91 / (2 * 182) = 0.25 exact
    const icma = yearFraction('2024-01-15', '2024-04-15', 'ACT/ACT', {
      refStartDate: '2024-01-15',
      refEndDate: '2024-07-15',
      frequency: 2,
    });
    expect(icma.toNumber()).toBeCloseTo(91 / (2 * 182), 12);

    // ISDA across 2023-07-01 to 2024-07-01:
    // 184 days in 2023 (365 basis) + 182 days in 2024 (366 basis)
    const isda = yearFraction('2023-07-01', '2024-07-01', 'ACT/ACT_ISDA');
    const expected = 184 / 365 + 182 / 366;
    expect(isda.toNumber()).toBeCloseTo(expected, 12);
  });

  it('computes 30/360 US (SIA) and 30E/360 boundary rules accurately', () => {
    // Jan 31 to Mar 31 -> 30/360 US: D1=31->30, D2=31->30 => 60 days
    expect(dayCountDays('2025-01-31', '2025-03-31', '30/360')).toBe(60);
    // Jan 15 to Jul 15 -> exactly 180 days (0.5 year)
    expect(yearFraction('2025-01-15', '2025-07-15', '30/360').toNumber()).toBeCloseTo(0.5, 12);
    // Feb 28 (non-leap EOM) to Mar 31 in 30/360 US (SIA): D1=30, then D2=31->30 => 30 days (1 full month)
    expect(dayCountDays('2025-02-28', '2025-03-31', '30/360')).toBe(30);
    // Leap Feb 29 2024 to Feb 28 2025 in 30/360 US (SIA): both EOM => 360 days (1.0 year)
    expect(dayCountDays('2024-02-29', '2025-02-28', '30/360')).toBe(360);
    // Jan 15 to Mar 31: in 30/360 US D1=15 so D2 stays 31 => 76 days; in 30E/360 D2=31->30 => 75 days
    expect(dayCountDays('2025-01-15', '2025-03-31', '30/360')).toBe(76);
    expect(dayCountDays('2025-01-15', '2025-03-31', '30E/360')).toBe(75);
    // In 30E/360: Feb 28 stays 28, Mar 31 -> 30 => 32 days
    expect(dayCountDays('2025-02-28', '2025-03-31', '30E/360')).toBe(32);
  });

  it('returns 0 when startDate equals endDate and throws if startDate > endDate', () => {
    expect(yearFraction('2025-05-01', '2025-05-01', 'ACT/ACT').toNumber()).toBe(0);
    expect(() => yearFraction('2025-05-02', '2025-05-01', 'ACT/365')).toThrow(BondValidationError);
  });
});
