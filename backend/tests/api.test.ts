import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/server.js';
import { seedDatabaseIfEmpty } from '../src/seed/syntheticData.js';

let mongod: MongoMemoryServer;
const app = createApp();
let authToken = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabaseIfEmpty(true);
  const demoRes = await request(app).post('/api/auth/demo');
  authToken = demoRes.body.accessToken as string;
});

function authHeader() {
  return { Authorization: `Bearer ${authToken}` };
}

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
  }
});

describe('BondIQ REST API Integration Tests', () => {
  it('GET /api/health returns ok status and engineVersion', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.engineVersion).toBe('1.0.0');
  });

  it('seeds >= 10 diverse synthetic bonds and returns valuations on GET /api/bonds', async () => {
    const res = await request(app).get('/api/bonds').set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body.bonds.length).toBeGreaterThanOrEqual(10);

    const statuses = new Set(res.body.bonds.map((b: { valuation: { pricingStatus: string } }) => b.valuation.pricingStatus));
    expect(statuses.has('PAR')).toBe(true);
    expect(statuses.has('PREMIUM')).toBe(true);
    expect(statuses.has('DISCOUNT')).toBe(true);

    const hasZero = res.body.bonds.some(
      (b: { bond: { couponFrequency: string } }) => b.bond.couponFrequency === 'ZERO'
    );
    expect(hasZero).toBe(true);
  });

  it('creates, retrieves, and deletes a custom bond via /api/bonds', async () => {
    const createRes = await request(app).post('/api/bonds').set(authHeader()).send({
      name: 'Test Custom Bond 7.5% 2029',
      issuer: 'Test Corp',
      faceValue: 10000,
      couponRate: 0.075,
      issueDate: '2025-01-01',
      settlementDate: '2025-01-01',
      maturityDate: '2029-01-01',
      couponFrequency: 'ANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'MUMBAI_IN',
      marketYield: 0.075,
    });

    expect(createRes.status).toBe(201);
    const id = createRes.body.bond._id;
    expect(createRes.body.valuation.cleanPrice).toBeCloseTo(10000, 5);

    const getRes = await request(app).get(`/api/bonds/${id}`).set(authHeader());
    expect(getRes.status).toBe(200);
    expect(getRes.body.bond.name).toBe('Test Custom Bond 7.5% 2029');

    const delRes = await request(app).delete(`/api/bonds/${id}`).set(authHeader());
    expect(delRes.status).toBe(204);
  });

  it('POST /api/pricing/calculate prices bond, saves history, and logs invalid requests', async () => {
    const calcRes = await request(app).post('/api/pricing/calculate').set(authHeader()).send({
      bond: {
        name: 'Prompt 5Y 8% Bond',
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
      saveHistory: true,
    });

    expect(calcRes.status).toBe(200);
    expect(calcRes.body.valuation.cleanPrice).toBeCloseTo(10000, 6);
    expect(calcRes.body.logId).toBeTruthy();

    // Verify retrieval from /api/history/:id
    const histRes = await request(app).get(`/api/history/${calcRes.body.logId}`).set(authHeader());
    expect(histRes.status).toBe(200);
    expect(histRes.body.record.status).toBe('SUCCESS');
    expect(histRes.body.record.outputSnapshot.cleanPrice).toBeCloseTo(10000, 6);

    // Invalid date order triggers 400 and logs ERROR in CalculationLog
    const badRes = await request(app).post('/api/pricing/calculate').set(authHeader()).send({
      bond: {
        name: 'Bad Date Bond',
        faceValue: 10000,
        couponRate: 0.08,
        issueDate: '2025-01-15',
        settlementDate: '2024-01-15',
        maturityDate: '2030-01-15',
        couponFrequency: 'ANNUAL',
        currency: 'INR',
        dayCountConvention: 'ACT/ACT',
        paymentCalendar: 'NONE',
        marketYield: 0.08,
      },
      saveHistory: true,
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('INVALID_DATE_ORDER');
  });

  it('POST /api/pricing/ytm and /api/pricing/batch work accurately', async () => {
    const ytmRes = await request(app).post('/api/pricing/ytm').set(authHeader()).send({
      bond: {
        faceValue: 10000,
        couponRate: 0.08,
        issueDate: '2025-01-15',
        settlementDate: '2025-01-15',
        maturityDate: '2030-01-15',
        couponFrequency: 'ANNUAL',
        currency: 'INR',
        dayCountConvention: 'ACT/ACT',
        paymentCalendar: 'NONE',
      },
      targetPrice: 10842.472757,
      priceType: 'CLEAN',
    });

    expect(ytmRes.status).toBe(200);
    expect(ytmRes.body.ytm.converged).toBe(true);
    expect(ytmRes.body.ytm.yieldToMaturity).toBeCloseTo(0.06, 5);

    const batchRes = await request(app).post('/api/pricing/batch').set(authHeader()).send({
      items: [
        {
          name: 'Batch 1',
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
        {
          name: 'Batch 2',
          faceValue: 10000,
          couponRate: 0.08,
          issueDate: '2025-01-15',
          settlementDate: '2025-01-15',
          maturityDate: '2030-01-15',
          couponFrequency: 'ANNUAL',
          currency: 'INR',
          dayCountConvention: 'ACT/ACT',
          paymentCalendar: 'NONE',
          marketYield: 0.1,
        },
      ],
    });
    expect(batchRes.status).toBe(200);
    expect(batchRes.body.count).toBe(2);
    expect(batchRes.body.results[0].valuation.cleanPrice).toBeCloseTo(10000, 6);
    expect(batchRes.body.results[1].valuation.cleanPrice).toBeLessThan(10000);
  });

  it('POST /api/sensitivity/analyze and /api/sensitivity/demand-elasticity return complete analytics', async () => {
    const sensRes = await request(app).post('/api/sensitivity/analyze').set(authHeader()).send({
      bond: {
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
    expect(sensRes.status).toBe(200);
    expect(sensRes.body.sensitivity.scenarios.length).toBeGreaterThanOrEqual(5);
    expect(sensRes.body.sensitivity.priceYieldCurve.length).toBeGreaterThan(10);

    const demandRes = await request(app).post('/api/sensitivity/demand-elasticity').set(authHeader()).send({
      mode: 'CONSTANT_ELASTICITY',
      basePrice: 10000,
      baseQuantity: 500,
      elasticityCoefficient: -1.4,
    });
    expect(demandRes.status).toBe(200);
    expect(demandRes.body.demandElasticity.calibratedElasticity).toBe(-1.4);
  });

  it('manages synthetic market curves, observations, curve pricing, and dashboard metrics', async () => {
    const curvesRes = await request(app).get('/api/market-data/curves').set(authHeader());
    expect(curvesRes.status).toBe(200);
    expect(curvesRes.body.curves.length).toBeGreaterThanOrEqual(4);
    const curveId = curvesRes.body.curves[0]._id;

    const pricedCurve = await request(app).post('/api/market-data/price-with-curve').set(authHeader()).send({
      curveId,
      creditSpreadBps: 100,
      marketLiquiditySpreadBps: 15,
      bond: {
        faceValue: 10000,
        couponRate: 0.08,
        issueDate: '2025-01-15',
        settlementDate: '2025-05-19',
        maturityDate: '2030-05-19',
        couponFrequency: 'SEMIANNUAL',
        currency: 'INR',
        dayCountConvention: 'ACT/365',
        paymentCalendar: 'MUMBAI_IN',
      },
    });
    expect(pricedCurve.status).toBe(200);
    expect(pricedCurve.body.totalSpreadBps).toBe(115);
    expect(pricedCurve.body.valuation.cleanPrice).toBeGreaterThan(0);

    const dashRes = await request(app).get('/api/analytics/dashboard').set(authHeader());
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.summary.totalBonds).toBeGreaterThanOrEqual(10);
    expect(dashRes.body.summary.totalCalculations).toBeGreaterThan(0);
    expect(dashRes.body.summary.errorCount).toBeGreaterThanOrEqual(1);
  });
});
