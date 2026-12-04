# BondIQ — Product Redesign & Authentication Plan

## 1. Guiding Constraint
**Zero rewrites to `@bondiq/engine` financial math.** Every calculation continues to execute through `@bondiq/engine` and the Express REST APIs, verified against recorded baselines (`BASELINE_PAR_5Y`, `BASELINE_GSEC`, and 32 engine tests).

## 2. Phased Execution Plan

### Phase A: Design System & Reusable UI Library
- Bundle `Plus Jakarta Sans` and `IBM Plex Mono` via `@fontsource`.
- Define semantic CSS custom properties for **Light Mode** (warm ivory `#F4F1E9`, white `#FFFFFF`, charcoal `#252D29`, forest green `#183C35`, muted sage `#80A995`) and **Dark Mode** (deep charcoal-green `#17221F`, green-charcoal `#1E2C28`, soft white `#EFF3F1`, light sage `#8EC1A8`).
- Add anti-flash theme initialization in `index.html` defaulting first-time users to Light Mode, with `Light / Dark / System` switcher.
- Build reusable accessible UI primitives (`Button`, `Input`, `Select`, `Card`, `MetricCard`, `Table`, `StatusBadge`, `Dialog`, `Dropdown`, `Tooltip`, `EmptyState`, `LoadingState`, `ErrorState`).

### Phase B: JWT Authentication & Per-User Data Isolation
- Backend: `User` model (`bcryptjs` hashing, `USER` & `DEMO` roles, theme preference), `RefreshSession` model (hashed refresh token rotation + revocation), HttpOnly refresh cookie + short-lived JWT access token (`15m`), rate limiter on auth routes, `requireAuth` middleware.
- Seed `demo@bondiq.app` / `BondIQ@Demo2026` (`DEMO` role) idempotently in `seedDatabaseIfEmpty`.
- Data isolation: Add `userId` and `isSharedSample` to `Bond`, `CalculationLog`, `MarketCurve`, `MarketObservation` so shared synthetic bonds/curves remain readable to all authenticated users while private calculations, custom bonds, and history remain strictly scoped per user.

### Phase C: Public Landing & Auth Pages
- `/` Public Landing Page with all 9 required educational & product sections (Hero with SVG/CSS cash-flow + PV diagram, What is a bond ₹10k/8%/5Y example, Why bond pricing matters, How BondIQ works, Core capabilities, Interactive Terminology explorer, Transparency & synthetic disclaimer, CTA, Footer).
- `/login` and `/register` pages matching the editorial light/dark identity, including one-click "Try Demo Account" button, password visibility toggle, remember session option, honest forgot-password notice, and client/server validation.

### Phase D: Redesigned Authenticated App Shell & Pages (`/app/*`)
- Real URL routing via `react-router-dom` with sidebar + topbar (title, breadcrumbs, theme switcher, user menu, logout, mobile drawer):
  - `/app` Overview Dashboard
  - `/app/catalogue` Dedicated searchable/filterable/sortable Bond Catalogue
  - `/app/bonds/:id` Redesigned Bond Details (editorial header, hierarchical metric cards, dual-mode Coupon vs Principal / Cumulative / PV chart, readable sortable schedule highlighting maturity, metadata)
  - `/app/calculator` Grouped 4-section Calculator with accessible click/focus+hover terminology tooltips
  - `/app/sensitivity` Interactive Sensitivity Analysis + plain-language interpretation + Demand Elasticity explorer
  - `/app/market-data` Curves & timestamped observations with clear synthetic labelling
  - `/app/history` User-isolated Calculation History with Snapshot Inspector dialog
  - `/app/learn` Interactive Financial Concepts guide
  - `/app/settings` Profile, theme preference, and session info

### Phase E: Verification, Visual QA & Documentation
- Automated tests: 32 engine financial regression tests + backend auth/isolation/API tests + Playwright E2E workflows.
- Visual QA screenshots via Playwright at `1440px`, `1280px`, `768px`, and `390px` across Light & Dark modes, inspected directly and refined.
- Update `README.md`, `UI_DESIGN_SYSTEM.md`, `AUTHENTICATION.md`, `ARCHITECTURE.md`, `TESTING.md`.
