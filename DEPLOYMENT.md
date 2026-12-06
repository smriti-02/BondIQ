# Deploying Wrappit (Vercel + Render + MongoDB Atlas)

Wrappit runs across **Vercel** (frontend React/Vite SPA + same-origin `/api` proxy), **Render** (Express REST API + `@bondiq/engine`), and **MongoDB Atlas** (managed MongoDB).

---

## 1. Database — MongoDB Atlas

1. Create a free cluster in [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user and password.
3. Under **Network Access**, allow access from Render (`0.0.0.0/0` for Render dynamic outbound IPs, or Render's published outbound IP ranges).
4. Use a connection string targeting the `bondiq` database:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/bondiq?retryWrites=true&w=majority
   ```

---

## 2. Backend — Render (`render.yaml`)

This repository includes [`render.yaml`](./render.yaml) at the repo root (`https://bondiq.onrender.com`).

- **Root Directory**: `.` (repo root so `@bondiq/engine` builds cleanly)
- **Build Command**:
  ```bash
  npm ci --include=dev && npm run build --workspace=@bondiq/engine && npm run build --workspace=@bondiq/backend
  ```
- **Start Command**:
  ```bash
  npm run start --workspace=@bondiq/backend
  ```
- **Health Check Path**: `/api/health`
- **Production Environment Variables (Preserve Existing Secrets)**:
  | Key | Value |
  | --- | --- |
  | `NODE_ENV` | `production` |
  | `MONGODB_URI` | Existing Atlas URI (`mongodb+srv://...`) |
  | `CORS_ORIGIN` | `https://bond-iq-01.vercel.app` (exact origin, never `*`) |
  | `AUTO_SEED` | `true` |
  | `JWT_ACCESS_SECRET` | Existing secret (>= 32 chars; do not overwrite) |
  | `JWT_REFRESH_SECRET` | Existing secret (>= 32 chars; do not overwrite) |
  | `JWT_ACCESS_TTL` | `15m` |
  | `COOKIE_SECURE` | `true` |
  | `COOKIE_SAME_SITE` | `none` |

Verify after deploy: `https://bondiq.onrender.com/api/health` returns `{"status":"ok","service":"Wrappit API",...}`.

---

## 3. Frontend — Vercel (`vercel.json` / `frontend/vercel.json`)

Both [`vercel.json`](./vercel.json) (repo root) and [`frontend/vercel.json`](./frontend/vercel.json) (`Root Directory: frontend`) configure a **same-origin API proxy** before the SPA catch-all rewrite:

1. `/api` → `https://bondiq.onrender.com/api`
2. `/api/:path*` → `https://bondiq.onrender.com/api/:path*`
3. `/(.*)` → `/index.html` (SPA fallback)

Because `/api/*` is proxied through Vercel on the same origin as the frontend (`https://bond-iq-01.vercel.app`), `HttpOnly` refresh cookies (`bondiq_refresh`) are stored as first-party cookies and avoid cross-site third-party cookie restrictions.

### Vercel Environment Variable
In **Vercel Dashboard → Project Settings → Environment Variables**, set:

| Key | Value |
| --- | --- |
| `VITE_API_URL` | `/api` |

> **Important:** Remove any old direct Render URL (`https://bondiq.onrender.com/api`) from `VITE_API_URL` and replace it with `/api`. In Vite/Vercel, environment variables are baked in at build time, so **changing `VITE_API_URL` requires triggering a new Vercel deployment (Redeploy)** for the change to take effect.

---

## 4. Production Hardening Notes
- **Reverse Proxy**: `backend/src/server.ts` enables `app.set('trust proxy', 1)` so `express-rate-limit` reads client IPs accurately behind Render's TLS proxy.
- **Render Free Tier Cold Starts**: Free Render web services sleep after 15 minutes of inactivity and may take ~30–50 seconds on the first request after waking up.
