import mongoose from 'mongoose';
import {
  computeSpreadAdjustedYield,
  yearFraction,
  type BondInput,
  type BondValuationResult,
} from '@bondiq/engine';
import { HttpError } from '../middleware/errorHandler.js';
import { MarketCurveModel, type MarketCurveDocument } from '../models/MarketCurve.js';
import {
  MarketObservationModel,
  type MarketObservationDocument,
} from '../models/MarketObservation.js';
import { executeAndLogPricing } from './pricingService.js';

function visibilityFilter(userId: string) {
  const objId = new mongoose.Types.ObjectId(userId);
  return { $or: [{ isSharedSample: true }, { userId: objId }] };
}

export async function listMarketCurves(userId: string): Promise<MarketCurveDocument[]> {
  return MarketCurveModel.find(visibilityFilter(userId)).sort({ currency: 1, curveType: 1, name: 1 });
}

export async function createMarketCurve(
  payload: Omit<MarketCurveDocument, keyof Document> & Record<string, unknown>,
  userId: string
): Promise<MarketCurveDocument> {
  const points = [
    ...(payload['points'] as Array<{ tenorYears: number; tenorLabel: string; rate: number }>),
  ].sort((a, b) => a.tenorYears - b.tenorYears);
  return MarketCurveModel.create({
    ...payload,
    currency: String(payload['currency']).toUpperCase(),
    isSynthetic: true,
    userId: new mongoose.Types.ObjectId(userId),
    isSharedSample: false,
    points,
  });
}

export async function deleteMarketCurve(id: string, userId: string): Promise<void> {
  const doc = await MarketCurveModel.findById(id).catch(() => null);
  if (!doc) {
    throw new HttpError(404, 'CURVE_NOT_FOUND', `Market curve "${id}" not found`);
  }
  if (doc.isSharedSample || String(doc.userId) !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only your own uploaded curves can be deleted.');
  }
  await MarketCurveModel.findByIdAndDelete(id);
}

export async function listMarketObservations(userId: string): Promise<MarketObservationDocument[]> {
  return MarketObservationModel.find(visibilityFilter(userId)).sort({
    observationType: 1,
    tenorYears: 1,
  });
}

export async function createMarketObservation(
  payload: Record<string, unknown>,
  userId: string
): Promise<MarketObservationDocument> {
  return MarketObservationModel.create({
    ...payload,
    currency: String(payload['currency']).toUpperCase(),
    isSynthetic: true,
    userId: new mongoose.Types.ObjectId(userId),
    isSharedSample: false,
  });
}

export async function deleteMarketObservation(id: string, userId: string): Promise<void> {
  const doc = await MarketObservationModel.findById(id).catch(() => null);
  if (!doc) {
    throw new HttpError(404, 'OBSERVATION_NOT_FOUND', `Market observation "${id}" not found`);
  }
  if (doc.isSharedSample || String(doc.userId) !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only your own market observations can be deleted.');
  }
  await MarketObservationModel.findByIdAndDelete(id);
}

export async function priceBondUsingCurve(params: {
  userId: string;
  bond: Omit<BondInput, 'marketYield'>;
  curveId: string;
  creditSpreadBps: number;
  marketLiquiditySpreadBps: number;
  saveHistory?: boolean;
}): Promise<{
  curveName: string;
  remainingTenorYears: number;
  benchmarkRate: number;
  totalSpreadBps: number;
  allInYield: number;
  valuation: BondValuationResult;
}> {
  const curve = await MarketCurveModel.findById(params.curveId).catch(() => null);
  if (!curve) {
    throw new HttpError(404, 'CURVE_NOT_FOUND', `Market curve "${params.curveId}" not found`);
  }
  if (!curve.isSharedSample && String(curve.userId) !== params.userId) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this market curve.');
  }

  const yf = yearFraction(
    params.bond.settlementDate,
    params.bond.maturityDate,
    params.bond.dayCountConvention
  );
  const remainingTenorYears = Number(yf.toFixed(6));

  const spreadCalc = computeSpreadAdjustedYield(
    { points: curve.points },
    remainingTenorYears,
    params.creditSpreadBps,
    params.marketLiquiditySpreadBps
  );

  const fullBond: BondInput = {
    ...params.bond,
    marketYield: spreadCalc.allInYield,
  };

  const { result } = await executeAndLogPricing(fullBond, {
    userId: params.userId,
    saveHistory: params.saveHistory,
  });

  return {
    curveName: curve.name,
    remainingTenorYears,
    benchmarkRate: spreadCalc.benchmarkRate,
    totalSpreadBps: params.creditSpreadBps + params.marketLiquiditySpreadBps,
    allInYield: spreadCalc.allInYield,
    valuation: result,
  };
}
