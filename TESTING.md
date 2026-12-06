# Wrappit — Testing & Verification Matrix

## 1. Test Suites Summary

| Layer | Runner | Files | Tests | Status |
|---|---|---:|---:|---|
| Financial Engine (`@bondiq/engine`) | Vitest | 5 | 32 | **32 / 32 PASSED** |
| Backend REST API & Auth/Isolation (`@bondiq/backend`) | Vitest + Supertest + `mongodb-memory-server` | 2 | 16 | **16 / 16 PASSED** |
| Frontend Auth & StrictMode (`@bondiq/frontend`) | Vitest + `happy-dom` | 1 | 5 | **5 / 5 PASSED** |
| Full-Stack UI, Auth & Visual QA (`@bondiq/frontend`) | Playwright (Headless Chrome) + live Express + `mongodb-memory-server` | 1 | 3 | E2E suite |
| Type Safety | TypeScript `tsc --noEmit` / `tsc -b` (strict mode) | 3 workspaces | — | **0 ERRORS** |

---

## 2. Financial Engine Coverage (`packages/engine/tests/`)
- **Preserved Regression Baselines**:
  - `5Y 8% Annual INR @ 8%`: Clean `10000`, Dirty `10000`, Accrued `0`, Macaulay Dur `4.312127`, Modified Dur `3.99271`, Convexity `21.046548`.
  - `India G-Sec 7.18% 2033 Semiannual @ 6.92%`: Clean `101596.487842`, Dirty `103491.210064`, Accrued `1894.722222`, Macaulay Dur `6.261265`, Modified Dur `6.05187`, Convexity `46.505997`.
- Covers `ANNUAL`, `SEMIANNUAL`, `QUARTERLY`, `ZERO`, Par/Premium/Discount/Matured, `ACT/ACT` (ICMA & ISDA), `ACT/360`, `ACT/365`, `30/360` (US SIA), `30E/360`, leap years, irregular stubs, calendar rolling, continuous discounting, safeguarded YTM solver (`-2%` to `+180%`), duration/convexity, demand elasticity OLS, and `Clean + Accrued = Dirty` invariants.

## 3. Authentication & Data Isolation Coverage (`backend/tests/authAndIsolation.test.ts`)
- Protected routes reject unauthenticated requests (`401`).
- Registration returns `201`, sets `bondiq_refresh` cookie, hashes password with bcrypt, and rejects duplicate emails (`409 EMAIL_EXISTS`).
- Concurrent duplicate-key registration races (`code === 11000`) return `409 EMAIL_EXISTS`.
- Non-duplicate database failures return generic `500 INTERNAL_ERROR` without exposing raw DB details or secrets while logging diagnostics server-side.
- Partial registration failure (failed refresh-session creation) runs compensating cleanup targeting only the newly created `_id`, preserving the original error even if cleanup fails.
- Absent refresh cookie on `POST /api/auth/refresh` returns `204 No Content` with empty body.
- Valid refresh cookie returns `200` and rotates the cookie; invalid, expired (`REFRESH_EXPIRED`), and replayed (`REFRESH_REUSED`) refresh tokens return `401`.
- Logout revokes session, clears the cookie, and subsequent `POST /api/auth/refresh` returns `204`.
- User B cannot view, access directly (`403`), or delete (`403`) User A's private bonds or calculation history.

## 4. Frontend Auth Coverage (`frontend/tests/authRefresh.test.tsx`)
- `api.refresh()` normalizes HTTP `204` responses to `null` with `credentials: 'include'`.
- `AuthProvider` treats `null` as logged-out (`isAuthenticated === false`, `isInitializing === false`).
- React Strict Mode double-effect initialization triggers `api.refresh()` once via a shared initialization ref, consumed by both effect passes.
- `401` unauthorized retry refreshes once when valid and does not loop when refresh returns `null`.

## 5. Browser E2E Coverage (`frontend/tests/e2e.spec.ts`)
- Public landing page `/` loads unauthenticated and interactive terminology works.
- Protected route `/app` redirects unauthenticated users to `/login`.
- Registration, duplicate email rejection, invalid login error, one-click demo login, logout, theme toggle + persistence across reload, Bond Catalogue, Bond Details, Calculator persistence, Sensitivity Analysis, Calculation History, and mobile `390px` drawer navigation.

## 6. Running Tests
```bash
npm run typecheck       # Strict TypeScript check across all 3 workspaces
npm test                # Engine (32) + Backend API & Auth (16) + Frontend Auth (5)
npm run test:e2e:full   # Ephemeral MongoDB + Express + Vite + Playwright Chrome (3)
```
