# BondIQ — Implementation Plan

**Project**: BondIQ — High-Precision Institutional Bond Pricing Engine  
**Challenge**: Yubi Engineering Campus Challenge | Problem Statement 1  
**Workflow**: Gravitas-enforced iterative engineering loop (Inspect -> Plan -> Implement -> Test -> Debug -> Verify -> Document)

---

## Phase 1: Project Foundation & Strict Monorepo
- Initialize npm workspaces monorepo (`packages/engine`, `backend`, `frontend`) with shared root `package-lock.json`.
- Configure strict TypeScript (`strict: true`, `noImplicitAny: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` where practical).
- Install core dependencies:
  - Engine: `decimal.js`, `date-fns`, `vitest`
  - Backend: `express`, `cors`, `helmet`, `morgan`, `zod`, `mongoose`, `tsx`, `supertest`, `mongodb-memory-server` (for isolated integration tests)
  - Frontend: `react`, `react-dom`, `vite`, `tailwindcss`, `recharts`, `lucide-react`, `@playwright/test`
- Verify clean `tsc --noEmit` and build across all workspaces.

## Phase 2: Deterministic Financial Calculation Engine (`packages/engine`)
1. **Types, Validation & Precision Config**
   - Configure `Decimal` (`precision: 40`, `ROUND_HALF_EVEN`).
   - Define strict input/output types for Bonds, CashFlows, Conventions, PricingResult, SensitivityResult, YieldCurve, and DemandElasticity.
   - Explicit invariant validation (dates order, valid frequencies, positive face value, non-negative coupon rate, yield lower bound `y > -m`).
2. **Calendar & Business Day Adjustments**
   - Implement `NONE`, `MUMBAI_IN`, `NYSE`, `LONDON_UK`, `TARGET` weekend + representative synthetic holiday calendars.
   - Implement `UNADJUSTED`, `FOLLOWING`, `MODIFIED_FOLLOWING`, `PRECEDING` date rolling.
3. **Day-Count Conventions**
   - `ACT/ACT` (ICMA bond basis with reference period + ISDA variant documented)
   - `ACT/360`
   - `ACT/365` (ACT/365 Fixed)
   - `30/360` (US / Bond Basis with 30E/360 rules documented)
   - Explicit leap-year (`2020`, `2024`, `2000`, `2100`) and boundary tests.
4. **Payment Schedule Generator**
   - Backward generation from `maturityDate` to `issueDate` (ICMA convention).
   - Annual (1), Semiannual (2), Quarterly (4), Zero-Coupon (0).
   - Irregular first/last stub support via explicit `firstCouponDate` or unaligned `issueDate`/`maturityDate`.
   - Separate contractual accrual dates from calendar-adjusted payment dates.
5. **Pricing, Accrued Interest & YTM Solver**
   - Periodic compounding & Continuous compounding DCF engine.
   - Accrued interest & exact clean/dirty reconciliation (`Clean + Accrued = Dirty`).
   - Safeguarded Newton-Raphson + Bisection hybrid YTM solver with bracket expansion and analytical derivative.
   - Maturity-date and coupon-date settlement edge-case handling.
6. **Sensitivity, Market Curves & Demand Elasticity**
   - Macaulay Duration, Modified Duration, DV01, Convexity (periodic & continuous).
   - Yield shock scenarios & Price-vs-Yield curve generation.
   - Yield curve interpolation (linear / monotonic piecewise) & spread decomposition.
   - Separate configurable Demand Elasticity model (constant-elasticity, linear, and log-log OLS calibration from sample observations).

## Phase 3: Backend API, Persistence & Seeding (`backend`)
- Mongoose models: `Bond`, `CalculationLog`, `MarketCurve`, `MarketObservation`, `BenchmarkRate`.
- Zod request validation schemas and centralized error middleware.
- Services separating bond management, pricing orchestration, market data, and analytics.
- REST API endpoints:
  - `GET /api/health`
  - `GET/POST/DELETE /api/bonds`
  - `POST /api/pricing/calculate`, `POST /api/pricing/ytm`, `POST /api/pricing/batch`
  - `POST /api/sensitivity/analyze`, `POST /api/sensitivity/demand-elasticity`
  - `GET/POST/DELETE /api/market-data/curves`, `GET/POST /api/market-data/observations`, `GET /api/market-data/benchmarks`
  - `GET /api/history`, `GET /api/history/:id`
  - `GET /api/analytics/dashboard`
- Idempotent seed script with >=10 diverse synthetic bonds (par, premium, discount, zero-coupon, irregular stub, all 4 day-count conventions, annual/semiannual/quarterly), synthetic yield curves, benchmarks, and market observations.

## Phase 4: BondIQ Institutional Frontend (`frontend`)
- Dark navy institutional UI theme with Tailwind CSS, tabular numeric typography, restrained emerald/rose indicators.
- 6 fully connected pages:
  1. Dashboard
  2. Bond Calculator (with live DCF breakdown)
  3. Bond Details (full schedule, clean/dirty/accrued, duration/convexity)
  4. Sensitivity Analysis (shock controls, Price-vs-Yield chart, scenarios, Demand Elasticity panel)
  5. Market Data (curves, benchmarks, spreads, upload/manage observations)
  6. Calculation History (persistent log with snapshot inspection)

## Phase 5: Automated Testing, Benchmarking, Docker & Docs
- Unit & property/invariant tests in `packages/engine` (all 25+ required scenarios + independent reference calculations).
- API integration tests with Supertest + `mongodb-memory-server`.
- Playwright E2E tests against live frontend + backend.
- Benchmark suite (1, 1,000, 10,000 valuations, batch pricing, memory, p50/p95/p99 latency).
- Dockerfile + `docker-compose.yml` + `.env.example` + end-to-end Docker Compose verification.
- Complete documentation suite (`README.md`, `SUBMISSION.md` <= 800 words, `ARCHITECTURE.md`, `FINANCIAL_METHODOLOGY.md`, `TESTING.md`, `BENCHMARKS.md`, `AI_AUDIT.md`).
