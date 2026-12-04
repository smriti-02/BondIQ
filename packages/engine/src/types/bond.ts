export const SUPPORTED_FREQUENCIES = ['ANNUAL', 'SEMIANNUAL', 'QUARTERLY', 'ZERO'] as const;
export type CouponFrequency = (typeof SUPPORTED_FREQUENCIES)[number];

export const FREQUENCY_TO_PERIODS: Record<CouponFrequency, number> = {
  ANNUAL: 1,
  SEMIANNUAL: 2,
  QUARTERLY: 4,
  ZERO: 0,
};

export const SUPPORTED_DAY_COUNTS = [
  'ACT/ACT',
  'ACT/ACT_ISDA',
  'ACT/360',
  'ACT/365',
  '30/360',
  '30E/360',
] as const;
export type DayCountConvention = (typeof SUPPORTED_DAY_COUNTS)[number];

export const SUPPORTED_CALENDARS = [
  'NONE',
  'MUMBAI_IN',
  'NYSE',
  'LONDON_UK',
  'TARGET',
] as const;
export type PaymentCalendar = (typeof SUPPORTED_CALENDARS)[number];

export const SUPPORTED_BUSINESS_DAY_CONVENTIONS = [
  'UNADJUSTED',
  'FOLLOWING',
  'MODIFIED_FOLLOWING',
  'PRECEDING',
] as const;
export type BusinessDayConvention = (typeof SUPPORTED_BUSINESS_DAY_CONVENTIONS)[number];

export const SUPPORTED_COMPOUNDING = ['PERIODIC', 'CONTINUOUS'] as const;
export type CompoundingMethod = (typeof SUPPORTED_COMPOUNDING)[number];

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY'] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export interface BondInput {
  id?: string;
  name?: string;
  isin?: string;
  issuer?: string;
  faceValue: number | string;
  couponRate: number | string; // Annual decimal rate (e.g., 0.08 = 8%)
  issueDate: string; // YYYY-MM-DD
  settlementDate: string; // YYYY-MM-DD
  maturityDate: string; // YYYY-MM-DD
  firstCouponDate?: string; // Optional explicit stub end date
  lastCouponDate?: string; // Optional explicit penultimate coupon date
  couponFrequency: CouponFrequency;
  currency: string;
  dayCountConvention: DayCountConvention;
  paymentCalendar: PaymentCalendar;
  businessDayConvention?: BusinessDayConvention;
  compounding?: CompoundingMethod;
  compoundingFrequency?: number; // Override compounding periods/year (especially for ZERO)
  marketYield?: number | string; // Annual decimal rate (e.g., 0.075 = 7.5%)
}

export interface CashFlowItem {
  periodIndex: number;
  accrualStartDate: string;
  accrualEndDate: string;
  unadjustedPaymentDate: string;
  paymentDate: string;
  daysInPeriod: number;
  yearFraction: number;
  isStub: boolean;
  stubType: 'REGULAR' | 'SHORT_FIRST' | 'LONG_FIRST' | 'SHORT_LAST' | 'LONG_LAST' | 'ZERO';
  isFuture: boolean; // paymentDate > settlementDate
  couponAmount: number;
  principalAmount: number;
  totalCashFlow: number;
  discountFactor?: number;
  presentValue?: number;
  timeInYears?: number;
}

export interface PaymentScheduleResult {
  bondSummary: {
    faceValue: number;
    couponRate: number;
    couponFrequency: CouponFrequency;
    periodsPerYear: number;
    dayCountConvention: DayCountConvention;
    paymentCalendar: PaymentCalendar;
    businessDayConvention: BusinessDayConvention;
    currency: string;
    issueDate: string;
    settlementDate: string;
    maturityDate: string;
    hasIrregularStub: boolean;
  };
  cashFlows: CashFlowItem[];
  futureCashFlows: CashFlowItem[];
  previousCouponDate: string | null;
  nextCouponDate: string | null;
  totalCouponsRemaining: number;
  totalPrincipalRemaining: number;
}

export interface AccruedInterestResult {
  accruedInterest: number;
  accruedInterestExact: string;
  accrualStartDate: string | null;
  accrualEndDate: string | null;
  accrualDays: number;
  periodDays: number;
  accrualFraction: number;
}

export interface PricingBreakdown {
  compounding: CompoundingMethod;
  compoundingFrequency: number;
  discountingPeriodsToNextCoupon: number;
  accruedInterestFormula: string;
  pvFormula: string;
  sumPvCoupons: number;
  pvPrincipal: number;
  dirtyPriceExact: string;
  cleanPriceExact: string;
  accruedInterestExact: string;
  reconciliationDiffExact: string;
}

export interface BondValuationResult {
  currency: string;
  faceValue: number;
  couponRate: number;
  marketYield: number;
  yieldToMaturity: number;
  cleanPrice: number;
  dirtyPrice: number;
  accruedInterest: number;
  parSpread: number; // cleanPrice - faceValue
  pricePercentOfPar: number; // (cleanPrice / faceValue) * 100
  pricingStatus: 'PAR' | 'PREMIUM' | 'DISCOUNT' | 'MATURED';
  currentYield: number;
  macaulayDuration: number;
  modifiedDuration: number;
  dv01: number; // Dollar value of 1 basis point (per faceValue)
  convexity: number;
  accruedDetails: AccruedInterestResult;
  schedule: PaymentScheduleResult;
  breakdown: PricingBreakdown;
  warnings: string[];
  computeTimeMs: number;
}

export interface YtmSolveRequest {
  bond: Omit<BondInput, 'marketYield'>;
  targetPrice: number | string;
  priceType?: 'CLEAN' | 'DIRTY';
  tolerance?: number;
  maxIterations?: number;
}

export interface YtmSolveResult {
  yieldToMaturity: number;
  yieldToMaturityPercent: number;
  cleanPrice: number;
  dirtyPrice: number;
  accruedInterest: number;
  iterations: number;
  converged: boolean;
  residualPriceError: number;
  solverMethod: 'NEWTON_SAFEGUARDED' | 'BISECTION' | 'CLOSED_FORM_ZERO';
  valuation: BondValuationResult;
}

export interface YieldShockScenario {
  shockBps: number;
  shockedYield: number;
  shockedYieldPercent: number;
  cleanPrice: number;
  dirtyPrice: number;
  priceChange: number;
  priceChangePercent: number;
  durationApproxPrice: number;
  durationConvexityApproxPrice: number;
  approximationError: number;
}

export interface PriceYieldPoint {
  yieldDecimal: number;
  yieldPercent: number;
  cleanPrice: number;
  dirtyPrice: number;
}

export interface SensitivityAnalysisResult {
  baseValuation: BondValuationResult;
  macaulayDuration: number;
  modifiedDuration: number;
  effectiveDuration: number;
  convexity: number;
  effectiveConvexity: number;
  dv01: number;
  scenarios: YieldShockScenario[];
  priceYieldCurve: PriceYieldPoint[];
}

export interface DemandObservation {
  price: number;
  quantity: number;
  label?: string;
}

export interface DemandElasticityConfig {
  mode: 'CONSTANT_ELASTICITY' | 'LINEAR' | 'CALIBRATED_LOG_LOG';
  basePrice: number;
  baseQuantity: number;
  elasticityCoefficient?: number; // e.g., -1.5 means 1% price rise -> 1.5% demand drop
  observations?: DemandObservation[];
  priceShockPercents?: number[];
}

export interface DemandElasticityPoint {
  price: number;
  priceChangePercent: number;
  estimatedQuantity: number;
  quantityChangePercent: number;
  estimatedNotionalDemand: number;
}

export interface DemandElasticityResult {
  modelNote: string;
  explicitAssumptions: string[];
  mode: DemandElasticityConfig['mode'];
  calibratedElasticity: number;
  rSquared: number | null;
  basePrice: number;
  baseQuantity: number;
  points: DemandElasticityPoint[];
}

export interface YieldCurvePoint {
  tenorYears: number;
  tenorLabel: string;
  rate: number; // decimal, e.g., 0.0685
}

export interface YieldCurve {
  id: string;
  name: string;
  currency: string;
  curveType: 'SOVEREIGN' | 'CORPORATE' | 'SWAP';
  asOfDate: string;
  isSynthetic: true;
  sourceLabel: string;
  points: YieldCurvePoint[];
}
