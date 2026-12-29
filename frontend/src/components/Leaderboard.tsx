import { useEffect, useState } from 'react';
import { Trophy, Shield, User as UserIcon } from 'lucide-react';
import { API_URL } from '../lib/api';

interface LeaderboardEntry {
  id: string;
  username: string;
  elo: number;
  role: string;
  played: number;
  won: number;
}

export const Leaderboard = ({ currentUsername }: { currentUsername?: string }) => {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/users/leaderboard?limit=20`)
      .then(res => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
      .then(data => { if (!cancelled) setEntries(data.users); })
      .catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, []);

  if (error) {
    return (
      <div className="text-xs text-destructive">Errore caricamento classifica: {error}</div>
    );
  }
  if (!entries) {
    return <div className="text-xs text-muted-foreground italic animate-pulse">Carico classifica…</div>;
  }
  if (entries.length === 0) {
    return <div className="text-xs text-muted-foreground italic">Nessun giocatore ancora.</div>;
  }

  return (
    <div className="space-y-1.5">
      {entries.map((e, idx) => {
        const isMe = e.username === currentUsername;
        const winRate = e.played > 0 ? Math.round((e.won / e.played) * 100) : 0;
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : null;
        return (
          <div
            key={e.id}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-sm ${
              isMe ? 'bg-primary/10 border-primary/40' : 'bg-muted/30 border-border'
            }`}
          >
            <span className="font-mono w-6 text-center text-muted-foreground">
              {medal ?? `${idx + 1}.`}
            </span>
            {e.role === 'ADMIN' ? <Shield size={14} className="text-amber-500 shrink-0" /> : <UserIcon size={14} className="text-muted-foreground shrink-0" />}
            <span className={`flex-1 truncate ${isMe ? 'font-bold text-primary' : 'font-semibold'}`}>
              {e.username}{isMe && ' (tu)'}
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {e.played > 0 ? `${e.won}/${e.played} (${winRate}%)` : '—'}
            </span>
            <span className="font-black tabular-nums w-12 text-right text-primary">
              {e.elo}
            </span>
          </div>
        );
      })}
      <div className="text-[10px] text-muted-foreground/50 text-center pt-1 flex items-center justify-center gap-1.5">
        <Trophy size={10} /> ELO • W/L (winrate)
      </div>
    </div>
  );
};
