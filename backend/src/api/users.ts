import { Router } from 'express';
import { prisma } from '../db';

export const usersRouter = Router();

usersRouter.get('/leaderboard', async (req, res) => {
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 100) : 20;
  try {
    const users = await prisma.user.findMany({
      orderBy: [{ elo: 'desc' }, { username: 'asc' }],
      take: limit,
      select: { id: true, username: true, elo: true, role: true }
    });
    // Compute games played + won for each user (small N, fine for friends-only deployment)
    const stats = await Promise.all(users.map(async (u) => {
      const [played, won] = await Promise.all([
        prisma.gameHistoryPlayer.count({ where: { userId: u.id } }),
        prisma.gameHistoryPlayer.count({ where: { userId: u.id, isWinner: true } })
      ]);
      return { ...u, played, won };
    }));
    return res.json({ users: stats });
  } catch (err) {
    console.error('[users] leaderboard error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
