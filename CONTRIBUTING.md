# Contributing to Ruzziko

Thank you for your interest in contributing to Ruzziko.

## Development Setup

Prerequisites:
- Node.js 20+
- npm 10+

Install dependencies and generate the Prisma client:

```bash
cd backend
npm ci
npx prisma generate
npx prisma db push

cd ../frontend
npm ci
```

Run both services locally (or use `docker compose up --build`):

```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```

## Verification Checks

Run these checks before opening a pull request. CI enforces them on `main`:

```bash
# Backend
cd backend
npx tsc --noEmit
npm run build
npm test -- --ci

# Frontend
cd frontend
npm run lint
npm run build
```

## Commit Style

Use Conventional Commits with a short scope describing the resulting behavior:

- `feat(combat): add attack_blitz handler`
- `fix(auth): require explicit INVITE_CODE when configured`
- `refactor(bot): cancel pending timers on disconnect`
- `docs: update atomic SQLite backup instructions`

## Pull Requests

1. Branch from `main` using a descriptive name (`feat/...`, `fix/...`, `refactor/...`, `docs/...`).
2. Keep pull requests focused and include verification output in the description.
3. All required CI checks (`Backend (typecheck + tests)` and `Frontend (build)`) must pass before merging.
