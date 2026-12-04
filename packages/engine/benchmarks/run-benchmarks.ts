import os from 'node:os';
import {
  analyzeBondSensitivity,
  priceBond,
  solveYieldToMaturity,
  type BondInput,
} from '../src/index.js';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] ?? 0;
}

function buildPortfolio(size: number): BondInput[] {
  const templates: BondInput[] = [
    {
      faceValue: 10000,
      couponRate: 0.08,
      issueDate: '2025-01-15',
      settlementDate: '2025-05-19',
      maturityDate: '2030-01-15',
      couponFrequency: 'ANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/ACT',
      paymentCalendar: 'MUMBAI_IN',
      marketYield: 0.078,
    },
    {
      faceValue: 100000,
      couponRate: 0.075,
      issueDate: '2023-06-01',
      settlementDate: '2025-05-19',
      maturityDate: '2033-06-01',
      couponFrequency: 'SEMIANNUAL',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'MUMBAI_IN',
      marketYield: 0.0715,
    },
    {
      faceValue: 50000,
      couponRate: 0.084,
      issueDate: '2024-03-01',
      settlementDate: '2025-05-19',
      maturityDate: '2034-03-01',
      couponFrequency: 'QUARTERLY',
      currency: 'USD',
      dayCountConvention: '30/360',
      paymentCalendar: 'NYSE',
      marketYield: 0.062,
    },
    {
      faceValue: 100000,
      couponRate: 0,
      issueDate: '2024-01-10',
      settlementDate: '2025-05-19',
      maturityDate: '2032-01-10',
      couponFrequency: 'ZERO',
      currency: 'INR',
      dayCountConvention: 'ACT/365',
      paymentCalendar: 'NONE',
      marketYield: 0.0705,
    },
  ];

  const items: BondInput[] = [];
  for (let i = 0; i < size; i++) {
    const base = templates[i % templates.length]!;
    const yieldBump = ((i % 41) - 20) * 0.0005;
    items.push({
      ...base,
      marketYield: Number((Number(base.marketYield) + yieldBump).toFixed(6)),
    });
  }
  return items;
}

function measureBatch(label: string, items: BondInput[]) {
  const latenciesMs: number[] = new Array(items.length);
  const memBefore = process.memoryUsage();
  const startAll = process.hrtime.bigint();

  let checksum = 0;
  for (let i = 0; i < items.length; i++) {
    const t0 = process.hrtime.bigint();
    const res = priceBond(items[i]!);
    const t1 = process.hrtime.bigint();
    latenciesMs[i] = Number(t1 - t0) / 1_000_000;
    checksum += res.cleanPrice;
  }

  const totalMs = Number(process.hrtime.bigint() - startAll) / 1_000_000;
  const memAfter = process.memoryUsage();
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const avgMs = totalMs / items.length;
  const throughput = (items.length / totalMs) * 1000;

  return {
    label,
    count: items.length,
    totalMs: Number(totalMs.toFixed(3)),
    avgMs: Number(avgMs.toFixed(4)),
    p50Ms: Number(percentile(sorted, 50).toFixed(4)),
    p95Ms: Number(percentile(sorted, 95).toFixed(4)),
    p99Ms: Number(percentile(sorted, 99).toFixed(4)),
    throughputPerSec: Number(throughput.toFixed(1)),
    heapDeltaMb: Number(((memAfter.heapUsed - memBefore.heapUsed) / (1024 * 1024)).toFixed(2)),
    rssMb: Number((memAfter.rss / (1024 * 1024)).toFixed(2)),
    checksum: Number(checksum.toFixed(2)),
  };
}

function main() {
  const cpus = os.cpus();
  const envInfo = {
    nodeVersion: process.version,
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    cpuModel: cpus[0]?.model ?? 'unknown',
    cpuCores: cpus.length,
    totalMemoryGb: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
  };

  // Warm-up JIT
  const warmup = buildPortfolio(200);
  for (const b of warmup) priceBond(b);

  const singleBond = buildPortfolio(1);
  const oneK = buildPortfolio(1000);
  const tenK = buildPortfolio(10000);

  const singleResult = measureBatch('Single Valuation (10Y/5Y sample)', singleBond);
  const batch1k = measureBatch('1,000 Mixed Bond Valuations', oneK);
  const batch10k = measureBatch('10,000 Mixed Bond Valuations', tenK);

  // Also benchmark YTM solver (500 solves) & Sensitivity Analysis (200 bonds)
  const ytmLatencies: number[] = [];
  const ytmStart = process.hrtime.bigint();
  for (let i = 0; i < 500; i++) {
    const b = oneK[i]!;
    const target = priceBond(b).cleanPrice;
    const t0 = process.hrtime.bigint();
    solveYieldToMaturity({ bond: b, targetPrice: target, priceType: 'CLEAN' });
    ytmLatencies.push(Number(process.hrtime.bigint() - t0) / 1_000_000);
  }
  const ytmTotalMs = Number(process.hrtime.bigint() - ytmStart) / 1_000_000;
  ytmLatencies.sort((a, b) => a - b);

  const sensLatencies: number[] = [];
  const sensStart = process.hrtime.bigint();
  for (let i = 0; i < 100; i++) {
    const t0 = process.hrtime.bigint();
    analyzeBondSensitivity(oneK[i]!);
    sensLatencies.push(Number(process.hrtime.bigint() - t0) / 1_000_000);
  }
  const sensTotalMs = Number(process.hrtime.bigint() - sensStart) / 1_000_000;
  sensLatencies.sort((a, b) => a - b);

  const report = {
    environment: envInfo,
    pricingBenchmarks: [singleResult, batch1k, batch10k],
    ytmBenchmark: {
      count: 500,
      totalMs: Number(ytmTotalMs.toFixed(3)),
      p50Ms: Number(percentile(ytmLatencies, 50).toFixed(4)),
      p95Ms: Number(percentile(ytmLatencies, 95).toFixed(4)),
      p99Ms: Number(percentile(ytmLatencies, 99).toFixed(4)),
    },
    sensitivityBenchmark: {
      count: 100,
      totalMs: Number(sensTotalMs.toFixed(3)),
      p50Ms: Number(percentile(sensLatencies, 50).toFixed(4)),
      p95Ms: Number(percentile(sensLatencies, 95).toFixed(4)),
      p99Ms: Number(percentile(sensLatencies, 99).toFixed(4)),
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main();
