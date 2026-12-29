# Ruzziko Tactical Engine

A "modern", real-time, browser-based tactical conquest game engine built from the ground up for solid multiplayer gameplay and exceptional user experience. 

Ruzziko is designed as an autonomous, self-hosted web application capable of running on minimal hardware while delivering fluid 60FPS UI.

## Tech Stack
- **Backend:** Node.js, Express, Socket.io, SQLite (via Prisma), Jest (for TDD).
- **Frontend:** React, Vite, Zustand (for decoupled state management), TailwindCSS (v4), Lucide Icons.
- **Infrastructure:** Docker & Docker Compose (Production-ready multi-stage setup).

## Core Engine Features

### Gameplay & Logic
- **Real-Time Multiplayer:** WebSocket synchronization with authoritative backend engine. No client-side state cheating.
- **Heuristic AI Bots:** Integrated server-side autonomous bots capable of frontline drafting and favorable attack heuristic evaluation.
- **Strict Rule Enforcement:** Game states strictly managed (Draft, Attack, Defend, Post-Conquest, Fortify). Backend math enforces valid dice constraints, army movements, and continent bonuses.
- **Multiple SVG Maps:** Extensible map system. Currently ships with highly detailed vector maps for: **World**, **Europe**, **Italy**, and **Rome**.
- **Card System & Objectives:** Dynamic secret objectives and card trading system (3 identical symbols, 1 of each, or Jolly combinations).
- **Match History Export:** Backend logs end-of-game snapshots into SQLite. Frontend provides a 1-click JSON export of the final map state.

### Aesthetics & UX 

- **Glassmorphism UI:** Premium translucent styling (`backdrop-blur-2xl`), deep shadow filters, and slick micro-animations.
- **Vector Map Glowing & Overlays:** SVGs dynamically react to selection. Source territories glow via CSS `brightness` and `saturate` filters. Connection paths project animated flow-lines (`animate-dash-flow`) directly onto the map.
- **3D Physics-like Dice Arena:** Synthetic 3D dice overlay rendered on combat with precise shadow boxing and localized shakes.
- **Web Audio API Feedback:** Zero-asset procedural audio. Features synthetic dice clacks (via noise buffers and oscillators) and a deep sub-bass drop on successful territory conquest. Triumphant A-Major arpeggio triggered on game victory.
- **Frictionless Controls:** "Draft All", "Move All (-1)", and pre-calculated dynamic dice caps to eliminate repetitive clicking during late-game scenarios.
- **Event Ticker:** Terminal-style multi-line event log ticker anchored to the bottom bar.

### Security & Architecture
- **Stateless Auth:** JWT handshakes (HS256) upon WebSocket upgrade.
- **Rate Limiting:** IP-based throttling for authentication endpoints.
- **Type Safety:** 100% end-to-end TypeScript compilation with `shared/types.ts` enforcing strict DTO contracts between backend and client.

## How to run (Development)

You can run the entire stack using Docker Compose:

```bash
docker-compose up --build
```

This will start:
- Backend on `http://localhost:3000`
- Frontend on `http://localhost:5173`

### Manual setup (without Docker)

**Backend:**
```bash
cd backend
npm install
npx prisma db push
npm run dev
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Configuration

Copy `backend/.env.example` to `backend/.env` and edit:
- `JWT_SECRET` — required in production
- `JWT_EXPIRES_IN` — token TTL, default `24h`
- `CORS_ORIGIN` — comma-separated list of allowed origins
- `ADMIN_EMAIL` — email auto-promoted to ADMIN role on register

## Production deployment (Docker)

The repo ships a multi-stage prod stack at [`docker-compose.prod.yml`](docker-compose.prod.yml):

- **backend** — Node 20 (debian-slim), TypeScript compiled to `dist/`, Prisma client generated against SQLite, `prisma db push` at startup, healthcheck on `/healthz`. SQLite WAL files live in the `ruzziko-db` named volume mounted at `/data`.
- **frontend** — Vite static build served by nginx 1.27-alpine. nginx proxies `/api/` and `/socket.io/` (with WebSocket upgrade + 1h read timeout for AFK timers) to `backend:3000`, so the public surface is single-origin and CORS-free.

Cloudflare Tunnel should target the **frontend** service (port `${HTTP_PORT:-8080}` on the host). The backend is on the internal compose network only.

```bash
cp .env.prod.example .env       # set JWT_SECRET, CORS_ORIGIN, ADMIN_EMAIL
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f
```

Backups: take an atomic SQLite snapshot instead of tarring a live WAL file directly (e.g. `docker compose -f docker-compose.prod.yml exec backend node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.\$executeRawUnsafe(\"VACUUM INTO '/data/backup.db'\").finally(() => p.\$disconnect());"` and copy `/data/backup.db` out of the volume, or stop the stack briefly before running `tar`).
