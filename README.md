# AutoCompanion — AI-Powered Trip Planner & Smart Document Manager

**Live Demo:** [https://autocompanion-ai-based-trip-planner.vercel.app/](https://autocompanion-ai-based-trip-planner.vercel.app/)

AutoCompanion is a responsive full-stack web application that brings trip planning, vehicle document scanning, maintenance tracking, offline route maps, automated expiry reminders, and a context-aware AI assistant into a single workspace.

![AutoCompanion Cockpit Dashboard Preview](./src/assets/images/readme_cockpit_dashboard_1798052641395.jpg)

> *UI concept preview of the dark emerald, cyan, and rose AutoCompanion cockpit dashboard.*

### Screenshots Preview

| AI Trip Planner | Offline Maps & Dijkstra Optimizer | Document Vault & AI Scanner |
| :---: | :---: | :---: |
| ![AI Trip Planner](./src/assets/images/readme_cockpit_planner_1798052644502.jpg) | ![Offline Maps Route Optimizer](./src/assets/images/readme_cockpit_maps_1798052642748.jpg) | ![Smart Document Vault](./src/assets/images/readme_cockpit_vault_1798052643122.jpg) |

---

## Key Features & Modules

1. **User Authentication (Firebase Auth)**
   - Google Sign-In powered by Firebase Authentication with per-user session isolation and private profile preferences.
2. **Dashboard & Activity Overview**
   - Hero trip banner, KPI strip (saved trips, documents & services, pending alerts, planned budget), **All Modules** quick-launch grid, **Workspace Activity** bars, upcoming reminders, and quick-start route templates.
3. **AI Trip Planner**
   - Generates structured day-by-day itineraries using Gemini (`POST /api/trips/plan`) tailored by origin, destination, start date, days (1–14), travelers, vehicle/mode (EV, Hybrid, Petrol/Diesel, Motorcycle, Transit/Flight), budget tier, and currency.
   - Displays total distance, drive time, budget split bar, safety notes, printable view, and an interactive document/packing checklist.
4. **Saved Trips Library**
   - Browse, search, and filter (`All`, `Upcoming`, `Completed`) saved itineraries.
   - Track stop & checklist progress, export trips to Markdown, lock completed trips as read-only, or ask the AI assistant to review trip readiness.
5. **Document Vault & AI Scanner**
   - Quick storage folders for **RC Book**, **Insurance**, **PUC Certificate**, and **Driving License (DL)**.
   - Upload an image (JPG/PNG/WebP) or PDF—or paste raw text—to extract title, category, document number, holder/vehicle, issuer, issue date, expiry date, and key details via Gemini (`POST /api/documents/extract`).
   - Only structured metadata is persisted in Firestore; raw uploaded files are not stored in the database.
6. **Service & Maintenance Tracker**
   - Log vehicle service records (Engine Oil Change, Oil Filter, Fuel Filter, Brake Disc & Pads, Tire Rotation, Battery Check, etc.) with odometer readings, workshop notes, and cost.
   - Uses a **Rule-Based Decision Algorithm** to classify each record as **Expired**, **Due Soon (≤ 30 days)**, or **Active** with exact days remaining.
7. **Downloaded Maps & Route Optimizer**
   - Implements **Dijkstra's Shortest Path Algorithm** over an interactive South India highway graph (`Mysuru`, `Bengaluru`, `Hassan`, `Chikmagalur`, `Coorg`, `Mangaluru`, `Udupi`, `Gokarna`, `Goa`, `Pune`, `Ooty`, `Coimbatore`, `Kochi`, `Chennai`, `Hyderabad`).
   - Save optimal routes or any saved trip into **Firestore** + local browser cache (`localStorage`), and export standalone **offline HTML route files** that open with no internet connection.
8. **Notifications & Alerts Center**
   - Automatically aggregates reminders from overdue/upcoming vehicle services, expiring/expired documents, and upcoming trips starting within 7 days.
   - Filter by category (`All`, `Services`, `Documents`, `Trips`), dismiss/mark read (saved locally), restore dismissed alerts, or jump directly to the record / AI assistant.
9. **AI Travel & Compliance Assistant (Chatbot)**
   - Multi-turn conversational assistant (`POST /api/assistant/chat`) connected to your live trips, documents, service logs, and offline maps for personalized route, inspection, and renewal advice.

---

## Visual Assets & Route Templates

| Hero Banner | Pacific Coast Drive | Alpine High Pass | Northern EV Corridor |
| :---: | :---: | :---: | :---: |
| ![Hero](./src/assets/images/hero_roadtrip_scenic_1797958195679.jpg) | ![Coastal](./src/assets/images/dest_coastal_highway_1797958195376.jpg) | ![Alpine](./src/assets/images/dest_alpine_pass_1797958194311.jpg) | ![EV Plaza](./src/assets/images/dest_city_ev_stop_1797958195489.jpg) |

---

## Architecture & Database

### Tech Stack
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js + Express (`server.ts`) hosting server-side AI endpoints via `@google/genai` (`gemini-3.5-flash-lite` with high reasoning and SSE streaming)
- **Authentication:** Firebase Authentication (Google Sign-In)
- **Database:** **Google Cloud Firestore** (Firebase NoSQL document database)
  - Browser `localStorage` is used only for offline map caching and dismissed alert read states.

### Firestore Collections

| Collection | Purpose | Access Control |
| --- | --- | --- |
| `/users/{userId}` | Private user profile, display name, email, default vehicle & currency | Strictly owner (`request.auth.uid == userId`) |
| `/trips/{tripId}` | AI-generated itineraries, budget breakdown, checklists, safety tips | Owner-only read/write; `completed` trips locked read-only |
| `/documents/{docId}` | Scanned RC, Insurance, PUC, DL, and travel document metadata | Owner-only read/write |
| `/services/{serviceId}` | Vehicle service & maintenance logs with due/expiry dates | Owner-only read/write |
| `/savedMaps/{mapId}` | Saved shortest-path & offline route packs with waypoints | Owner-only read/write |

All writes enforce verified identity (`email_verified == true`), strict field allowlists, string/array size limits, immutable `ownerId`/`createdAt`, and server timestamps (`request.time`) inside [`firestore.rules`](./firestore.rules).

---

## Core Algorithms

- **Dijkstra's Shortest Path (`src/lib/dijkstra.ts`):** Finds minimum-distance routes across weighted highway edges and outputs ordered legs with highway IDs and drive durations.
- **Multimodal AI Extraction (`POST /api/documents/extract`):** Extracts structured fields from document images, PDFs, or pasted text into validated JSON.
- **Rule-Based Service & Expiry Decision (`src/lib/dateUtils.ts`):** Computes day deltas against the current date to categorize records into *Expired* (`< 0d`), *Expiring Soon* (`0–30d`), and *Active* (`> 30d`).
- **Offline Route Caching (`src/lib/offlineCache.ts`):** Mirrors saved maps to `localStorage` and generates self-contained downloadable HTML route sheets.

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (copy .env.example -> .env)
# Required:
# GEMINI_API_KEY="your-gemini-api-key"

# 3. Start full-stack dev server (Express + Vite on port 3000)
npm run dev
```

### Production Build

```bash
npm run build
NODE_ENV=production npm start
```

---

## Deployment

### Render (Blueprint Included)
This repository includes [`render.yaml`](./render.yaml) to deploy the full-stack React + Express app in a single web service:
1. Push this repository to GitHub.
2. Create a new **Blueprint** or **Web Service** on Render connected to the repo.
   - Build Command: `npm install --include=dev --legacy-peer-deps && npm run build`
   - Start Command: `npm start`
   - Environment Variables: `NODE_ENV=production`, `NODE_VERSION=22`, `GEMINI_API_KEY=<your key>`
3. Add your deployed Render domain under **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works.

### Vercel Note
Because this app runs server-side `/api/*` routes through a single Express server (`server.ts`), hosting on Vercel requires moving those three endpoints (`/api/trips/plan`, `/api/documents/extract`, `/api/assistant/chat`) into Vercel Serverless Functions or pointing API requests to a Render backend.

---

## Security & Rules Review
The included [`firestore.rules`](./firestore.rules) and [`firebase-blueprint.json`](./firebase-blueprint.json) enforce per-user ownership and payload validation. Please review and test the rules before opening the app to broad public traffic.

---

## Project Structure

```text
├── server.ts                  # Express server + Vite middleware + Gemini AI API routes
├── firestore.rules            # Firestore security rules (owner-scoped, validated)
├── firebase-blueprint.json    # Firestore data schema blueprint
├── render.yaml                # Render Blueprint deployment config
└── src/
    ├── App.tsx                # Auth gate, live Firestore listeners, view router
    ├── index.css              # Tailwind v4 theme + smooth UI animations
    ├── types.ts               # Shared TypeScript models
    ├── lib/
    │   ├── firebase.ts        # Firebase Auth & Firestore init + error wrapper
    │   ├── db.ts              # Typed Firestore CRUD & real-time subscriptions
    │   ├── dijkstra.ts        # Shortest-path algorithm & highway network graph
    │   ├── dateUtils.ts       # Rule-based expiry engine & formatting helpers
    │   ├── offlineCache.ts    # Offline localStorage cache & HTML route exporter
    │   └── templates.ts       # Featured road-trip templates
    └── components/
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
