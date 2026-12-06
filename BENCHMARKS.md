# Wrappit — Performance Benchmarks

## 1. Environment & Methodology
- **Hardware**: AMD Ryzen 5 5500U with Radeon Graphics (12 logical cores), 5.85 GB RAM reported by Node OS
- **OS & Runtime**: Windows 10/11 (`win32 10.0.26300 x64`), Node.js `v24.11.1`, `tsx`
- **Precision**: 40-digit `Decimal.js` (`ROUND_HALF_EVEN`)
- **Dataset**: Mixed institutional portfolio cycling across 4 templates (5Y Annual INR `ACT/ACT` with `MUMBAI_IN`, 10Y Semiannual INR `ACT/365`, 10Y Quarterly USD `30/360` with `NYSE`, 7Y Zero-Coupon INR `ACT/365`), with 200-bond JIT warm-up before timing.
- **Timing**: High-resolution `process.hrtime.bigint()` per-valuation latency (`p50`, `p95`, `p99`), total wall-clock elapsed time, and `process.memoryUsage()` heap/RSS delta.
- **Command**: `npm run bench` (`packages/engine/benchmarks/run-benchmarks.ts`)

---

## 2. Baseline Measurements (Before Optimization)

Every cash flow independently evaluated `base.pow(t.neg())` (40-digit transcendental `pow`) and `analyzeBondSensitivity` rebuilt the bond schedule on every shock and curve point.

| Benchmark | Count | Total (ms) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (bonds/s) | Heap Δ (MB) | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Single Valuation | 1 | 2.165 | 2.1651 | 2.1571 | 2.1571 | 2.1571 | 461.9 | +0.75 | 10460.08 |
| 1,000 Mixed Bonds | 1,000 | 6,449.848 | 6.4498 | 5.9358 | 17.1588 | 20.4727 | 155.0 | -0.90 | 58371620.77 |
| 10,000 Mixed Bonds | 10,000 | 54,709.500 | 5.4710 | 5.8444 | 12.8175 | 16.2020 | 182.8 | +37.95 | 583382938.08 |
| 500 YTM Solves | 500 | 28,585.498 | — | 58.3940 | 126.5772 | 141.9633 | 17.5 | — | — |
| 100 Sensitivity Runs | 100 | 21,222.400 | — | 239.4052 | 499.2542 | 534.2436 | 4.7 | — | — |

---

## 3. Optimizations Applied (Zero Accuracy Compromise)

1. **Geometric Discount-Factor Recurrence**: Replaced per-cash-flow 40-digit transcendental `base.pow(-t)` calls with one initial `base.pow(-w)` and sequential multiplication by `invBase = 1 / base` (caching stub step factors when `Δt ≠ 1`), plus `df * invBase` instead of `df / base` for first/second analytical derivatives.
2. **Schedule & Accrued-Interest Reuse in Sensitivity**: Extracted `evaluatePriceOnlyAtYield` so `analyzeBondSensitivity` validates, builds the payment schedule, and computes accrued interest once, then evaluates all shocks and yield-curve points in a single pass.

---

## 4. Post-Optimization Measurements

| Benchmark | Count | Total (ms) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Throughput (bonds/s) | Speedup | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Single Valuation | 1 | 1.267 | 1.2670 | 1.2563 | 1.2563 | 1.2563 | 789.3 | **1.71x** | 10460.08 |
| 1,000 Mixed Bonds | 1,000 | 1,606.330 | 1.6063 | 1.7698 | 3.5680 | 4.3429 | 622.5 | **4.02x** | 58371620.77 |
| 10,000 Mixed Bonds | 10,000 | 15,124.745 | 1.5125 | 1.7621 | 2.8126 | 4.2400 | 661.2 | **3.62x** | 583382938.08 |
| 500 YTM Solves | 500 | 5,777.942 | — | 13.8740 | 19.4045 | 25.0345 | 86.5 | **4.95x** | — |
| 100 Sensitivity Runs | 100 | 3,888.813 | — | 48.6675 | 66.6314 | 77.6584 | 25.7 | **5.46x** | — |

- **Memory Footprint (10,000 bonds)**: Heap delta `+25.51 MB`, RSS `209.90 MB`.
- **Mathematical Parity**: Aggregate 10,000-bond clean-price checksum (`583382938.08`) remained identical to the cent before and after optimization, and all 32 engine unit tests passed.
