import mongoose, { Schema, type Document } from 'mongoose';
import type {
  BusinessDayConvention,
  CompoundingMethod,
  CouponFrequency,
  DayCountConvention,
  PaymentCalendar,
} from '@bondiq/engine';

export interface BondDocument extends Document {
  name: string;
  isin?: string;
  issuer: string;
  rating: string;
  sector: string;
  faceValue: number;
  couponRate: number;
  issueDate: string;
  settlementDate: string;
  maturityDate: string;
  firstCouponDate?: string;
  lastCouponDate?: string;
  couponFrequency: CouponFrequency;
  currency: string;
  dayCountConvention: DayCountConvention;
  paymentCalendar: PaymentCalendar;
  businessDayConvention: BusinessDayConvention;
  compounding: CompoundingMethod;
  compoundingFrequency?: number;
  marketYield: number;
  isSynthetic: boolean;
  sourceLabel: string;
  userId?: mongoose.Types.ObjectId | null;
  isSharedSample: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bondSchema = new Schema<BondDocument>(
  {
    name: { type: String, required: true, trim: true },
    isin: { type: String, trim: true },
    issuer: { type: String, required: true, trim: true, default: 'Synthetic Issuer' },
    rating: { type: String, required: true, trim: true, default: 'AAA' },
    sector: { type: String, required: true, trim: true, default: 'Corporate' },
    faceValue: { type: Number, required: true },
    couponRate: { type: Number, required: true },
    issueDate: { type: String, required: true },
    settlementDate: { type: String, required: true },
    maturityDate: { type: String, required: true },
    firstCouponDate: { type: String },
    lastCouponDate: { type: String },
    couponFrequency: {
      type: String,
      enum: ['ANNUAL', 'SEMIANNUAL', 'QUARTERLY', 'ZERO'],
      required: true,
    },
    currency: { type: String, required: true, uppercase: true, default: 'INR' },
    dayCountConvention: {
      type: String,
      enum: ['ACT/ACT', 'ACT/ACT_ISDA', 'ACT/360', 'ACT/365', '30/360', '30E/360'],
      required: true,
    },
    paymentCalendar: {
      type: String,
      enum: ['NONE', 'MUMBAI_IN', 'NYSE', 'LONDON_UK', 'TARGET'],
      required: true,
      default: 'NONE',
    },
    businessDayConvention: {
      type: String,
      enum: ['UNADJUSTED', 'FOLLOWING', 'MODIFIED_FOLLOWING', 'PRECEDING'],
      required: true,
      default: 'UNADJUSTED',
    },
    compounding: {
      type: String,
      enum: ['PERIODIC', 'CONTINUOUS'],
      required: true,
      default: 'PERIODIC',
    },
    compoundingFrequency: { type: Number },
    marketYield: { type: Number, required: true },
    isSynthetic: { type: Boolean, required: true, default: false },
    sourceLabel: { type: String, required: true, default: 'USER_CREATED' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    isSharedSample: { type: Boolean, required: true, default: false, index: true },
  },
  { timestamps: true }
);

export const BondModel = mongoose.model<BondDocument>('Bond', bondSchema);
