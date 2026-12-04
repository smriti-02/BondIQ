# BondIQ — Existing Features Inventory (Must Be Preserved)

## 1. Financial Engine (`@bondiq/engine`)
- **40-digit Decimal arithmetic** (`BondDecimal`, `ROUND_HALF_EVEN`) and strict UTC ISO-8601 date validation.
- **Day-count conventions**: `ACT/ACT` (ICMA), `ACT/ACT_ISDA`, `ACT/360`, `ACT/365`, `30/360` (US SIA), `30E/360`.
- **Payment schedules**: `ANNUAL`, `SEMIANNUAL`, `QUARTERLY`, `ZERO`, backward date rolling, `SHORT_FIRST`/`LONG_FIRST`/`SHORT_LAST`/`LONG_LAST` irregular stubs, and `NONE`/`MUMBAI_IN`/`NYSE`/`LONDON_UK`/`TARGET` holiday adjustment (`UNADJUSTED`, `FOLLOWING`, `MODIFIED_FOLLOWING`, `PRECEDING`).
- **Pricing & YTM**: `priceBond` (periodic & continuous compounding), `calculateAccruedInterest`, exact `Clean + Accrued = Dirty`, `solveYieldToMaturity` (closed-form single-period + safeguarded Newton-Raphson/Bisection hybrid).
- **Analytics & Market**: `analyzeBondSensitivity` (Macaulay Duration, Modified Duration, Effective Duration/Convexity, DV01, yield-shock scenarios, Price-vs-Yield curve), `modelDemandElasticity` (constant elasticity, linear, log-log OLS calibration), `interpolateYieldCurve`, `computeSpreadAdjustedYield`.

## 2. Backend REST APIs (`@bondiq/backend`)
- `GET /api/health`
- `GET /api/bonds`, `GET /api/bonds/:id`, `POST /api/bonds`, `DELETE /api/bonds/:id`
- `POST /api/pricing/calculate`, `POST /api/pricing/ytm`, `POST /api/pricing/batch`
- `POST /api/sensitivity/analyze`, `POST /api/sensitivity/demand-elasticity`
- `GET/POST/DELETE /api/market-data/curves`, `GET/POST/DELETE /api/market-data/observations`, `POST /api/market-data/price-with-curve`
- `GET /api/history`, `GET /api/history/:id`
- `GET /api/analytics/dashboard`

## 3. Seeded Synthetic Dataset
- 12 synthetic bonds across INR, USD, EUR, GBP (Par, Premium, Discount, Zero-Coupon, Short-First Stub, 15Y Infra, Short Money Market).
- 4 synthetic yield curves (India G-Sec, India AAA Corporate, US Treasury, Eurozone Sovereign).
- 10 synthetic benchmark rates, credit spreads, and liquidity spreads.

## 4. Baseline Recorded Results (Pre-Redesign)
- Engine tests: **32/32 passed** (`npm run test:engine`)
- Backend API tests: **7/7 passed** (`npm run test:backend`)
- Sample Bond 1 (`5Y 8% Annual INR @ 8%`): Clean `10000`, Dirty `10000`, Accrued `0`, Macaulay Dur `4.312127`, Modified Dur `3.99271`, Convexity `21.046548`.
- Sample Bond 2 (`India G-Sec 7.18% 2033 Semiannual @ 6.92%`): Clean `101596.487842`, Dirty `103491.210064`, Accrued `1894.722222`, Macaulay Dur `6.261265`, Modified Dur `6.05187`, Convexity `46.505997`.
