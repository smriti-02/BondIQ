import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type mongoose from 'mongoose';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';
import { RefreshSessionModel } from '../models/RefreshSession.js';
import { UserModel, type ThemePreference, type UserDocument } from '../models/User.js';

export const DEMO_USER_EMAIL = 'demo@bondiq.app';
export const DEMO_USER_PASSWORD = process.env['DEMO_USER_PASSWORD'] ?? 'BondIQ@Demo2026';

export interface PublicUserDto {
  id: string;
  fullName: string;
  email: string;
  role: 'USER' | 'DEMO';
  themePreference: ThemePreference;
  createdAt: string;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  refreshMaxAgeMs: number;
  user: PublicUserDto;
}

const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 6 : 10;

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHmac('sha256', env.jwtRefreshSecret).update(rawToken).digest('hex');
}

export function toPublicUser(user: UserDocument): PublicUserDto {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    themePreference: user.themePreference,
    createdAt: user.createdAt.toISOString(),
  };
}

function issueAccessToken(user: UserDocument): string {
  return jwt.sign(
    {
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      themePreference: user.themePreference,
    },
    env.jwtAccessSecret,
    {
      subject: String(user._id),
      expiresIn: env.accessTokenTtl as jwt.SignOptions['expiresIn'],
    }
  );
}

async function createRefreshSession(
  userId: mongoose.Types.ObjectId,
  rememberSession: boolean,
  familyId?: string
): Promise<{ refreshToken: string; maxAgeMs: number }> {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const days = rememberSession ? 30 : 7;
  const maxAgeMs = days * 24 * 60 * 60 * 1000;
  await RefreshSessionModel.create({
    userId,
    tokenHash: hashRefreshToken(rawToken),
    familyId: familyId ?? crypto.randomUUID(),
    rememberSession,
    expiresAt: new Date(Date.now() + maxAgeMs),
  });
  return { refreshToken: rawToken, maxAgeMs };
}

function isDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === 11000 || record.cause?.code === 11000;
}

export async function registerUser(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<AuthSessionResult> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail });
  if (existing) {
    throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(params.password, BCRYPT_ROUNDS);
  let user: UserDocument;
  try {
    user = await UserModel.create({
      fullName: params.fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
      themePreference: 'light',
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }
    throw err;
  }

  try {
    const accessToken = issueAccessToken(user);
    const { refreshToken, maxAgeMs } = await createRefreshSession(
      user._id as mongoose.Types.ObjectId,
      true
    );

    return {
      accessToken,
      refreshToken,
      refreshMaxAgeMs: maxAgeMs,
      user: toPublicUser(user),
    };
  } catch (sessionErr) {
    // Compensating cleanup targets only the exact user document created above
    try {
      await UserModel.deleteOne({ _id: user._id });
    } catch (cleanupErr) {
      const cleanupCode =
        cleanupErr && typeof cleanupErr === 'object' && 'code' in cleanupErr
          ? (cleanupErr as { code?: unknown }).code
          : undefined;
      console.error('[auth:register] Compensating user cleanup failed', {
        userId: String(user._id),
        errorName: cleanupErr instanceof Error ? cleanupErr.name : typeof cleanupErr,
        ...(cleanupCode !== undefined ? { errorCode: cleanupCode } : {}),
        errorMessage: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
      });
    }
    throw sessionErr;
  }
}

export async function loginUser(params: {
  email: string;
  password: string;
  rememberSession?: boolean;
}): Promise<AuthSessionResult> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail });

  // Generic error message prevents user enumeration
  if (!user || !user.isActive) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const valid = await bcrypt.compare(params.password, user.passwordHash);
  if (!valid) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const remember = params.rememberSession ?? true;
  const accessToken = issueAccessToken(user);
  const { refreshToken, maxAgeMs } = await createRefreshSession(
    user._id as mongoose.Types.ObjectId,
    remember
  );

  return {
    accessToken,
    refreshToken,
    refreshMaxAgeMs: maxAgeMs,
    user: toPublicUser(user),
  };
}

export async function loginDemoUser(): Promise<AuthSessionResult> {
  const demo = await UserModel.findOne({ email: DEMO_USER_EMAIL, role: 'DEMO' });
  if (!demo) {
    throw new HttpError(503, 'DEMO_UNAVAILABLE', 'Demonstration account is not seeded.');
  }
  const accessToken = issueAccessToken(demo);
  const { refreshToken, maxAgeMs } = await createRefreshSession(
    demo._id as mongoose.Types.ObjectId,
    false
  );
  return {
    accessToken,
    refreshToken,
    refreshMaxAgeMs: maxAgeMs,
    user: toPublicUser(demo),
  };
}

export async function refreshAuthSession(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new HttpError(401, 'NO_REFRESH_TOKEN', 'Session refresh token not provided.');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const session = await RefreshSessionModel.findOne({ tokenHash });
  if (!session) {
    throw new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session is invalid.');
  }

  // Reuse detection: if token was already revoked, revoke entire family
  if (session.revokedAt) {
    await RefreshSessionModel.updateMany(
      { familyId: session.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new HttpError(401, 'REFRESH_REUSED', 'Session expired for security. Please sign in again.');
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.revokedAt = new Date();
    await session.save();
    throw new HttpError(401, 'REFRESH_EXPIRED', 'Refresh session has expired. Please sign in again.');
  }

  const user = await UserModel.findById(session.userId);
  if (!user || !user.isActive) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Account is inactive or unavailable.');
  }

  // Rotate refresh token
  session.revokedAt = new Date();
  await session.save();

  const accessToken = issueAccessToken(user);
  const { refreshToken, maxAgeMs } = await createRefreshSession(
    user._id as mongoose.Types.ObjectId,
    session.rememberSession,
    session.familyId
  );

  return {
    accessToken,
    refreshToken,
    refreshMaxAgeMs: maxAgeMs,
    user: toPublicUser(user),
  };
}

export async function logoutSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashRefreshToken(rawRefreshToken);
  await RefreshSessionModel.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function getUserProfile(userId: string): Promise<PublicUserDto> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  return toPublicUser(user);
}

export async function updateUserPreferences(
  userId: string,
  prefs: { themePreference?: ThemePreference; fullName?: string }
): Promise<PublicUserDto> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  if (prefs.themePreference) {
    user.themePreference = prefs.themePreference;
  }
  if (prefs.fullName) {
    user.fullName = prefs.fullName.trim();
  }
  await user.save();
  return toPublicUser(user);
}
