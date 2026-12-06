# Wrappit — Authentication & Data Isolation Architecture

## 1. Overview
Wrappit separates public educational routes (`/`, `/login`, `/register`) from the authenticated fixed-income workbench (`/app/*`) using short-lived JWT access tokens paired with rotating HttpOnly refresh cookies.

## 2. Token & Password Security
- **Password Hashing**: `bcryptjs` (salt rounds: 10 in production/dev, 6 in automated tests) in [authService.ts](./backend/src/services/authService.ts). Plaintext passwords are never stored, logged, or returned.
- **Access Tokens**: Signed HS256 JWTs (`expiresIn: '15m'` default via `JWT_ACCESS_TTL`) sent via `Authorization: Bearer <token>`. Kept in React memory ([AuthContext.tsx](./frontend/src/contexts/AuthContext.tsx)), never exposed in `localStorage` or frontend source.
- **Refresh Sessions**: Opaque 48-byte random tokens hashed via HMAC-SHA256 (`JWT_REFRESH_SECRET`) and stored in MongoDB `RefreshSession` ([RefreshSession.ts](./backend/src/models/RefreshSession.ts)). Delivered to browsers exclusively in an `HttpOnly` cookie (`bondiq_refresh`, path `/api/auth`, `Secure` and `SameSite=none` in production or `lax` in local HTTP dev).
- **Same-Origin Proxy**: In Vercel production, `/api/*` requests are proxied to Render via `vercel.json` / `frontend/vercel.json`, allowing `bondiq_refresh` to operate as a first-party cookie on the frontend domain.
- **Token Rotation & Reuse Detection**: Each `POST /api/auth/refresh` revokes the presented session and issues a new cookie in the same `familyId`. Presenting an already-revoked token revokes the entire session family. Concurrent/StrictMode client refresh calls are deduplicated in [client.ts](./frontend/src/api/client.ts) and [AuthContext.tsx](./frontend/src/contexts/AuthContext.tsx).
- **Rate Limiting**: `/api/auth/register`, `/api/auth/login`, and `/api/auth/demo` are protected by `express-rate-limit` ([auth.ts](./backend/src/middleware/auth.ts)) with `app.set('trust proxy', 1)` enabled for Render.
- **Registration Race & Failure Safety**: Concurrent duplicate-key errors (`code === 11000`) during user creation map cleanly to `409 EMAIL_EXISTS`. If refresh-session creation fails after user creation, compensating cleanup deletes only the newly created `_id` while preserving and logging errors safely without exposing credentials or DB details.
- **Secrets Management**: Production mode requires `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (`>= 16` chars) from environment variables; development/test falls back to process-local `crypto.randomBytes(32)`.

## 3. Endpoints
- `POST /api/auth/register` — Creates `USER` account, hashes password, returns `accessToken` + sets `bondiq_refresh` cookie. Rejects duplicate emails (including concurrent `11000` races) with `409 EMAIL_EXISTS`.
- `POST /api/auth/login` — Validates credentials (`401 INVALID_CREDENTIALS` generic error), supports `rememberSession` (30d vs 7d refresh expiry).
- `POST /api/auth/demo` — Authenticates the seeded demonstration account (`role: 'DEMO'`) without embedding privileged credentials in frontend logic.
- `POST /api/auth/refresh` — Returns `204 No Content` (clearing cookie) when no refresh cookie is present; rotates valid refresh cookie and returns `200` + `accessToken` + user profile; returns `401` for invalid, expired, revoked, or reused tokens.
- `POST /api/auth/logout` — Revokes refresh session and clears cookie.
- `GET /api/auth/me` & `PATCH /api/auth/preferences` — Protected profile & theme preference endpoints (`requireAuth`).

## 4. Demonstration Account (Demo-Only)
Seeded idempotently by [syntheticData.ts](./backend/src/seed/syntheticData.ts):
- **Email**: `demo@bondiq.app`
- **Password**: `BondIQ@Demo2026` (overridable via `DEMO_USER_PASSWORD` env var)
- **Role**: `DEMO` (restricted demonstration role operating solely on synthetic sample market data)

## 5. Server-Side Data Isolation
- **Shared Synthetic Samples**: Seeded synthetic bonds, yield curves, and market observations have `isSharedSample: true` and `userId: null`, visible read-only to all authenticated users.
- **User-Scoped Records**: Custom bonds, uploaded curves/observations, and **all `CalculationLog` audit entries** are stamped with `userId`. Queries filter strictly by `req.user.id`, and single-item reads/deletes (`GET /api/bonds/:id`, `DELETE /api/bonds/:id`, `GET /api/history/:id`, `DELETE /api/market-data/*/:id`) enforce ownership server-side (`403 FORBIDDEN` on cross-user access).
