import { io, Socket } from 'socket.io-client';
import jwt from 'jsonwebtoken';

const URL = process.env.BOT_SERVER_URL || 'http://127.0.0.1:3000';

interface BotPlayer {
  id: string;
  name: string;
  armiesToPlace: number;
}

interface BotTerritory {
  id: string;
  ownerId: string | null;
  armies: number;
  connections: string[];
}

interface BotGameState {
  phase: string;
  paused?: boolean;
  players: BotPlayer[];
  territories: BotTerritory[];
  currentPlayerIndex: number;
  settings?: {
    maxDefenderDice?: 2 | 3;
  };
  pendingAttack: {
    defenderId: string | null;
    targetTerritoryId: string;
  } | null;
  pendingMove: {
    sourceTerritoryId: string;
    maxArmies: number;
  } | null;
}

const signBotToken = (botName: string): string => {
  const envSecret = process.env.JWT_SECRET;
  if (!envSecret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  const secret = envSecret || 'dev-only-insecure-secret';
  return jwt.sign(
    { id: botName, username: botName, role: 'BOT' },
    secret,
    { expiresIn: '24h' } as jwt.SignOptions
  );
};

export class BotClient {
  private socket: Socket;
  private gameId: string;
  private botName: string;
  private pendingTimer: NodeJS.Timeout | null = null;

  constructor(gameId: string, botName: string) {
    this.gameId = gameId;
    this.botName = botName;

    const token = signBotToken(botName);
    this.socket = io(URL, { auth: { token } });

    this.socket.on('connect', () => {
      console.log(`[BOT] Connected to server: ${this.botName}`);
      this.socket.emit('join_game', {
        gameId: this.gameId,
        color: '',
        type: 'AI',
        difficulty: 'EASY'
      });
    });

    this.socket.on('connect_error', (err) => {
      console.error(`[BOT ${this.botName}] Connection error:`, err.message);
    });

    this.socket.on('game_state', (gameData: BotGameState) => {
      this.handleGameState(gameData);
    });

    this.socket.on('disconnect', () => {
      if (this.pendingTimer) {
        clearTimeout(this.pendingTimer);
        this.pendingTimer = null;
      }
      console.log(`[BOT] Disconnected: ${this.botName}`);
    });
  }

  private schedule(delayMs: number, fn: () => void) {
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      if (this.socket.connected) fn();
    }, delayMs);
  }

  private handleGameState(gameData: BotGameState) {
    if (gameData.phase === 'FINISHED') {
      this.socket.disconnect();
      return;
    }

    if (gameData.paused) {
      if (this.pendingTimer) {
        clearTimeout(this.pendingTimer);
        this.pendingTimer = null;
      }
      return;
    }

    const territoryById = new Map(gameData.territories.map(t => [t.id, t]));

    if (gameData.phase === 'DEFEND' && gameData.pendingAttack) {
      const me = gameData.players.find(p => p.name === this.botName);
      if (me && gameData.pendingAttack.defenderId === me.id) {
        const targetTerritory = territoryById.get(gameData.pendingAttack.targetTerritoryId);
        if (!targetTerritory) return;
        const maxDefCap = gameData.settings?.maxDefenderDice === 2 ? 2 : 3;
        const maxDice = Math.min(maxDefCap, targetTerritory.armies);

        this.schedule(1500, () => {
          this.socket.emit('defend', {
            gameId: this.gameId,
            diceCount: maxDice
          });
        });
      }
      return;
    }

    const activePlayer = gameData.players[gameData.currentPlayerIndex];
    if (!activePlayer || activePlayer.name !== this.botName) {
      return;
    }

    const meId = activePlayer.id;

    if (gameData.phase === 'DRAFT') {
      if (activePlayer.armiesToPlace > 0) {
        const myTerritories = gameData.territories.filter(t => t.ownerId === meId);
        if (myTerritories.length > 0) {
          const ranked = myTerritories
            .map(t => {
              const enemyAdj = t.connections.filter(cid => {
                const n = territoryById.get(cid);
                return n && n.ownerId !== meId;
              }).length;
              return { t, enemyAdj };
            })
            .sort((a, b) => b.enemyAdj - a.enemyAdj || a.t.armies - b.t.armies);
          const target = ranked[0]!.t;
          this.schedule(600, () => {
            this.socket.emit('draft', { gameId: this.gameId, territoryId: target.id, armies: 1 });
          });
        }
      } else {
        this.schedule(800, () => {
          this.socket.emit('next_phase', { gameId: this.gameId });
        });
      }
      return;
    }

    if (gameData.phase === 'ATTACK') {
      const candidates: Array<{ src: BotTerritory; tgt: BotTerritory; diff: number }> = [];
      const myTerritories = gameData.territories.filter(t => t.ownerId === meId && t.armies > 1);

      for (const source of myTerritories) {
        for (const cid of source.connections) {
          const tgt = territoryById.get(cid);
          if (tgt && tgt.ownerId !== meId) {
            candidates.push({ src: source, tgt, diff: source.armies - tgt.armies });
          }
        }
      }
      candidates.sort((a, b) => b.diff - a.diff);

      const best = candidates[0];
      if (best && best.diff >= 1) {
        const diceCount = Math.min(3, best.src.armies - 1);
        this.schedule(1200, () => {
          this.socket.emit('attack', { gameId: this.gameId, sourceId: best.src.id, targetId: best.tgt.id, diceCount });
        });
        return;
      }

      this.schedule(1000, () => {
        this.socket.emit('next_phase', { gameId: this.gameId });
      });
      return;
    }

    if (gameData.phase === 'POST_CONQUEST') {
      const pendingMove = gameData.pendingMove;
      if (pendingMove && pendingMove.sourceTerritoryId) {
        this.schedule(1000, () => {
          this.socket.emit('move_after_conquest', {
            gameId: this.gameId,
            armies: pendingMove.maxArmies || 1
          });
        });
      }
      return;
    }

    if (gameData.phase === 'FORTIFY') {
      const myTerritories = gameData.territories.filter(t => t.ownerId === meId);
      const isFrontline = (t: BotTerritory) =>
        t.connections.some(cid => {
          const n = territoryById.get(cid);
          return n && n.ownerId !== meId;
        });

      const interiorSources = myTerritories
        .filter(t => t.armies > 1 && !isFrontline(t))
        .sort((a, b) => b.armies - a.armies);

      for (const src of interiorSources) {
        const frontlineNeighbor = src.connections
          .map(cid => territoryById.get(cid))
          .find((n): n is BotTerritory => Boolean(n && n.ownerId === meId && isFrontline(n)));
        if (frontlineNeighbor) {
          const moveAmount = src.armies - 1;
          this.schedule(900, () => {
            this.socket.emit('fortify', {
              gameId: this.gameId,
              sourceId: src.id,
              targetId: frontlineNeighbor.id,
              armies: moveAmount,
            });
          });
          return;
        }
      }

      this.schedule(1000, () => {
        this.socket.emit('next_phase', { gameId: this.gameId });
      });
    }
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const gameId = args[0] || 'room1';
  const botName = args[1] || 'BotWorker-1';

  console.log(`Starting bot ${botName} for game ${gameId}...`);
  new BotClient(gameId, botName);
}
