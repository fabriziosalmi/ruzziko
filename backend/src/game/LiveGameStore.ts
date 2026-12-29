import { prisma } from '../db';
import { Game } from './Game';
import { Player } from './Player';
import { Territory, Continent } from './Map';

/**
 * Persists/restores in-flight games (`games[gameId]`) to the LiveGame table so the
 * server can survive restarts mid-match. Best-effort: snapshot failures are logged
 * but never crash the socket layer.
 */

const SNAPSHOT_DEBOUNCE_MS = 250;
const pendingSnapshots = new Map<string, NodeJS.Timeout>();

export const snapshotLiveGame = (game: Game): void => {
  const id = game.id;
  if (!id) return;
  const existing = pendingSnapshots.get(id);
  if (existing) clearTimeout(existing);
  const t = setTimeout(async () => {
    pendingSnapshots.delete(id);
    if (game.phase === 'FINISHED') {
      // GameHistory takes over; drop any live row.
      await prisma.liveGame.deleteMany({ where: { id } }).catch(() => null);
      return;
    }
    try {
      const stateJson = JSON.stringify(serializeGame(game));
      await prisma.liveGame.upsert({
        where: { id },
        update: { stateJson },
        create: { id, stateJson },
      });
    } catch (err) {
      console.error('[LiveGame] snapshot failed', err);
    }
  }, SNAPSHOT_DEBOUNCE_MS);
  pendingSnapshots.set(id, t);
};

export const dropLiveGame = async (gameId: string): Promise<void> => {
  const pending = pendingSnapshots.get(gameId);
  if (pending) { clearTimeout(pending); pendingSnapshots.delete(gameId); }
  await prisma.liveGame.deleteMany({ where: { id: gameId } }).catch(() => null);
};

/**
 * Flush all pending debounced snapshots and persist every in-flight game
 * immediately. Used on graceful shutdown (SIGTERM/SIGINT) so no move is lost
 * inside the 250ms debounce window.
 */
export const flushAllLiveGames = async (gamesMap: Record<string, Game>): Promise<void> => {
  for (const [, timer] of pendingSnapshots) {
    clearTimeout(timer);
  }
  pendingSnapshots.clear();

  const ops = Object.entries(gamesMap).map(async ([id, game]) => {
    if (!id) return;
    if (game.phase === 'FINISHED') {
      await prisma.liveGame.deleteMany({ where: { id } }).catch(() => null);
      return;
    }
    try {
      const stateJson = JSON.stringify(serializeGame(game));
      await prisma.liveGame.upsert({
        where: { id },
        update: { stateJson },
        create: { id, stateJson },
      });
    } catch (err) {
      console.error(`[LiveGame] flush failed for ${id}`, err);
    }
  });

  await Promise.all(ops);
};

/**
 * Reload all in-flight games from disk and reattach class prototypes so methods
 * (Game.nextTurn, Game.placeSetupArmy, etc.) work. Returns the rehydrated map.
 */
export const restoreLiveGames = async (): Promise<Record<string, Game>> => {
  const out: Record<string, Game> = {};
  try {
    const rows = await prisma.liveGame.findMany();
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.stateJson);
        const game = deserializeGame(parsed);
        out[row.id] = game;
      } catch (err) {
        console.error(`[LiveGame] failed to restore ${row.id}, dropping`, err);
        await prisma.liveGame.deleteMany({ where: { id: row.id } }).catch(() => null);
      }
    }
    if (rows.length) console.log(`[LiveGame] restored ${rows.length} game(s) from disk`);
  } catch (err) {
    console.error('[LiveGame] restore query failed', err);
  }
  return out;
};

export const serializeGame = (game: Game) => ({
  id: game.id,
  players: game.players.map(p => ({
    id: p.id, name: p.name, color: p.color, type: p.type, difficulty: p.difficulty,
    armiesToPlace: p.armiesToPlace, objective: p.objective,
    cards: p.cards, conqueredThisTurn: p.conqueredThisTurn,
  })),
  currentPlayerIndex: game.currentPlayerIndex,
  phase: game.phase,
  continents: game.continents.map(c => ({ id: c.id, name: c.name, bonusArmies: c.bonusArmies, territoryIds: c.territoryIds })),
  territories: game.territories.map(t => ({ id: t.id, name: t.name, continentId: t.continentId, connections: t.connections, ownerId: t.ownerId, armies: t.armies })),
  mapId: game.mapId,
  deck: game.deck,
  discard: game.discard,
  logs: game.logs,
  settings: game.settings,
  pendingAttack: game.pendingAttack,
  pendingMove: game.pendingMove,
  turnStartedAt: game.turnStartedAt,
  winnerId: game.winnerId,
  paused: game.paused,
  pausedBy: game.pausedBy,
  voiceUrl: game.voiceUrl,
  hostId: game.hostId,
  diceStats: game.diceStats,
  setupSubPhase: game.setupSubPhase,
  setupArmiesRemaining: game.setupArmiesRemaining,
});

interface SerializedGameState {
  id: string;
  players?: Record<string, unknown>[];
  currentPlayerIndex?: number;
  phase?: Game['phase'];
  continents?: Record<string, unknown>[];
  territories?: Record<string, unknown>[];
  mapId?: string | null;
  deck?: Game['deck'];
  discard?: Game['discard'];
  logs?: Game['logs'];
  settings?: Game['settings'];
  pendingAttack?: Game['pendingAttack'];
  pendingMove?: Game['pendingMove'];
  turnStartedAt?: number;
  winnerId?: string | null;
  paused?: boolean;
  pausedBy?: string | null;
  voiceUrl?: string | null;
  hostId?: string | null;
  diceStats?: Game['diceStats'];
  setupSubPhase?: Game['setupSubPhase'];
  setupArmiesRemaining?: Game['setupArmiesRemaining'];
}

export const deserializeGame = (state: SerializedGameState): Game => {
  const game = new Game(state.id);
  game.players = (state.players || []).map((p) => Object.assign(Object.create(Player.prototype), {
    objective: null, cards: [], conqueredThisTurn: false, ...p
  }));
  game.currentPlayerIndex = state.currentPlayerIndex ?? 0;
  game.phase = state.phase ?? 'SETUP';
  game.continents = (state.continents || []).map((c) => Object.assign(Object.create(Continent.prototype), c));
  game.territories = (state.territories || []).map((t) => Object.assign(Object.create(Territory.prototype), t));
  game.mapId = state.mapId ?? null;
  game.deck = state.deck || [];
  game.discard = state.discard || [];
  game.logs = state.logs || [];
  game.settings = state.settings || { randomSetup: true, turnTimerSeconds: null };
  game.pendingAttack = state.pendingAttack ?? null;
  game.pendingMove = state.pendingMove ?? null;
  game.turnStartedAt = state.turnStartedAt ?? 0;
  game.winnerId = state.winnerId ?? null;
  game.paused = Boolean(state.paused);
  game.pausedBy = state.pausedBy ?? null;
  game.voiceUrl = typeof state.voiceUrl === 'string' && /^https:\/\//i.test(state.voiceUrl) ? state.voiceUrl : null;
  game.hostId = typeof state.hostId === 'string' ? state.hostId : null;
  game.diceStats = (state.diceStats && typeof state.diceStats === 'object') ? state.diceStats : {};
  game.setupSubPhase = state.setupSubPhase ?? null;
  game.setupArmiesRemaining = state.setupArmiesRemaining ?? {};
  return game;
};
