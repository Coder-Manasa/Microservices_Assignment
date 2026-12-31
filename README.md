# EventFlow & AutoCompanion

**Live Demo:** [https://microservices-assignment.vercel.app/](https://microservices-assignment.vercel.app/) ·

**Backend API (Render):** [https://microservices-assignment.onrender.com](https://microservices-assignment.onrender.com)

A full-stack project featuring **EventFlow** (the active standalone app) alongside the **AutoCompanion** modules inside one React + Express TypeScript repository:

1. **EventFlow** — An interactive, real-time observability console and API playground built for the event-driven microservices architecture in [`Coder-Manasa/microservices-assignment`](https://github.com/Coder-Manasa/microservices-assignment).
2. **AutoCompanion** *(included in the repository; [standalone demo](https://autocompanion-ai-based-trip-planner.vercel.app/))* — An AI-powered trip planner, vehicle document vault, service tracker, offline route optimizer, and compliance assistant backed by Firebase Auth, Cloud Firestore, and Gemini.

---

## Table of Contents

- [EventFlow — Event-Driven Microservices Console](#eventflow--event-driven-microservices-console)
  - [Screenshots](#screenshots)
  - [Architecture Flow](#architecture-flow)
  - [Key Features](#key-features)
  - [API Reference](#api-reference)
  - [Data Models (Prisma-Compatible)](#data-models-prisma-compatible)
  - [Fault Injection & Async Queueing](#fault-injection--async-queueing)
  - [Quick API Examples (curl & PowerShell)](#quick-api-examples-curl--powershell)
- [AutoCompanion — AI Trip Planner & Document Manager](#autocompanion--ai-trip-planner--document-manager)
  - [Screenshots](#screenshots-1)
  - [Key Features & Modules](#key-features--modules)
  - [Firestore Database Schema](#firestore-database-schema)
  - [Core Algorithms](#core-algorithms)
- [Tech Stack](#tech-stack)
- [Environment Variables](#environment-variables)
- [Local Development & Build](#local-development--build)
- [Deployment](#deployment)
- [Project Structure](#project-structure)
- [License](#license)

---

## EventFlow — Event-Driven Microservices Console

EventFlow mirrors the exact HTTP contracts, status codes (`200`, `201`, `400`, `404`, `409`, `503`), JSON payloads, and asynchronous `user.created` pub/sub choreography of [`Coder-Manasa/microservices-assignment`](https://github.com/Coder-Manasa/microservices-assignment) without requiring Docker, PostgreSQL, or a standalone NATS server to explore.

![EventFlow Overview Dashboard](./src/assets/images/readme_eventflow_overview_1798129518222.jpg)

> *UI concept preview of the EventFlow midnight obsidian-blueprint Overview dashboard.*

### Screenshots

| Services & Fault Controls | PostgreSQL Table Explorer |
| :---: | :---: |
| ![Services & Fault Controls](./src/assets/images/readme_eventflow_services_1798129519879.jpg) | ![PostgreSQL Table Explorer](./src/assets/images/readme_eventflow_database_1798129522469.jpg) |
| *Live `/health` checks and online/paused fault toggles* | *`users` & `notifications` tables with equivalent SQL viewer* |

| NATS Event Stream | API Playground |
| :---: | :---: |
| ![NATS Event Stream](./src/assets/images/readme_eventflow_events_1798129524675.jpg) | ![API Playground](./src/assets/images/readme_eventflow_playground_1798129523883.jpg) |
| *Real-time SSE-backed `user.created` event inspector* | *Interactive tester for all 7 endpoints + curl/PowerShell* |

| Bespoke Cluster Hero Visual |
| :---: |
| ![Isometric Microservices Cluster](./src/assets/images/microservices_hero_visual_1798128989570.jpg) |
| *Isometric distributed server cluster artwork used inside the EventFlow hero banner* |

> *Note: The four console screens and Overview image above are UI concept previews illustrating the EventFlow layout and workflows.*

### Architecture Flow

```mermaid
flowchart LR
    C[Client / UI] -->|POST /users| GW[API Gateway :3000]
    GW -->|Sync HTTP| US[User Service :3001]
    US -->|Persist user| UDB[(users_db)]
    US -->|Publish user.created| NATS[NATS Broker :4222 / :8222]
    NATS -->|Async Subscribe| NS[Notification Service :3002]
    NS -->|Save USER_CREATED| NDB[(notifications_db)]
```

1. A client sends `POST /users` to **API Gateway (`:3000`)**.
2. The gateway forwards the request synchronously to **User Service (`:3001`)**.
3. User Service validates `name`, `email`, and `passwordHash`, rejects duplicates with `409 Conflict`, hashes `passwordHash` with SHA-256, persists the UUID user record, and publishes `user.created` to **NATS (`:4222`)**.
4. **Notification Service (`:3002`)** consumes `user.created` asynchronously (or queues it in NATS when paused) and writes a `USER_CREATED` welcome notification to PostgreSQL (`notifications_db`).
5. An internal **Server-Sent Events (SSE)** stream (`/api/ms/events/stream`) broadcasts state updates, request traces, and animated packet pulses to the live SVG diagram in real time.

### Key Features

1. **Overview & Live Architecture Flow**
   - Asymmetric hero card with quick **Create Demo User** and **Open API Playground** actions.
   - 4-column tabular KPI strip: **Services Online** (`5/5`), **Users Stored**, **Notifications Created**, and **Broker Queue**.
   - Interactive SVG topology (`Client → API Gateway → User Service → NATS Broker → Notification Service → PostgreSQL`) with ambient animated paths, live glowing event packets, error/paused states, and clickable nodes.
   - Quick `POST /users` trigger form with one-click sample user filler and live **Recent Service Activity** trace feed.
2. **Services & Fault Controls**
   - Run individual `Ping /health` checks or **Run All Health Checks** concurrently with measured HTTP status, latency (`ms`), and raw JSON body.
   - Pause and restore `userService`, `nats`, or `notificationService` live to observe real `503` gateway failures and NATS message queueing/draining.
3. **Database Explorer**
   - Switch between Prisma-compatible `users` and `notifications` tables with instant search filtering and user deletion.
   - Includes a copyable **Equivalent PostgreSQL query** panel for both `users_db` and `notifications_db`.
4. **NATS Event Stream**
   - SSE-backed log of `user.created` events filterable by `all`, `delivered`, `queued`, or `failed`.
   - Split-pane **Event Inspector** showing full JSON payload (`id`, `name`, `email`), published/processed timestamps, delivery latency, and failure reasons.
5. **API Playground**
   - Execute all 7 documented microservice endpoints live inside the browser with status code, round-trip latency, and formatted JSON output.
   - Generates copyable `curl` and `PowerShell` snippets mapped to local Docker ports (`3000`, `3001`, `3002`).
6. **Persistent Demo State & Reset**
   - State is persisted locally to `.data/microservices-store.json` (gitignored) and seeded with realistic demo records (`Aarav Mehta`, `NATS Demo User`).
   - One-click **Reset Demo Data** restores all services online and reloads the clean initial dataset.

### API Reference

All EventFlow routes are mounted under `/api/ms` inside `microservices-backend.ts`:

| Method | App Route | Original Service & Path | Description | Key Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/ms/events/stream` | Internal SSE | Real-time SSE stream pushing `state`, `trace`, and `flow` frames | `200` |
| `GET` | `/api/ms/state` | Internal Snapshot | Full snapshot of services, faults, users, notifications, events, traces | `200` |
| `GET` | `/api/ms/gateway/health` | API Gateway `:3000/health` | Returns `{ status: "ok", service: "api-gateway" }` | `200` |
| `GET` | `/api/ms/users-svc/health` | User Service `:3001/health` | Health check for User Service (fails when paused) | `200`, `503` |
| `GET` | `/api/ms/notifications-svc/health` | Notification Svc `:3002/health` | Health check for Notification Service (fails when paused) | `200`, `503` |
| `GET` | `/api/ms/gateway/users` | API Gateway `:3000/users` | Lists all stored users (without `passwordHash`) | `200`, `503` |
| `GET` | `/api/ms/gateway/users/:id` | API Gateway `:3000/users/:id` | Retrieves a single user by UUID | `200`, `404`, `503` |
| `POST` | `/api/ms/gateway/users` | API Gateway `:3000/users` | Creates user, enforces unique email, publishes `user.created` | `201`, `400`, `409`, `503` |
| `DELETE` | `/api/ms/users/:id` | Workspace Utility | Deletes a test user row by UUID | `200`, `404` |
| `GET` | `/api/ms/notifications` | Notification Svc `:3002/notifications` | Returns `{ message, count, notifications }` | `200`, `503` |
| `POST` | `/api/ms/faults` | Fault Injection | Toggles `{ service: "userService" \| "nats" \| "notificationService", up: boolean }` | `200`, `400` |
| `POST` | `/api/ms/reset` | Workspace Utility | Restores all services online and resets seeded demo data | `200` |

### Data Models (Prisma-Compatible)

**`User`** (`users_db`)
```json
{
  "id": "9c4e2b80-7f12-4d3a-9e8b-1a2b3c4d5e6f",
  "name": "NATS Demo User",
  "email": "nats-demo@example.com",
  "createdAt": "2026-12-24T08:00:00.000Z",
  "updatedAt": "2026-12-24T08:00:00.000Z"
}
```
> *Note: `passwordHash` is required on `POST /users`, hashed with SHA-256 on storage, and omitted from all public API responses.*

**`Notification`** (`notifications_db`)
```json
{
  "id": "a71e8c00-3b11-46c8-a0e3-112233445566",
  "userId": "9c4e2b80-7f12-4d3a-9e8b-1a2b3c4d5e6f",
  "type": "USER_CREATED",
  "message": "Welcome NATS Demo User! Your account has been created successfully.",
  "createdAt": "2026-12-24T08:00:00.034Z"
}
```

**`MsEvent`** (`user.created` NATS envelope)
```json
{
  "id": "evt_9c4e2b80",
  "subject": "user.created",
  "payload": {
    "id": "9c4e2b80-7f12-4d3a-9e8b-1a2b3c4d5e6f",
    "name": "NATS Demo User",
    "email": "nats-demo@example.com"
  },
  "status": "delivered",
  "latencyMs": 34,
  "publishedAt": "2026-12-24T08:00:00.000Z",
  "processedAt": "2026-12-24T08:00:00.034Z"
}
```

### Fault Injection & Async Queueing

| Paused Dependency | Observed Behavior |
| --- | --- |
| **User Service (`:3001`)** | `GET /users`, `GET /users/:id`, and `POST /users` through API Gateway immediately return `503 Service Unavailable`. Health check returns `503`. |
| **NATS Broker (`:4222`)** | User creation still succeeds (`201 Created`), but the `user.created` event is recorded as `failed` (`NATS broker unavailable at publish time`). |
| **Notification Service (`:3002`)** | `user.created` events stay safely in the NATS queue (`status: "queued"`). As soon as Notification Service is restored online, the broker automatically drains the queue and writes every pending `USER_CREATED` notification. |

### Quick API Examples (curl & PowerShell)

**Create a user (local EventFlow server on port 3000):**
```bash
curl -i -X POST http://localhost:3000/api/ms/gateway/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Maya Patel","email":"maya.patel@example.com","passwordHash":"demo-hash-2026"}'
```

**Check notifications & service health:**
```bash
curl -s http://localhost:3000/api/ms/gateway/health
curl -s http://localhost:3000/api/ms/notifications
```

**PowerShell (against local Docker setup from `Coder-Manasa/microservices-assignment`):**
```powershell
Invoke-WebRequest -Uri http://localhost:3000/users `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"name":"Maya Patel","email":"maya.patel@example.com","passwordHash":"demo-hash-2026"}' `
  -UseBasicParsing
```

---

## AutoCompanion — AI Trip Planner & Document Manager

AutoCompanion remains fully intact inside the same repository and is accessible in one click via **Switch to AutoCompanion** in the EventFlow sidebar (with a floating **Back to Microservices Console** button to return).

![AutoCompanion Cockpit Dashboard Preview](./src/assets/images/readme_cockpit_dashboard_1798052641395.jpg)

> *UI concept preview of the dark emerald, cyan, and rose AutoCompanion cockpit dashboard.*

### Screenshots

| AI Trip Planner | Offline Maps & Dijkstra Optimizer | Document Vault & AI Scanner |
| :---: | :---: | :---: |
| ![AI Trip Planner](./src/assets/images/readme_cockpit_planner_1798052644502.jpg) | ![Offline Maps Route Optimizer](./src/assets/images/readme_cockpit_maps_1798052642748.jpg) | ![Smart Document Vault](./src/assets/images/readme_cockpit_vault_1798052643122.jpg) |

| Hero Banner | Pacific Coast Drive | Alpine High Pass | Northern EV Corridor |
| :---: | :---: | :---: | :---: |
| ![Hero](./src/assets/images/hero_roadtrip_scenic_1797958195679.jpg) | ![Coastal](./src/assets/images/dest_coastal_highway_1797958195376.jpg) | ![Alpine](./src/assets/images/dest_alpine_pass_1797958194311.jpg) | ![EV Plaza](./src/assets/images/dest_city_ev_stop_1797958195489.jpg) |

### Key Features & Modules

1. **User Authentication (Firebase Auth)** — Google Sign-In with per-user session isolation and private profile preferences.
2. **Dashboard & Activity Overview** — Hero trip banner, KPI strip, All Modules quick-launch grid, Workspace Activity bars, upcoming reminders, and quick-start route templates.
3. **AI Trip Planner** (`POST /api/trips/plan`) — Generates structured day-by-day itineraries using Gemini (`gemini-3.5-flash-lite` with SSE streaming), budget splits, safety tips, and packing/document checklists.
4. **Saved Trips Library** — Search/filter (`All`, `Upcoming`, `Completed`), checklist progress tracking, Markdown export, read-only locking for completed trips, and AI readiness checks.
5. **Document Vault & AI Scanner** (`POST /api/documents/extract`) — Organized folders for **RC Book**, **Insurance**, **PUC Certificate**, and **Driving License (DL)** with image/PDF/text extraction. Only structured metadata is persisted in Firestore.
6. **Service & Maintenance Tracker** — Logs oil changes, filters, brakes, tires, and battery checks with cost/odometer readings and automated status classification.
7. **Downloaded Maps & Route Optimizer** — Shortest-path routing across a South India highway graph saved in Firestore + `localStorage`, plus standalone downloadable **offline HTML route files**.
8. **Notifications & Alerts Center** — Aggregates overdue services, expiring documents, and trips starting within 7 days, with local read/dismiss state.
9. **AI Travel & Compliance Assistant** (`POST /api/assistant/chat`) — Context-aware multi-turn chat linked to your saved trips, documents, services, and routes.

### Firestore Database Schema

| Collection | Purpose | Access Control |
| --- | --- | --- |
| `/users/{userId}` | User profile, display name, email, default vehicle & currency | Strictly owner (`request.auth.uid == userId`) |
| `/trips/{tripId}` | AI-generated itineraries, budget breakdown, checklists, safety tips | Owner-only; `completed` trips locked read-only |
| `/documents/{docId}` | Scanned RC, Insurance, PUC, DL, and travel document metadata | Owner-only read/write |
| `/services/{serviceId}` | Vehicle service & maintenance logs with due/expiry dates | Owner-only read/write |
| `/savedMaps/{mapId}` | Saved shortest-path & offline route packs with waypoints | Owner-only read/write |

All writes enforce verified identity (`email_verified == true`), field allowlists, size limits, immutable `ownerId`/`createdAt`, and server timestamps inside [`firestore.rules`](./firestore.rules).

### Core Algorithms

- **Dijkstra's Shortest Path (`src/lib/dijkstra.ts`):** Computes minimum-distance highway routes with ordered legs and estimated drive durations.
- **Multimodal AI Extraction (`POST /api/documents/extract`):** Extracts structured metadata from document images, PDFs, or pasted text into validated JSON.
- **Rule-Based Service & Expiry Decision (`src/lib/dateUtils.ts`):** Classifies records as *Expired* (`< 0d`), *Expiring Soon* (`0–30d`), or *Active* (`> 30d`).
- **Offline Route Caching (`src/lib/offlineCache.ts`):** Mirrors saved routes to `localStorage` and generates self-contained offline HTML route sheets.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend:** Node.js + Express (`server.ts` + `microservices-backend.ts`)
- **Real-Time Transport:** Server-Sent Events (`EventSource`) for EventFlow packet tracing & Gemini streaming responses
- **AI Engine:** `@google/genai` (`gemini-3.5-flash-lite`, server-side only) for AutoCompanion
- **Persistence:**
  - **EventFlow:** In-process store backed by `.data/microservices-store.json` (mirrors Prisma `users_db` & `notifications_db` schemas) + internal NATS-compatible `EventEmitter` broker
  - **AutoCompanion:** Google Cloud Firestore + Firebase Auth (`localStorage` for offline route caching & alert read state)

---

## Environment Variables

Copy `.env.example` to `.env` for local runs:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AutoCompanion AI routes | Server-side Gemini API key (EventFlow works completely without it) |
| `APP_URL` | Optional | Public URL of the deployed service |
| `VITE_API_BASE_URL` | Optional | Set on Vercel when pointing frontend calls to a separate Render backend |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS origin allowlist for `/api/*` |
| `PORT` | Optional | Server port (defaults to `3000`) |

---

## Local Development & Build

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional if only using EventFlow)
cp .env.example .env

# 3. Start full-stack dev server (Express + Vite on http://localhost:3000)
npm run dev
```

### Type Check & Production Build

```bash
# TypeScript check
npm run lint

# Build client bundle (dist/) and server bundle (server.js)
npm run build

# Run production build
NODE_ENV=production npm start
```

---

## Deployment

### Render (Blueprint Included)
This repository ships with [`render.yaml`](./render.yaml) to deploy both EventFlow and AutoCompanion from a single Node.js web service:
- **Build Command:** `npm install --include=dev --legacy-peer-deps && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** `NODE_ENV=production`, `NODE_VERSION=22`, `GEMINI_API_KEY=<your key>`
- Add your deployed domain under **Firebase Console → Authentication → Settings → Authorized domains** if using AutoCompanion Google Sign-In.

### Vercel Note
Because `/api/ms/*` and `/api/*` run through Express (`server.ts`), deploying the frontend separately on Vercel requires hosting the backend on Render (or migrating API handlers to serverless functions) and setting `VITE_API_BASE_URL`.

---

## Project Structure

```text
├── server.ts                       # Express server, Vite middleware, Gemini API routes, mounts EventFlow
├── microservices-backend.ts        # EventFlow backend: gateway, user/notification services, NATS bus, SSE
├── firestore.rules                 # AutoCompanion Firestore security rules (owner-scoped)
├── firebase-blueprint.json         # AutoCompanion Firestore schema blueprint
├── render.yaml                     # Render deployment blueprint
├── .env.example                    # Environment variable template
└── src/
    ├── App.tsx                     # Root switcher (defaults to EventFlow; 1-click switch to AutoCompanion)
    ├── index.css                   # Tailwind v4 + scoped .ms-* EventFlow theme & animations
    ├── types.ts                    # Shared AutoCompanion TypeScript models
    ├── assets/images/              # Generated hero artwork & README concept previews
    ├── microservices/              # EventFlow frontend console
    │   ├── MicroservicesApp.tsx    # Sidebar shell, Overview hero, KPI strip, Create User modal
    │   ├── ArchitectureFlow.tsx    # Interactive animated SVG topology diagram
    │   ├── ServicesView.tsx        # Health check pinger & live fault injection controls
    │   ├── DatabaseView.tsx        # Prisma-schema users/notifications table explorer & SQL viewer
    │   ├── EventsView.tsx          # SSE-backed NATS user.created stream & JSON inspector
    │   ├── PlaygroundView.tsx      # Interactive endpoint tester + curl/PowerShell snippets
    │   ├── api.ts                  # Typed timedFetch API client for /api/ms/*
    │   └── types.ts                # EventFlow TypeScript interfaces
    ├── lib/                        # AutoCompanion utilities
    │   ├── firebase.ts             # Firebase Auth & Firestore init
    │   ├── db.ts                   # Typed Firestore CRUD & listeners
    │   ├── dijkstra.ts             # Shortest-path algorithm & highway graph
    │   ├── dateUtils.ts            # Rule-based expiry engine
    │   ├── offlineCache.ts         # Offline localStorage cache & HTML route exporter
    │   └── templates.ts            # Featured road-trip templates
    └── components/                 # AutoCompanion UI modules
        ├── LandingView.tsx
        ├── Layout.tsx
        ├── DashboardView.tsx
        ├── TripPlannerView.tsx
        ├── TripsLibraryView.tsx
        ├── DocumentsView.tsx
        ├── ServiceMaintenanceView.tsx
        ├── DownloadedMapsView.tsx
        ├── NotificationsView.tsx
        ├── AssistantView.tsx
        ├── CockpitGraphics.tsx
        ├── SafeImage.tsx
        ├── MarkdownText.tsx
        └── ErrorBoundary.tsx
```

---

## License

Apache-2.0
