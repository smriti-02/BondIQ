import { BondDecimal, roundDecimal } from '../config/precision.js';
import { evaluatePriceOnlyAtYield, priceBond } from '../pricing/bondPricer.js';
import type {
  BondInput,
  DemandElasticityConfig,
  DemandElasticityPoint,
  DemandElasticityResult,
  PriceYieldPoint,
  SensitivityAnalysisResult,
  YieldShockScenario,
} from '../types/bond.js';
import { BondValidationError } from '../types/errors.js';

const DEFAULT_SHOCKS_BPS = [-200, -100, -50, -25, 0, 25, 50, 100, 200];

export function analyzeBondSensitivity(
  input: BondInput,
  options: {
    shocksBps?: number[];
    curveMinYield?: number;
    curveMaxYield?: number;
    curveSteps?: number;
  } = {}
): SensitivityAnalysisResult {
  const baseValuation = priceBond(input);
  const baseYield = new BondDecimal(baseValuation.marketYield);
  const baseDirty = new BondDecimal(baseValuation.dirtyPrice);
  const modDur = new BondDecimal(baseValuation.modifiedDuration);
  const conv = new BondDecimal(baseValuation.convexity);

  const minValidYield =
    baseValuation.breakdown.compounding === 'PERIODIC'
      ? -baseValuation.breakdown.compoundingFrequency + 0.0001
      : -0.99;

  // Batch-evaluate symmetric 1bp bump, all yield shocks, and all curve points with 1 schedule build!
  const bump = new BondDecimal('0.0001');
  const upYieldStr = baseYield.plus(bump).toString();
  const downYield = baseYield.minus(bump);
  const canBumpDown = downYield.gt(minValidYield) && baseDirty.gt(0);

  const shocks = (options.shocksBps ?? DEFAULT_SHOCKS_BPS).filter((bps) =>
    baseYield.plus(new BondDecimal(bps).div(10000)).gt(minValidYield)
  );
  const shockYieldStrings = shocks.map((bps) =>
    baseYield.plus(new BondDecimal(bps).div(10000)).toString()
  );

  const steps = options.curveSteps ?? 25;
  const minY = Math.max(
    minValidYield + 0.001,
    options.curveMinYield ?? Math.max(0.0025, baseValuation.marketYield - 0.05)
  );
  const maxY = options.curveMaxYield ?? baseValuation.marketYield + 0.05;
  const curveYields: number[] = [];
  for (let i = 0; i <= steps; i++) {
    curveYields.push(minY + ((maxY - minY) * i) / steps);
  }

  const allYieldStrings = [
    upYieldStr,
    ...(canBumpDown ? [downYield.toString()] : []),
    ...shockYieldStrings,
    ...curveYields.map((y) => y.toFixed(8)),
  ];

  const evaluated = evaluatePriceOnlyAtYield(input, allYieldStrings);
  let cursor = 0;
  const upPrice = new BondDecimal(evaluated[cursor++]!.dirtyPrice);
  const downPrice = canBumpDown ? new BondDecimal(evaluated[cursor++]!.dirtyPrice) : null;

  const effectiveDuration =
    downPrice !== null && baseDirty.gt(0)
      ? downPrice.minus(upPrice).div(baseDirty.mul(bump).mul(2))
      : modDur;

  const effectiveConvexity =
    downPrice !== null && baseDirty.gt(0)
      ? downPrice.plus(upPrice).minus(baseDirty.mul(2)).div(baseDirty.mul(bump.pow(2)))
      : conv;

  const scenarios: YieldShockScenario[] = [];
  for (let i = 0; i < shocks.length; i++) {
    const shockBps = shocks[i]!;
    const dy = new BondDecimal(shockBps).div(10000);
    const shockedYield = baseYield.plus(dy);
    const shockedPrices = evaluated[cursor++]!;
    const exactDirty = new BondDecimal(shockedPrices.dirtyPrice);
    const priceChange = exactDirty.minus(baseDirty);
    const priceChangePct = baseDirty.gt(0) ? priceChange.div(baseDirty).mul(100) : new BondDecimal(0);

    const durApprox = baseDirty.mul(new BondDecimal(1).minus(modDur.mul(dy)));
    const durConvApprox = baseDirty.mul(
      new BondDecimal(1).minus(modDur.mul(dy)).plus(conv.mul(dy.pow(2)).mul('0.5'))
    );
    const approxErr = exactDirty.minus(durConvApprox);

    scenarios.push({
      shockBps,
      shockedYield: roundDecimal(shockedYield, 8),
      shockedYieldPercent: roundDecimal(shockedYield.mul(100), 4),
      cleanPrice: shockedPrices.cleanPrice,
      dirtyPrice: shockedPrices.dirtyPrice,
      priceChange: roundDecimal(priceChange, 6),
      priceChangePercent: roundDecimal(priceChangePct, 4),
      durationApproxPrice: roundDecimal(durApprox, 6),
      durationConvexityApproxPrice: roundDecimal(durConvApprox, 6),
      approximationError: roundDecimal(approxErr, 6),
    });
  }

  const priceYieldCurve: PriceYieldPoint[] = [];
  for (let i = 0; i < curveYields.length; i++) {
    const y = curveYields[i]!;
    const val = evaluated[cursor++]!;
    priceYieldCurve.push({
      yieldDecimal: roundDecimal(new BondDecimal(y), 8),
      yieldPercent: roundDecimal(new BondDecimal(y * 100), 4),
      cleanPrice: val.cleanPrice,
      dirtyPrice: val.dirtyPrice,
    });
  }

  return {
    baseValuation,
    macaulayDuration: baseValuation.macaulayDuration,
    modifiedDuration: baseValuation.modifiedDuration,
    effectiveDuration: roundDecimal(effectiveDuration, 6),
    convexity: baseValuation.convexity,
    effectiveConvexity: roundDecimal(effectiveConvexity, 6),
    dv01: baseValuation.dv01,
    scenarios,
    priceYieldCurve,
  };
}

/**
 * Separate Configurable Demand Elasticity Model.
 *
 * IMPORTANT: Demand elasticity (investor quantity demanded response to price changes, E_d = %ΔQ / %ΔP)
 * is an economic market-microstructure model and MUST NOT be confused with fixed-income
 * interest-rate sensitivity (Modified Duration / Convexity, which measures contractual dP/dy).
 */
export function modelDemandElasticity(config: DemandElasticityConfig): DemandElasticityResult {
  if (!Number.isFinite(config.basePrice) || config.basePrice <= 0) {
    throw new BondValidationError('INVALID_BASE_PRICE', 'basePrice must be a positive finite number');
  }
  if (!Number.isFinite(config.baseQuantity) || config.baseQuantity <= 0) {
    throw new BondValidationError(
      'INVALID_BASE_QUANTITY',
      'baseQuantity must be a positive finite number'
    );
  }

  let elasticity = config.elasticityCoefficient ?? -1.25;
  let rSquared: number | null = null;
  const assumptions: string[] = [
    'Ceteris paribus investor demand response holding macro credit & liquidity regimes constant.',
    'Strictly distinct from Modified Duration (which measures dP/dy of contractual cash flows).',
  ];

  if (config.mode === 'CALIBRATED_LOG_LOG') {
    const obs = config.observations ?? [];
    if (obs.length < 2) {
      throw new BondValidationError(
        'INSUFFICIENT_OBSERVATIONS',
        'At least 2 (price, quantity) observations are required for log-log elasticity calibration'
      );
    }
    const xs: number[] = [];
    const ys: number[] = [];
    for (const o of obs) {
      if (!Number.isFinite(o.price) || o.price <= 0 || !Number.isFinite(o.quantity) || o.quantity <= 0) {
        throw new BondValidationError(
          'INVALID_OBSERVATION',
          'Demand observations must have strictly positive price and quantity'
        );
      }
      xs.push(Math.log(o.price));
      ys.push(Math.log(o.quantity));
    }

    const n = xs.length;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;

    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i]! - meanX;
      const dy = ys[i]! - meanY;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }

    if (sxx <= 1e-15) {
      throw new BondValidationError(
        'DEGENERATE_OBSERVATIONS',
        'Observations must span at least two distinct prices to calibrate elasticity'
      );
    }

    elasticity = sxy / sxx;
    const intercept = meanY - elasticity * meanX;
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
      const pred = intercept + elasticity * xs[i]!;
      const err = ys[i]! - pred;
      ssRes += err * err;
    }
    rSquared = syy > 1e-15 ? Math.max(0, Math.min(1, 1 - ssRes / syy)) : 1;

    assumptions.push(
      `Elasticity calibrated via OLS regression on ln(Q) = α + E_d * ln(P) over ${n} sample observations.`
    );
  } else if (config.mode === 'CONSTANT_ELASTICITY') {
    assumptions.push(`Constant isoelastic demand function: Q(P) = Q0 * (P / P0)^(${elasticity}).`);
  } else {
    assumptions.push(
      `Local linear demand approximation around (P0, Q0): Q(P) = max(0, Q0 * (1 + E_d * (P - P0)/P0)).`
    );
  }

  const shocks = config.priceShockPercents ?? [-10, -5, -2.5, -1, 0, 1, 2.5, 5, 10];
  const points: DemandElasticityPoint[] = shocks.map((pct) => {
    const price = config.basePrice * (1 + pct / 100);
    let estQty: number;
    if (config.mode === 'LINEAR') {
      estQty = Math.max(0, config.baseQuantity * (1 + elasticity * (pct / 100)));
    } else {
      // CONSTANT_ELASTICITY and CALIBRATED_LOG_LOG both use isoelastic functional form
      estQty = config.baseQuantity * Math.pow(price / config.basePrice, elasticity);
    }
    const qtyChangePct = ((estQty - config.baseQuantity) / config.baseQuantity) * 100;

    return {
      price: Number(price.toFixed(4)),
      priceChangePercent: pct,
      estimatedQuantity: Number(estQty.toFixed(4)),
      quantityChangePercent: Number(qtyChangePct.toFixed(4)),
      estimatedNotionalDemand: Number((price * estQty).toFixed(2)),
    };
  });

  return {
    modelNote:
      'Configurable Investor Demand Elasticity Model (Synthetic/Empirical Market Microstructure — separate from Duration/Convexity)',
    explicitAssumptions: assumptions,
    mode: config.mode,
    calibratedElasticity: Number(elasticity.toFixed(6)),
    rSquared: rSquared !== null ? Number(rSquared.toFixed(6)) : null,
    basePrice: config.basePrice,
    baseQuantity: config.baseQuantity,
    points,
  };
}
