import mongoose from 'mongoose';
import {
  analyzeBondSensitivity,
  modelDemandElasticity,
  priceBond,
  solveYieldToMaturity,
  type BondInput,
  type BondValuationResult,
  type DemandElasticityConfig,
  type DemandElasticityResult,
  type SensitivityAnalysisResult,
  type YtmSolveRequest,
  type YtmSolveResult,
} from '@bondiq/engine';
import { CalculationLogModel } from '../models/CalculationLog.js';

export async function executeAndLogPricing(
  bond: BondInput,
  options: { userId: string; bondId?: string; saveHistory?: boolean }
): Promise<{ result: BondValuationResult; logId?: string }> {
  const start = performance.now();
  const userObjId = new mongoose.Types.ObjectId(options.userId);
  try {
    const result = priceBond(bond);
    let logId: string | undefined;

    if (options.saveHistory !== false) {
      const log = await CalculationLogModel.create({
        userId: userObjId,
        bondId: options.bondId ?? bond.id,
        bondName:
          bond.name ?? `${bond.currency} ${(Number(bond.couponRate) * 100).toFixed(2)}% ${bond.maturityDate}`,
        calculationType: 'PRICE',
        status: 'SUCCESS',
        warnings: result.warnings,
        inputSnapshot: bond as unknown as Record<string, unknown>,
        outputSnapshot: {
          cleanPrice: result.cleanPrice,
          dirtyPrice: result.dirtyPrice,
          accruedInterest: result.accruedInterest,
          yieldToMaturity: result.yieldToMaturity,
          macaulayDuration: result.macaulayDuration,
          modifiedDuration: result.modifiedDuration,
          convexity: result.convexity,
          dv01: result.dv01,
          pricingStatus: result.pricingStatus,
          currency: result.currency,
          breakdown: result.breakdown,
        },
        processingTimeMs: result.computeTimeMs,
      });
      logId = String(log._id);
    }

    return { result, logId };
  } catch (err) {
    const elapsed = Number((performance.now() - start).toFixed(4));
    const errorCode =
      err instanceof Error && 'code' in err ? String((err as { code: unknown }).code) : 'PRICING_ERROR';
    const errorMessage = err instanceof Error ? err.message : 'Pricing calculation failed';

    if (options.saveHistory !== false) {
      await CalculationLogModel.create({
        userId: userObjId,
        bondId: options.bondId ?? bond.id,
        bondName: bond.name ?? 'Failed Valuation',
        calculationType: 'PRICE',
        status: 'ERROR',
        errorCode,
        errorMessage,
        warnings: [],
        inputSnapshot: bond as unknown as Record<string, unknown>,
        outputSnapshot: {},
        processingTimeMs: elapsed,
      });
    }
    throw err;
  }
}

export async function executeAndLogYtm(
  request: YtmSolveRequest,
  options: { userId: string; bondId?: string; saveHistory?: boolean }
): Promise<{ result: YtmSolveResult; logId?: string }> {
  const start = performance.now();
  const userObjId = new mongoose.Types.ObjectId(options.userId);
  try {
    const result = solveYieldToMaturity(request);
    const elapsed = Number((performance.now() - start).toFixed(4));
    let logId: string | undefined;

    if (options.saveHistory !== false) {
      const log = await CalculationLogModel.create({
        userId: userObjId,
        bondId: options.bondId ?? request.bond.id,
        bondName:
          request.bond.name ??
          `${request.bond.currency} YTM Solve (${request.priceType ?? 'CLEAN'}=${request.targetPrice})`,
        calculationType: 'YTM',
        status: 'SUCCESS',
        warnings: result.valuation.warnings,
        inputSnapshot: request as unknown as Record<string, unknown>,
        outputSnapshot: {
          yieldToMaturity: result.yieldToMaturity,
          yieldToMaturityPercent: result.yieldToMaturityPercent,
          cleanPrice: result.cleanPrice,
          dirtyPrice: result.dirtyPrice,
          accruedInterest: result.accruedInterest,
          iterations: result.iterations,
          solverMethod: result.solverMethod,
          residualPriceError: result.residualPriceError,
        },
        processingTimeMs: elapsed,
      });
      logId = String(log._id);
    }

    return { result, logId };
  } catch (err) {
    const elapsed = Number((performance.now() - start).toFixed(4));
    const errorCode =
      err instanceof Error && 'code' in err ? String((err as { code: unknown }).code) : 'YTM_ERROR';
    const errorMessage = err instanceof Error ? err.message : 'YTM solve failed';

    if (options.saveHistory !== false) {
      await CalculationLogModel.create({
        userId: userObjId,
        bondId: options.bondId ?? request.bond.id,
        bondName: request.bond.name ?? 'Failed YTM Solve',
        calculationType: 'YTM',
        status: 'ERROR',
        errorCode,
        errorMessage,
        warnings: [],
        inputSnapshot: request as unknown as Record<string, unknown>,
        outputSnapshot: {},
        processingTimeMs: elapsed,
      });
    }
    throw err;
  }
}

export async function executeAndLogBatch(
  items: BondInput[],
  options: { userId: string; saveHistory?: boolean }
): Promise<{
  count: number;
  totalTimeMs: number;
  averageTimeMs: number;
  results: Array<{ index: number; name?: string; valuation: BondValuationResult }>;
  logId?: string;
}> {
  const start = performance.now();
  const results = items.map((bond, index) => ({
    index,
    name: bond.name,
    valuation: priceBond(bond),
  }));
  const totalTimeMs = Number((performance.now() - start).toFixed(4));
  const averageTimeMs = Number((totalTimeMs / items.length).toFixed(4));

  let logId: string | undefined;
  if (options.saveHistory !== false) {
    const log = await CalculationLogModel.create({
      userId: new mongoose.Types.ObjectId(options.userId),
      bondName: `Batch Valuation (${items.length} bonds)`,
      calculationType: 'BATCH',
      status: 'SUCCESS',
      warnings: [],
      inputSnapshot: { itemCount: items.length, sampleFirst: items[0] },
      outputSnapshot: {
        count: results.length,
        totalTimeMs,
        averageTimeMs,
        firstCleanPrice: results[0]?.valuation.cleanPrice,
      },
      processingTimeMs: totalTimeMs,
    });
    logId = String(log._id);
  }

  return { count: results.length, totalTimeMs, averageTimeMs, results, logId };
}

export async function executeSensitivityAnalysis(
  bond: BondInput,
  options: {
    userId: string;
    shocksBps?: number[];
    curveMinYield?: number;
    curveMaxYield?: number;
    curveSteps?: number;
    bondId?: string;
    saveHistory?: boolean;
  }
): Promise<SensitivityAnalysisResult> {
  const start = performance.now();
  const result = analyzeBondSensitivity(bond, options);
  const elapsed = Number((performance.now() - start).toFixed(4));

  if (options.saveHistory) {
    await CalculationLogModel.create({
      userId: new mongoose.Types.ObjectId(options.userId),
      bondId: options.bondId ?? bond.id,
      bondName: bond.name ?? 'Sensitivity Analysis',
      calculationType: 'SENSITIVITY',
      status: 'SUCCESS',
      warnings: result.baseValuation.warnings,
      inputSnapshot: { bond, shocksBps: options.shocksBps },
      outputSnapshot: {
        macaulayDuration: result.macaulayDuration,
        modifiedDuration: result.modifiedDuration,
        effectiveDuration: result.effectiveDuration,
        convexity: result.convexity,
        dv01: result.dv01,
        scenarioCount: result.scenarios.length,
      },
      processingTimeMs: elapsed,
    });
  }

  return result;
}

export function executeDemandElasticity(config: DemandElasticityConfig): DemandElasticityResult {
  return modelDemandElasticity(config);
}
