import mongoose, { Schema, type Document } from 'mongoose';

export type CalculationType =
  | 'PRICE'
  | 'YTM'
  | 'SENSITIVITY'
  | 'BATCH'
  | 'DEMAND_ELASTICITY';

export interface CalculationLogDocument extends Document {
  userId?: mongoose.Types.ObjectId | null;
  bondId?: string;
  bondName: string;
  calculationType: CalculationType;
  status: 'SUCCESS' | 'ERROR';
  errorCode?: string;
  errorMessage?: string;
  warnings: string[];
  inputSnapshot: Record<string, unknown>;
  outputSnapshot: Record<string, unknown>;
  processingTimeMs: number;
  createdAt: Date;
}

const calculationLogSchema = new Schema<CalculationLogDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    bondId: { type: String, index: true },
    bondName: { type: String, required: true, default: 'Ad-hoc Valuation' },
    calculationType: {
      type: String,
      enum: ['PRICE', 'YTM', 'SENSITIVITY', 'BATCH', 'DEMAND_ELASTICITY'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'ERROR'],
      required: true,
      index: true,
    },
    errorCode: { type: String },
    errorMessage: { type: String },
    warnings: { type: [String], default: [] },
    inputSnapshot: { type: Schema.Types.Mixed, required: true },
    outputSnapshot: { type: Schema.Types.Mixed, required: true, default: {} },
    processingTimeMs: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

calculationLogSchema.index({ createdAt: -1 });

export const CalculationLogModel = mongoose.model<CalculationLogDocument>(
  'CalculationLog',
  calculationLogSchema
);
