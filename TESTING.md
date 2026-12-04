# BondIQ — Testing & Verification Matrix

## 1. Test Suites Summary

| Layer | Runner | Files | Tests | Observed Status |
|---|---|---:|---:|---|
| Financial Engine (`@bondiq/engine`) | Vitest | 5 | 32 | **32 / 32 PASSED** |
| Backend REST API & Auth/Isolation (`@bondiq/backend`) | Vitest + Supertest + `mongodb-memory-server` | 2 | 13 | **13 / 13 PASSED** |
| Full-Stack UI, Auth & Visual QA (`@bondiq/frontend`) | Playwright (Headless Chrome) + live Express + `mongodb-memory-server` | 1 | 3 | **3 / 3 PASSED** |
| Type Safety | TypeScript `tsc --noEmit` / `tsc -b` (strict mode) | 3 workspaces | — | **0 ERRORS** |

---

## 2. Financial Engine Coverage (`packages/engine/tests/`)
- **Preserved Regression Baselines**:
  - `5Y 8% Annual INR @ 8%`: Clean `10000`, Dirty `10000`, Accrued `0`, Macaulay Dur `4.312127`, Modified Dur `3.99271`, Convexity `21.046548`.
  - `India G-Sec 7.18% 2033 Semiannual @ 6.92%`: Clean `101596.487842`, Dirty `103491.210064`, Accrued `1894.722222`, Macaulay Dur `6.261265`, Modified Dur `6.05187`, Convexity `46.505997`.
- Covers `ANNUAL`, `SEMIANNUAL`, `QUARTERLY`, `ZERO`, Par/Premium/Discount/Matured, `ACT/ACT` (ICMA & ISDA), `ACT/360`, `ACT/365`, `30/360` (US SIA), `30E/360`, leap years, irregular stubs, calendar rolling, continuous discounting, safeguarded YTM solver (`-2%` to `+180%`), duration/convexity, demand elasticity OLS, and `Clean + Accrued = Dirty` invariants.

## 3. Authentication & Data Isolation Coverage (`backend/tests/authAndIsolation.test.ts`)
- Protected routes reject unauthenticated requests (`401`).
- Registration hashes password with bcrypt and rejects duplicate emails (`409 EMAIL_EXISTS`).
- Invalid login credentials fail safely (`401`); valid login and seeded demo login (`demo@bondiq.app`) succeed.
- Expired JWT access tokens return `401 TOKEN_EXPIRED`.
- Refresh token rotation works, replay of rotated token triggers family revocation (`401 REFRESH_REUSED`), and logout revokes session.
- User B cannot view, access directly (`403`), or delete (`403`) User A's private bonds or calculation history.

## 4. Browser E2E & Responsive Visual QA (`frontend/tests/e2e.spec.ts`)
- Public landing page `/` loads unauthenticated and interactive terminology works.
- Protected route `/app` redirects unauthenticated users to `/login`.
- Registration, duplicate email rejection, invalid login error, one-click demo login, logout, theme toggle + persistence across reload, Bond Catalogue, Bond Details, Calculator persistence, Sensitivity Analysis, Calculation History, and mobile `390px` drawer navigation verified in Chrome at `1440px`, `1280px`, `768px`, and `390px`.

## 5. Running Tests
```bash
npm run typecheck       # Strict TypeScript check across all 3 workspaces
npm test                # Engine (32) + Backend API & Auth (13)
npm run test:e2e:full   # Ephemeral MongoDB + Express + Vite + Playwright Chrome (3)
```
