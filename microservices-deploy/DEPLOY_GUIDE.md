# Deploying `Coder-Manasa/microservices-assignment` on Render & Vercel

These drop-in files make your exact `microservices-assignment` repository ready for **Render** (all 3 Fastify microservices + PostgreSQL + NATS) and connect cleanly to a frontend on **Vercel**.

---

## 1. Copy These Files into `Coder-Manasa/microservices-assignment`

Replace / add the following files from `microservices-deploy/` into your repo root (keeping the same paths):

| Source in this folder | Destination in `Coder-Manasa/microservices-assignment` | What was fixed |
| --- | --- | --- |
| `render.yaml` | `render.yaml` | One-click Blueprint for all 3 services, 2 Postgres DBs, and NATS |
| `Dockerfile.nats` | `Dockerfile.nats` | NATS 2.10 JetStream broker image for Render Private Service |
| `services/api-gateway/src/server.ts` | `services/api-gateway/src/server.ts` | Reads `PORT` & `USER_SERVICE_URL` from env + adds CORS for Vercel + safe JSON forwarding |
| `services/user-service/src/config/env.ts` | `services/user-service/src/config/env.ts` | Supports Render `PORT` alongside `USER_SERVICE_PORT` |
| `services/user-service/src/server.ts` | `services/user-service/src/server.ts` | Binds `env.LISTEN_PORT` (`0.0.0.0`) |
| `services/notification-service/src/config/env.ts` | `services/notification-service/src/config/env.ts` | Validates required env vars and supports Render `PORT` |
| `services/notification-service/src/server.ts` | `services/notification-service/src/server.ts` | Binds `env.LISTEN_PORT`, returns saved notifications from Prisma, retries NATS connection without crashing `/health` |

Push those changes to GitHub:

```bash
git add .
git commit -m "Make microservices-assignment Render-ready"
git push origin main
```

---

## 2. Deploy the Backend on Render

### Option A: One-Click Blueprint (`render.yaml`) — Recommended if you have a Render Starter plan
1. Open **Render Dashboard → New → Blueprint**.
2. Connect `Coder-Manasa/microservices-assignment`.
3. Render reads `render.yaml` and creates:
   - `microservices-users-db` (`users_db`)
   - `microservices-notifications-db` (`notifications_db`)
   - `nats-broker` (Private Service — note: Render Private Services require the Starter plan)
   - `microservices-user-service`
   - `microservices-notification-service`
   - `microservices-api-gateway`
4. When prompted for `ALLOWED_ORIGINS` on `microservices-api-gateway`, enter your Vercel URL (e.g. `https://your-app.vercel.app`).
5. Click **Apply**. Prisma migrations run automatically via `preDeployCommand: npx prisma migrate deploy`.

### Option B: 100% Free Tier (No Render Private Service needed)
1. **PostgreSQL (Free):** Create two free databases on [Neon](https://neon.tech) or [Supabase](https://supabase.com) (`users_db` and `notifications_db`).
2. **NATS (Free):** Create a free NATS server on [Synadia Cloud (NGS)](https://synadia.com/cloud) and copy its `NATS_URL`, user, and password.
3. **3 Free Render Web Services** from `Coder-Manasa/microservices-assignment`:
   - **`user-service`**
     - Root Directory: `services/user-service`
     - Build Command: `npm install --include=dev && npx prisma generate && npm run build`
     - Pre-Deploy Command: `npx prisma migrate deploy`
     - Start Command: `npm start`
     - Env Vars: `USER_DATABASE_URL`, `NATS_URL`, `NATS_USER`, `NATS_PASSWORD`, `JWT_SECRET` (32+ random characters)
   - **`notification-service`**
     - Root Directory: `services/notification-service`
     - Build Command: `npm install --include=dev && npx prisma generate && npm run build`
     - Pre-Deploy Command: `npx prisma migrate deploy`
     - Start Command: `npm start`
     - Env Vars: `NOTIFICATION_DATABASE_URL`, `NATS_URL`, `NATS_USER`, `NATS_PASSWORD`
   - **`api-gateway`**
     - Root Directory: `services/api-gateway`
     - Build Command: `npm install --include=dev && npm run build`
     - Start Command: `npm start`
     - Env Vars: `USER_SERVICE_URL` (your live `user-service` Render URL), `ALLOWED_ORIGINS` (your Vercel URL)

---

## 3. Verify Your Deployed Microservices

Replace `<GATEWAY_URL>` and `<NOTIFICATION_URL>` with your Render URLs:

```bash
# Health checks
curl https://<GATEWAY_URL>/health
curl https://<NOTIFICATION_URL>/health

# Create a user (publishes user.created to NATS)
curl -i -X POST https://<GATEWAY_URL>/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Maya Patel","email":"maya.patel@example.com","passwordHash":"demo-hash-2026"}'

# Verify notification was persisted asynchronously
curl https://<NOTIFICATION_URL>/notifications
```

---

## 4. What About Vercel?

- `Coder-Manasa/microservices-assignment` **has no frontend**—Fastify servers and persistent NATS subscribers must run on **Render** (not Vercel Serverless Functions).
- To deploy **this project's EventFlow UI** on **Vercel**:
  1. Import **this** workspace repo into Vercel (uses root `vercel.json`).
  2. Set `VITE_API_BASE_URL` in **Vercel → Settings → Environment Variables** to **this** project's Render URL (which exposes `/api/ms/*` and SSE streaming).
  3. Redeploy on Vercel.
