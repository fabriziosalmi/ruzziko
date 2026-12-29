import { prisma } from '../db';
import { Game } from './Game';

/**
 * Persists a finished game and its players to GameHistory.
 * Best-effort: failures are logged but do not crash the socket layer.
 */
export const persistFinishedGame = async (game: Game): Promise<void> => {
  if (game.phase !== 'FINISHED' || !game.mapId) return;

  try {
    const gameHistory = await prisma.gameHistory.create({
      data: {
        mapId: game.mapId,
        winnerId: game.winnerId,
        endedAt: new Date(),
        stateJson: JSON.stringify({
          territories: game.territories.map(t => ({
            id: t.id,
            ownerId: t.ownerId,
            armies: t.armies
          })),
          players: game.players.map(p => ({ id: p.id, name: p.name, color: p.color, type: p.type }))
        })
      }
    });

    // Map players. For HUMAN players we look up the user by username (id == username in current model).
    for (const p of game.players) {
      const isWinner = game.winnerId === p.id;
      const user = p.type === 'HUMAN'
        ? await prisma.user.findUnique({ where: { username: p.name } }).catch(() => null)
        : null;

      await prisma.gameHistoryPlayer.create({
        data: {
          gameHistoryId: gameHistory.id,
          userId: user?.id ?? null,
          botName: p.type === 'AI' ? p.name : null,
          color: p.color,
          isWinner
        }
      });

      // ELO bump for the winner, basic +25/-5 fixed delta
      if (user) {
        const delta = isWinner ? 25 : -5;
        await prisma.user.update({
          where: { id: user.id },
          data: { elo: { increment: delta } }
        }).catch(() => null);
      }
    }
  } catch (err) {
    console.error('[GameHistory] persistence failed', err);
  }
};
