import mongoose from 'mongoose';
import { priceBond, type BondInput, type BondValuationResult } from '@bondiq/engine';
import { BondModel, type BondDocument } from '../models/Bond.js';
import { HttpError } from '../middleware/errorHandler.js';

export interface BondWithValuation {
  bond: BondDocument;
  valuation: BondValuationResult;
}

function toEngineInput(doc: BondDocument): BondInput {
  return {
    id: String(doc._id),
    name: doc.name,
    isin: doc.isin,
    issuer: doc.issuer,
    faceValue: doc.faceValue,
    couponRate: doc.couponRate,
    issueDate: doc.issueDate,
    settlementDate: doc.settlementDate,
    maturityDate: doc.maturityDate,
    firstCouponDate: doc.firstCouponDate,
    lastCouponDate: doc.lastCouponDate,
    couponFrequency: doc.couponFrequency,
    currency: doc.currency,
    dayCountConvention: doc.dayCountConvention,
    paymentCalendar: doc.paymentCalendar,
    businessDayConvention: doc.businessDayConvention,
    compounding: doc.compounding,
    compoundingFrequency: doc.compoundingFrequency,
    marketYield: doc.marketYield,
  };
}

function visibilityFilter(userId: string) {
  const objId = new mongoose.Types.ObjectId(userId);
  return { $or: [{ isSharedSample: true }, { userId: objId }] };
}

export async function listBondsWithValuations(userId: string): Promise<BondWithValuation[]> {
  const docs = await BondModel.find(visibilityFilter(userId)).sort({ createdAt: -1 });
  return docs.map((doc) => ({
    bond: doc,
    valuation: priceBond(toEngineInput(doc)),
  }));
}

export async function getBondWithValuation(id: string, userId: string): Promise<BondWithValuation> {
  const doc = await BondModel.findById(id).catch(() => null);
  if (!doc) {
    throw new HttpError(404, 'BOND_NOT_FOUND', `Bond with id "${id}" not found`);
  }
  if (!doc.isSharedSample && String(doc.userId) !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this bond record.');
  }
  return {
    bond: doc,
    valuation: priceBond(toEngineInput(doc)),
  };
}

export async function createBond(
  payload: BondInput & { rating?: string; sector?: string; isSynthetic?: boolean; sourceLabel?: string },
  userId: string
): Promise<BondWithValuation> {
  const marketYield = payload.marketYield ?? payload.couponRate;
  const engineInput: BondInput = {
    ...payload,
    marketYield,
  };
  const valuation = priceBond(engineInput);

  const doc = await BondModel.create({
    name: payload.name ?? `${payload.issuer ?? 'Custom'} ${Number(payload.couponRate) * 100}% ${payload.maturityDate}`,
    isin: payload.isin,
    issuer: payload.issuer ?? 'Custom Issuer',
    rating: payload.rating ?? 'NR',
    sector: payload.sector ?? 'Corporate',
    faceValue: Number(payload.faceValue),
    couponRate: Number(payload.couponRate),
    issueDate: payload.issueDate,
    settlementDate: payload.settlementDate,
    maturityDate: payload.maturityDate,
    firstCouponDate: payload.firstCouponDate,
    lastCouponDate: payload.lastCouponDate,
    couponFrequency: payload.couponFrequency,
    currency: payload.currency.toUpperCase(),
    dayCountConvention: payload.dayCountConvention,
    paymentCalendar: payload.paymentCalendar,
    businessDayConvention:
      payload.businessDayConvention ??
      (payload.paymentCalendar === 'NONE' ? 'UNADJUSTED' : 'MODIFIED_FOLLOWING'),
    compounding: payload.compounding ?? 'PERIODIC',
    compoundingFrequency: payload.compoundingFrequency,
    marketYield: Number(marketYield),
    isSynthetic: payload.isSynthetic ?? false,
    sourceLabel: payload.sourceLabel ?? 'USER_CREATED',
    userId: new mongoose.Types.ObjectId(userId),
    isSharedSample: false,
  });

  return { bond: doc, valuation };
}

export async function deleteBond(id: string, userId: string): Promise<void> {
  const doc = await BondModel.findById(id).catch(() => null);
  if (!doc) {
    throw new HttpError(404, 'BOND_NOT_FOUND', `Bond with id "${id}" not found`);
  }
  if (doc.isSharedSample || String(doc.userId) !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only your own custom bonds can be deleted.');
  }
  await BondModel.findByIdAndDelete(id);
}
