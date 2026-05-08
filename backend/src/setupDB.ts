import { prisma } from './db';

export const enableWAL = async (): Promise<void> => {
  try {
    await prisma.$queryRawUnsafe(`PRAGMA journal_mode = WAL;`);
    console.log('SQLite WAL mode enabled');
  } catch (e) {
    console.error('Failed to enable WAL mode', e);
  }
};
