# Wrappit — System Architecture

## 1. Architectural Principles
1. **Engine Isolation**: `@bondiq/engine` is a zero-I/O, pure TypeScript financial library built on `decimal.js` (40-digit `ROUND_HALF_EVEN`) and UTC date arithmetic. It runs identically in Node.js services, benchmarks, and Vitest without database or HTTP dependencies.
2. **Authentication & Per-User Isolation**: Express REST routes (except `/api/health` and public `/api/auth/*` endpoints) are guarded by JWT Bearer verification (`requireAuth`), paired with rotating `HttpOnly` refresh cookies (`RefreshSession`) and server-side ownership checks.
3. **Editorial Multi-Theme UI**: React + Vite + Tailwind CSS + Recharts frontend using semantic CSS tokens (`Light` default, `Dark`, `System`) and bundled `Plus Jakarta Sans` + `IBM Plex Mono` typography.

## 2. Monorepo Module Layout
```
Wrappit (smriti-02/BondIQ)
├── package.json                 # npm workspaces root + dev/build/test/bench scripts
├── package-lock.json
├── render.yaml                  # Render Blueprint for Express backend
├── vercel.json                  # Root Vercel config + same-origin /api proxy rewrites
├── docker-compose.yml           # MongoDB 7 + Express API + Nginx/React Frontend
├── .env.example
├── packages/engine/             # @bondiq/engine (preserved pure financial core)
│   └── src/{config,types,dates,calendar,daycount,validation,schedule,pricing,sensitivity,market}
├── backend/                     # Express + TypeScript + Zod + Mongoose API
│   └── src/
│       ├── config/              # Env, JWT secret resolution, MongoDB connection
│       ├── middleware/          # requireAuth, authRateLimiter, errorHandler
│       ├── models/              # User, RefreshSession, Bond, CalculationLog, MarketCurve, MarketObservation
│       ├── validators/          # Zod schemas (bond, pricing, auth, market data)
│       ├── services/            # Auth, Pricing, Bond, MarketData, Analytics services
│       ├── controllers/         # authController, apiController
│       ├── routes/              # apiRoutes
│       └── seed/                # Idempotent synthetic data + demo user seeder
└── frontend/                    # React 18 + React Router + Tailwind + Recharts
    ├── vercel.json              # Frontend-root Vercel config + /api proxy rewrites
    └── src/
        ├── contexts/            # ThemeContext (light/dark/system), AuthContext (JWT + silent refresh)
        ├── components/ui/       # Button, Card, MetricCard, Input, Select, Dialog, Tooltip, States
        ├── components/          # AppShell, ThemeToggle, StatusBadge, DemoAccountCard
        ├── pages/               # Landing, Login, Register, Overview, Catalogue, BondDetails,
        │                        # Calculator, Sensitivity, MarketData, History, Learn, Settings
        └── api/                 # Typed REST client with auto-refresh & deduplication
```

## 3. Route Map
- **Public**: `/` (Landing Page), `/login`, `/register`
- **Protected (`/app/*`)**: `/app` (Overview), `/app/catalogue` (Bond Catalogue), `/app/bonds/:id` (Bond Details), `/app/calculator` (Bond Calculator), `/app/sensitivity` (Sensitivity Analysis), `/app/market-data` (Market Data), `/app/history` (Calculation History), `/app/learn` (Learn Financial Concepts), `/app/settings` (Settings)

## 4. Database Collections & Isolation
- **`users`**: `fullName`, `email`, `passwordHash` (bcrypt), `role` (`USER` | `DEMO`), `themePreference`.
- **`refreshsessions`**: `userId`, `tokenHash` (HMAC-SHA256), `familyId`, `expiresAt`, `revokedAt`.
- **`bonds`**, **`marketcurves`**, **`marketobservations`**: `isSharedSample` (read-only shared synthetic data) or private `userId`.
- **`calculationlogs`**: Strictly scoped per `userId` (input/output snapshots, processing time, warnings/errors).
