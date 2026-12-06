import mongoose from 'mongoose';
import type { NextFunction, Request, Response } from 'express';
import { ENGINE_VERSION } from '@bondiq/engine';
import { getAuthUser, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { CalculationLogModel } from '../models/CalculationLog.js';
import * as analyticsService from '../services/analyticsService.js';
import * as bondService from '../services/bondService.js';
import * as marketDataService from '../services/marketDataService.js';
import * as pricingService from '../services/pricingService.js';
import {
  batchPriceSchema,
  bondInputSchema,
  calculatePriceSchema,
  createCurveSchema,
  createObservationSchema,
  demandElasticitySchema,
  priceWithCurveSchema,
  sensitivityAnalyzeSchema,
  solveYtmSchema,
} from '../validators/schemas.js';

function requireParamId(req: Request, label = 'id'): string {
  const raw = req.params[label];
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) {
    throw new HttpError(400, 'MISSING_ID', `Missing ${label} parameter`);
  }
  return val;
}

export function healthCheck(_req: Request, res: Response): void {
  res.json({
    status: 'ok',
    service: 'Wrappit API',
    engineVersion: ENGINE_VERSION,
    timestamp: new Date().toISOString(),
  });
}

// Bonds
export async function listBonds(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const items = await bondService.listBondsWithValuations(user.id);
    res.json({ bonds: items });
  } catch (err) {
    next(err);
  }
}

export async function getBond(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const id = requireParamId(req);
    const item = await bondService.getBondWithValuation(id, user.id);
    res.json(item);
  } catch (err) {
    next(err);
  }
}

export async function createBond(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = bondInputSchema.parse(req.body);
    const created = await bondService.createBond(parsed, user.id);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
}

export async function deleteBond(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const id = requireParamId(req);
    await bondService.deleteBond(id, user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Pricing
export async function calculatePrice(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = calculatePriceSchema.parse(req.body);
    const { result, logId } = await pricingService.executeAndLogPricing(parsed.bond, {
      userId: user.id,
      bondId: parsed.bondId,
      saveHistory: parsed.saveHistory,
    });
    res.json({ valuation: result, logId });
  } catch (err) {
    next(err);
  }
}

export async function solveYtm(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = solveYtmSchema.parse(req.body);
    const { result, logId } = await pricingService.executeAndLogYtm(
      {
        bond: parsed.bond,
        targetPrice: parsed.targetPrice,
        priceType: parsed.priceType,
      },
      { userId: user.id, bondId: parsed.bondId, saveHistory: parsed.saveHistory }
    );
    res.json({ ytm: result, logId });
  } catch (err) {
    next(err);
  }
}

export async function batchPrice(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = batchPriceSchema.parse(req.body);
    const result = await pricingService.executeAndLogBatch(parsed.items, {
      userId: user.id,
      saveHistory: parsed.saveHistory,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Sensitivity & Demand Elasticity
export async function analyzeSensitivity(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = sensitivityAnalyzeSchema.parse(req.body);
    const result = await pricingService.executeSensitivityAnalysis(parsed.bond, {
      userId: user.id,
      shocksBps: parsed.shocksBps,
      curveMinYield: parsed.curveMinYield,
      curveMaxYield: parsed.curveMaxYield,
      curveSteps: parsed.curveSteps,
      bondId: parsed.bondId,
      saveHistory: parsed.saveHistory,
    });
    res.json({ sensitivity: result });
  } catch (err) {
    next(err);
  }
}

export function computeDemandElasticity(req: Request, res: Response, next: NextFunction): void {
  try {
    const parsed = demandElasticitySchema.parse(req.body);
    const result = pricingService.executeDemandElasticity(parsed);
    res.json({ demandElasticity: result });
  } catch (err) {
    next(err);
  }
}

// Market Data
export async function listCurves(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const curves = await marketDataService.listMarketCurves(user.id);
    res.json({ curves });
  } catch (err) {
    next(err);
  }
}

export async function createCurve(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = createCurveSchema.parse(req.body);
    const curve = await marketDataService.createMarketCurve(
      parsed as unknown as Parameters<typeof marketDataService.createMarketCurve>[0],
      user.id
    );
    res.status(201).json({ curve });
  } catch (err) {
    next(err);
  }
}

export async function deleteCurve(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const id = requireParamId(req);
    await marketDataService.deleteMarketCurve(id, user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function listObservations(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const observations = await marketDataService.listMarketObservations(user.id);
    res.json({ observations });
  } catch (err) {
    next(err);
  }
}

export async function createObservation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = createObservationSchema.parse(req.body);
    const observation = await marketDataService.createMarketObservation(parsed, user.id);
    res.status(201).json({ observation });
  } catch (err) {
    next(err);
  }
}

export async function deleteObservation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const id = requireParamId(req);
    await marketDataService.deleteMarketObservation(id, user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function priceWithCurve(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const parsed = priceWithCurveSchema.parse(req.body);
    const result = await marketDataService.priceBondUsingCurve({
      userId: user.id,
      ...parsed,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Calculation History (User-isolated)
export async function listHistory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const limit = Math.min(200, Math.max(1, Number(req.query['limit'] ?? 50)));
    const status = req.query['status'] as string | undefined;
    const type = req.query['type'] as string | undefined;

    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(user.id),
    };
    if (status === 'SUCCESS' || status === 'ERROR') filter['status'] = status;
    if (type) filter['calculationType'] = type;

    const logs = await CalculationLogModel.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ history: logs });
  } catch (err) {
    next(err);
  }
}

export async function getHistoryItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const id = requireParamId(req);
    const log = await CalculationLogModel.findById(id).catch(() => null);
    if (!log) throw new HttpError(404, 'HISTORY_NOT_FOUND', `History record "${id}" not found`);
    if (String(log.userId) !== user.id) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this calculation record.');
    }
    res.json({ record: log });
  } catch (err) {
    next(err);
  }
}

// Dashboard Analytics (User-isolated)
export async function getDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = getAuthUser(req);
    const dashboard = await analyticsService.getDashboardAnalytics(user.id);
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
}
