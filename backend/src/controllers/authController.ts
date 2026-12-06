import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  getAuthUser,
  REFRESH_COOKIE_NAME,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import * as authService from '../services/authService.js';
import { loginSchema, registerSchema, userPreferencesSchema } from '../validators/schemas.js';

function setRefreshCookie(res: Response, token: string, maxAgeMs: number): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure || env.cookieSameSite === 'none',
    maxAge: maxAgeMs,
    path: '/api/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure || env.cookieSameSite === 'none',
    path: '/api/auth',
  });
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body);
    const session = await authService.registerUser(parsed);
    setRefreshCookie(res, session.refreshToken, session.refreshMaxAgeMs);
    res.status(201).json({
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body);
    const session = await authService.loginUser(parsed);
    setRefreshCookie(res, session.refreshToken, session.refreshMaxAgeMs);
    res.json({
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function loginDemo(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await authService.loginDemoUser();
    setRefreshCookie(res, session.refreshToken, session.refreshMaxAgeMs);
    res.json({
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawCookie = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    if (!rawCookie || !rawCookie.trim()) {
      clearRefreshCookie(res);
      res.status(204).send();
      return;
    }
    const session = await authService.refreshAuthSession(rawCookie);
    setRefreshCookie(res, session.refreshToken, session.refreshMaxAgeMs);
    res.json({
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawCookie = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    await authService.logoutSession(rawCookie);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function me(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authUser = getAuthUser(req);
    const user = await authService.getUserProfile(authUser.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authUser = getAuthUser(req);
    const parsed = userPreferencesSchema.parse(req.body);
    const user = await authService.updateUserPreferences(authUser.id, parsed);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}
