import { useState } from 'react';
import { Copy, Check, Users, Hourglass } from 'lucide-react';
import { useToastStore } from '../store/useToastStore';
import { useGameStore } from '../store/useGameStore';

/**
 * Shown in the centre of the screen when the room exists but the match has not
 * been started yet. Big visible code with copy button — onboarding for friends.
 */
export const LobbyView = ({ gameId }: { gameId: string }) => {
  const [copied, setCopied] = useState(false);
  const players = useGameStore(s => s.gameData?.players) ?? [];
  const isAdmin = useGameStore(s => s.user?.role) === 'ADMIN';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(gameId);
      setCopied(true);
      useToastStore.getState().push('Codice copiato', 'success');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      useToastStore.getState().push('Impossibile copiare automaticamente', 'error');
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-lg w-full bg-card/80 backdrop-blur-md border border-border rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Stanza tattica
          </div>
          <button
            onClick={copy}
            className="group inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-gradient-to-br from-primary/20 to-orange-500/20 border-2 border-primary/40 hover:border-primary transition-all"
            title="Copia codice negli appunti"
          >
            <span className="text-4xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-br from-primary to-orange-400">
              {gameId}
            </span>
            {copied ? <Check size={20} className="text-emerald-400" /> : <Copy size={20} className="opacity-60 group-hover:opacity-100" />}
          </button>
          <p className="text-sm text-muted-foreground">
            Condividi il codice con i tuoi amici per farli entrare.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <Users size={12} /> Giocatori in stanza ({players.length}/8)
          </div>
          {players.length === 0 ? (
            <div className="text-center py-6 text-sm italic text-muted-foreground border border-dashed border-border rounded-lg">
              Nessuno è ancora entrato.
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2">
              {players.map(p => (
                <li key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border">
                  <span className="w-3 h-3 rounded-full border border-black/30 shrink-0" style={{ backgroundColor: p.color }} />
                  <span className="text-sm font-semibold truncate">{p.name}</span>
                  {p.type === 'AI' && <span className="ml-auto text-[10px] uppercase font-mono opacity-60">bot</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-3 pt-2 text-xs text-muted-foreground border-t border-border/50 pt-4">
          <Hourglass size={14} className="text-primary animate-pulse" />
          {isAdmin
            ? 'Apri "Admin" per aggiungere bot e avviare la partita.'
            : 'In attesa che l\'admin avvii la partita…'}
        </div>
      </div>
    </div>
  );
};
