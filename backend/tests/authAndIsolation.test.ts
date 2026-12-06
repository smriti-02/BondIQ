import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { RefreshSessionModel } from '../src/models/RefreshSession.js';
import { UserModel } from '../src/models/User.js';
import { seedDatabaseIfEmpty } from '../src/seed/syntheticData.js';
import { createApp } from '../src/server.js';
import { hashRefreshToken } from '../src/services/authService.js';

let mongod: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabaseIfEmpty(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
  }
});

describe('BondIQ JWT Authentication & Per-User Data Isolation', () => {
  it('rejects unauthenticated requests to protected endpoints', async () => {
    const endpoints = [
      request(app).get('/api/bonds'),
      request(app).get('/api/history'),
      request(app).get('/api/analytics/dashboard'),
      request(app).get('/api/auth/me'),
      request(app).post('/api/pricing/calculate').send({}),
    ];

    for (const reqPromise of endpoints) {
      const res = await reqPromise;
      expect(res.status).toBe(401);
    }
  });

  it('registers a new user, hashes password with bcrypt, and rejects duplicate emails', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      fullName: 'Aarav Mehta',
      email: 'aarav@example.com',
      password: 'StrongPassword#2026',
      confirmPassword: 'StrongPassword#2026',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.accessToken).toBeTruthy();
    expect(regRes.body.user.email).toBe('aarav@example.com');
    expect(regRes.body.user.role).toBe('USER');
    expect(regRes.headers['set-cookie']?.some((c: string) => c.includes('bondiq_refresh='))).toBe(true);

    const dbUser = await UserModel.findOne({ email: 'aarav@example.com' });
    expect(dbUser).toBeTruthy();
    expect(dbUser!.passwordHash).not.toBe('StrongPassword#2026');
    expect(await bcrypt.compare('StrongPassword#2026', dbUser!.passwordHash)).toBe(true);

    const dupRes = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate User',
      email: 'AARAV@example.com',
      password: 'AnotherPassword#2026',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('handles concurrent duplicate-key registration races with 409 EMAIL_EXISTS', async () => {
    const raceEmail = `race-${Date.now()}@wrappit.test`;
    const [resA, resB] = await Promise.all([
      request(app).post('/api/auth/register').send({
        fullName: 'Race User A',
        email: raceEmail,
        password: 'StrongPassword#2026',
      }),
      request(app).post('/api/auth/register').send({
        fullName: 'Race User B',
        email: `  ${raceEmail.toUpperCase()}  `,
        password: 'StrongPassword#2026',
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const conflictRes = resA.status === 409 ? resA : resB;
    expect(conflictRes.body.error.code).toBe('EMAIL_EXISTS');

    const count = await UserModel.countDocuments({ email: raceEmail });
    expect(count).toBe(1);

    // Deterministic simulated MongoServerError E11000 from UserModel.create
    vi.spyOn(UserModel, 'create').mockRejectedValueOnce(
      Object.assign(new Error('E11000 duplicate key error collection: users index: email_1'), {
        code: 11000,
      })
    );
    const dupKeyRes = await request(app).post('/api/auth/register').send({
      fullName: 'Simulated Race',
      email: `sim-race-${Date.now()}@wrappit.test`,
      password: 'StrongPassword#2026',
    });
    expect(dupKeyRes.status).toBe(409);
    expect(dupKeyRes.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('returns generic 500 INTERNAL_ERROR for non-duplicate DB failures and logs diagnostics safely', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(UserModel, 'create').mockRejectedValueOnce(
      Object.assign(
        new Error('Connection lost to mongodb+srv://dbuser:SuperSecretPass@cluster.mongodb.net/bondiq'),
        { name: 'MongoNetworkError', code: 89 }
      )
    );

    const res = await request(app).post('/api/auth/register').send({
      fullName: 'DB Fail User',
      email: `dbfail-${Date.now()}@wrappit.test`,
      password: 'VerySecretPassword#99',
    });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.body.error.message).toBe(
      'An unexpected internal error occurred. Please try again later.'
    );
    expect(JSON.stringify(res.body)).not.toContain('SuperSecretPass');
    expect(JSON.stringify(res.body)).not.toContain('MongoNetworkError');

    expect(errorSpy).toHaveBeenCalled();
    const loggedPayload = JSON.stringify(errorSpy.mock.calls[0]);
    expect(loggedPayload).toContain('POST');
    expect(loggedPayload).toContain('/api/auth/register');
    expect(loggedPayload).toContain('MongoNetworkError');
    expect(loggedPayload).toContain('89');
    expect(loggedPayload).not.toContain('SuperSecretPass');
    expect(loggedPayload).not.toContain('VerySecretPassword#99');
  });

  it('cleans up partial user safely when refresh-session creation fails and preserves error if cleanup fails', async () => {
    const partialEmail = `partial-${Date.now()}@wrappit.test`;
    vi.spyOn(RefreshSessionModel, 'create').mockRejectedValueOnce(
      new Error('Simulated refresh session store outage')
    );

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Partial User',
      email: partialEmail,
      password: 'StrongPassword#2026',
    });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');

    // Compensating cleanup removed the orphaned user so retry registration succeeds cleanly
    const orphan = await UserModel.findOne({ email: partialEmail });
    expect(orphan).toBeNull();
    // Existing users (like seeded demo user) remain untouched
    const demoStillExists = await UserModel.findOne({ email: 'demo@bondiq.app' });
    expect(demoStillExists).not.toBeNull();

    // Now simulate BOTH refresh session failure AND compensating deleteOne failure
    const doubleFailEmail = `doublefail-${Date.now()}@wrappit.test`;
    vi.spyOn(RefreshSessionModel, 'create').mockRejectedValueOnce(
      new Error('Primary session insert failed')
    );
    vi.spyOn(UserModel, 'deleteOne').mockRejectedValueOnce(
      new Error('Cleanup deleteOne failed')
    );

    const doubleFailRes = await request(app).post('/api/auth/register').send({
      fullName: 'Double Fail User',
      email: doubleFailEmail,
      password: 'StrongPassword#2026',
    });
    expect(doubleFailRes.status).toBe(500);
    expect(doubleFailRes.body.error.code).toBe('INTERNAL_ERROR');

    const allErrorLogs = errSpy.mock.calls.map((c) => JSON.stringify(c)).join('\n');
    expect(allErrorLogs).toContain('Compensating user cleanup failed');
    expect(allErrorLogs).toContain('Primary session insert failed');
  });

  it('rejects invalid login credentials and signs in valid users and seeded demo user', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'WrongPassword',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.error.message).toBe('Invalid email or password.');

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'StrongPassword#2026',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.accessToken).toBeTruthy();

    const demoBtnRes = await request(app).post('/api/auth/demo');
    expect(demoBtnRes.status).toBe(200);
    expect(demoBtnRes.body.user.email).toBe('demo@bondiq.app');
    expect(demoBtnRes.body.user.role).toBe('DEMO');

    const demoCredRes = await request(app).post('/api/auth/login').send({
      email: 'demo@bondiq.app',
      password: 'BondIQ@Demo2026',
    });
    expect(demoCredRes.status).toBe(200);
    expect(demoCredRes.body.user.role).toBe('DEMO');
  });

  it('rejects expired JWT access tokens explicitly', async () => {
    const expiredToken = jwt.sign(
      { email: 'aarav@example.com', role: 'USER' },
      env.jwtAccessSecret,
      { subject: '507f1f77bcf86cd799439011', expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('handles absent refresh cookie with 204, validates/rotates/detects reuse, rejects invalid/expired, and handles logout', async () => {
    // No cookie -> 204 No Content with empty body
    const noCookieRes = await request(app).post('/api/auth/refresh');
    expect(noCookieRes.status).toBe(204);
    expect(noCookieRes.text).toBe('');

    // Invalid cookie -> 401 INVALID_REFRESH_TOKEN
    const invalidCookieRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', ['bondiq_refresh=not-a-valid-token']);
    expect(invalidCookieRes.status).toBe(401);
    expect(invalidCookieRes.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'StrongPassword#2026',
    });
    expect(loginRes.status).toBe(200);
    const firstCookies = loginRes.headers['set-cookie'] as unknown as string[];

    // Refresh once -> succeeds and rotates cookie
    const refRes = await agent.post('/api/auth/refresh');
    expect(refRes.status).toBe(200);
    expect(refRes.body.accessToken).toBeTruthy();
    const rotatedCookies = refRes.headers['set-cookie'] as unknown as string[];
    expect(rotatedCookies[0]).toContain('bondiq_refresh=');
    expect(rotatedCookies[0]).not.toBe(firstCookies[0]);

    // Replaying the old pre-rotation cookie -> fails with REFRESH_REUSED
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookies);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_REUSED');

    // Expired refresh session -> fails with REFRESH_EXPIRED
    const aarav = await UserModel.findOne({ email: 'aarav@example.com' });
    const expiredRawToken = 'expired-test-token-value-123456';
    await RefreshSessionModel.create({
      userId: aarav!._id,
      tokenHash: hashRefreshToken(expiredRawToken),
      familyId: 'expired-family-id',
      rememberSession: false,
      expiresAt: new Date(Date.now() - 60_000),
    });
    const expiredRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`bondiq_refresh=${expiredRawToken}`]);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('REFRESH_EXPIRED');

    // Logout clears session cookie, and subsequent refresh without cookie returns 204
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(204);
    expect(logoutRes.headers['set-cookie']?.some((c: string) => c.includes('bondiq_refresh=;'))).toBe(
      true
    );
    const afterLogout = await agent.post('/api/auth/refresh');
    expect(afterLogout.status).toBe(204);
    expect(afterLogout.text).toBe('');
  });

  it('enforces strict per-user isolation on custom bonds, calculations, and history', async () => {
    const userARes = await request(app).post('/api/auth/register').send({
      fullName: 'User Alpha',
      email: 'alpha@bondiq.test',
      password: 'PasswordAlpha#1',
    });
    const userBRes = await request(app).post('/api/auth/register').send({
      fullName: 'User Beta',
      email: 'beta@bondiq.test',
      password: 'PasswordBeta#1',
    });
    const tokenA = userARes.body.accessToken as string;
    const tokenB = userBRes.body.accessToken as string;

    // User A creates a private bond & prices a calculation
    const bondARes = await request(app)
      .post('/api/bonds')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Alpha Private Note 9% 2029',
        faceValue: 10000,
        couponRate: 0.09,
        issueDate: '2025-01-01',
        settlementDate: '2025-01-01',
        maturityDate: '2029-01-01',
        couponFrequency: 'ANNUAL',
        currency: 'INR',
        dayCountConvention: 'ACT/ACT',
        paymentCalendar: 'NONE',
        marketYield: 0.085,
      });
    expect(bondARes.status).toBe(201);
    const privateBondId = bondARes.body.bond._id as string;

    const calcARes = await request(app)
      .post('/api/pricing/calculate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        bond: {
          name: 'Alpha Secret Calculation',
          faceValue: 10000,
          couponRate: 0.08,
          issueDate: '2025-01-15',
          settlementDate: '2025-01-15',
          maturityDate: '2030-01-15',
          couponFrequency: 'ANNUAL',
          currency: 'INR',
          dayCountConvention: 'ACT/ACT',
          paymentCalendar: 'NONE',
          marketYield: 0.08,
        },
      });
    expect(calcARes.status).toBe(200);
    const calcLogId = calcARes.body.logId as string;

    // User B sees shared synthetic bonds, NOT Alpha's private bond or history
    const listB = await request(app)
      .get('/api/bonds')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.bonds.length).toBeGreaterThanOrEqual(12);
    expect(
      listB.body.bonds.some((b: { bond: { _id: string } }) => b.bond._id === privateBondId)
    ).toBe(false);

    const directBondB = await request(app)
      .get(`/api/bonds/${privateBondId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(directBondB.status).toBe(403);

    const deleteBondB = await request(app)
      .delete(`/api/bonds/${privateBondId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteBondB.status).toBe(403);

    const historyB = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(historyB.status).toBe(200);
    expect(historyB.body.history).toHaveLength(0);

    const directHistB = await request(app)
      .get(`/api/history/${calcLogId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(directHistB.status).toBe(403);
  });
});
