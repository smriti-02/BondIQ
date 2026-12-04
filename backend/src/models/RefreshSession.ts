import mongoose, { Schema, type Document } from 'mongoose';

export interface RefreshSessionDocument extends Document {
  userId: mongoose.Types.ObjectId;
  tokenHash: string;
  familyId: string;
  rememberSession: boolean;
  expiresAt: Date;
  revokedAt?: Date | null;
  createdAt: Date;
}

const refreshSessionSchema = new Schema<RefreshSessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    rememberSession: { type: Boolean, required: true, default: false },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const RefreshSessionModel = mongoose.model<RefreshSessionDocument>(
  'RefreshSession',
  refreshSessionSchema
);
