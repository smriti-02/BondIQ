import mongoose, { Schema, type Document } from 'mongoose';

export interface MarketObservationDocument extends Document {
  observationType: 'BENCHMARK_RATE' | 'CREDIT_SPREAD' | 'MARKET_SPREAD';
  name: string;
  currency: string;
  rating?: string;
  tenorLabel: string;
  tenorYears: number;
  value: number;
  unit: 'DECIMAL_RATE' | 'BPS';
  observedAt: string;
  isSynthetic: boolean;
  sourceLabel: string;
  userId?: mongoose.Types.ObjectId | null;
  isSharedSample: boolean;
  createdAt: Date;
}

const marketObservationSchema = new Schema<MarketObservationDocument>(
  {
    observationType: {
      type: String,
      enum: ['BENCHMARK_RATE', 'CREDIT_SPREAD', 'MARKET_SPREAD'],
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true },
    rating: { type: String, trim: true },
    tenorLabel: { type: String, required: true },
    tenorYears: { type: Number, required: true },
    value: { type: Number, required: true },
    unit: {
      type: String,
      enum: ['DECIMAL_RATE', 'BPS'],
      required: true,
    },
    observedAt: { type: String, required: true },
    isSynthetic: { type: Boolean, required: true, default: true },
    sourceLabel: { type: String, required: true, default: 'SYNTHETIC_SAMPLE_DATA' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    isSharedSample: { type: Boolean, required: true, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MarketObservationModel = mongoose.model<MarketObservationDocument>(
  'MarketObservation',
  marketObservationSchema
);
