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

export const env = {
  nodeEnv,
  port: Number(process.env['PORT'] ?? 4000),
  mongodbUri: process.env['MONGODB_URI'] ?? 'mongodb://localhost:27017/bondiq',
  corsOrigin: process.env['CORS_ORIGIN'] ?? 'http://localhost:5173',
  autoSeed: (process.env['AUTO_SEED'] ?? 'true').toLowerCase() === 'true',
  jwtAccessSecret: resolveJwtSecret('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: resolveJwtSecret('JWT_REFRESH_SECRET'),
  accessTokenTtl: process.env['JWT_ACCESS_TTL'] ?? '15m',
  cookieSecure: (process.env['COOKIE_SECURE'] ?? (nodeEnv === 'production' ? 'true' : 'false')) === 'true',
};
