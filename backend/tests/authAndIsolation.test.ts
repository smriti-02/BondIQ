import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { UserModel } from '../src/models/User.js';
import { seedDatabaseIfEmpty } from '../src/seed/syntheticData.js';
import { createApp } from '../src/server.js';

let mongod: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabaseIfEmpty(true);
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

  it('supports refresh token rotation, detects reuse, and handles logout', async () => {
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

    // Replaying the old pre-rotation cookie -> fails with REFRESH_REUSED
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookies);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_REUSED');

    // Logout clears session
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(204);
    const afterLogout = await agent.post('/api/auth/refresh');
    expect(afterLogout.status).toBe(401);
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
