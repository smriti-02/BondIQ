# BondIQ — Requirements & Verification Checklist

Legend: `[x]` Verified with observed output | `[!]` Unverified / Environment Block

## Loop 0: Gravitas Setup
- [x] Install Gravitas skill (`npx skills add udaysharmadev/Gravitas --skill gravitas --agent antigravity --yes`)
- [x] Verify `python .agents/skills/gravitas/scripts/doctor.py` exits 0
- [x] Read `.agents/skills/gravitas/SKILL.md` and references

## Loop 1: Reconnaissance & Planning
- [x] Inspect workspace (`h:\YUBI2`)
- [x] Create `implementation-plan.md`, `ARCHITECTURE.md`, `requirements-checklist.md`

## Loop 2: Project Foundation
- [x] Monorepo initialized (`packages/engine`, `backend`, `frontend`) with `package-lock.json`
- [x] Strict TypeScript compilation passes across all 3 workspaces (`npm run typecheck`)
- [x] Full production build passes (`npm run build`)

## Loop 3: Financial Calculation Engine
- [x] 3.1 Bond creation & strict input validation
- [x] 3.2 Payment schedule (Annual, Semiannual, Quarterly, Zero-coupon, Irregular stubs)
- [x] 3.3 Day-count conventions (ACT/ACT, ACT/ACT_ISDA, ACT/360, ACT/365, 30/360, 30E/360) + leap-year handling
- [x] 3.4 Pricing engine (Periodic & Continuous compounding, YTM safeguarded solver, invalid yield errors)
- [x] 3.5 Accrued interest & Clean + Accrued = Dirty reconciliation
- [x] 3.6 Market data (yield curves, interpolation, benchmarks, credit/market spreads, synthetic labels)
- [x] 3.7 Sensitivity analysis (Macaulay/Modified duration, Convexity, DV01, shocks, Price-vs-Yield, separate Demand Elasticity)

## Loop 4: Frontend UI (BondIQ)
- [x] Dashboard, Bond Calculator, Bond Details, Sensitivity Analysis, Market Data, Calculation History

## Loop 5 & 6: Backend Integration & Synthetic Seed Data
- [x] REST APIs connected to `@bondiq/engine`, Zod validation, Mongoose persistence
- [x] 12 diverse synthetic bonds, 4 synthetic yield curves, 10 synthetic observations seeded cleanly

## Loop 7: Automated Testing
- [x] Engine unit & invariant tests: 32/32 passed (`npm run test:engine`)
- [x] Backend Supertest + MongoMemoryServer integration tests: 7/7 passed (`npm run test:backend`)
- [x] Full-stack Playwright E2E tests (live Express + MongoMemoryServer + Vite + Chrome): 3/3 passed (`npm run test:e2e:full`)

## Loop 8: Performance Optimization & Benchmarks
- [x] Single, 1,000, 10,000 valuations + YTM + Sensitivity benchmarks executed and recorded (`BENCHMARKS.md`)
- [x] Geometric discount recurrence + schedule reuse achieved 3.6x–5.5x speedup with identical checksums

## Loop 9: Docker & Reproducibility
- [x] `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.example`, `package-lock.json`
- [x] `docker compose config --quiet` passed (exit 0)
- [!] `docker compose up --build` live execution: **UNVERIFIED** — Docker Desktop Service (`com.docker.service`) is stopped on the Windows host and cannot be started from this non-elevated session (`Cannot open com.docker.service service on computer '.'`).

## Loop 10: Submission Documentation
- [x] `README.md`, `SUBMISSION.md` (verified <= 800 words), `ARCHITECTURE.md`, `FINANCIAL_METHODOLOGY.md`, `TESTING.md`, `BENCHMARKS.md`, `AI_AUDIT.md`
