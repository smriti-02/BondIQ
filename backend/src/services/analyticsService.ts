import mongoose from 'mongoose';
import { BondModel } from '../models/Bond.js';
import { CalculationLogModel } from '../models/CalculationLog.js';
import { MarketCurveModel } from '../models/MarketCurve.js';
import { MarketObservationModel } from '../models/MarketObservation.js';

export async function getDashboardAnalytics(userId: string) {
  const userObjId = new mongoose.Types.ObjectId(userId);
  const sharedOrOwn = { $or: [{ isSharedSample: true }, { userId: userObjId }] };
  const userOnly = { userId: userObjId };

  const [
    totalBonds,
    totalCalculations,
    successCount,
    errorCount,
    warningCount,
    recentLogs,
    recentErrorOrWarningLogs,
    allTimings,
    activityAgg,
    curves,
    observations,
  ] = await Promise.all([
    BondModel.countDocuments(sharedOrOwn),
    CalculationLogModel.countDocuments(userOnly),
    CalculationLogModel.countDocuments({ ...userOnly, status: 'SUCCESS' }),
    CalculationLogModel.countDocuments({ ...userOnly, status: 'ERROR' }),
    CalculationLogModel.countDocuments({
      ...userOnly,
      status: 'SUCCESS',
      warnings: { $exists: true, $ne: [] },
    }),
    CalculationLogModel.find({ ...userOnly, status: 'SUCCESS' })
      .sort({ createdAt: -1 })
      .limit(8),
    CalculationLogModel.find({
      ...userOnly,
      $or: [{ status: 'ERROR' }, { warnings: { $exists: true, $ne: [] } }],
    })
      .sort({ createdAt: -1 })
      .limit(10),
    CalculationLogModel.find({ ...userOnly, status: 'SUCCESS' }, { processingTimeMs: 1 }).sort({
      processingTimeMs: 1,
    }),
    CalculationLogModel.aggregate([
      { $match: userOnly },
      {
        $group: {
          _id: '$calculationType',
          count: { $sum: 1 },
          avgMs: { $avg: '$processingTimeMs' },
        },
      },
      { $sort: { count: -1 } },
    ]),
    MarketCurveModel.find(sharedOrOwn).sort({ currency: 1 }).limit(4),
    MarketObservationModel.find(sharedOrOwn).sort({ observationType: 1, tenorYears: 1 }).limit(12),
  ]);

  const timings = allTimings.map((t) => t.processingTimeMs);
  const avgProcessingTimeMs =
    timings.length > 0
      ? Number((timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(4))
      : 0;
  const p95ProcessingTimeMs =
    timings.length > 0
      ? Number(
          (timings[Math.min(timings.length - 1, Math.floor(timings.length * 0.95))] ?? 0).toFixed(
            4
          )
        )
      : 0;

  return {
    summary: {
      totalBonds,
      totalCalculations,
      successCount,
      errorCount,
      warningCount,
      averageProcessingTimeMs: avgProcessingTimeMs,
      p95ProcessingTimeMs,
    },
    recentValuations: recentLogs,
    activityByType: activityAgg.map((a) => ({
      type: String(a._id),
      count: Number(a.count),
      avgMs: Number(Number(a.avgMs).toFixed(4)),
    })),
    errorsAndWarnings: recentErrorOrWarningLogs,
    featuredCurves: curves,
    marketObservations: observations,
  };
}
