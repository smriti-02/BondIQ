import { z } from 'zod';
import {
  SUPPORTED_BUSINESS_DAY_CONVENTIONS,
  SUPPORTED_CALENDARS,
  SUPPORTED_COMPOUNDING,
  SUPPORTED_DAY_COUNTS,
  SUPPORTED_FREQUENCIES,
} from '@bondiq/engine';

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD');

export const bondInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(160).optional(),
  isin: z.string().trim().max(32).optional(),
  issuer: z.string().trim().max(120).optional(),
  rating: z.string().trim().max(16).optional(),
  sector: z.string().trim().max(64).optional(),
  faceValue: z.union([z.number().positive(), z.string().min(1)]),
  couponRate: z.union([z.number().min(0).max(2), z.string().min(1)]),
  issueDate: isoDateSchema,
  settlementDate: isoDateSchema,
  maturityDate: isoDateSchema,
  firstCouponDate: isoDateSchema.optional(),
  lastCouponDate: isoDateSchema.optional(),
  couponFrequency: z.enum(SUPPORTED_FREQUENCIES),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, 'Must be 3-letter ISO currency code'),
  dayCountConvention: z.enum(SUPPORTED_DAY_COUNTS),
  paymentCalendar: z.enum(SUPPORTED_CALENDARS),
  businessDayConvention: z.enum(SUPPORTED_BUSINESS_DAY_CONVENTIONS).optional(),
  compounding: z.enum(SUPPORTED_COMPOUNDING).optional(),
  compoundingFrequency: z.number().int().min(1).max(12).optional(),
  marketYield: z.union([z.number(), z.string()]).optional(),
});

export const calculatePriceSchema = z.object({
  bond: bondInputSchema.extend({
    marketYield: z.union([z.number(), z.string()]),
  }),
  bondId: z.string().optional(),
  saveHistory: z.boolean().optional().default(true),
});

export const solveYtmSchema = z.object({
  bond: bondInputSchema.omit({ marketYield: true }),
  targetPrice: z.union([z.number().positive(), z.string().min(1)]),
  priceType: z.enum(['CLEAN', 'DIRTY']).optional().default('CLEAN'),
  bondId: z.string().optional(),
  saveHistory: z.boolean().optional().default(true),
});

export const batchPriceSchema = z.object({
  items: z.array(bondInputSchema.extend({ marketYield: z.union([z.number(), z.string()]) })).min(1).max(10000),
  saveHistory: z.boolean().optional().default(true),
});

export const sensitivityAnalyzeSchema = z.object({
  bond: bondInputSchema.extend({
    marketYield: z.union([z.number(), z.string()]),
  }),
  shocksBps: z.array(z.number().min(-5000).max(10000)).optional(),
  curveMinYield: z.number().optional(),
  curveMaxYield: z.number().optional(),
  curveSteps: z.number().int().min(5).max(100).optional(),
  bondId: z.string().optional(),
  saveHistory: z.boolean().optional().default(false),
});

export const demandElasticitySchema = z.object({
  mode: z.enum(['CONSTANT_ELASTICITY', 'LINEAR', 'CALIBRATED_LOG_LOG']),
  basePrice: z.number().positive(),
  baseQuantity: z.number().positive(),
  elasticityCoefficient: z.number().optional(),
  observations: z
    .array(
      z.object({
        price: z.number().positive(),
        quantity: z.number().positive(),
        label: z.string().optional(),
      })
    )
    .optional(),
  priceShockPercents: z.array(z.number().min(-90).max(500)).optional(),
});

export const createCurveSchema = z.object({
  name: z.string().trim().min(2).max(120),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/),
  curveType: z.enum(['SOVEREIGN', 'CORPORATE', 'SWAP']),
  asOfDate: isoDateSchema,
  isSynthetic: z.boolean().optional().default(true),
  sourceLabel: z.string().trim().min(1).max(80).optional().default('USER_UPLOADED_SYNTHETIC'),
  points: z
    .array(
      z.object({
        tenorYears: z.number().positive().max(100),
        tenorLabel: z.string().trim().min(1).max(16),
        rate: z.number().min(-0.2).max(2),
      })
    )
    .min(2),
});

export const createObservationSchema = z.object({
  observationType: z.enum(['BENCHMARK_RATE', 'CREDIT_SPREAD', 'MARKET_SPREAD']),
  name: z.string().trim().min(2).max(120),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/),
  rating: z.string().trim().max(16).optional(),
  tenorLabel: z.string().trim().min(1).max(16),
  tenorYears: z.number().nonnegative().max(100),
  value: z.number(),
  unit: z.enum(['DECIMAL_RATE', 'BPS']),
  observedAt: z.string().min(4),
  isSynthetic: z.boolean().optional().default(true),
  sourceLabel: z.string().trim().optional().default('USER_UPLOADED_SYNTHETIC'),
});

export const priceWithCurveSchema = z.object({
  bond: bondInputSchema.omit({ marketYield: true }),
  curveId: z.string().min(1),
  creditSpreadBps: z.number().min(-500).max(5000).default(0),
  marketLiquiditySpreadBps: z.number().min(-500).max(2000).default(0),
  saveHistory: z.boolean().optional().default(true),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Please provide a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters'),
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberSession: z.boolean().optional().default(true),
});

export const userPreferencesSchema = z.object({
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
});
