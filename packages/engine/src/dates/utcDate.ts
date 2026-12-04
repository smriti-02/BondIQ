import { BondValidationError } from '../types/errors.js';

export interface UtcDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function parseIsoDate(dateStr: string, fieldName = 'date'): UtcDateParts {
  if (typeof dateStr !== 'string') {
    throw new BondValidationError('INVALID_DATE', `${fieldName} must be an ISO YYYY-MM-DD string`, fieldName);
  }
  const trimmed = dateStr.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) {
    throw new BondValidationError(
      'INVALID_DATE',
      `${fieldName} ("${dateStr}") must match ISO format YYYY-MM-DD`,
      fieldName
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12) {
    throw new BondValidationError('INVALID_DATE', `${fieldName} ("${dateStr}") has invalid month`, fieldName);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new BondValidationError(
      'INVALID_DATE',
      `${fieldName} ("${dateStr}") is not a valid calendar date`,
      fieldName
    );
  }

  return { year, month, day };
}

export function formatIsoDate(parts: UtcDateParts): string {
  const y = String(parts.year).padStart(4, '0');
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toUtcMs(parts: UtcDateParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function fromUtcMs(ms: number): UtcDateParts {
  const dt = new Date(ms);
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

export function compareDates(a: string | UtcDateParts, b: string | UtcDateParts): number {
  const pa = typeof a === 'string' ? parseIsoDate(a) : a;
  const pb = typeof b === 'string' ? parseIsoDate(b) : b;
  const ma = toUtcMs(pa);
  const mb = toUtcMs(pb);
  return ma < mb ? -1 : ma > mb ? 1 : 0;
}

export function actualDaysBetween(start: string | UtcDateParts, end: string | UtcDateParts): number {
  const ps = typeof start === 'string' ? parseIsoDate(start) : start;
  const pe = typeof end === 'string' ? parseIsoDate(end) : end;
  return Math.round((toUtcMs(pe) - toUtcMs(ps)) / MS_PER_DAY);
}

export function addDaysUtc(parts: UtcDateParts, days: number): UtcDateParts {
  return fromUtcMs(toUtcMs(parts) + days * MS_PER_DAY);
}

export function isEndOfMonth(parts: UtcDateParts): boolean {
  return parts.day === daysInMonth(parts.year, parts.month);
}

/**
 * Adds (or subtracts) calendar months in UTC, clamping to the target month's last day
 * and optionally preserving end-of-month alignment (standard ICMA/SIA bond rule).
 */
export function addMonthsUtc(
  parts: UtcDateParts,
  monthsDelta: number,
  anchorDay?: number,
  preserveEom = true
): UtcDateParts {
  const totalMonths = parts.year * 12 + (parts.month - 1) + monthsDelta;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12 + 12) % 12 + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);

  const desiredDay = anchorDay ?? parts.day;
  const useEom = preserveEom && isEndOfMonth(parts) && anchorDay === undefined;
  const targetDay = useEom ? maxDay : Math.min(desiredDay, maxDay);

  return { year: targetYear, month: targetMonth, day: targetDay };
}

export function dayOfWeekUtc(parts: UtcDateParts): number {
  return new Date(toUtcMs(parts)).getUTCDay(); // 0 = Sun, 6 = Sat
}
