import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './api/auth';
import { usersRouter } from './api/users';
import { gamesRouter } from './api/games';
import { setupSockets, games } from './socket';
import { getMapData, MapId } from './game/MapFactory';
import { validateMap } from './game/MapValidator';
import { restoreLiveGames, flushAllLiveGames } from './game/LiveGameStore';
import { prisma } from './db';

import { enableWAL } from './setupDB';

const validateAllMaps = () => {
  const ids: MapId[] = ['world', 'europe', 'italy', 'rome', 'test_map'];
  let hadError = false;
  for (const id of ids) {
    const result = validateMap(getMapData(id));
    if (result.warnings.length) {
      console.warn(`[map:${id}] warnings:`, result.warnings);
    }
    if (!result.ok) {
      hadError = true;
      console.error(`[map:${id}] FAILED validation:`, result.errors);
    }
  }
  if (hadError) {
    throw new Error('Map data validation failed; fix map definitions before starting');
  }
};

const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';
const PORT = Number(process.env.PORT) || 3000;

const start = async () => {
  validateAllMaps();
  await enableWAL();

  // Restore in-flight games from disk before accepting any sockets.
  const restored = await restoreLiveGames();
  // We need BotClient to spawn bots
  const { BotClient } = await import('./ai/bot');
  for (const [id, g] of Object.entries(restored)) {
    games[id] = g;
    // Re-instantiate bots
    if (g.phase !== 'FINISHED') {
      const bots = g.players.filter(p => p.type === 'AI');
      for (const bot of bots) {
        try { new BotClient(id, bot.name); } catch(e) { console.error('Failed to restore bot', e); }
      }
    }
  }

  const app = express();
  // Trust the first proxy hop (nginx in front, plus Cloudflare Tunnel beyond it)
  // so req.ip reflects the real client and the rate limiter doesn't bucket
  // every request under the proxy IP.
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false })); // CSP managed by frontend host
  app.use(cors({ origin: CORS_ORIGIN.split(',').map(s => s.trim()) }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/games', gamesRouter);

  app.get('/healthz', async (_req, res) => {
    try {
      await prisma.$queryRawUnsafe('SELECT 1');
      return res.json({ ok: true, activeGames: Object.keys(games).length });
    } catch (err) {
      console.error('[healthz] database check failed', err);
      return res.status(503).json({ ok: false, error: 'Database unavailable' });
    }
  });

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: CORS_ORIGIN.split(',').map(s => s.trim()),
      methods: ['GET', 'POST']
    }
  });

  setupSockets(io);

  server.listen(PORT, () => {
    console.log(`Backend listening on port ${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[shutdown] received ${signal}, flushing live games...`);
    const forceExit = setTimeout(() => {
      console.error('[shutdown] timed out, forcing exit');
      process.exit(1);
    }, 5_000);
    forceExit.unref?.();

    try {
      await flushAllLiveGames(games);
      await new Promise<void>(resolve => io.close(() => resolve()));
      await new Promise<void>(resolve => server.close(() => resolve()));
      await prisma.$disconnect();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (err) {
      console.error('[shutdown] error during graceful shutdown', err);
      clearTimeout(forceExit);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
  process.on('SIGINT', () => { void shutdown('SIGINT'); });
};

start().catch((err) => {
  console.error('Fatal startup error', err);
  process.exit(1);
});
