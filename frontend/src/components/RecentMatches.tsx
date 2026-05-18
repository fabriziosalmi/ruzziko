import { useEffect, useState } from 'react';
import { Trophy, Map as MapIcon, Bot, Download, Play, Users } from 'lucide-react';
import { API_URL } from '../lib/api';
import { useGameStore } from '../store/useGameStore';

interface MatchPlayer {
  id: string;
  name: string;
  kind: 'human' | 'bot';
  color: string;
  isWinner: boolean;
}

interface RecentMatch {
  id: string;
  mapId: string;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  winnerId: string | null;
  players: MatchPlayer[];
}

interface ActiveGame {
  roomId: string;
  mapId: string | null;
  phase: string;
  playerCount: number;
  players: { name: string; color: string; kind: string }[];
}

const MAP_LABEL: Record<string, string> = {
  italy: 'Italia',
  europe: 'Europa',
  world: 'Mondo',
  rome: 'Roma',
  test_map: 'Test',
};

const formatDuration = (ms: number | null): string => {
  if (!ms || ms < 0) return '—';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes}min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}min` : `${hours}h`;
};

const formatRelativeTime = (iso: string): string => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'ora';
  if (minutes < 60) return `${minutes}min fa`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h fa`;
  const days = Math.floor(hours / 24);
  return `${days}g fa`;
};

export const RecentMatches = ({ currentUsername }: { currentUsername?: string }) => {
  const [matches, setMatches] = useState<RecentMatch[] | null>(null);
  const [activeGames, setActiveGames] = useState<ActiveGame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const connectSocket = useGameStore(s => s.connectSocket);

  useEffect(() => {
    let cancelled = false;

    // Fetch finished games
    fetch(`${API_URL}/api/games/recent?limit=10`)
      .then(res => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
      .then(data => { if (!cancelled) setMatches(data.games); })
      .catch(err => { if (!cancelled) setError(err.message); });

    // Fetch active games
    fetch(`${API_URL}/api/games/active`)
      .then(res => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
      .then(data => { if (!cancelled) setActiveGames(data.games ?? []); })
      .catch(() => { /* ignore — active games are optional */ });

    return () => { cancelled = true; };
  }, []);

  const downloadHistory = async (id: string) => {
    try {
      const res = await fetch(`${API_URL}/api/games/${id}`);
      if (!res.ok) throw new Error('Failed to fetch match details');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ruzziko_match_${id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-3">
      {/* Active Games — joinable */}
      {activeGames.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <Users size={10} /> In corso
          </h4>
          {activeGames.map(g => (
            <div
              key={g.roomId}
              className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs flex items-center gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono font-black text-emerald-400 uppercase tracking-wider">{g.roomId}</span>
                  <MapIcon size={10} className="text-muted-foreground" />
                  <span className="text-muted-foreground uppercase">{MAP_LABEL[g.mapId ?? ''] ?? g.mapId ?? 'Lobby'}</span>
                  <span className="text-muted-foreground/60">• {g.phase}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {g.players.map((p, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/30 text-[10px]">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="opacity-80">{p.name}</span>
                      {p.kind === 'bot' && <Bot size={9} className="opacity-50" />}
                    </span>
                  ))}
                </div>
              </div>
              <button
                onClick={() => connectSocket(g.roomId)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md font-bold text-[11px] uppercase tracking-wider transition-colors shrink-0 flex items-center gap-1.5"
              >
                <Play size={12} /> Entra
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Finished Games */}
      {error && <div className="text-xs text-destructive">Errore caricamento: {error}</div>}
      {!matches && !error && <div className="text-xs text-muted-foreground italic animate-pulse">Carico partite recenti…</div>}
      {matches && matches.length === 0 && activeGames.length === 0 && (
        <div className="text-xs text-muted-foreground italic text-center py-3">Nessuna partita giocata.</div>
      )}
      {matches && matches.length > 0 && (
        <div className="space-y-1.5">
          {activeGames.length > 0 && (
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-2">Concluse</h4>
          )}
          {matches.map(m => {
            const winner = m.players.find(p => p.isWinner);
            const iWon = winner?.name === currentUsername;
            return (
              <div
                key={m.id}
                className={`px-3 py-2 rounded-lg border text-xs relative group transition-colors ${iWon ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-muted/30 border-border'}`}
              >
                <button
                  onClick={() => downloadHistory(m.id)}
                  className="absolute top-2 right-2 p-1.5 bg-black/40 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-md opacity-0 group-hover:opacity-100 transition-all border border-white/5"
                  title="Esporta Snapshot JSON"
                >
                  <Download size={14} />
                </button>
                <div className="flex items-center gap-2 mb-1.5 pr-8">
                  <MapIcon size={12} className="text-muted-foreground" />
                  <span className="font-bold uppercase tracking-wider">{MAP_LABEL[m.mapId] ?? m.mapId}</span>
                  <span className="text-muted-foreground">• {formatDuration(m.durationMs)}</span>
                  <span className="ml-auto text-muted-foreground/70 text-[10px]">{m.endedAt ? formatRelativeTime(m.endedAt) : '—'}</span>
                </div>
                {winner && (
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Trophy size={12} className="text-amber-400" />
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: winner.color }} />
                    <span className={`font-bold ${iWon ? 'text-emerald-400' : ''}`}>
                      {winner.name}{iWon && ' (tu)'}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap gap-1">
                  {m.players.filter(p => !p.isWinner).map(p => (
                    <span key={p.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/30 text-[10px]">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="opacity-80">{p.name}</span>
                      {p.kind === 'bot' && <Bot size={9} className="opacity-50" />}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
