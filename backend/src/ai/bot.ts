import { io, Socket } from 'socket.io-client';
import jwt from 'jsonwebtoken';

const URL = process.env.BOT_SERVER_URL || 'http://127.0.0.1:3000';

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

    this.socket.on('game_state', (gameData: any) => {
      this.handleGameState(gameData);
    });

    this.socket.on('disconnect', () => {
      console.log(`[BOT] Disconnected: ${this.botName}`);
    });
  }

  private handleGameState(gameData: any) {
    if (gameData.phase === 'FINISHED') {
      this.socket.disconnect();
      return;
    }

    if (gameData.paused) {
      return;
    }

    if (gameData.phase === 'DEFEND' && gameData.pendingAttack) {
      const me = gameData.players.find((p: any) => p.name === this.botName);
      if (me && gameData.pendingAttack.defenderId === me.id) {
        const targetTerritory = gameData.territories.find((t: any) => t.id === gameData.pendingAttack.targetTerritoryId);
        if (!targetTerritory) return;
        const maxDefCap = gameData.settings?.maxDefenderDice === 2 ? 2 : 3;
        const maxDice = Math.min(maxDefCap, targetTerritory.armies);

        setTimeout(() => {
          this.socket.emit('defend', {
            gameId: this.gameId,
            diceCount: maxDice
          });
        }, 1500);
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
        // Heuristic: reinforce front-line territory (highest enemy-neighbor count) first.
        const myTerritories = gameData.territories.filter((t: any) => t.ownerId === meId);
        if (myTerritories.length > 0) {
          const ranked = myTerritories
            .map((t: any) => {
              const enemyAdj = t.connections.filter((cid: string) => {
                const n = gameData.territories.find((x: any) => x.id === cid);
                return n && n.ownerId !== meId;
              }).length;
              return { t, enemyAdj };
            })
            .sort((a: any, b: any) => b.enemyAdj - a.enemyAdj || a.t.armies - b.t.armies);
          const target = ranked[0].t;
          setTimeout(() => {
            this.socket.emit('draft', { gameId: this.gameId, territoryId: target.id, armies: 1 });
          }, 600);
        }
      } else {
        setTimeout(() => {
          this.socket.emit('next_phase', { gameId: this.gameId });
        }, 800);
      }
      return;
    }

    if (gameData.phase === 'ATTACK') {
      // Heuristic: pick the most favorable attack (max army diff, source > target).
      const candidates: Array<{ src: any; tgt: any; diff: number }> = [];
      const myTerritories = gameData.territories.filter((t: any) => t.ownerId === meId && t.armies > 1);

      for (const source of myTerritories) {
        for (const cid of source.connections) {
          const tgt = gameData.territories.find((x: any) => x.id === cid);
          if (tgt && tgt.ownerId !== meId) {
            const diff = source.armies - tgt.armies;
            candidates.push({ src: source, tgt, diff });
          }
        }
      }
      candidates.sort((a, b) => b.diff - a.diff);

      const best = candidates[0];
      // Only attack if reasonably favorable; avoid suicide attacks.
      if (best && best.diff >= 1) {
        const diceCount = Math.min(3, best.src.armies - 1);
        setTimeout(() => {
          this.socket.emit('attack', { gameId: this.gameId, sourceId: best.src.id, targetId: best.tgt.id, diceCount });
        }, 1200);
        return;
      }

      // No favorable attack: end attack phase
      setTimeout(() => {
        this.socket.emit('next_phase', { gameId: this.gameId });
      }, 1000);
      return;
    }

    if (gameData.phase === 'POST_CONQUEST') {
      if (gameData.pendingMove && gameData.pendingMove.sourceTerritoryId) {
        setTimeout(() => {
          this.socket.emit('move_after_conquest', { 
            gameId: this.gameId, 
            armies: gameData.pendingMove.maxArmies || 1 
          });
        }, 1000);
      }
      return;
    }

    if (gameData.phase === 'FORTIFY') {
      // Move armies from an interior territory (no enemy neighbors) to an adjacent frontline territory
      const myTerritories = gameData.territories.filter((t: any) => t.ownerId === meId);
      const isFrontline = (t: any) =>
        t.connections.some((cid: string) => {
          const n = gameData.territories.find((x: any) => x.id === cid);
          return n && n.ownerId !== meId;
        });

      const interiorSources = myTerritories
        .filter((t: any) => t.armies > 1 && !isFrontline(t))
        .sort((a: any, b: any) => b.armies - a.armies);

      for (const src of interiorSources) {
        const frontlineNeighbor = src.connections
          .map((cid: string) => gameData.territories.find((x: any) => x.id === cid))
          .find((n: any) => n && n.ownerId === meId && isFrontline(n));
        if (frontlineNeighbor) {
          const moveAmount = src.armies - 1;
          setTimeout(() => {
            this.socket.emit('fortify', {
              gameId: this.gameId,
              sourceId: src.id,
              targetId: frontlineNeighbor.id,
              armies: moveAmount,
            });
          }, 900);
          return;
        }
      }

      setTimeout(() => {
        this.socket.emit('next_phase', { gameId: this.gameId });
      }, 1000);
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
