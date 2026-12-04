# BondIQ — AI Assistance Audit Log

## 1. Development Tools & Environment
- **Coding Agent**: Antigravity IDE Agent (Google DeepMind) with Gravitas Reliability Skill (`udaysharmadev/Gravitas`)
- **Verification Toolchain**:
  - `tsc` (strict TypeScript compiler across 3 workspaces)
  - `vitest` (32 engine financial tests + 7 Supertest API integration tests)
  - `mongodb-memory-server` (isolated in-memory MongoDB verification)
  - `playwright` (end-to-end UI verification)
  - `tsx` (micro-benchmark runner)
  - `docker` / `docker compose` (containerized MongoDB + Express + Nginx/React verification)

## 2. Real Incidents Diagnosed & Fixed During Development

### Incident 1: 6-Decimal Rounding Discrepancy in `Clean + Accrued = Dirty` Invariant
- **What Happened**: After implementing `priceBond` with 40-digit `Decimal.js` arithmetic, internal reconciliation `cleanExact + accruedExact - dirtyExact` equaled `0.000000000000`. However, when adding the cross-convention mid-period test (`edgeCases.test.ts`), the assertion `res.cleanPrice + res.accruedInterest === res.dirtyPrice` failed by `0.000001` (`104567.367484` vs `104567.367483`).
- **Root Cause**: `cleanPrice`, `accruedInterest`, and `dirtyPrice` were each rounded independently to 6 decimal places via `roundDecimal(val, 6)`. When the unrounded fractional tails were e.g. `.0000004` + `.0000004` = `.0000008`, the two components rounded down while their sum rounded up by `1e-6`.
- **Fix**: Updated `packages/engine/src/pricing/bondPricer.ts` to derive the displayed `cleanPrice` directly from the rounded `dirtyPrice` minus rounded `accruedInterest` (`roundDecimal(new BondDecimal(dirtyNum).minus(accruedNum), 6)`), while retaining unrounded 8-decimal strings (`cleanPriceExact`, `dirtyPriceExact`, `accruedInterestExact`) in `breakdown`.
- **Verification**: Re-ran `npm run test:engine`; all 32 tests including all 4 day-count conventions mid-period passed with zero discrepancy.

### Incident 2: `30/360` US (SIA) February End-of-Month Rule Interaction
- **What Happened**: The initial unit test for `dayCountDays('2025-02-28', '2025-03-31', '30/360')` asserted `31` days, while the engine returned `30`.
- **Root Cause**: Under US SIA / MSRB Rule G-33 `30/360`, setting `D1 = 30` when `d1` is the last day of February causes the subsequent rule (`if D2 === 31 and (D1 === 30 or D1 === 31) -> D2 = 30`) to evaluate on the already-adjusted `D1 = 30`, collapsing `Feb 28 -> Mar 31` (month-end to month-end) to `30` days (`1/12` year). The test expectation had mistakenly assumed `D1` stayed `28` during the `D2 = 31` check (which differs from both 30/360 US and 30E/360).
- **Fix**: Verified the SIA Rule G-33 specification vs Eurobond `30E/360`, corrected the test case in `packages/engine/tests/dayCount.test.ts`, and added explicit boundary assertions separating `30/360` US (`2025-01-15 -> 2025-03-31 = 76`) from `30E/360` (`75`) and leap EOM (`2024-02-29 -> 2025-02-28 = 360`).

### Incident 3: `decimal.js` & Express v5 `NodeNext` TypeScript Compatibility
- **What Happened**: Initial compilation failed on `Decimal.clone` (under `import Decimal from 'decimal.js'` with `module: NodeNext`) and `req.params['id']` (`string | string[]` in `@types/express` v5).
- **Fix**: Switched to named ESM export `import { Decimal } from 'decimal.js'` after inspecting `decimal.d.ts`, and added `requireParamId` narrowing in `backend/src/controllers/apiController.ts`.
