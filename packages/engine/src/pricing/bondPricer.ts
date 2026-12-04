import {
  BondDecimal,
  decimalToString,
  roundDecimal,
  type DecimalValue,
} from '../config/precision.js';
import { actualDaysBetween, compareDates } from '../dates/utcDate.js';
import { couponPeriodRatio, dayCountDays, yearFraction } from '../daycount/dayCount.js';
import { generatePaymentSchedule } from '../schedule/scheduleGenerator.js';
import type {
  AccruedInterestResult,
  BondInput,
  BondValuationResult,
  CashFlowItem,
  CompoundingMethod,
  YtmSolveRequest,
  YtmSolveResult,
} from '../types/bond.js';
import { BondValidationError, NumericalConvergenceError } from '../types/errors.js';
import { validateBondInput, type ValidatedBondInput } from '../validation/bondValidator.js';

interface InternalCashFlow {
  item: CashFlowItem;
  amount: DecimalValue;
  periodsFromSettlement: DecimalValue; // t_k in compounding periods
  yearsFromSettlement: DecimalValue; // T_k in years
}

function buildInternalCashFlows(
  bond: ValidatedBondInput,
  cashFlows: CashFlowItem[]
): { futureFlows: InternalCashFlow[]; firstPeriodW: DecimalValue } {
  const futureItems = cashFlows.filter((cf) => cf.isFuture);
  if (futureItems.length === 0) {
    return { futureFlows: [], firstPeriodW: new BondDecimal(0) };
  }

  const m = bond.compoundingFrequency;
  const futureFlows: InternalCashFlow[] = [];

  if (bond.couponFrequency === 'ZERO') {
    const cf = futureItems[0]!;
    const amount = new BondDecimal(cf.totalCashFlow);
    const years = yearFraction(bond.settlementDate, cf.accrualEndDate, bond.dayCountConvention);
    const periods = years.mul(m);
    futureFlows.push({
      item: cf,
      amount,
      periodsFromSettlement: periods,
      yearsFromSettlement: years,
    });
    return { futureFlows, firstPeriodW: periods };
  }

  const firstCf = futureItems[0]!;
  let w: DecimalValue;

  if (firstCf.isStub) {
    // Use ICMA/day-count ratio for irregular first period
    const yf = yearFraction(
      bond.settlementDate,
      firstCf.accrualEndDate,
      bond.dayCountConvention,
      {
        refStartDate: firstCf.accrualStartDate,
        refEndDate: firstCf.accrualEndDate,
        frequency: bond.periodsPerYear,
      }
    );
    w = yf.mul(m);
  } else {
    w = couponPeriodRatio(
      bond.settlementDate,
      firstCf.accrualEndDate,
      firstCf.accrualStartDate,
      firstCf.accrualEndDate,
      bond.dayCountConvention,
      bond.periodsPerYear
    ).mul(new BondDecimal(m).div(bond.periodsPerYear));
  }

  let cumulativePeriods = w;
  for (let i = 0; i < futureItems.length; i++) {
    const cf = futureItems[i]!;
    if (i > 0) {
      if (cf.isStub) {
        const stubYf = new BondDecimal(cf.yearFraction);
        cumulativePeriods = cumulativePeriods.plus(stubYf.mul(m));
      } else {
        cumulativePeriods = cumulativePeriods.plus(new BondDecimal(m).div(bond.periodsPerYear));
      }
    }

    const years =
      bond.compounding === 'CONTINUOUS'
        ? yearFraction(bond.settlementDate, cf.accrualEndDate, bond.dayCountConvention)
        : cumulativePeriods.div(m);

    // Recompute exact unrounded amount from faceValue and couponRate to avoid 6dp schedule rounding
    const isLast = i === futureItems.length - 1;
    let couponDec: DecimalValue;
    if (cf.isStub) {
      couponDec = bond.faceValue.mul(bond.couponRate).mul(cf.yearFraction);
    } else {
      couponDec = bond.faceValue.mul(bond.couponRate).div(bond.periodsPerYear);
    }
    const principalDec = isLast ? bond.faceValue : new BondDecimal(0);
    const amount = couponDec.plus(principalDec);

    futureFlows.push({
      item: cf,
      amount,
      periodsFromSettlement: cumulativePeriods,
      yearsFromSettlement: years,
    });
  }

  return { futureFlows, firstPeriodW: w };
}

export function calculateAccruedInterest(
  bond: ValidatedBondInput,
  cashFlows: CashFlowItem[]
): { exact: DecimalValue; result: AccruedInterestResult } {
  const zeroResult = (): { exact: DecimalValue; result: AccruedInterestResult } => ({
    exact: new BondDecimal(0),
    result: {
      accruedInterest: 0,
      accruedInterestExact: '0.00000000',
      accrualStartDate: null,
      accrualEndDate: null,
      accrualDays: 0,
      periodDays: 0,
      accrualFraction: 0,
    },
  });

  if (
    bond.couponFrequency === 'ZERO' ||
    compareDates(bond.settlementDate, bond.issueDate) === 0 ||
    compareDates(bond.settlementDate, bond.maturityDate) === 0
  ) {
    return zeroResult();
  }

  const activePeriod = cashFlows.find(
    (cf) =>
      compareDates(cf.accrualStartDate, bond.settlementDate) <= 0 &&
      compareDates(bond.settlementDate, cf.accrualEndDate) < 0
  );

  if (!activePeriod) {
    return zeroResult();
  }

  if (compareDates(bond.settlementDate, activePeriod.accrualStartDate) === 0) {
    return {
      exact: new BondDecimal(0),
      result: {
        accruedInterest: 0,
        accruedInterestExact: '0.00000000',
        accrualStartDate: activePeriod.accrualStartDate,
        accrualEndDate: activePeriod.accrualEndDate,
        accrualDays: 0,
        periodDays: dayCountDays(
          activePeriod.accrualStartDate,
          activePeriod.accrualEndDate,
          bond.dayCountConvention
        ),
        accrualFraction: 0,
      },
    };
  }

  const accrualDays = dayCountDays(
    activePeriod.accrualStartDate,
    bond.settlementDate,
    bond.dayCountConvention
  );
  const periodDays = dayCountDays(
    activePeriod.accrualStartDate,
    activePeriod.accrualEndDate,
    bond.dayCountConvention
  );

  let accruedExact: DecimalValue;
  let accrualFractionDec: DecimalValue;

  if (bond.dayCountConvention === 'ACT/ACT') {
    const yf = yearFraction(
      activePeriod.accrualStartDate,
      bond.settlementDate,
      'ACT/ACT',
      {
        refStartDate: activePeriod.accrualStartDate,
        refEndDate: activePeriod.accrualEndDate,
        frequency: bond.periodsPerYear,
      }
    );
    accruedExact = bond.faceValue.mul(bond.couponRate).mul(yf);
    const actPeriod = actualDaysBetween(activePeriod.accrualStartDate, activePeriod.accrualEndDate);
    const actSub = actualDaysBetween(activePeriod.accrualStartDate, bond.settlementDate);
    accrualFractionDec = actPeriod > 0 ? new BondDecimal(actSub).div(actPeriod) : new BondDecimal(0);
  } else {
    const yf = yearFraction(
      activePeriod.accrualStartDate,
      bond.settlementDate,
      bond.dayCountConvention
    );
    accruedExact = bond.faceValue.mul(bond.couponRate).mul(yf);
    accrualFractionDec =
      periodDays > 0 ? new BondDecimal(accrualDays).div(periodDays) : new BondDecimal(0);
  }

  return {
    exact: accruedExact,
    result: {
      accruedInterest: roundDecimal(accruedExact, 6),
      accruedInterestExact: decimalToString(accruedExact, 8),
      accrualStartDate: activePeriod.accrualStartDate,
      accrualEndDate: activePeriod.accrualEndDate,
      accrualDays,
      periodDays,
      accrualFraction: roundDecimal(accrualFractionDec, 8),
    },
  };
}

interface DiscountEval {
  dirtyPrice: DecimalValue;
  dPriceDy: DecimalValue;
  d2PriceDy2: DecimalValue;
  macaulayDuration: DecimalValue;
  sumPvCoupons: DecimalValue;
  pvPrincipal: DecimalValue;
  discountFactors: DecimalValue[];
  presentValues: DecimalValue[];
}

function evaluateDiscounting(
  flows: InternalCashFlow[],
  yieldDec: DecimalValue,
  compounding: CompoundingMethod,
  m: number
): DiscountEval {
  if (compounding === 'PERIODIC' && yieldDec.lte(-m)) {
    throw new BondValidationError(
      'INVALID_YIELD',
      `Periodic yield ${yieldDec.toString()} must satisfy 1 + y/${m} > 0`
    );
  }

  let dirtyPrice = new BondDecimal(0);
  let dPriceDy = new BondDecimal(0);
  let d2PriceDy2 = new BondDecimal(0);
  let weightedTimePv = new BondDecimal(0);
  let sumPvCoupons = new BondDecimal(0);
  let pvPrincipal = new BondDecimal(0);

  const discountFactors: DecimalValue[] = [];
  const presentValues: DecimalValue[] = [];

  if (compounding === 'PERIODIC') {
    const base = new BondDecimal(1).plus(yieldDec.div(m));
    const invBase = new BondDecimal(1).div(base);
    const mDec = new BondDecimal(m);
    const mSq = mDec.mul(mDec);

    let prevT: DecimalValue | null = null;
    let prevDf: DecimalValue | null = null;
    let cachedStepInv: DecimalValue | null = null;
    let cachedStepDelta: DecimalValue | null = null;

    for (let i = 0; i < flows.length; i++) {
      const f = flows[i]!;
      const t = f.periodsFromSettlement;

      let df: DecimalValue;
      if (prevT === null || prevDf === null) {
        df = base.pow(t.neg());
      } else {
        const delta = t.minus(prevT);
        if (delta.eq(1)) {
          df = prevDf.mul(invBase);
        } else {
          if (cachedStepDelta === null || !delta.eq(cachedStepDelta) || cachedStepInv === null) {
            cachedStepDelta = delta;
            cachedStepInv = base.pow(delta.neg());
          }
          df = prevDf.mul(cachedStepInv);
        }
      }
      prevT = t;
      prevDf = df;

      const pv = f.amount.mul(df);

      dirtyPrice = dirtyPrice.plus(pv);
      weightedTimePv = weightedTimePv.plus(f.yearsFromSettlement.mul(pv));

      // dP/dy = - sum CF * (t/m) * (1 + y/m)^(-t - 1)
      const dfDeriv1 = df.mul(invBase);
      dPriceDy = dPriceDy.minus(f.amount.mul(t).div(mDec).mul(dfDeriv1));

      // d2P/dy2 = sum CF * t * (t + 1) / m^2 * (1 + y/m)^(-t - 2)
      const dfDeriv2 = dfDeriv1.mul(invBase);
      d2PriceDy2 = d2PriceDy2.plus(f.amount.mul(t).mul(t.plus(1)).div(mSq).mul(dfDeriv2));

      if (i === flows.length - 1) {
        const principalRatio = f.amount.gt(0)
          ? new BondDecimal(f.item.principalAmount).div(f.amount)
          : new BondDecimal(0);
        const pPv = pv.mul(principalRatio);
        pvPrincipal = pvPrincipal.plus(pPv);
        sumPvCoupons = sumPvCoupons.plus(pv.minus(pPv));
      } else {
        sumPvCoupons = sumPvCoupons.plus(pv);
      }

      discountFactors.push(df);
      presentValues.push(pv);
    }
  } else {
    // CONTINUOUS: DF = exp(-y * T)
    for (let i = 0; i < flows.length; i++) {
      const f = flows[i]!;
      const T = f.yearsFromSettlement;
      const df = yieldDec.neg().mul(T).exp();
      const pv = f.amount.mul(df);

      dirtyPrice = dirtyPrice.plus(pv);
      weightedTimePv = weightedTimePv.plus(T.mul(pv));
      dPriceDy = dPriceDy.minus(T.mul(pv));
      d2PriceDy2 = d2PriceDy2.plus(T.mul(T).mul(pv));

      if (i === flows.length - 1) {
        const principalRatio = f.amount.gt(0)
          ? new BondDecimal(f.item.principalAmount).div(f.amount)
          : new BondDecimal(0);
        const pPv = pv.mul(principalRatio);
        pvPrincipal = pvPrincipal.plus(pPv);
        sumPvCoupons = sumPvCoupons.plus(pv.minus(pPv));
      } else {
        sumPvCoupons = sumPvCoupons.plus(pv);
      }

      discountFactors.push(df);
      presentValues.push(pv);
    }
  }

  const macaulayDuration = dirtyPrice.gt(0) ? weightedTimePv.div(dirtyPrice) : new BondDecimal(0);

  return {
    dirtyPrice,
    dPriceDy,
    d2PriceDy2,
    macaulayDuration,
    sumPvCoupons,
    pvPrincipal,
    discountFactors,
    presentValues,
  };
}

/**
 * Prices a bond given marketYield, returning full DCF valuation, schedule,
 * clean/dirty/accrued breakdown, and analytical duration & convexity.
 */
export function priceBond(input: BondInput): BondValuationResult {
  const startNs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const bond = validateBondInput(input, { requireMarketYield: true });
  const yieldDec = bond.marketYield!;
  const schedule = generatePaymentSchedule(bond);
  const accrued = calculateAccruedInterest(bond, schedule.cashFlows);
  const warnings: string[] = [];

  if (schedule.bondSummary.hasIrregularStub) {
    warnings.push('Bond schedule includes an irregular coupon stub period.');
  }

  // Maturity date settlement edge case
  if (compareDates(bond.settlementDate, bond.maturityDate) === 0) {
    warnings.push('Settlement date equals maturity date; bond valued at redemption par.');
    const dirtyExact = bond.faceValue;
    const cleanExact = dirtyExact.minus(accrued.exact);
    const endNs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      currency: bond.currency,
      faceValue: roundDecimal(bond.faceValue, 6),
      couponRate: roundDecimal(bond.couponRate, 8),
      marketYield: roundDecimal(yieldDec, 8),
      yieldToMaturity: roundDecimal(yieldDec, 8),
      cleanPrice: roundDecimal(cleanExact, 6),
      dirtyPrice: roundDecimal(dirtyExact, 6),
      accruedInterest: 0,
      parSpread: 0,
      pricePercentOfPar: 100,
      pricingStatus: 'MATURED',
      currentYield: 0,
      macaulayDuration: 0,
      modifiedDuration: 0,
      dv01: 0,
      convexity: 0,
      accruedDetails: accrued.result,
      schedule,
      breakdown: {
        compounding: bond.compounding,
        compoundingFrequency: bond.compoundingFrequency,
        discountingPeriodsToNextCoupon: 0,
        accruedInterestFormula: '0 (maturity settlement)',
        pvFormula: 'Face Value (redemption at maturity)',
        sumPvCoupons: 0,
        pvPrincipal: roundDecimal(bond.faceValue, 6),
        dirtyPriceExact: decimalToString(dirtyExact, 8),
        cleanPriceExact: decimalToString(cleanExact, 8),
        accruedInterestExact: decimalToString(accrued.exact, 8),
        reconciliationDiffExact: '0.00000000',
      },
      warnings,
      computeTimeMs: Number((endNs - startNs).toFixed(4)),
    };
  }

  const { futureFlows, firstPeriodW } = buildInternalCashFlows(bond, schedule.cashFlows);
  const evalRes = evaluateDiscounting(
    futureFlows,
    yieldDec,
    bond.compounding,
    bond.compoundingFrequency
  );

  // Attach discount factors and PVs back onto schedule future cash flows
  for (let i = 0; i < futureFlows.length; i++) {
    const f = futureFlows[i]!;
    f.item.discountFactor = roundDecimal(evalRes.discountFactors[i]!, 8);
    f.item.presentValue = roundDecimal(evalRes.presentValues[i]!, 6);
    f.item.timeInYears = roundDecimal(f.yearsFromSettlement, 6);
  }

  const dirtyExact = evalRes.dirtyPrice;
  const cleanExact = dirtyExact.minus(accrued.exact);
  const reconDiff = cleanExact.plus(accrued.exact).minus(dirtyExact);

  const modDuration = dirtyExact.gt(0)
    ? evalRes.dPriceDy.neg().div(dirtyExact)
    : new BondDecimal(0);
  const convexity = dirtyExact.gt(0)
    ? evalRes.d2PriceDy2.div(dirtyExact)
    : new BondDecimal(0);
  const dv01 = modDuration.mul(dirtyExact).mul('0.0001');

  const accruedNum = accrued.result.accruedInterest;
  const dirtyNum = roundDecimal(dirtyExact, 6);
  const cleanNum = roundDecimal(new BondDecimal(dirtyNum).minus(accruedNum), 6);
  const faceNum = roundDecimal(bond.faceValue, 6);
  const parSpreadExact = cleanExact.minus(bond.faceValue);
  const parTolerance = bond.faceValue.mul('0.00005'); // within 0.5 bps of face

  let pricingStatus: BondValuationResult['pricingStatus'] = 'PAR';
  if (parSpreadExact.abs().lte(parTolerance)) {
    pricingStatus = 'PAR';
  } else if (parSpreadExact.gt(0)) {
    pricingStatus = 'PREMIUM';
  } else {
    pricingStatus = 'DISCOUNT';
  }

  const currentYield =
    cleanExact.gt(0) && bond.couponRate.gt(0)
      ? bond.faceValue.mul(bond.couponRate).div(cleanExact)
      : new BondDecimal(0);

  if (yieldDec.lt(0)) {
    warnings.push('Negative market yield applied.');
  }

  const endNs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    currency: bond.currency,
    faceValue: faceNum,
    couponRate: roundDecimal(bond.couponRate, 8),
    marketYield: roundDecimal(yieldDec, 8),
    yieldToMaturity: roundDecimal(yieldDec, 8),
    cleanPrice: cleanNum,
    dirtyPrice: dirtyNum,
    accruedInterest: accrued.result.accruedInterest,
    parSpread: roundDecimal(parSpreadExact, 6),
    pricePercentOfPar: roundDecimal(cleanExact.div(bond.faceValue).mul(100), 6),
    pricingStatus,
    currentYield: roundDecimal(currentYield, 8),
    macaulayDuration: roundDecimal(evalRes.macaulayDuration, 6),
    modifiedDuration: roundDecimal(modDuration, 6),
    dv01: roundDecimal(dv01, 6),
    convexity: roundDecimal(convexity, 6),
    accruedDetails: accrued.result,
    schedule,
    breakdown: {
      compounding: bond.compounding,
      compoundingFrequency: bond.compoundingFrequency,
      discountingPeriodsToNextCoupon: roundDecimal(firstPeriodW, 8),
      accruedInterestFormula:
        bond.couponFrequency === 'ZERO'
          ? '0 (zero-coupon bond)'
          : `Face(${faceNum}) * CouponRate(${roundDecimal(bond.couponRate, 6)}) * AccrualYF(${accrued.result.accrualDays}/${accrued.result.periodDays})`,
      pvFormula:
        bond.compounding === 'CONTINUOUS'
          ? 'DirtyPrice = Σ CF_k * exp(-y * T_k)'
          : `DirtyPrice = Σ CF_k * (1 + y / ${bond.compoundingFrequency})^(-(w + k))`,
      sumPvCoupons: roundDecimal(evalRes.sumPvCoupons, 6),
      pvPrincipal: roundDecimal(evalRes.pvPrincipal, 6),
      dirtyPriceExact: decimalToString(dirtyExact, 8),
      cleanPriceExact: decimalToString(cleanExact, 8),
      accruedInterestExact: decimalToString(accrued.exact, 8),
      reconciliationDiffExact: decimalToString(reconDiff, 12),
    },
    warnings,
    computeTimeMs: Number((endNs - startNs).toFixed(4)),
  };
}

export function evaluatePriceOnlyAtYield(
  input: BondInput,
  yields: number[] | string[]
): Array<{ dirtyPrice: number; cleanPrice: number }> {
  const bond = validateBondInput({ ...input, marketYield: 0 }, { requireMarketYield: false });
  const schedule = generatePaymentSchedule(bond);
  const accrued = calculateAccruedInterest(bond, schedule.cashFlows);
  const accruedNum = accrued.result.accruedInterest;

  if (compareDates(bond.settlementDate, bond.maturityDate) === 0) {
    const face = roundDecimal(bond.faceValue, 6);
    return yields.map(() => ({ dirtyPrice: face, cleanPrice: face }));
  }

  const { futureFlows } = buildInternalCashFlows(bond, schedule.cashFlows);
  return yields.map((y) => {
    const evalRes = evaluateDiscounting(
      futureFlows,
      new BondDecimal(y),
      bond.compounding,
      bond.compoundingFrequency
    );
    const dirtyNum = roundDecimal(evalRes.dirtyPrice, 6);
    const cleanNum = roundDecimal(new BondDecimal(dirtyNum).minus(accruedNum), 6);
    return { dirtyPrice: dirtyNum, cleanPrice: cleanNum };
  });
}

/**
 * Solves Yield-to-Maturity (YTM) for a given target Clean or Dirty price
 * using a safeguarded Newton-Raphson + Bisection hybrid solver.
 */
export function solveYieldToMaturity(request: YtmSolveRequest): YtmSolveResult {
  const priceType = request.priceType ?? 'CLEAN';
  const tol = new BondDecimal(request.tolerance ?? 1e-12);
  const maxIter = request.maxIterations ?? 100;

  const targetNum =
    typeof request.targetPrice === 'number'
      ? request.targetPrice
      : Number(request.targetPrice);
  if (!Number.isFinite(targetNum) || targetNum <= 0) {
    throw new BondValidationError(
      'INVALID_TARGET_PRICE',
      'targetPrice must be a finite positive number',
      'targetPrice'
    );
  }
  const targetDec = new BondDecimal(request.targetPrice);

  // Validate bond structure without marketYield first
  const bond = validateBondInput({ ...request.bond, marketYield: 0 }, { requireMarketYield: false });
  if (compareDates(bond.settlementDate, bond.maturityDate) === 0) {
    throw new BondValidationError(
      'MATURED_BOND_YTM',
      'Cannot solve YTM when settlementDate equals maturityDate'
    );
  }

  const schedule = generatePaymentSchedule(bond);
  const accrued = calculateAccruedInterest(bond, schedule.cashFlows);
  const targetDirty = priceType === 'CLEAN' ? targetDec.plus(accrued.exact) : targetDec;

  if (targetDirty.lte(0)) {
    throw new BondValidationError(
      'INVALID_TARGET_PRICE',
      'Resulting dirty price must be strictly positive'
    );
  }

  const { futureFlows } = buildInternalCashFlows(bond, schedule.cashFlows);
  const m = bond.compoundingFrequency;

  // Closed-form solution when only 1 future cash flow exists (e.g., Zero-Coupon or final period)
  if (futureFlows.length === 1) {
    const f = futureFlows[0]!;
    let ySolved: DecimalValue;
    if (bond.compounding === 'CONTINUOUS') {
      ySolved = targetDirty.div(f.amount).ln().neg().div(f.yearsFromSettlement);
    } else {
      const ratio = f.amount.div(targetDirty);
      const exponent = new BondDecimal(1).div(f.periodsFromSettlement);
      ySolved = ratio.pow(exponent).minus(1).mul(m);
    }

    const valuation = priceBond({ ...request.bond, marketYield: ySolved.toString() });
    return {
      yieldToMaturity: roundDecimal(ySolved, 8),
      yieldToMaturityPercent: roundDecimal(ySolved.mul(100), 6),
      cleanPrice: valuation.cleanPrice,
      dirtyPrice: valuation.dirtyPrice,
      accruedInterest: valuation.accruedInterest,
      iterations: 1,
      converged: true,
      solverMethod: 'CLOSED_FORM_ZERO',
      residualPriceError: Math.abs(valuation.dirtyPrice - Number(targetDirty.toString())),
      valuation,
    };
  }

  // Helper to evaluate f(y) = DirtyPrice(y) - targetDirty
  const fEval = (y: DecimalValue) => {
    const res = evaluateDiscounting(futureFlows, y, bond.compounding, m);
    return {
      f: res.dirtyPrice.minus(targetDirty),
      df: res.dPriceDy,
    };
  };

  // Establish strict bracket [low, high] where f(low) >= 0 >= f(high)
  // Remember price decreases monotonically as yield increases for conventional bonds!
  let low =
    bond.compounding === 'PERIODIC'
      ? new BondDecimal(-m).plus('0.0001')
      : new BondDecimal('-0.99');
  if (low.lt('-0.95')) low = new BondDecimal('-0.95');
  let high = new BondDecimal('1.0');

  // Expand low toward -m if needed (extreme negative yield)
  for (let expand = 0; expand < 15; expand++) {
    const lowEval = fEval(low);
    if (lowEval.f.gte(0)) break;
    low =
      bond.compounding === 'PERIODIC'
        ? low.minus(m).div(2)
        : low.minus(0.5);
  }

  // Expand high upward if target price is ultra-low (very high yield)
  for (let expand = 0; expand < 15; expand++) {
    const highEval = fEval(high);
    if (highEval.f.lte(0)) break;
    high = high.mul(2);
    if (high.gt(100)) {
      throw new NumericalConvergenceError(
        'YTM_BRACKET_FAILED',
        'Target price implies yield exceeding 10,000% (100.0)'
      );
    }
  }

  const lowCheck = fEval(low);
  const highCheck = fEval(high);
  if (lowCheck.f.lt(0) || highCheck.f.gt(0)) {
    throw new NumericalConvergenceError(
      'YTM_BRACKET_FAILED',
      'Could not bracket root for target price within valid yield domain'
    );
  }

  // Initial guess: approximate YTM formula clamped inside (low, high)
  const yearsApprox = futureFlows[futureFlows.length - 1]!.yearsFromSettlement;
  const annualCoupon = bond.faceValue.mul(bond.couponRate);
  let y = annualCoupon
    .plus(bond.faceValue.minus(targetDirty).div(yearsApprox))
    .div(bond.faceValue.plus(targetDirty).div(2));
  if (y.lte(low) || y.gte(high)) {
    y = low.plus(high).div(2);
  }

  const priceScaleTol = tol.mul(bond.faceValue);
  let converged = false;
  let iterations = 0;
  let usedBisection = false;
  let lastResidual = new BondDecimal(0);

  for (let iter = 1; iter <= maxIter; iter++) {
    iterations = iter;
    const { f, df } = fEval(y);
    lastResidual = f.abs();

    if (lastResidual.lte(priceScaleTol) || high.minus(low).lte('1e-13')) {
      converged = true;
      break;
    }

    if (f.gt(0)) {
      low = y;
    } else {
      high = y;
    }

    let nextY: DecimalValue | null = null;
    if (df.abs().gt('1e-18')) {
      const candidate = y.minus(f.div(df));
      if (candidate.gt(low) && candidate.lt(high)) {
        nextY = candidate;
      }
    }

    if (nextY === null) {
      usedBisection = true;
      nextY = low.plus(high).div(2);
    }

    if (nextY.minus(y).abs().lte('1e-13')) {
      y = nextY;
      const finalCheck = fEval(y);
      lastResidual = finalCheck.f.abs();
      converged = true;
      break;
    }

    y = nextY;
  }

  if (!converged) {
    throw new NumericalConvergenceError(
      'YTM_MAX_ITERATIONS',
      `YTM solver failed to converge within ${maxIter} iterations (residual=${lastResidual.toString()})`
    );
  }

  const valuation = priceBond({ ...request.bond, marketYield: y.toString() });

  return {
    yieldToMaturity: roundDecimal(y, 8),
    yieldToMaturityPercent: roundDecimal(y.mul(100), 6),
    cleanPrice: valuation.cleanPrice,
    dirtyPrice: valuation.dirtyPrice,
    accruedInterest: valuation.accruedInterest,
    iterations,
    converged,
    solverMethod: usedBisection ? 'BISECTION' : 'NEWTON_SAFEGUARDED',
    residualPriceError: Number(lastResidual.toDecimalPlaces(12).toString()),
    valuation,
  };
}
