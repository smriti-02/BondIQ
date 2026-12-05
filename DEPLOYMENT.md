# Deploying BondIQ (Vercel + Render + MongoDB Atlas)

BondIQ runs cleanly across **Vercel** (frontend React/Vite SPA), **Render** (Express REST API + `@bondiq/engine`), and **MongoDB Atlas** (managed MongoDB).

---

## 1. Database — MongoDB Atlas

1. Create a free cluster in [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user and password.
3. Under **Network Access**, allow access from Render (`0.0.0.0/0` for Render free/dynamic outbound IPs, or Render's outbound IP ranges).
4. Copy the connection string, e.g.:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/bondiq?retryWrites=true&w=majority
   ```

---

## 2. Backend — Render (`render.yaml`)

This repository includes a [`render.yaml`](./render.yaml) Blueprint at the repo root.

### Option A: Blueprint Deploy
1. In the Render Dashboard, click **New + -> Blueprint** and connect `smriti-02/BondIQ`.
2. Render automatically detects `render.yaml` and prompts for:
   - `MONGODB_URI`: your MongoDB Atlas URI
   - `CORS_ORIGIN`: your Vercel frontend URL (set after deploying Vercel, e.g. `https://bondiq.vercel.app`)

### Option B: Manual Web Service
- **Root Directory**: `.` (leave blank / repo root so `@bondiq/engine` builds cleanly)
- **Build Command**:
  ```bash
  npm ci --include=dev && npm run build --workspace=@bondiq/engine && npm run build --workspace=@bondiq/backend
  ```
- **Start Command**:
  ```bash
  npm run start --workspace=@bondiq/backend
  ```
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  | Key | Value |
  | --- | --- |
  | `NODE_ENV` | `production` |
  | `MONGODB_URI` | `mongodb+srv://...` |
  | `CORS_ORIGIN` | `https://<your-app>.vercel.app` (comma-separated if multiple) |
  | `AUTO_SEED` | `true` |
  | `JWT_ACCESS_SECRET` | Random string (>= 32 chars) |
  | `JWT_REFRESH_SECRET` | Random string (>= 32 chars) |
  | `JWT_ACCESS_TTL` | `15m` |
  | `COOKIE_SECURE` | `true` |
  | `COOKIE_SAME_SITE` | `none` |

Verify after deploy: `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok",...}`.

---

## 3. Frontend — Vercel (`vercel.json`)

This repository includes [`vercel.json`](./vercel.json) at the repo root with monorepo build settings and SPA fallback rewrites.

1. In the Vercel Dashboard, click **Add New... -> Project** and import `smriti-02/BondIQ`.
2. Keep **Root Directory** as `.` (repo root). Vercel will automatically pick up `vercel.json`:
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build --workspace=@bondiq/engine && npm run build --workspace=@bondiq/frontend`
   - **Output Directory**: `frontend/dist`
3. Under **Environment Variables**, add:
   | Key | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |
4. Deploy, copy your live `https://<your-app>.vercel.app` URL, and set it as `CORS_ORIGIN` in Render (without trailing slash, or comma-separated for multiple domains).

---

## Cross-Origin Auth & Cold Starts

- **Refresh Cookies**: Cross-origin requests from `*.vercel.app` to `*.onrender.com` require `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` (configured in `render.yaml`).
- **Reverse Proxy**: `backend/src/server.ts` enables `app.set('trust proxy', 1)` so `express-rate-limit` works accurately behind Render's TLS proxy.
- **Render Free Tier Cold Starts**: Free Render web services sleep after 15 minutes of inactivity and may take ~30–50 seconds on the first request after waking up.
