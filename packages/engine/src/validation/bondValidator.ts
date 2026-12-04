import { BondDecimal, type DecimalValue } from '../config/precision.js';
import { compareDates, parseIsoDate } from '../dates/utcDate.js';
import {
  FREQUENCY_TO_PERIODS,
  SUPPORTED_BUSINESS_DAY_CONVENTIONS,
  SUPPORTED_CALENDARS,
  SUPPORTED_COMPOUNDING,
  SUPPORTED_DAY_COUNTS,
  SUPPORTED_FREQUENCIES,
  type BondInput,
  type BusinessDayConvention,
  type CompoundingMethod,
} from '../types/bond.js';
import { BondValidationError } from '../types/errors.js';

export interface ValidatedBondInput {
  id?: string;
  name?: string;
  isin?: string;
  issuer?: string;
  faceValue: DecimalValue;
  couponRate: DecimalValue;
  issueDate: string;
  settlementDate: string;
  maturityDate: string;
  firstCouponDate?: string;
  lastCouponDate?: string;
  couponFrequency: BondInput['couponFrequency'];
  periodsPerYear: number;
  currency: string;
  dayCountConvention: BondInput['dayCountConvention'];
  paymentCalendar: BondInput['paymentCalendar'];
  businessDayConvention: BusinessDayConvention;
  compounding: CompoundingMethod;
  compoundingFrequency: number;
  marketYield?: DecimalValue;
}

function parseFiniteDecimal(
  raw: number | string | undefined,
  field: string
): DecimalValue | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === 'number' && !Number.isFinite(raw)) {
    throw new BondValidationError('INVALID_NUMBER', `${field} must be a finite number`, field);
  }
  try {
    const d = new BondDecimal(raw);
    if (!d.isFinite()) {
      throw new BondValidationError('INVALID_NUMBER', `${field} must be finite`, field);
    }
    return d;
  } catch (err) {
    if (err instanceof BondValidationError) throw err;
    throw new BondValidationError('INVALID_NUMBER', `${field} is not a valid decimal number`, field);
  }
}

export function validateBondInput(
  input: BondInput,
  options: { requireMarketYield?: boolean } = {}
): ValidatedBondInput {
  if (!input || typeof input !== 'object') {
    throw new BondValidationError('INVALID_INPUT', 'Bond input payload must be an object');
  }

  const faceValue = parseFiniteDecimal(input.faceValue, 'faceValue');
  if (!faceValue || faceValue.lte(0)) {
    throw new BondValidationError('INVALID_FACE_VALUE', 'faceValue must be greater than 0', 'faceValue');
  }

  const couponRate = parseFiniteDecimal(input.couponRate, 'couponRate');
  if (!couponRate || couponRate.lt(0) || couponRate.gt(2)) {
    throw new BondValidationError(
      'INVALID_COUPON_RATE',
      'couponRate must be between 0 and 2.0 (0% to 200% decimal)',
      'couponRate'
    );
  }

  if (!SUPPORTED_FREQUENCIES.includes(input.couponFrequency)) {
    throw new BondValidationError(
      'INVALID_FREQUENCY',
      `couponFrequency "${String(input.couponFrequency)}" is invalid. Supported: ${SUPPORTED_FREQUENCIES.join(', ')}`,
      'couponFrequency'
    );
  }

  if (input.couponFrequency === 'ZERO' && couponRate.gt(0)) {
    throw new BondValidationError(
      'ZERO_COUPON_NONZERO_RATE',
      'Zero-coupon bonds must have couponRate = 0',
      'couponRate'
    );
  }

  if (!SUPPORTED_DAY_COUNTS.includes(input.dayCountConvention)) {
    throw new BondValidationError(
      'INVALID_DAY_COUNT',
      `dayCountConvention "${String(input.dayCountConvention)}" is invalid. Supported: ${SUPPORTED_DAY_COUNTS.join(', ')}`,
      'dayCountConvention'
    );
  }

  if (!SUPPORTED_CALENDARS.includes(input.paymentCalendar)) {
    throw new BondValidationError(
      'INVALID_CALENDAR',
      `paymentCalendar "${String(input.paymentCalendar)}" is invalid. Supported: ${SUPPORTED_CALENDARS.join(', ')}`,
      'paymentCalendar'
    );
  }

  const businessDayConvention: BusinessDayConvention =
    input.businessDayConvention ??
    (input.paymentCalendar === 'NONE' ? 'UNADJUSTED' : 'MODIFIED_FOLLOWING');

  if (!SUPPORTED_BUSINESS_DAY_CONVENTIONS.includes(businessDayConvention)) {
    throw new BondValidationError(
      'INVALID_BDC',
      `businessDayConvention "${String(businessDayConvention)}" is invalid`,
      'businessDayConvention'
    );
  }

  const compounding: CompoundingMethod = input.compounding ?? 'PERIODIC';
  if (!SUPPORTED_COMPOUNDING.includes(compounding)) {
    throw new BondValidationError(
      'INVALID_COMPOUNDING',
      `compounding "${String(compounding)}" is invalid`,
      'compounding'
    );
  }

  const periodsPerYear = FREQUENCY_TO_PERIODS[input.couponFrequency];
  const compoundingFrequency =
    input.compoundingFrequency !== undefined
      ? input.compoundingFrequency
      : periodsPerYear > 0
        ? periodsPerYear
        : 1; // Default annual compounding for zero-coupon unless specified (e.g. 2)

  if (!Number.isInteger(compoundingFrequency) || compoundingFrequency <= 0 || compoundingFrequency > 12) {
    throw new BondValidationError(
      'INVALID_COMPOUNDING_FREQUENCY',
      'compoundingFrequency must be a positive integer between 1 and 12',
      'compoundingFrequency'
    );
  }

  if (typeof input.currency !== 'string' || !/^[A-Z]{3}$/.test(input.currency.trim())) {
    throw new BondValidationError(
      'INVALID_CURRENCY',
      'currency must be a 3-letter uppercase ISO code (e.g., INR, USD, EUR)',
      'currency'
    );
  }

  parseIsoDate(input.issueDate, 'issueDate');
  parseIsoDate(input.settlementDate, 'settlementDate');
  parseIsoDate(input.maturityDate, 'maturityDate');

  if (compareDates(input.issueDate, input.maturityDate) >= 0) {
    throw new BondValidationError(
      'INVALID_DATE_ORDER',
      'maturityDate must be strictly after issueDate',
      'maturityDate'
    );
  }

  if (compareDates(input.settlementDate, input.issueDate) < 0) {
    throw new BondValidationError(
      'INVALID_DATE_ORDER',
      'settlementDate cannot be before issueDate',
      'settlementDate'
    );
  }

  if (compareDates(input.settlementDate, input.maturityDate) > 0) {
    throw new BondValidationError(
      'INVALID_DATE_ORDER',
      'settlementDate cannot be after maturityDate',
      'settlementDate'
    );
  }

  if (input.firstCouponDate) {
    parseIsoDate(input.firstCouponDate, 'firstCouponDate');
    if (
      compareDates(input.firstCouponDate, input.issueDate) <= 0 ||
      compareDates(input.firstCouponDate, input.maturityDate) > 0
    ) {
      throw new BondValidationError(
        'INVALID_DATE_ORDER',
        'firstCouponDate must be after issueDate and on or before maturityDate',
        'firstCouponDate'
      );
    }
  }

  if (input.lastCouponDate) {
    parseIsoDate(input.lastCouponDate, 'lastCouponDate');
    if (
      compareDates(input.lastCouponDate, input.issueDate) <= 0 ||
      compareDates(input.lastCouponDate, input.maturityDate) >= 0
    ) {
      throw new BondValidationError(
        'INVALID_DATE_ORDER',
        'lastCouponDate must be strictly between issueDate and maturityDate',
        'lastCouponDate'
      );
    }
    if (input.firstCouponDate && compareDates(input.lastCouponDate, input.firstCouponDate) < 0) {
      throw new BondValidationError(
        'INVALID_DATE_ORDER',
        'lastCouponDate cannot precede firstCouponDate',
        'lastCouponDate'
      );
    }
  }

  const marketYield = parseFiniteDecimal(input.marketYield, 'marketYield');
  if (options.requireMarketYield && marketYield === undefined) {
    throw new BondValidationError('MISSING_MARKET_YIELD', 'marketYield is required for pricing', 'marketYield');
  }

  if (marketYield !== undefined) {
    if (compounding === 'PERIODIC' && marketYield.lte(-compoundingFrequency)) {
      throw new BondValidationError(
        'INVALID_YIELD',
        `marketYield (${marketYield.toString()}) must be > -${compoundingFrequency} for periodic compounding`,
        'marketYield'
      );
    }
    if (marketYield.gt(100) || marketYield.lt(-0.999)) {
      throw new BondValidationError(
        'INVALID_YIELD',
        `marketYield (${marketYield.toString()}) is outside supported bounds (-0.999 to 100.0)`,
        'marketYield'
      );
    }
  }

  return {
    id: input.id,
    name: input.name,
    isin: input.isin,
    issuer: input.issuer,
    faceValue,
    couponRate,
    issueDate: input.issueDate.trim(),
    settlementDate: input.settlementDate.trim(),
    maturityDate: input.maturityDate.trim(),
    firstCouponDate: input.firstCouponDate?.trim(),
    lastCouponDate: input.lastCouponDate?.trim(),
    couponFrequency: input.couponFrequency,
    periodsPerYear,
    currency: input.currency.trim().toUpperCase(),
    dayCountConvention: input.dayCountConvention,
    paymentCalendar: input.paymentCalendar,
    businessDayConvention,
    compounding,
    compoundingFrequency,
    marketYield,
  };
}
