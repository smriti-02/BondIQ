import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const nodeEnv = process.env['NODE_ENV'] ?? 'development';

function resolveJwtSecret(envKey: string): string {
  const value = process.env[envKey]?.trim();
  if (value && value.length >= 16) {
    return value;
  }
  if (nodeEnv === 'production') {
    throw new Error(`${envKey} environment variable (>=16 chars) is required in production`);
  }
  // Ephemeral process-local secret for dev/test when env var is omitted
  return crypto.randomBytes(32).toString('hex');
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function parseCorsOrigins(raw: string | undefined): string[] | '*' {
  const value = (raw ?? 'http://localhost:5173').trim();
  if (value === '*') return '*';
  const origins = value
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  return origins.length > 0 ? origins : ['http://localhost:5173'];
}

export type CookieSameSite = 'lax' | 'strict' | 'none';

function resolveCookieSameSite(cookieSecure: boolean): CookieSameSite {
  const raw = process.env['COOKIE_SAME_SITE']?.trim().toLowerCase();
  if (raw === 'lax' || raw === 'strict' || raw === 'none') {
    return raw;
  }
  // Cross-origin Vercel -> Render HTTPS requests require SameSite=None; Secure
  if (nodeEnv === 'production' && cookieSecure) {
    return 'none';
  }
  return 'lax';
}

const cookieSecure =
  (process.env['COOKIE_SECURE'] ?? (nodeEnv === 'production' ? 'true' : 'false')) === 'true';

export const env = {
  nodeEnv,
  port: Number(process.env['PORT'] ?? 4000),
  mongodbUri: process.env['MONGODB_URI'] ?? 'mongodb://localhost:27017/bondiq',
  corsOrigin: process.env['CORS_ORIGIN'] ?? 'http://localhost:5173',
  corsOrigins: parseCorsOrigins(process.env['CORS_ORIGIN']),
  autoSeed: (process.env['AUTO_SEED'] ?? 'true').toLowerCase() === 'true',
  jwtAccessSecret: resolveJwtSecret('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: resolveJwtSecret('JWT_REFRESH_SECRET'),
  accessTokenTtl: process.env['JWT_ACCESS_TTL'] ?? '15m',
  cookieSecure,
  cookieSameSite: resolveCookieSameSite(cookieSecure),
};
