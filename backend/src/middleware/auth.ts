import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from './errorHandler.js';
import type { ThemePreference, UserRole } from '../models/User.js';

export const REFRESH_COOKIE_NAME = 'bondiq_refresh';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  themePreference: ThemePreference;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    },
  },
});

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required. Please sign in.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(new HttpError(401, 'UNAUTHORIZED', 'Missing access token.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret) as {
      sub?: string;
      email?: string;
      fullName?: string;
      role?: UserRole;
      themePreference?: ThemePreference;
    };
    if (!decoded.sub || !decoded.email) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Invalid token payload.'));
      return;
    }
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      fullName: decoded.fullName ?? 'Wrappit User',
      role: decoded.role ?? 'USER',
      themePreference: decoded.themePreference ?? 'light',
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new HttpError(401, 'TOKEN_EXPIRED', 'Session access token has expired.'));
      return;
    }
    next(new HttpError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.'));
  }
}

export function getAuthUser(req: AuthenticatedRequest): AuthenticatedUser {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  return req.user;
}
