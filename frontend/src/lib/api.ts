// Where to send REST/WebSocket traffic. In production builds an empty string
// means "same origin" — nginx proxies /api & /socket.io to the backend, so the
// browser never knows there are two services. In dev we default to the local
// backend port; override either with VITE_API_URL in your .env.local.
const explicit = import.meta.env.VITE_API_URL as string | undefined;
export const API_URL: string = explicit ?? (import.meta.env.PROD ? '' : 'http://localhost:3000');

export const normalizeGameId = (raw: string): string => raw.trim().toUpperCase();
