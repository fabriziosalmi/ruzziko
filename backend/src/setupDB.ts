import { prisma } from './db';

export const enableWAL = async (): Promise<void> => {
  try {
    await prisma.$queryRawUnsafe(`PRAGMA journal_mode = WAL;`);
    await prisma.$queryRawUnsafe(`PRAGMA synchronous = NORMAL;`);
    await prisma.$queryRawUnsafe(`PRAGMA busy_timeout = 5000;`);
    await prisma.$queryRawUnsafe(`PRAGMA foreign_keys = ON;`);
    console.log('SQLite WAL mode and pragmas enabled');
  } catch (e) {
    console.error('Failed to configure SQLite pragmas', e);
  }
};
