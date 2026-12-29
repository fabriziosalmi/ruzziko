import { Router } from 'express';
import { prisma } from '../db';
import { games } from '../socket';

export const gamesRouter = Router();

/**
 * List currently active (in-memory) games so the lobby can show them
 * with a "Rejoin" button.
 */
gamesRouter.get('/active', (_req, res) => {
  const active = Object.entries(games).map(([roomId, g]) => ({
    roomId,
    mapId: g.mapId ?? null,
    phase: g.phase,
    playerCount: g.players.length,
    players: g.players.map(p => ({
      name: p.name,
      color: p.color,
      kind: p.type,
    })),
    startedAt: null, // not tracked in-memory
  }));
  return res.json({ games: active });
});

/**
 * Recent finished matches with player roster + winner. Used by the frontend
 * "match history" widget. Public for friends-only deployments — adjust if
 * you need authentication.
 */
gamesRouter.get('/recent', async (req, res) => {
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 50) : 10;
  try {
    const games = await prisma.gameHistory.findMany({
      orderBy: { endedAt: 'desc' },
      take: limit,
      include: {
        players: {
          include: { user: { select: { id: true, username: true } } }
        }
      }
    });

    const out = games.map(g => ({
      id: g.id,
      mapId: g.mapId,
      startedAt: g.startedAt,
      endedAt: g.endedAt,
      durationMs: g.endedAt ? g.endedAt.getTime() - g.startedAt.getTime() : null,
      winnerId: g.winnerId,
      players: g.players.map(p => ({
        id: p.id,
        // Display name: user's username if a real user, otherwise the bot name.
        name: p.user?.username ?? p.botName ?? 'unknown',
        kind: p.user ? 'human' : 'bot',
        color: p.color,
        isWinner: p.isWinner,
      })),
    }));
    return res.json({ games: out });
  } catch (err) {
    console.error('[games] recent error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Full snapshot of a single finished game (final territory ownership).
 * Used by the frontend "match summary" view to render the final map.
 */
gamesRouter.get('/:id', async (req, res) => {
  try {
    const game = await prisma.gameHistory.findUnique({
      where: { id: req.params.id },
      include: {
        players: {
          include: { user: { select: { id: true, username: true } } }
        }
      }
    });
    if (!game) return res.status(404).json({ error: 'Partita non trovata' });

    let snapshot: unknown = null;
    try { snapshot = game.stateJson ? JSON.parse(game.stateJson) : null; } catch { snapshot = null; }

    return res.json({
      id: game.id,
      mapId: game.mapId,
      startedAt: game.startedAt,
      endedAt: game.endedAt,
      durationMs: game.endedAt ? game.endedAt.getTime() - game.startedAt.getTime() : null,
      winnerId: game.winnerId,
      players: game.players.map(p => ({
        id: p.id,
        name: p.user?.username ?? p.botName ?? 'unknown',
        kind: p.user ? 'human' : 'bot',
        color: p.color,
        isWinner: p.isWinner,
      })),
      snapshot,
    });
  } catch (err) {
    console.error('[games] fetch error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
