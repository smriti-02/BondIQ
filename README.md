# BondIQ — High-Precision Institutional Bond Pricing Engine

**Yubi Engineering Campus Challenge | Problem Statement 1**

BondIQ is an institutional fixed-income pricing, yield-analytics, and sensitivity workbench built with a deterministic 40-digit `Decimal.js` calculation engine (`@bondiq/engine`), Express/MongoDB REST API with JWT authentication and per-user data isolation, and an editorial Light/Dark React + Recharts UI.

---

## Key Capabilities
- **Public Educational Landing (`/`)**: Explains how bonds work, why bond prices move with interest rates, BondIQ's 6-step valuation pipeline, interactive 9-term fixed-income glossary, and synthetic data transparency.
- **JWT Authentication & Isolation (`/login`, `/register`)**: Bcrypt password hashing, 15-minute JWT access tokens, rotating HttpOnly refresh cookies, login rate limiting, one-click Demo login, and strict server-side user isolation for private calculations and custom bonds.
- **Financial Core (`@bondiq/engine`)**: 40-digit `ROUND_HALF_EVEN` decimal arithmetic, UTC ISO-8601 date validation, `ACT/ACT` (ICMA & ISDA), `ACT/360`, `ACT/365` Fixed, `30/360` (US SIA), `30E/360`, Annual/Semiannual/Quarterly/Zero-Coupon schedules, irregular stubs, safeguarded Newton-Bisection YTM solver, Clean/Dirty/Accrued reconciliation, Duration, Convexity, DV01, and a decoupled Demand Elasticity model.
- **Redesigned Workbench (`/app/*`)**: Overview, searchable/filterable Bond Catalogue, Bond Details (with dual-axis Coupon vs Principal, PV Comparison, and Cumulative charts + sortable schedule), grouped Bond Calculator with accessible terminology tooltips, Sensitivity Analysis, Market Data, Calculation History, Learn Financial Concepts, and Settings.
- **Theme System**: Semantic Light Mode (warm ivory `#F4F1E9` + forest green `#183C35`, default for new visitors), Dark Mode (charcoal-green `#17221F` + sage `#8EC1A8`), and System preference with anti-flash loading.

---

## Demonstration Account (Demo-Only)
Automatically seeded for evaluation using **synthetic sample data only**:
- **Email**: `demo@bondiq.app`
- **Password**: `BondIQ@Demo2026`
- Also available via the **One-Click Demo Login** button on `/login`.

---

## Quick Start

### Option 1: Local Development (Single Command)
```bash
npm install
npm run build
npm run dev
```
- **Frontend UI**: http://localhost:5173
- **Backend API**: http://localhost:4000/api/health
- If no local MongoDB instance is running on `27017` (and `NODE_ENV !== 'production'`), the backend automatically starts an in-memory MongoDB (`mongodb-memory-server`) and seeds 12 synthetic bonds, 4 yield curves, 10 market observations, and the demo user.

### Option 2: Docker Compose
```bash
cp .env.example .env
docker compose up --build
```
- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:4000/api/health

---

## Verification & Benchmarks
- **Typecheck**: `npm run typecheck`
- **Engine + Backend + Auth Tests**: `npm test` (32 engine + 13 backend tests)
- **Full-Stack Playwright E2E**: `npm run test:e2e:full`
- **Performance Benchmarks**: `npm run bench`

---

## Documentation Index
- [UI_DESIGN_SYSTEM.md](./UI_DESIGN_SYSTEM.md) — Colour tokens, typography, theme system, and reusable UI components
- [AUTHENTICATION.md](./AUTHENTICATION.md) — JWT, rotating refresh cookies, rate limiting, and per-user data isolation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Monorepo, route map, and database collections
- [FINANCIAL_METHODOLOGY.md](./FINANCIAL_METHODOLOGY.md) — Exact formulas, day-count conventions, and solver math
- [TESTING.md](./TESTING.md) — Engine, auth, API, and Playwright verification matrix
- [BENCHMARKS.md](./BENCHMARKS.md) — Empirical latency, throughput, and optimization results
- [UI_AUDIT.md](./UI_AUDIT.md), [REDESIGN_PLAN.md](./REDESIGN_PLAN.md), [EXISTING_FEATURES.md](./EXISTING_FEATURES.md)
- [SUBMISSION.md](./SUBMISSION.md) — Yubi Problem Statement 1 executive summary
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Production deployment on Vercel, Render, and MongoDB Atlas
- [AI_AUDIT.md](./AI_AUDIT.md) — Tooling log and real defects diagnosed
