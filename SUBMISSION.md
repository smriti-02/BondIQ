# Wrappit — Yubi Engineering Challenge Submission

## 1. Problem Definition
Institutional fixed-income desks require deterministic, auditable bond valuation free from IEEE-754 floating-point drift, timezone date shifts, and opaque spreadsheet formulas. The challenge is to build an end-to-end Bond Pricing Engine capable of generating coupon schedules (including irregular stubs and holiday calendars), applying standard day-count conventions (`ACT/ACT`, `ACT/360`, `ACT/365`, `30/360`), solving Yield-to-Maturity (YTM), reconciling Clean/Dirty prices with Accrued Interest, analyzing rate sensitivity separately from investor demand elasticity, and persisting calculations for auditability.

## 2. Solution Approach and Use Case
We built **Wrappit**, an institutional pricing workbench separating a pure, zero-I/O TypeScript financial core (`@bondiq/engine`) from an Express/MongoDB API and a React analytics frontend. Portfolio managers, treasury analysts, and credit desks can price bonds from market yield, solve YTM from observed prices, interpolate synthetic sovereign/corporate yield curves plus credit spreads, inspect cash-flow schedules, stress-test duration/convexity shocks, and audit historical valuation snapshots.

## 3. User Interface Design
Wrappit uses a calm editorial Light/Dark design system (warm ivory `#F4F1E9` + forest green `#183C35` light mode; charcoal-green `#17221F` + sage `#8EC1A8` dark mode; `tabular-nums` `IBM Plex Mono` numerics) across a public educational landing page, authentication flows, and the `/app/*` workbench:
- **Overview (`/app`)**: Portfolio KPIs, average/p95 compute latency, synthetic yield curves, calculation activity, and errors/warnings feed.
- **Bond Catalogue & Bond Details (`/app/catalogue`, `/app/bonds/:id`)**: Searchable/filterable catalog of 12+ seeded/custom bonds with dual-axis Coupon vs Principal, PV Comparison, and Cumulative charts plus sortable schedules.
- **Bond Calculator (`/app/calculator`)**: Yield, YTM-solve, and Curve+Spread modes with step-by-step DCF breakdown, cash-flow PV table, and accessible terminology tooltips.
- **Sensitivity Analysis (`/app/sensitivity`)**: Interactive bps shock controls, Price-vs-Yield convexity chart, Taylor approximation comparison, and a strictly separate Demand Elasticity explorer.
- **Market Data (`/app/market-data`)**: Synthetic-labeled yield curve uploader and timestamped benchmark/credit-spread observation manager.
- **Calculation History, Learn & Settings (`/app/history`, `/app/learn`, `/app/settings`)**: User-isolated MongoDB audit log with full JSON input/output snapshot inspector, glossary, and profile/theme preferences.

## 4. System Architecture and Technical Approach
Wrappit is structured as a strict-TypeScript npm-workspaces monorepo:
- **`packages/engine`**: Pure calculation engine using `Decimal.js` (`precision: 40`, `ROUND_HALF_EVEN`) and UTC `YYYY-MM-DD` arithmetic. Exposes `generatePaymentSchedule`, `priceBond`, `solveYieldToMaturity`, `analyzeBondSensitivity`, `modelDemandElasticity`, and `interpolateYieldCurve`.
- **`backend`**: Node.js/Express REST API with Zod request validation, Mongoose persistence (`Bond`, `CalculationLog`, `MarketCurve`, `MarketObservation`), centralized error mapping, and an idempotent synthetic dataset seeder (12 diverse bonds, 4 curves, 10 observations).
- **`frontend`**: React 18, Vite, Tailwind CSS, and Recharts consuming backend REST APIs with zero hardcoded pricing math.

## 5. Invariants, Concurrency and Edge Conditions
Core mathematical invariants enforced and tested across 32 engine unit tests:
- **Exact Reconciliation**: `Clean Price + Accrued Interest == Dirty Price` holds to 12 decimal places internally and 6 decimal places in displayed output.
- **Date & Calendar Safety**: Strict UTC parsing rejects impossible dates (`2025-02-29`, `2025-04-31`); backward schedule rolling preserves month-end alignment and handles `SHORT_FIRST`, `LONG_FIRST`, `SHORT_LAST` stubs, leap years, settlement on coupon dates (`accrued = 0`), and maturity settlement (`MATURED`).
- **Safeguarded Root Finding**: The YTM solver brackets `[low, high]` dynamically and pairs analytical-derivative Newton-Raphson steps with bisection fallback, guaranteeing convergence across `-2%` to `+180%` yields while rejecting invalid domains (`1 + y/m <= 0`).
- **Stateless Concurrency**: Engine functions are pure and side-effect-free, safely supporting concurrent API requests and batch valuations.

## 6. Empirical Benchmarks and Performance Metrics
Measured on AMD Ryzen 5 5500U (12 logical cores), Windows x64, Node.js `v24.11.1` across mixed Annual/Semiannual/Quarterly/Zero-Coupon portfolios:
- **Baseline**: 10,000 valuations took `54,709.5 ms` (`182.8 bonds/s`, `p50 = 5.84 ms`, `p99 = 16.20 ms`).
- **Optimized** (geometric discount-factor recurrence replacing per-period `Decimal.pow` + single-schedule reuse in sensitivity):
  - Single valuation: `1.27 ms`
  - 1,000 valuations: `1,606.3 ms` (`622.5 bonds/s`, `p50 = 1.77 ms`, `p95 = 3.57 ms`, `p99 = 4.34 ms`) — **4.02x faster**
  - 10,000 valuations: `15,124.7 ms` (`661.2 bonds/s`, `p95 = 2.81 ms`, `p99 = 4.24 ms`, heap `+25.51 MB`, identical `583382938.08` checksum) — **3.62x faster**
  - 500 YTM solves: `5,777.9 ms` (`p50 = 13.87 ms`) — **4.95x faster**
  - 100 Sensitivity analyses: `3,888.8 ms` (`p50 = 48.67 ms`) — **5.46x faster**

## 7. Trade-Off Analysis and Scalability Limits
Choosing 40-digit `Decimal.js` over native IEEE-754 `number` trades raw CPU throughput (~660 bonds/s vs >100k/s in `Float64`) for exact financial reconciliation and zero accumulation drift. For portfolios above 50,000 bonds, Node `worker_threads` can scale valuation linearly across cores without changing engine code. Docker Compose manifests are built and schema-validated (`docker compose config`), though live container runtime (`docker compose up --build`) could not be executed in this non-elevated session because Windows `com.docker.service` was stopped.

## 8. AI Assistance Audit Log
Developed using Antigravity with Gravitas verification (`doctor.py` verified; `vitest`, `supertest`, `playwright`, and `tsc` gated every stage). A real defect caught during testing: independently rounding `dirtyPrice`, `accruedInterest`, and `cleanPrice` to 6 decimal places caused a `0.000001` discrepancy on mid-period `ACT/365` bonds (`104567.367484` vs `104567.367483`). Fixed by computing displayed `cleanPrice` as `round(dirtyPrice) - round(accruedInterest)` while retaining unrounded 8dp breakdown strings.
