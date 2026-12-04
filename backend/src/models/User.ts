import mongoose, { Schema, type Document } from 'mongoose';

export type UserRole = 'USER' | 'DEMO';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserDocument extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  themePreference: ThemePreference;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['USER', 'DEMO'],
      required: true,
      default: 'USER',
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      required: true,
      default: 'light',
    },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
