// Where to send REST/WebSocket traffic. In production builds an empty string
// means "same origin" — nginx proxies /api & /socket.io to the backend, so the
// browser never knows there are two services. In dev we default to the local
// backend port; override either with VITE_API_URL in your .env.local.
const explicit = import.meta.env.VITE_API_URL as string | undefined;
export const API_URL: string = explicit ?? (import.meta.env.PROD ? '' : 'http://localhost:3000');

/** Normalize and validate a game room ID. Returns null if invalid. */
export const normalizeGameId = (raw: string): string | null => {
  const trimmed = raw.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(trimmed)) return null;
  return trimmed;
};
