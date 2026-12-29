import { Server, Socket } from 'socket.io';
import { Game, GameSettings } from './game/Game';
import { MapId } from './game/MapFactory';
import { Player, PlayerType, AIDifficulty } from './game/Player';
import { resolveCombat, rollDice } from './game/Combat';
import { validateFortify } from './game/Rules';
import { checkVictoryCondition } from './game/Objectives';
import { calculateCardBonus } from './game/Cards';
import { BotClient } from './ai/bot';
import { verifyToken } from './api/auth';
import { persistFinishedGame } from './game/GameHistory';
import { snapshotLiveGame, dropLiveGame } from './game/LiveGameStore';

export const games: Record<string, Game> = {};

const pendingDefendTimeouts: Record<string, NodeJS.Timeout> = {};
const pendingTurnTimeouts: Record<string, NodeJS.Timeout> = {};
const pendingDisconnectTimeouts: Record<string, NodeJS.Timeout> = {};
const pendingCleanupTimeouts: Record<string, NodeJS.Timeout> = {};

const FINISHED_GAME_TTL_MS = 5 * 60 * 1000; // drop finished games after 5 min
const DEFAULT_DEFEND_TIMEOUT_MS = 30_000;
const DISCONNECT_AUTOSKIP_MS = 15_000;
const GRANT_TIME_EXTRA_MS = 60_000;
const MAX_PLAYERS_PER_ROOM = 8;
const WS_RATE_LIMIT_BURST = 50;
const WS_RATE_LIMIT_PER_SEC = 25;

interface AuthData {
  id: string;
  username: string;
  role: string;
}

// Cartographic palette balanced for equal perceived lightness (OKLCH-calibrated):
// terracotta, teal, mustard, sage, indigo, burgundy, slate, ochre.
const PLAYER_COLORS = ['#b55845', '#2f7f86', '#b8943a', '#5f8a64', '#5865a6', '#8f3f58', '#6b7788', '#a87442'];

const VALID_MAP_IDS: readonly MapId[] = ['world', 'europe', 'italy', 'rome', 'test_map'];

const getErrorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

const normalizeGameId = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(trimmed)) return null;
  return trimmed;
};

/**
 * Returns a per-recipient view of the game: only the recipient sees their own
 * cards, and only their own objective. Everyone sees `cardsCount` for each
 * player so opponents can spot when someone's about to be forced to trade.
 */
export const sanitizeGameForPlayer = (game: Game, viewerUsername: string | null) => ({
  id: game.id,
  players: game.players.map(p => ({
    id: p.id,
    name: p.name,
    color: p.color,
    type: p.type,
    difficulty: p.difficulty,
    armiesToPlace: p.armiesToPlace,
    objective: viewerUsername === p.id ? p.objective : null,
    cards: viewerUsername === p.id ? p.cards : [],
    cardsCount: p.cards.length,
    conqueredThisTurn: p.conqueredThisTurn,
  })),
  currentPlayerIndex: game.currentPlayerIndex,
  phase: game.phase,
  continents: game.continents,
  territories: game.territories,
  mapId: game.mapId,
  logs: game.logs,
  settings: game.settings,
  deckCount: game.deck.length,
  discardCount: game.discard.length,
  pendingAttack: game.pendingAttack
    ? {
        ...game.pendingAttack,
        // Never leak attacker dice values before the defender chooses how many
        // dice to roll; expose only the dice count. Full rolls are emitted via
        // the `combat_result` event once defense resolves.
        attackerDice: [],
        attackerDiceCount: game.pendingAttack.attackerDice.length,
      }
    : null,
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

const clearGameTimers = (gameId: string) => {
  const t1 = pendingDefendTimeouts[gameId]; if (t1) { clearTimeout(t1); delete pendingDefendTimeouts[gameId]; }
  const t2 = pendingTurnTimeouts[gameId]; if (t2) { clearTimeout(t2); delete pendingTurnTimeouts[gameId]; }
  for (const key of Object.keys(pendingDisconnectTimeouts)) {
    if (key.startsWith(`${gameId}:`)) {
      clearTimeout(pendingDisconnectTimeouts[key]!);
      delete pendingDisconnectTimeouts[key];
    }
  }
};

export const setupSockets = (io: Server) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) return next(new Error('Authentication required'));
    const decoded = verifyToken(token);
    if (!decoded) return next(new Error('Invalid or expired token'));
    (socket.data as { auth?: AuthData }).auth = decoded;
    next();
  });

  const broadcastGame = (gameId: string, game: Game) => {
    // Each connected socket gets its own filtered view (cards/objective hidden
    // from opponents). Falls back to public-only view for sockets without auth.
    const room = io.sockets.adapter.rooms.get(gameId);
    if (room) {
      for (const socketId of room) {
        const sock = io.sockets.sockets.get(socketId);
        const username = (sock?.data as { auth?: AuthData })?.auth?.username ?? null;
        sock?.emit('game_state', sanitizeGameForPlayer(game, username));
      }
    }
    // Snapshot to disk on every state change. Debounced inside LiveGameStore.
    snapshotLiveGame(game);
  };

  /** Schedule (or reschedule) the per-turn AFK timeout if turnTimerSeconds is set. */
  const scheduleTurnTimeout = (gameId: string) => {
    const existing = pendingTurnTimeouts[gameId];
    if (existing) clearTimeout(existing);
    const game = games[gameId];
    if (!game || game.paused || !game.settings.turnTimerSeconds || game.phase === 'FINISHED' || game.phase === 'SETUP') return;
    const ms = game.settings.turnTimerSeconds * 1000;
    pendingTurnTimeouts[gameId] = setTimeout(() => autoSkip(gameId), ms);
  };

  const finalizeIfFinished = (gameId: string) => {
    const game = games[gameId];
    if (!game || game.phase !== 'FINISHED') return;
    clearGameTimers(gameId);
    persistFinishedGame(game).catch(err => console.error('persist error', err));
    dropLiveGame(gameId).catch(err => console.error('dropLiveGame error', err));
    // Schedule cleanup so that lingering memory is reclaimed
    const cleanup = pendingCleanupTimeouts[gameId];
    if (cleanup) clearTimeout(cleanup);
    pendingCleanupTimeouts[gameId] = setTimeout(() => {
      delete games[gameId];
      delete pendingCleanupTimeouts[gameId];
    }, FINISHED_GAME_TTL_MS);
  };

  const processDefend = (gameId: string, defenderUsername: string | null, diceCount: number) => {
    const game = games[gameId];
    if (!game || game.phase !== 'DEFEND' || !game.pendingAttack) return;

    const { defenderId, sourceTerritoryId, targetTerritoryId, attackerDice, movingArmies } = game.pendingAttack;
    if (defenderUsername !== null && defenderId !== defenderUsername) return;

    const timeout = pendingDefendTimeouts[gameId];
    if (timeout) { clearTimeout(timeout); delete pendingDefendTimeouts[gameId]; }

    const target = game.territories.find(t => t.id === targetTerritoryId);
    const source = game.territories.find(t => t.id === sourceTerritoryId);
    if (!target || !source) return;

    const maxDefCap = game.settings.maxDefenderDice === 2 ? 2 : 3;
    const maxDice = Math.min(maxDefCap, target.armies);
    const requestedDice = Math.max(1, Math.min(3, Number(diceCount) || 1));
    const actualDice = Math.min(requestedDice, maxDice);
    if (actualDice < 1) return;
    const defenderDice = rollDice(actualDice);
    game.recordDiceRolls(source.ownerId, attackerDice);
    game.recordDiceRolls(target.ownerId, defenderDice);

    const combatResult = resolveCombat(attackerDice, defenderDice);
    game.addLog(`Difesa con ${actualDice} dadi. Persi: ${combatResult.attackerLosses} Att, ${combatResult.defenderLosses} Dif.`);

    // Emit combat result to all clients in the room BEFORE applying losses
    // so the frontend can trigger the dice animation overlay.
    io.to(gameId).emit('combat_result', {
      attackerId: source.ownerId,
      defenderId: target.ownerId,
      attackerRolls: combatResult.attackerRolls,
      defenderRolls: combatResult.defenderRolls,
      attackerLosses: combatResult.attackerLosses,
      defenderLosses: combatResult.defenderLosses,
      conquered: target.armies - combatResult.defenderLosses <= 0
    });

    source.armies -= combatResult.attackerLosses;
    target.armies -= combatResult.defenderLosses;

    if (target.armies <= 0) {
      target.ownerId = source.ownerId;
      const minMove = Math.min(movingArmies - combatResult.attackerLosses, source.armies - 1);
      const maxMove = source.armies - 1;
      // Move at least the dice that survived; player can decide to move up to maxMove.
      const initialMove = Math.max(1, minMove);
      target.armies = initialMove;
      source.armies -= initialMove;

      game.addLog(`${source.ownerId} HA CONQUISTATO ${target.name}!`);

      const attacker = game.players.find(p => p.id === source.ownerId);
      if (attacker) {
        attacker.conqueredThisTurn = true;
        if (attacker.objective && checkVictoryCondition(attacker.id, attacker.objective, game)) {
          game.phase = 'FINISHED';
          game.winnerId = attacker.id;
          game.pendingAttack = null;
          broadcastGame(gameId, game);
          finalizeIfFinished(gameId);
          return;
        }
      }

      // Open the post-conquest move window if the player can move more.
      if (maxMove > initialMove) {
        game.pendingAttack = null;
        game.pendingMove = {
          sourceTerritoryId: source.id,
          targetTerritoryId: target.id,
          minArmies: initialMove,
          maxArmies: maxMove,
        };
        game.phase = 'POST_CONQUEST';
        broadcastGame(gameId, game);
        return;
      }
    }

    game.pendingAttack = null;
    game.phase = 'ATTACK';
    broadcastGame(gameId, game);
  };

  /** Auto-advance the active player's phase when their turn timer fires. */
  const autoSkip = (gameId: string) => {
    const game = games[gameId];
    if (!game || game.paused || game.phase === 'FINISHED' || game.phase === 'SETUP') return;
    const player = game.players[game.currentPlayerIndex];
    if (!player) return;

    if (game.phase === 'DEFEND' && game.pendingAttack) {
      const target = game.territories.find(t => t.id === game.pendingAttack?.targetTerritoryId);
      if (target) {
        game.addLog(`Tempo scaduto per la difesa, difesa automatica.`);
        processDefend(gameId, null, Math.max(1, Math.min(3, target.armies)));
        return;
      }
      const defTimeout = pendingDefendTimeouts[gameId];
      if (defTimeout) { clearTimeout(defTimeout); delete pendingDefendTimeouts[gameId]; }
      game.pendingAttack = null;
      game.phase = 'ATTACK';
      scheduleTurnTimeout(gameId);
      broadcastGame(gameId, game);
      return;
    }

    if (game.phase === 'POST_CONQUEST') {
      game.addLog(`${player.name} ha esaurito il tempo, spostamento minimo mantenuto.`);
      game.pendingMove = null;
      game.phase = 'ATTACK';
      scheduleTurnTimeout(gameId);
      broadcastGame(gameId, game);
      return;
    }

    game.addLog(`${player.name} ha esaurito il tempo, fase saltata.`);
    if (game.phase === 'DRAFT') {
      // Auto-place remaining armies on the territory with most enemy neighbors
      const territoryById = new Map(game.territories.map(t => [t.id, t]));
      while (player.armiesToPlace > 0) {
        const owned = game.territories.filter(t => t.ownerId === player.id);
        if (owned.length === 0) break;
        const ranked = owned
          .map(t => ({ t, enemyAdj: t.connections.filter(cid => territoryById.get(cid)?.ownerId !== player.id).length }))
          .sort((a, b) => b.enemyAdj - a.enemyAdj);
        ranked[0]!.t.armies += 1;
        player.armiesToPlace -= 1;
      }
      game.phase = 'ATTACK';
    } else if (game.phase === 'ATTACK') {
      game.phase = 'FORTIFY';
    } else {
      game.nextTurn();
      if ((game.phase as string) === 'FINISHED') {
        broadcastGame(gameId, game);
        finalizeIfFinished(gameId);
        return;
      }
    }
    scheduleTurnTimeout(gameId);
    broadcastGame(gameId, game);
  };

  io.on('connection', (socket: Socket) => {
    const auth = (socket.data as { auth?: AuthData }).auth;
    if (!auth) { socket.disconnect(); return; }
    console.log(`User connected: ${socket.id} (${auth.username})`);

    // Token Bucket rate limiter per socket: sustained rate and burst cap
    let tokens = WS_RATE_LIMIT_BURST;
    let lastRefill = Date.now();
    socket.use((_packet, next) => {
      const now = Date.now();
      const elapsedSec = (now - lastRefill) / 1000;
      lastRefill = now;
      tokens = Math.min(WS_RATE_LIMIT_BURST, tokens + elapsedSec * WS_RATE_LIMIT_PER_SEC);
      if (tokens < 1) {
        socket.emit('error', 'Troppe azioni troppo velocemente, rallenta');
        return next(new Error('Rate limit exceeded'));
      }
      tokens -= 1;
      return next();
    });

    // Latency ping — client measures roundtrip time
    socket.on('ping_check', (_data: unknown, ack: (...args: unknown[]) => void) => {
      if (typeof ack === 'function') ack();
    });

    socket.on('join_game', ({ gameId: rawId, color, type, difficulty }: { gameId: string, color?: string, type?: PlayerType, difficulty?: AIDifficulty }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) { socket.emit('error', 'Codice stanza non valido (2-32 caratteri alfanumerici)'); return; }
      socket.join(gameId);

      if (!games[gameId]) games[gameId] = new Game(gameId);
      const game = games[gameId]!;

      // Cancel any pending cleanup since the room is active again
      const cleanup = pendingCleanupTimeouts[gameId];
      if (cleanup) { clearTimeout(cleanup); delete pendingCleanupTimeouts[gameId]; }

      // Cancel any pending disconnect auto-skip for this reconnecting player
      const disconnectKey = `${gameId}:${auth.username}`;
      const disconnectTimer = pendingDisconnectTimeouts[disconnectKey];
      if (disconnectTimer) {
        clearTimeout(disconnectTimer);
        delete pendingDisconnectTimeouts[disconnectKey];
        scheduleTurnTimeout(gameId);
      }

      if (!game.players.find(p => p.name === auth.username)) {
        if (game.phase !== 'SETUP') {
          socket.emit('error', 'Partita già iniziata, impossibile unirsi');
          return;
        }
        if (game.players.length >= MAX_PLAYERS_PER_ROOM) {
          socket.emit('error', 'Stanza piena');
          return;
        }
        const usedColors = game.players.map(p => p.color);
        let assignedColor = color;
        if (!assignedColor || usedColors.includes(assignedColor) || assignedColor === '#000000') {
          assignedColor = PLAYER_COLORS.find(c => !usedColors.includes(c))
            ?? PLAYER_COLORS[game.players.length % PLAYER_COLORS.length]
            ?? '#000000';
        }
        const playerType: PlayerType = auth.role === 'BOT' ? 'AI' : 'HUMAN';
        const playerDifficulty: AIDifficulty = playerType === 'AI' ? (difficulty ?? 'EASY') : null;
        if (playerType === 'HUMAN' && !game.hostId) {
          game.hostId = auth.username;
        }
        game.addPlayer(new Player(auth.username, auth.username, assignedColor, playerType, playerDifficulty));
        game.addLog(`${auth.username} è entrato nella stanza.`);
      }

      broadcastGame(gameId, game);
    });

    socket.on('add_bot', ({ gameId: rawId }: { gameId: string }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'SETUP' || game.players.length >= 8) return;
      if (auth.role !== 'ADMIN' && game.hostId !== auth.username) {
        socket.emit('error', 'Solo host o admin possono aggiungere bot');
        return;
      }

      const botCount = game.players.filter(p => p.type === 'AI').length;
      const botName = `Bot-${botCount + 1}`;
      try { new BotClient(gameId, botName); } catch (e) { console.error('Failed to spawn bot', e); }
    });

    socket.on('start_game', ({ gameId: rawId, mapId, settings }: { gameId: string, mapId?: string, settings?: Partial<GameSettings> }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game) return;
      if (auth.role !== 'ADMIN' && game.hostId !== auth.username) {
        socket.emit('error', 'Solo host o admin possono avviare la partita');
        return;
      }
      // Defense in depth: also block at the socket layer (Game.start throws too,
      // but we want to give a friendlier toast and avoid the double-broadcast).
      if (game.phase !== 'SETUP' || game.mapId !== null) {
        socket.emit('error', 'La partita è già iniziata');
        return;
      }
      try {
        // Default a 2-minute turn timer so a single AFK player can't deadlock
        // the game. Admins can still pass `turnTimerSeconds: null` to disable.
        const safeSettings: GameSettings = { randomSetup: true, turnTimerSeconds: 120, maxDefenderDice: 3, ...(settings || {}) };
        safeSettings.maxDefenderDice = safeSettings.maxDefenderDice === 2 ? 2 : 3;
        const resolvedMapId: MapId = VALID_MAP_IDS.includes(mapId as MapId) ? (mapId as MapId) : 'world';
        game.start(resolvedMapId, safeSettings);
        game.addLog(`La partita è iniziata (Mappa: ${resolvedMapId})! Che vinca il migliore.`);
        broadcastGame(gameId, game);
        io.to(gameId).emit('game_started');
        scheduleTurnTimeout(gameId);
      } catch (error: unknown) {
        socket.emit('error', getErrorMessage(error, 'Impossibile avviare la partita'));
      }
    });

    socket.on('setup_place', ({ gameId: rawId, territoryId }: { gameId: string, territoryId: string }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId || typeof territoryId !== 'string') return;
      const game = games[gameId];
      if (!game) return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }
      try {
        game.placeSetupArmy(auth.username, territoryId);
        broadcastGame(gameId, game);
        // If SETUP just completed, announce the start of the regular game loop.
        if (game.phase === 'DRAFT') {
          game.addLog('Schieramento iniziale completato — inizio della partita.');
          scheduleTurnTimeout(gameId);
        }
      } catch (e: unknown) {
        socket.emit('error', getErrorMessage(e, 'Schieramento non valido'));
      }
    });

    socket.on('set_voice_url', ({ gameId: rawId, voiceUrl }: { gameId: string, voiceUrl: unknown }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game) return;
      const isParticipant = game.players.some(p => p.id === auth.username);
      if (!isParticipant && auth.role !== 'ADMIN') {
        socket.emit('error', 'Solo i giocatori della stanza possono modificare il link vocale');
        return;
      }
      if (voiceUrl === null || voiceUrl === undefined || (typeof voiceUrl === 'string' && voiceUrl.trim() === '')) {
        game.voiceUrl = null;
        game.addLog(`${auth.username} ha rimosso il link vocale.`);
        broadcastGame(gameId, game);
        return;
      }
      if (typeof voiceUrl !== 'string' || voiceUrl.trim().length > 300) {
        socket.emit('error', 'Link vocale non valido (max 300 caratteri)');
        return;
      }
      const trimmed = voiceUrl.trim();
      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        socket.emit('error', 'Inserisci un URL https:// valido');
        return;
      }
      if (parsed.protocol !== 'https:') {
        socket.emit('error', 'Il link vocale deve usare https://');
        return;
      }
      game.voiceUrl = parsed.toString();
      game.addLog(`${auth.username} ha impostato un link per la chat vocale.`);
      broadcastGame(gameId, game);
    });

    socket.on('grant_time', ({ gameId: rawId }: { gameId: string }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.paused || game.phase === 'FINISHED' || game.phase === 'SETUP') return;
      if (!game.settings.turnTimerSeconds) return;
      const isParticipant = game.players.some(p => p.id === auth.username);
      if (!isParticipant && auth.role !== 'ADMIN') return;
      const active = game.players[game.currentPlayerIndex];
      if (!active || active.id === auth.username) return;

      const maxTurnStartedAt = Date.now();
      game.turnStartedAt = Math.min(maxTurnStartedAt, (game.turnStartedAt || Date.now()) + GRANT_TIME_EXTRA_MS);
      const remainingMs = Math.max(GRANT_TIME_EXTRA_MS, game.settings.turnTimerSeconds * 1000 - (Date.now() - game.turnStartedAt));

      const existing = pendingTurnTimeouts[gameId];
      if (existing) clearTimeout(existing);
      pendingTurnTimeouts[gameId] = setTimeout(() => autoSkip(gameId), remainingMs);

      game.addLog(`${auth.username} concede +60s a ${active.name}.`);
      broadcastGame(gameId, game);
    });

    socket.on('toggle_pause', ({ gameId: rawId }: { gameId: string }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase === 'FINISHED' || game.phase === 'SETUP') return;
      const isParticipant = game.players.some(p => p.id === auth.username);
      if (!isParticipant && auth.role !== 'ADMIN') {
        socket.emit('error', 'Solo i giocatori della partita possono metterla in pausa');
        return;
      }

      if (!game.paused) {
        game.paused = true;
        game.pausedBy = auth.username;
        clearGameTimers(gameId);
        game.addLog(`${auth.username} ha messo in pausa la partita.`);
      } else {
        game.paused = false;
        game.pausedBy = null;
        game.addLog(`${auth.username} ha ripreso la partita.`);
        if (game.phase === 'DEFEND' && game.pendingAttack) {
          const targetId = game.pendingAttack.targetTerritoryId;
          const defenderId = game.pendingAttack.defenderId;
          pendingDefendTimeouts[gameId] = setTimeout(() => {
            const g = games[gameId];
            if (g && !g.paused && g.phase === 'DEFEND' && g.pendingAttack?.defenderId === defenderId) {
              const targetT = g.territories.find(t => t.id === targetId);
              if (targetT) processDefend(gameId, null, Math.max(1, Math.min(3, targetT.armies)));
            }
          }, DEFAULT_DEFEND_TIMEOUT_MS);
        }
        scheduleTurnTimeout(gameId);
      }
      broadcastGame(gameId, game);
    });

    socket.on('next_phase', ({ gameId: rawId }: { gameId: string }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game) return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer?.id !== auth.username) return;
      if (game.phase === 'POST_CONQUEST') {
        socket.emit('error', 'Devi prima decidere quante armate spostare');
        return;
      }

      game.addLog(`${auth.username} avanza alla fase successiva.`);
      if (game.phase === 'DRAFT') {
        // Reject if the player still has armies to deploy (prevents losing unplaced armies)
        const draftPlayer = game.players[game.currentPlayerIndex];
        if (draftPlayer && draftPlayer.armiesToPlace > 0) {
          socket.emit('error', `Devi ancora schierare ${draftPlayer.armiesToPlace} armate`);
          return;
        }
        game.phase = 'ATTACK';
      } else if (game.phase === 'ATTACK') {
        game.phase = 'FORTIFY';
      } else if (game.phase === 'FORTIFY') {
        game.nextTurn();
        const nextP = game.players[game.currentPlayerIndex];
        if (nextP) game.addLog(`È il turno di ${nextP.name}.`);
      }
      scheduleTurnTimeout(gameId);
      broadcastGame(gameId, game);
    });

    socket.on('trade_cards', ({ gameId: rawId, cardIndices }: { gameId: string, cardIndices: number[] }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'DRAFT') return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }
      const player = game.players[game.currentPlayerIndex];
      if (!player || player.id !== auth.username) return;

      if (!Array.isArray(cardIndices) || cardIndices.length !== 3) {
        socket.emit('error', 'Devi selezionare esattamente 3 carte');
        return;
      }
      const unique = new Set(cardIndices.map(Number));
      if (unique.size !== 3 || [...unique].some(i => !Number.isInteger(i) || i < 0 || i >= player.cards.length)) {
        socket.emit('error', 'Selezione carte non valida');
        return;
      }
      const chosen = [...unique].map(i => player.cards[i]!);
      try {
        const bonus = calculateCardBonus(chosen);
        // Bonus for owning the territory shown on a non-jolly card: +2 armies on that territory.
        for (const card of chosen) {
          if (card.territoryId) {
            const t = game.territories.find(tt => tt.id === card.territoryId);
            if (t && t.ownerId === player.id) {
              t.armies += 2;
              game.addLog(`Bonus territorio: ${t.name} +2 armate.`);
            }
          }
        }
        // Remove traded cards (highest index first) and recycle to discard pile
        const toRemove = [...unique].sort((a, b) => b - a);
        for (const idx of toRemove) {
          const removed = player.cards.splice(idx, 1)[0]!;
          game.discard.push(removed);
        }
        player.armiesToPlace += bonus;
        game.addLog(`${auth.username} cambia 3 carte e riceve ${bonus} armate bonus.`);
        broadcastGame(gameId, game);
      } catch (e: unknown) {
        socket.emit('error', getErrorMessage(e, 'Cambio carte non valido'));
      }
    });

    socket.on('draft', ({ gameId: rawId, territoryId, armies }: { gameId: string, territoryId: string, armies: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'DRAFT') return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (!currentPlayer || currentPlayer.id !== auth.username) return;

      const armiesNum = Number(armies);
      if (!Number.isInteger(armiesNum) || armiesNum <= 0) return;
      if (currentPlayer.armiesToPlace < armiesNum) return;

      const territory = game.territories.find(t => t.id === territoryId);
      if (territory && territory.ownerId === auth.username) {
        territory.armies += armiesNum;
        currentPlayer.armiesToPlace -= armiesNum;
        game.addLog(`${auth.username} schiera ${armiesNum} armate in ${territory.name}.`);

        if (currentPlayer.armiesToPlace === 0) {
          game.phase = 'ATTACK';
        }
        scheduleTurnTimeout(gameId);
        broadcastGame(gameId, game);
      }
    });

    socket.on('attack', ({ gameId: rawId, sourceId, targetId, diceCount }: { gameId: string, sourceId: string, targetId: string, diceCount: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'ATTACK') return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer?.id !== auth.username) return;

      const source = game.territories.find(t => t.id === sourceId);
      const target = game.territories.find(t => t.id === targetId);
      if (!source || !target) return;
      if (source.ownerId !== auth.username) return;
      if (target.ownerId === auth.username) return;
      if (source.armies <= 1) return;
      if (!source.connections.includes(target.id)) return;

      const maxDice = Math.min(3, source.armies - 1);
      const requestedDice = Math.max(1, Math.min(3, Number(diceCount) || 1));
      const actualDice = Math.min(requestedDice, maxDice);

      const existingDefend = pendingDefendTimeouts[gameId];
      if (existingDefend) clearTimeout(existingDefend);

      const timeout = setTimeout(() => {
        const g = games[gameId];
        if (g && g.phase === 'DEFEND' && g.pendingAttack?.defenderId === target.ownerId) {
          const targetT = g.territories.find(t => t.id === target.id);
          if (targetT) processDefend(gameId, null, Math.max(1, Math.min(3, targetT.armies)));
        }
      }, DEFAULT_DEFEND_TIMEOUT_MS);
      pendingDefendTimeouts[gameId] = timeout;

      game.pendingAttack = {
        attackerId: auth.username,
        defenderId: target.ownerId,
        sourceTerritoryId: source.id,
        targetTerritoryId: target.id,
        attackerDice: rollDice(actualDice),
        movingArmies: actualDice,
      };

      game.phase = 'DEFEND';
      game.addLog(`${auth.username} attacca ${target.name} da ${source.name} con ${actualDice} dadi!`);
      broadcastGame(gameId, game);
    });

    socket.on('attack_blitz', ({ gameId: rawId, sourceId, targetId, minRemaining = 1 }: { gameId: string, sourceId: string, targetId: string, minRemaining?: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'ATTACK') return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer?.id !== auth.username) return;

      const source = game.territories.find(t => t.id === sourceId);
      const target = game.territories.find(t => t.id === targetId);
      if (!source || !target) return;
      if (source.ownerId !== auth.username) return;
      if (target.ownerId === auth.username) return;
      if (!source.connections.includes(target.id)) return;

      const floor = Math.max(1, Number.isInteger(Number(minRemaining)) ? Number(minRemaining) : 1);
      if (source.armies <= floor) return;

      let totalAttackerLosses = 0;
      let totalDefenderLosses = 0;
      let rounds = 0;
      let lastAttackerRolls: number[] = [];
      let lastDefenderRolls: number[] = [];
      let lastAttackerDiceCount = 1;
      const defenderOwnerId = target.ownerId;

      const maxDefCap = game.settings.maxDefenderDice === 2 ? 2 : 3;
      while (source.armies > floor && target.armies > 0 && rounds < 200) {
        const aDiceCount = Math.min(3, source.armies - floor);
        const dDiceCount = Math.min(maxDefCap, target.armies);
        if (aDiceCount < 1 || dDiceCount < 1) break;
        const aDice = rollDice(aDiceCount);
        const dDice = rollDice(dDiceCount);
        game.recordDiceRolls(source.ownerId, aDice);
        game.recordDiceRolls(defenderOwnerId, dDice);

        const result = resolveCombat(aDice, dDice);
        source.armies -= result.attackerLosses;
        target.armies -= result.defenderLosses;
        totalAttackerLosses += result.attackerLosses;
        totalDefenderLosses += result.defenderLosses;
        lastAttackerRolls = result.attackerRolls;
        lastDefenderRolls = result.defenderRolls;
        lastAttackerDiceCount = aDiceCount;
        rounds += 1;
      }

      const conquered = target.armies <= 0;
      io.to(gameId).emit('combat_result', {
        attackerId: source.ownerId,
        defenderId: defenderOwnerId,
        attackerRolls: lastAttackerRolls,
        defenderRolls: lastDefenderRolls,
        attackerLosses: totalAttackerLosses,
        defenderLosses: totalDefenderLosses,
        conquered,
      });

      game.addLog(`Blitz (${rounds} round) ${source.name} → ${target.name}: persi ${totalAttackerLosses} Att, ${totalDefenderLosses} Dif.`);

      if (conquered) {
        target.ownerId = source.ownerId;
        const maxMove = source.armies - 1;
        const initialMove = Math.max(1, Math.min(lastAttackerDiceCount, maxMove));
        target.armies = initialMove;
        source.armies -= initialMove;
        game.addLog(`${source.ownerId} HA CONQUISTATO ${target.name} (Blitz)!`);

        const attacker = game.players.find(p => p.id === source.ownerId);
        if (attacker) {
          attacker.conqueredThisTurn = true;
          if (attacker.objective && checkVictoryCondition(attacker.id, attacker.objective, game)) {
            game.phase = 'FINISHED';
            game.winnerId = attacker.id;
            game.pendingAttack = null;
            broadcastGame(gameId, game);
            finalizeIfFinished(gameId);
            return;
          }
        }

        if (maxMove > initialMove) {
          game.pendingMove = {
            sourceTerritoryId: source.id,
            targetTerritoryId: target.id,
            minArmies: initialMove,
            maxArmies: maxMove,
          };
          game.phase = 'POST_CONQUEST';
        }
      }

      scheduleTurnTimeout(gameId);
      broadcastGame(gameId, game);
    });

    socket.on('defend', ({ gameId: rawId, diceCount }: { gameId: string, diceCount: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (game?.paused) { socket.emit('error', 'La partita è in pausa'); return; }
      processDefend(gameId, auth.username, diceCount);
    });

    socket.on('move_after_conquest', ({ gameId: rawId, armies }: { gameId: string, armies: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'POST_CONQUEST' || !game.pendingMove) return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }
      const player = game.players[game.currentPlayerIndex];
      if (!player || player.id !== auth.username) return;

      const { sourceTerritoryId, targetTerritoryId, minArmies, maxArmies } = game.pendingMove;
      const source = game.territories.find(t => t.id === sourceTerritoryId);
      const target = game.territories.find(t => t.id === targetTerritoryId);
      if (!source || !target) return;

      const requested = Math.max(minArmies, Math.min(maxArmies, Number(armies) || minArmies));
      const additional = requested - minArmies; // we already moved minArmies during conquest
      if (additional > 0 && source.armies - 1 >= additional) {
        source.armies -= additional;
        target.armies += additional;
        game.addLog(`${auth.username} sposta altre ${additional} armate nel territorio conquistato.`);
      }
      game.pendingMove = null;
      game.phase = 'ATTACK';
      broadcastGame(gameId, game);
    });

    socket.on('fortify', ({ gameId: rawId, sourceId, targetId, armies }: { gameId: string, sourceId: string, targetId: string, armies: number }) => {
      const gameId = normalizeGameId(rawId);
      if (!gameId) return;
      const game = games[gameId];
      if (!game || game.phase !== 'FORTIFY') return;
      if (game.paused) { socket.emit('error', 'La partita è in pausa'); return; }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (!currentPlayer || currentPlayer.id !== auth.username) return;

      const source = game.territories.find(t => t.id === sourceId);
      const target = game.territories.find(t => t.id === targetId);
      const armiesNum = Number(armies);
      if (!Number.isInteger(armiesNum) || armiesNum <= 0) return;

      if (source && target) {
        try {
          validateFortify(source, target, armiesNum, auth.username);
          source.armies -= armiesNum;
          target.armies += armiesNum;
          game.addLog(`${auth.username} sposta ${armiesNum} armate da ${source.name} a ${target.name}.`);
          game.nextTurn();
          scheduleTurnTimeout(gameId);
          broadcastGame(gameId, game);
        } catch (e: unknown) {
          socket.emit('error', getErrorMessage(e, 'Spostamento non valido'));
        }
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id} (${auth.username})`);
      // If the disconnecting player is mid-turn in any game, shrink the AFK
      // timer to 15s so the game doesn't stall waiting for the full
      // turnTimerSeconds. Other players' clients see no effect.
      for (const [gameId, game] of Object.entries(games)) {
        const current = game.players[game.currentPlayerIndex];
        if (current?.id !== auth.username) continue;
        if (game.phase === 'FINISHED' || game.phase === 'SETUP') continue;
        const disconnectKey = `${gameId}:${auth.username}`;
        const existingDisconnect = pendingDisconnectTimeouts[disconnectKey];
        if (existingDisconnect) clearTimeout(existingDisconnect);
        pendingDisconnectTimeouts[disconnectKey] = setTimeout(() => {
          delete pendingDisconnectTimeouts[disconnectKey];
          const g = games[gameId];
          if (!g || g.paused || g.phase === 'FINISHED' || g.phase === 'SETUP') return;
          if (g.players[g.currentPlayerIndex]?.id !== auth.username) return;
          g.addLog(`${auth.username} si è disconnesso, turno saltato.`);
          autoSkip(gameId);
        }, DISCONNECT_AUTOSKIP_MS);
      }
    });
  });
};
