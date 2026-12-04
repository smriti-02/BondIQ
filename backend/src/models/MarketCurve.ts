import mongoose, { Schema, type Document } from 'mongoose';

export interface MarketCurvePoint {
  tenorYears: number;
  tenorLabel: string;
  rate: number;
}

export interface MarketCurveDocument extends Document {
  name: string;
  currency: string;
  curveType: 'SOVEREIGN' | 'CORPORATE' | 'SWAP';
  asOfDate: string;
  isSynthetic: boolean;
  sourceLabel: string;
  userId?: mongoose.Types.ObjectId | null;
  isSharedSample: boolean;
  points: MarketCurvePoint[];
  createdAt: Date;
  updatedAt: Date;
}

const marketCurveSchema = new Schema<MarketCurveDocument>(
  {
    name: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true },
    curveType: {
      type: String,
      enum: ['SOVEREIGN', 'CORPORATE', 'SWAP'],
      required: true,
    },
    asOfDate: { type: String, required: true },
    isSynthetic: { type: Boolean, required: true, default: true },
    sourceLabel: { type: String, required: true, default: 'SYNTHETIC_SAMPLE_DATA' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    isSharedSample: { type: Boolean, required: true, default: false, index: true },
    points: [
      {
        _id: false,
        tenorYears: { type: Number, required: true },
        tenorLabel: { type: String, required: true },
        rate: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

export const MarketCurveModel = mongoose.model<MarketCurveDocument>(
  'MarketCurve',
  marketCurveSchema
);
