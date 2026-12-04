# BondIQ — Authentication & Data Isolation Architecture

## 1. Overview
BondIQ separates public educational routes (`/`, `/login`, `/register`) from the authenticated fixed-income workbench (`/app/*`) using short-lived JWT access tokens paired with rotating HttpOnly refresh cookies.

## 2. Token & Password Security
- **Password Hashing**: `bcryptjs` (salt rounds: 10 in production/dev, 6 in automated tests) in [authService.ts](file:///h:/YUBI2/backend/src/services/authService.ts). Plaintext passwords are never stored or returned.
- **Access Tokens**: Signed HS256 JWTs (`expiresIn: '15m'` default via `JWT_ACCESS_TTL`) sent via `Authorization: Bearer <token>`. Kept in React memory ([AuthContext.tsx](file:///h:/YUBI2/frontend/src/contexts/AuthContext.tsx)), never exposed in `localStorage` or frontend source.
- **Refresh Sessions**: Opaque 48-byte random tokens hashed via HMAC-SHA256 (`JWT_REFRESH_SECRET`) and stored in MongoDB `RefreshSession` ([RefreshSession.ts](file:///h:/YUBI2/backend/src/models/RefreshSession.ts)). Delivered to browsers exclusively in an `HttpOnly`, `SameSite=Lax` cookie (`bondiq_refresh`, path `/api/auth`).
- **Token Rotation & Reuse Detection**: Each `POST /api/auth/refresh` revokes the presented session and issues a new cookie in the same `familyId`. Presenting an already-revoked token revokes the entire session family. Concurrent client refresh calls are deduplicated in [client.ts](file:///h:/YUBI2/frontend/src/api/client.ts).
- **Rate Limiting**: `/api/auth/register`, `/api/auth/login`, and `/api/auth/demo` are protected by `express-rate-limit` ([auth.ts](file:///h:/YUBI2/backend/src/middleware/auth.ts)).
- **Secrets Management**: Production mode requires `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (`>= 16` chars) from environment variables; development/test falls back to process-local `crypto.randomBytes(32)`.

## 3. Endpoints
- `POST /api/auth/register` — Creates `USER` account, hashes password, returns `accessToken` + sets `bondiq_refresh` cookie. Rejects duplicate emails with `409 EMAIL_EXISTS`.
- `POST /api/auth/login` — Validates credentials (`401 INVALID_CREDENTIALS` generic error), supports `rememberSession` (30d vs 7d refresh expiry).
- `POST /api/auth/demo` — Authenticates the seeded demonstration account (`role: 'DEMO'`) without embedding privileged credentials in frontend logic.
- `POST /api/auth/refresh` — Rotates refresh cookie and returns fresh `accessToken` + user profile.
- `POST /api/auth/logout` — Revokes refresh session and clears cookie.
- `GET /api/auth/me` & `PATCH /api/auth/preferences` — Protected profile & theme preference endpoints (`requireAuth`).

## 4. Demonstration Account (Demo-Only)
Seeded idempotently by [syntheticData.ts](file:///h:/YUBI2/backend/src/seed/syntheticData.ts):
- **Email**: `demo@bondiq.app`
- **Password**: `BondIQ@Demo2026` (overridable via `DEMO_USER_PASSWORD` env var)
- **Role**: `DEMO` (restricted demonstration role operating solely on synthetic sample market data)

## 5. Server-Side Data Isolation
- **Shared Synthetic Samples**: Seeded synthetic bonds, yield curves, and market observations have `isSharedSample: true` and `userId: null`, visible read-only to all authenticated users.
- **User-Scoped Records**: Custom bonds, uploaded curves/observations, and **all `CalculationLog` audit entries** are stamped with `userId`. Queries filter strictly by `req.user.id`, and single-item reads/deletes (`GET /api/bonds/:id`, `DELETE /api/bonds/:id`, `GET /api/history/:id`, `DELETE /api/market-data/*/:id`) enforce ownership server-side (`403 FORBIDDEN` on cross-user access).
