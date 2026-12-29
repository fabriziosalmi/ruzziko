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
    const userIds = users.map(u => u.id);
    const [playedCounts, wonCounts] = userIds.length === 0
      ? [[], []]
      : await Promise.all([
          prisma.gameHistoryPlayer.groupBy({
            by: ['userId'],
            where: { userId: { in: userIds } },
            _count: { _all: true },
          }),
          prisma.gameHistoryPlayer.groupBy({
            by: ['userId'],
            where: { userId: { in: userIds }, isWinner: true },
            _count: { _all: true },
          }),
        ]);

    const playedMap = new Map(playedCounts.map(r => [r.userId, r._count._all]));
    const wonMap = new Map(wonCounts.map(r => [r.userId, r._count._all]));

    const stats = users.map(u => ({
      ...u,
      played: playedMap.get(u.id) ?? 0,
      won: wonMap.get(u.id) ?? 0,
    }));
    return res.json({ users: stats });
  } catch (err) {
    console.error('[users] leaderboard error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
