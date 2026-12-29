# Ruzziko

Real-time, browser-based multiplayer tactical conquest engine built with TypeScript, Socket.io, Prisma/SQLite, React, and Vite.

Ruzziko is self-hosted, single-origin in production via nginx, and runs comfortably on minimal hardware with zero external runtime dependencies.

## Features

### Gameplay & Rules
- **Authoritative real-time engine**: Server-enforced phases (`SETUP`, `DRAFT`, `ATTACK`, `DEFEND`, `POST_CONQUEST`, `FORTIFY`, `FINISHED`) with per-socket state sanitization (opponents never see your cards, secret objective, or attacker dice values during `DEFEND`).
- **Rule presets**: Choose between **RisiKo! Italiano (3v3)** (defender rolls up to 3 dice) and **Risk Internazionale (3v2)** (defender rolls up to 2 dice) when starting a room.
- **Exact combat odds & Blitz**: Memoized dynamic-programming win probability and expected-loss preview during `ATTACK`, plus an authoritative `attack_blitz` command that resolves rounds until conquest or a 1-army floor.
- **Multiple vector maps**: **World**, **Europe**, **Italy**, and **Rome** (57 districts/quarters), lazy-loaded as separate chunks and validated for bidirectionality and connectivity at startup.
- **Cards, objectives & AI bots**: Italian fixed card trades (`4 / 6 / 8 / 10 / 12` plus `+2` owned-territory bonus), secret objectives with a Peek-to-Reveal progress card, and autonomous AI bots with front-line drafting, favorable-attack heuristics, and interior-to-frontline fortification.
- **Match persistence & resilience**: Debounced live-game snapshots in SQLite (`LiveGame`) with immediate flush on `SIGTERM`/`SIGINT`, persistent **Pause / Resume**, match history export (JSON), and per-player dice-luck statistics (`diceStats` vs 3.50 expected).

### Room Experience & UI/UX
- **Room host & invite flow**: First human player becomes room `hostId` (can add bots and start matches without global admin privileges). Deep-link URLs (`/room/:roomId`) auto-rejoin on refresh or post-login, with 1-click **Apri una nuova tavola** room creation and invite-link copy.
- **Two cartographic themes**: **War Room** (matte deep sea, default) and **Atlante Storico** (warm parchment daylight), persisted in `localStorage`.
- **Tactile map navigation**: Reusable `MapViewport` with wheel zoom (1x to 4x), pointer drag pan, toolbar controls, and `R` reset; curved quadratic Bezier sea routes; `Shift+click` fast `+5` drafting; paired duel `DiceArena` (`>` / `<=`) with `Esc` dismiss and `prefers-reduced-motion` support.
- **Table QoL**: Optional `https://` voice-room link button (`LobbyView` and header), reactive tab title (`● Tocca a te!`), `+60s` courtesy button when a turn timer is low, procedural Web Audio cues with persistent mute toggle, and installable PWA manifest.

### Security & Hardening
- **Auth & access control**: HS256 JWT authentication on HTTP and Socket.io handshakes, IP rate limiting on auth endpoints, per-socket token bucket rate limiting (25 events/s sustained, burst 50), optional `INVITE_CODE` on registration, and fail-closed `ADMIN_EMAIL`.
- **Production defaults**: Non-root backend container (`USER node`), SQLite WAL mode with `synchronous=NORMAL`, `busy_timeout=5000`, and `foreign_keys=ON`, deep `/healthz` (`SELECT 1`), strict CSP and security headers in nginx, and zero `any` types across `backend/src` and `frontend/src`.

## Tech Stack
- **Backend**: Node.js 20, Express 5, Socket.io 4, Prisma 5 (SQLite WAL), Jest 30, TypeScript.
- **Frontend**: React 19, React Router 7, Vite 8, Zustand 5, Tailwind CSS v4, Lucide Icons, TypeScript.
- **Deployment**: Multi-stage Docker & Docker Compose with nginx 1.27-alpine.

## Quick Start (Development)

Using Docker Compose:

```bash
docker compose up --build
```

- Backend: `http://localhost:3000`
- Frontend: `http://localhost:5173`

Without Docker:

```bash
# Backend
cd backend
npm ci
npx prisma generate
npx prisma db push
npm run dev

# Frontend (separate terminal)
cd frontend
npm ci
npm run dev
```

## Production Deployment (Docker Compose)

The production stack in [`docker-compose.prod.yml`](docker-compose.prod.yml) runs:
- **backend**: Compiled TypeScript (`dist/`) as non-root `USER node`, SQLite WAL database on the `ruzziko-db` volume mounted at `/data`, healthcheck on `/healthz`.
- **frontend**: Static Vite build served by nginx, proxying `/api/` and `/socket.io/` (WebSocket upgrade, 1h timeouts) to `backend:3000` on a single origin with CSP and security headers.

```bash
cp .env.prod.example .env
# Set JWT_SECRET (required), CORS_ORIGIN (required), and optional INVITE_CODE / ADMIN_EMAIL / HTTP_PORT
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f
```

### Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `JWT_SECRET` | Yes (prod) | dev fallback | Strong random secret used to sign JWTs |
| `CORS_ORIGIN` | Yes (prod) | `http://localhost` | Comma-separated list of allowed origins |
| `JWT_EXPIRES_IN` | No | `24h` | JWT expiration duration |
| `INVITE_CODE` | No | empty (open) | If set, required on `/api/auth/register` |
| `ADMIN_EMAIL` | No | empty (disabled) | If set, matching email receives `ADMIN` role on registration |
| `HTTP_PORT` | No | `8080` | Host port exposed by nginx |

### Atomic SQLite Backup

Avoid tarring a live WAL database directly. Use `VACUUM INTO` via Prisma and copy the resulting file out of the volume:

```bash
docker compose -f docker-compose.prod.yml exec backend node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.\$executeRawUnsafe(\"VACUUM INTO '/data/backup.db'\").finally(() => p.\$disconnect());"
docker compose -f docker-compose.prod.yml cp backend:/data/backup.db ./ruzziko-backup.db
```

## Verification Checks

```bash
# Backend
cd backend && npx tsc --noEmit && npm run build && npm test -- --ci

# Frontend
cd frontend && npm run lint && npm run build
```

## License

MIT — see [LICENSE](LICENSE).
