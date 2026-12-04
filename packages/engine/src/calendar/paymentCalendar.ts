import {
  addDaysUtc,
  dayOfWeekUtc,
  formatIsoDate,
  parseIsoDate,
  type UtcDateParts,
} from '../dates/utcDate.js';
import type { BusinessDayConvention, PaymentCalendar } from '../types/bond.js';

/**
 * Representative fixed-date and major public market holidays (month-day MM-DD)
 * for calendar-aware payment date adjustment. Clearly synthetic/reference set
 * requiring zero external APIs.
 */
const RECURRING_HOLIDAYS_MM_DD: Record<PaymentCalendar, ReadonlySet<string>> = {
  NONE: new Set(),
  MUMBAI_IN: new Set([
    '01-26', // Republic Day
    '05-01', // Maharashtra Day
    '08-15', // Independence Day
    '10-02', // Gandhi Jayanti
    '12-25', // Christmas Day
  ]),
  NYSE: new Set([
    '01-01', // New Year's Day
    '06-19', // Juneteenth
    '07-04', // Independence Day
    '11-11', // Veterans Day (bond market)
    '12-25', // Christmas Day
  ]),
  LONDON_UK: new Set([
    '01-01', // New Year's Day
    '12-25', // Christmas Day
    '12-26', // Boxing Day
  ]),
  TARGET: new Set([
    '01-01', // New Year's Day
    '05-01', // Labour Day
    '12-25', // Christmas Day
    '12-26', // St Stephen's Day
  ]),
};

export function isBusinessDay(date: string | UtcDateParts, calendar: PaymentCalendar): boolean {
  if (calendar === 'NONE') {
    return true;
  }
  const parts = typeof date === 'string' ? parseIsoDate(date) : date;
  const dow = dayOfWeekUtc(parts);
  if (dow === 0 || dow === 6) {
    return false;
  }
  const mmdd = `${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
  return !RECURRING_HOLIDAYS_MM_DD[calendar].has(mmdd);
}

export function adjustBusinessDay(
  dateStr: string,
  calendar: PaymentCalendar,
  convention: BusinessDayConvention
): string {
  if (calendar === 'NONE' || convention === 'UNADJUSTED') {
    return dateStr;
  }

  const original = parseIsoDate(dateStr);
  if (isBusinessDay(original, calendar)) {
    return dateStr;
  }

  if (convention === 'FOLLOWING') {
    let cursor = addDaysUtc(original, 1);
    while (!isBusinessDay(cursor, calendar)) {
      cursor = addDaysUtc(cursor, 1);
    }
    return formatIsoDate(cursor);
  }

  if (convention === 'PRECEDING') {
    let cursor = addDaysUtc(original, -1);
    while (!isBusinessDay(cursor, calendar)) {
      cursor = addDaysUtc(cursor, -1);
    }
    return formatIsoDate(cursor);
  }

  // MODIFIED_FOLLOWING: roll forward unless month changes, in which case roll backward
  let forward = addDaysUtc(original, 1);
  while (!isBusinessDay(forward, calendar)) {
    forward = addDaysUtc(forward, 1);
  }
  if (forward.month === original.month) {
    return formatIsoDate(forward);
  }

  let backward = addDaysUtc(original, -1);
  while (!isBusinessDay(backward, calendar)) {
    backward = addDaysUtc(backward, -1);
  }
  return formatIsoDate(backward);
}
