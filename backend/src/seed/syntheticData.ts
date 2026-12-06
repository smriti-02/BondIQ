import bcrypt from 'bcryptjs';
import { priceBond, type BondInput } from '@bondiq/engine';
import { BondModel } from '../models/Bond.js';
import { CalculationLogModel } from '../models/CalculationLog.js';
import { MarketCurveModel } from '../models/MarketCurve.js';
import { MarketObservationModel } from '../models/MarketObservation.js';
import { RefreshSessionModel } from '../models/RefreshSession.js';
import { UserModel } from '../models/User.js';
import { DEMO_USER_EMAIL, DEMO_USER_PASSWORD } from '../services/authService.js';

const SOURCE_LABEL = 'BONDIQ_SYNTHETIC_SAMPLE_DATA';

export const SYNTHETIC_BONDS: Array<
  BondInput & {
    name: string;
    isin: string;
    issuer: string;
    rating: string;
    sector: string;
    marketYield: number;
  }
> = [
  {
    name: 'Yubi Corporate Benchmark 8.00% 2030',
    isin: 'INE000YUBI01',
    issuer: 'Yubi Capital Markets (Synthetic)',
    rating: 'AAA',
    sector: 'Fintech / NBFC',
    faceValue: 10000,
    couponRate: 0.08,
    issueDate: '2025-01-15',
    settlementDate: '2025-01-15',
    maturityDate: '2030-01-15',
    couponFrequency: 'ANNUAL',
    currency: 'INR',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.08, // Exact Par
  },
  {
    name: 'India G-Sec Sovereign 7.18% 2033',
    isin: 'IN0020230085',
    issuer: 'Government of India (Synthetic)',
    rating: 'SOV',
    sector: 'Sovereign',
    faceValue: 100000,
    couponRate: 0.0718,
    issueDate: '2023-08-14',
    settlementDate: '2025-05-19',
    maturityDate: '2033-08-14',
    couponFrequency: 'SEMIANNUAL',
    currency: 'INR',
    dayCountConvention: '30/360',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0692, // Premium
  },
  {
    name: 'HDFC Institutional Senior 8.65% 2029',
    isin: 'INE001A07SYN',
    issuer: 'HDFC Financial Corp (Synthetic)',
    rating: 'AAA',
    sector: 'Banking',
    faceValue: 1000000,
    couponRate: 0.0865,
    issueDate: '2024-03-15',
    settlementDate: '2025-05-19',
    maturityDate: '2029-03-15',
    couponFrequency: 'SEMIANNUAL',
    currency: 'INR',
    dayCountConvention: 'ACT/365',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0765, // Premium
  },
  {
    name: 'InfraGrid Mezzanine Note 7.20% 2031',
    isin: 'INE412B08SYN',
    issuer: 'InfraGrid Power Trust (Synthetic)',
    rating: 'BBB+',
    sector: 'Infrastructure',
    faceValue: 50000,
    couponRate: 0.072,
    issueDate: '2024-06-01',
    settlementDate: '2025-05-19',
    maturityDate: '2031-06-01',
    couponFrequency: 'QUARTERLY',
    currency: 'INR',
    dayCountConvention: 'ACT/360',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0985, // Deep Discount
  },
  {
    name: 'Sovereign Zero-Coupon Strip 2032',
    isin: 'IN00ZCB2032S',
    issuer: 'India Treasury Strip (Synthetic)',
    rating: 'SOV',
    sector: 'Sovereign',
    faceValue: 100000,
    couponRate: 0,
    issueDate: '2024-01-10',
    settlementDate: '2025-05-19',
    maturityDate: '2032-01-10',
    couponFrequency: 'ZERO',
    currency: 'INR',
    dayCountConvention: 'ACT/365',
    paymentCalendar: 'NONE',
    businessDayConvention: 'UNADJUSTED',
    compounding: 'PERIODIC',
    compoundingFrequency: 2,
    marketYield: 0.0705, // Discount Zero-Coupon
  },
  {
    name: 'US Treasury Note 4.25% 2029',
    isin: 'US912828SYN5',
    issuer: 'US Department of Treasury (Synthetic)',
    rating: 'AA+',
    sector: 'Sovereign',
    faceValue: 1000,
    couponRate: 0.0425,
    issueDate: '2024-02-15',
    settlementDate: '2025-05-19',
    maturityDate: '2029-02-15',
    couponFrequency: 'SEMIANNUAL',
    currency: 'USD',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'NYSE',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0455, // Discount
  },
  {
    name: 'Pacific Tech Senior Note 5.10% 2030',
    isin: 'US037833SYN1',
    issuer: 'Pacific Tech Holdings (Synthetic)',
    rating: 'AA+',
    sector: 'Technology',
    faceValue: 1000,
    couponRate: 0.051,
    issueDate: '2023-11-01',
    settlementDate: '2025-05-19',
    maturityDate: '2030-11-01',
    couponFrequency: 'SEMIANNUAL',
    currency: 'USD',
    dayCountConvention: '30/360',
    paymentCalendar: 'NYSE',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.046, // Premium
  },
  {
    name: 'Eurozone Green Bund 3.10% 2031',
    isin: 'DE000110SYN4',
    issuer: 'Eurozone Sovereign Green (Synthetic)',
    rating: 'AAA',
    sector: 'Sovereign',
    faceValue: 1000,
    couponRate: 0.031,
    issueDate: '2024-05-15',
    settlementDate: '2025-05-19',
    maturityDate: '2031-05-15',
    couponFrequency: 'ANNUAL',
    currency: 'EUR',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'TARGET',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.028, // Premium
  },
  {
    name: 'UK Treasury Gilt 4.50% 2028',
    isin: 'GB00BM8Z2SYN',
    issuer: 'UK Debt Management Office (Synthetic)',
    rating: 'AA',
    sector: 'Sovereign',
    faceValue: 1000,
    couponRate: 0.045,
    issueDate: '2023-06-07',
    settlementDate: '2025-05-19',
    maturityDate: '2028-06-07',
    couponFrequency: 'SEMIANNUAL',
    currency: 'GBP',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'LONDON_UK',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0449, // Near Par
  },
  {
    name: 'Short-Stub Corporate Bond 8.40% 2028',
    isin: 'INE999STUB01',
    issuer: 'Meridian Logistics Ltd (Synthetic)',
    rating: 'AA',
    sector: 'Logistics',
    faceValue: 100000,
    couponRate: 0.084,
    issueDate: '2025-04-15',
    settlementDate: '2025-05-19',
    maturityDate: '2028-01-15',
    firstCouponDate: '2025-07-15', // Irregular short first stub (3M)
    couponFrequency: 'SEMIANNUAL',
    currency: 'INR',
    dayCountConvention: 'ACT/ACT',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.082,
  },
  {
    name: 'Short-Term Money Market Note 7.50% 2026',
    isin: 'INE101MMN26S',
    issuer: 'Apex Commercial Finance (Synthetic)',
    rating: 'A+',
    sector: 'Financial Services',
    faceValue: 500000,
    couponRate: 0.075,
    issueDate: '2024-12-01',
    settlementDate: '2025-05-19',
    maturityDate: '2026-12-01',
    couponFrequency: 'QUARTERLY',
    currency: 'INR',
    dayCountConvention: 'ACT/360',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.079, // Discount
  },
  {
    name: 'Long-Duration Railway Infra 8.15% 2040',
    isin: 'INE053F07SYN',
    issuer: 'National Rail Finance (Synthetic)',
    rating: 'AAA',
    sector: 'PSU Infrastructure',
    faceValue: 100000,
    couponRate: 0.0815,
    issueDate: '2025-01-01',
    settlementDate: '2025-05-19',
    maturityDate: '2040-01-01',
    couponFrequency: 'SEMIANNUAL',
    currency: 'INR',
    dayCountConvention: '30/360',
    paymentCalendar: 'MUMBAI_IN',
    businessDayConvention: 'MODIFIED_FOLLOWING',
    compounding: 'PERIODIC',
    marketYield: 0.0745, // Premium high-duration
  },
];

export const SYNTHETIC_CURVES = [
  {
    name: 'India G-Sec Sovereign Yield Curve (Synthetic)',
    currency: 'INR',
    curveType: 'SOVEREIGN' as const,
    asOfDate: '2025-05-19',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
    points: [
      { tenorYears: 0.25, tenorLabel: '3M', rate: 0.0625 },
      { tenorYears: 0.5, tenorLabel: '6M', rate: 0.0638 },
      { tenorYears: 1, tenorLabel: '1Y', rate: 0.0652 },
      { tenorYears: 2, tenorLabel: '2Y', rate: 0.0665 },
      { tenorYears: 3, tenorLabel: '3Y', rate: 0.0674 },
      { tenorYears: 5, tenorLabel: '5Y', rate: 0.0688 },
      { tenorYears: 7, tenorLabel: '7Y', rate: 0.0696 },
      { tenorYears: 10, tenorLabel: '10Y', rate: 0.0705 },
      { tenorYears: 15, tenorLabel: '15Y', rate: 0.0718 },
      { tenorYears: 30, tenorLabel: '30Y', rate: 0.0728 },
    ],
  },
  {
    name: 'India AAA Corporate Yield Curve (Synthetic)',
    currency: 'INR',
    curveType: 'CORPORATE' as const,
    asOfDate: '2025-05-19',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
    points: [
      { tenorYears: 0.25, tenorLabel: '3M', rate: 0.0685 },
      { tenorYears: 1, tenorLabel: '1Y', rate: 0.0718 },
      { tenorYears: 3, tenorLabel: '3Y', rate: 0.0742 },
      { tenorYears: 5, tenorLabel: '5Y', rate: 0.0762 },
      { tenorYears: 7, tenorLabel: '7Y', rate: 0.0775 },
      { tenorYears: 10, tenorLabel: '10Y', rate: 0.079 },
      { tenorYears: 15, tenorLabel: '15Y', rate: 0.0808 },
    ],
  },
  {
    name: 'US Treasury Yield Curve (Synthetic)',
    currency: 'USD',
    curveType: 'SOVEREIGN' as const,
    asOfDate: '2025-05-19',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
    points: [
      { tenorYears: 0.25, tenorLabel: '3M', rate: 0.0432 },
      { tenorYears: 0.5, tenorLabel: '6M', rate: 0.0428 },
      { tenorYears: 1, tenorLabel: '1Y', rate: 0.0418 },
      { tenorYears: 2, tenorLabel: '2Y', rate: 0.0405 },
      { tenorYears: 5, tenorLabel: '5Y', rate: 0.0415 },
      { tenorYears: 10, tenorLabel: '10Y', rate: 0.0445 },
      { tenorYears: 30, tenorLabel: '30Y', rate: 0.0485 },
    ],
  },
  {
    name: 'Eurozone Sovereign Curve (Synthetic)',
    currency: 'EUR',
    curveType: 'SOVEREIGN' as const,
    asOfDate: '2025-05-19',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
    points: [
      { tenorYears: 0.5, tenorLabel: '6M', rate: 0.0235 },
      { tenorYears: 1, tenorLabel: '1Y', rate: 0.0228 },
      { tenorYears: 2, tenorLabel: '2Y', rate: 0.0232 },
      { tenorYears: 5, tenorLabel: '5Y', rate: 0.0252 },
      { tenorYears: 10, tenorLabel: '10Y', rate: 0.0278 },
      { tenorYears: 30, tenorLabel: '30Y', rate: 0.0312 },
    ],
  },
];

export const SYNTHETIC_OBSERVATIONS = [
  {
    observationType: 'BENCHMARK_RATE' as const,
    name: 'RBI Policy Repo Rate (Synthetic)',
    currency: 'INR',
    tenorLabel: 'O/N',
    tenorYears: 0.01,
    value: 0.0625,
    unit: 'DECIMAL_RATE' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'BENCHMARK_RATE' as const,
    name: 'India 10Y G-Sec Par Yield (Synthetic)',
    currency: 'INR',
    tenorLabel: '10Y',
    tenorYears: 10,
    value: 0.0705,
    unit: 'DECIMAL_RATE' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'BENCHMARK_RATE' as const,
    name: 'SOFR Secured Overnight Rate (Synthetic)',
    currency: 'USD',
    tenorLabel: 'O/N',
    tenorYears: 0.01,
    value: 0.043,
    unit: 'DECIMAL_RATE' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'BENCHMARK_RATE' as const,
    name: 'US 10Y Treasury Benchmark (Synthetic)',
    currency: 'USD',
    tenorLabel: '10Y',
    tenorYears: 10,
    value: 0.0445,
    unit: 'DECIMAL_RATE' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'CREDIT_SPREAD' as const,
    name: 'INR AAA 5Y Corporate Credit Spread (Synthetic)',
    currency: 'INR',
    rating: 'AAA',
    tenorLabel: '5Y',
    tenorYears: 5,
    value: 74,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'CREDIT_SPREAD' as const,
    name: 'INR AA+ 5Y Corporate Credit Spread (Synthetic)',
    currency: 'INR',
    rating: 'AA+',
    tenorLabel: '5Y',
    tenorYears: 5,
    value: 105,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'CREDIT_SPREAD' as const,
    name: 'INR AA 5Y Corporate Credit Spread (Synthetic)',
    currency: 'INR',
    rating: 'AA',
    tenorLabel: '5Y',
    tenorYears: 5,
    value: 145,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'CREDIT_SPREAD' as const,
    name: 'INR A+ 3Y Corporate Credit Spread (Synthetic)',
    currency: 'INR',
    rating: 'A+',
    tenorLabel: '3Y',
    tenorYears: 3,
    value: 195,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'CREDIT_SPREAD' as const,
    name: 'INR BBB+ 5Y Mezzanine Spread (Synthetic)',
    currency: 'INR',
    rating: 'BBB+',
    tenorLabel: '5Y',
    tenorYears: 5,
    value: 295,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
  {
    observationType: 'MARKET_SPREAD' as const,
    name: 'INR Off-the-Run Liquidity Spread (Synthetic)',
    currency: 'INR',
    tenorLabel: '5Y',
    tenorYears: 5,
    value: 18,
    unit: 'BPS' as const,
    observedAt: '2025-05-19T09:00:00Z',
    isSynthetic: true,
    sourceLabel: SOURCE_LABEL,
  },
];

export async function ensureDemoUserSeeded() {
  const existing = await UserModel.findOne({ email: DEMO_USER_EMAIL });
  if (existing) {
    return existing;
  }
  const passwordHash = await bcrypt.hash(DEMO_USER_PASSWORD, 10);
  return UserModel.create({
    fullName: 'Wrappit Demo Analyst',
    email: DEMO_USER_EMAIL,
    passwordHash,
    role: 'DEMO',
    themePreference: 'light',
    isActive: true,
  });
}

export async function seedDatabaseIfEmpty(force = false): Promise<{
  seeded: boolean;
  bondsCount: number;
  curvesCount: number;
  observationsCount: number;
  demoEmail: string;
}> {
  const demoUser = await ensureDemoUserSeeded();
  const existingBonds = await BondModel.countDocuments();
  const existingCurves = await MarketCurveModel.countDocuments();

  if (!force && existingBonds > 0 && existingCurves > 0) {
    return {
      seeded: false,
      bondsCount: existingBonds,
      curvesCount: existingCurves,
      observationsCount: await MarketObservationModel.countDocuments(),
      demoEmail: demoUser.email,
    };
  }

  if (force) {
    await Promise.all([
      BondModel.deleteMany({}),
      MarketCurveModel.deleteMany({}),
      MarketObservationModel.deleteMany({}),
      CalculationLogModel.deleteMany({}),
      RefreshSessionModel.deleteMany({}),
    ]);
  }

  const createdBonds = await BondModel.insertMany(
    SYNTHETIC_BONDS.map((b) => ({
      ...b,
      isSynthetic: true,
      sourceLabel: SOURCE_LABEL,
      userId: null,
      isSharedSample: true,
    }))
  );

  await MarketCurveModel.insertMany(
    SYNTHETIC_CURVES.map((c) => ({ ...c, userId: null, isSharedSample: true }))
  );
  await MarketObservationModel.insertMany(
    SYNTHETIC_OBSERVATIONS.map((o) => ({ ...o, userId: null, isSharedSample: true }))
  );

  // Run actual @bondiq/engine calculations to populate initial audit history for the demo user
  const logDocs = createdBonds.slice(0, 6).map((doc, idx) => {
    const src = SYNTHETIC_BONDS[idx]!;
    const valuation = priceBond({ ...src, id: String(doc._id) });
    return {
      userId: demoUser._id,
      bondId: String(doc._id),
      bondName: doc.name,
      calculationType: 'PRICE' as const,
      status: 'SUCCESS' as const,
      warnings: valuation.warnings,
      inputSnapshot: src as unknown as Record<string, unknown>,
      outputSnapshot: {
        cleanPrice: valuation.cleanPrice,
        dirtyPrice: valuation.dirtyPrice,
        accruedInterest: valuation.accruedInterest,
        yieldToMaturity: valuation.yieldToMaturity,
        macaulayDuration: valuation.macaulayDuration,
        modifiedDuration: valuation.modifiedDuration,
        convexity: valuation.convexity,
        dv01: valuation.dv01,
        pricingStatus: valuation.pricingStatus,
        currency: valuation.currency,
        breakdown: valuation.breakdown,
      },
      processingTimeMs: valuation.computeTimeMs,
    };
  });

  await CalculationLogModel.insertMany(logDocs);

  return {
    seeded: true,
    bondsCount: createdBonds.length,
    curvesCount: SYNTHETIC_CURVES.length,
    observationsCount: SYNTHETIC_OBSERVATIONS.length,
    demoEmail: demoUser.email,
  };
}
