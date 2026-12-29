import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';
import { rateLimit } from './rateLimit';

export const authRouter = Router();

// Brute-force protection: 10 attempts per IP per 5 minutes
const authLimiter = rateLimit({ windowMs: 5 * 60 * 1000, max: 10 });

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  console.warn('[auth] JWT_SECRET not set, using insecure default for development only');
}
const SECRET = JWT_SECRET || 'dev-only-insecure-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
const INVITE_CODE = process.env.INVITE_CODE?.trim() || null;

const USERNAME_RE = /^[a-zA-Z0-9_-]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LEN = 8;

const sanitizeUser = (u: { id: string; username: string; email: string | null; role: string; elo: number }) => ({
  id: u.id, username: u.username, email: u.email, role: u.role, elo: u.elo
});

authRouter.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, email, password, inviteCode } = req.body || {};

    if (INVITE_CODE) {
      if (typeof inviteCode !== 'string' || inviteCode.trim() !== INVITE_CODE) {
        return res.status(403).json({ error: 'Codice invito non valido' });
      }
    }

    if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
      return res.status(400).json({ error: 'Username deve essere 3-32 caratteri (a-z, A-Z, 0-9, _, -)' });
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LEN) {
      return res.status(400).json({ error: `Password deve essere almeno ${MIN_PASSWORD_LEN} caratteri` });
    }
    if (email !== undefined && email !== null && email !== '') {
      if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'Email non valida' });
      }
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username },
          ...(email ? [{ email }] : [])
        ]
      }
    });
    if (existingUser) {
      return res.status(409).json({ error: 'Username o email già registrati' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const normalizedEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;
    const role = ADMIN_EMAIL && normalizedEmail === ADMIN_EMAIL ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        username,
        email: normalizedEmail,
        password: hashedPassword,
        role
      }
    });

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      SECRET,
      { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions
    );
    return res.json({ token, user: sanitizeUser(user) });
  } catch (error) {
    console.error('[auth] register error', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

authRouter.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Credenziali non valide' });
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      // Constant-time hash to mitigate user enumeration timing
      await bcrypt.compare(password, '$2a$10$invalidsaltinvalidsaltinvalidsaltinvalidsaltinva');
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      SECRET,
      { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions
    );
    return res.json({ token, user: sanitizeUser(user) });
  } catch (error) {
    console.error('[auth] login error', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export const verifyToken = (token: string): { id: string; username: string; role: string } | null => {
  try {
    const decoded = jwt.verify(token, SECRET) as { id: string; username: string; role: string };
    return decoded;
  } catch {
    return null;
  }
};
