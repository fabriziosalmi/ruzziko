import { useState } from 'react';
import { Copy, Check, Users, Hourglass, Link2, Mic, Trash2 } from 'lucide-react';
import { useToastStore } from '../store/useToastStore';
import { useGameStore } from '../store/useGameStore';

/**
 * Shown in the centre of the screen when the room exists but the match has not
 * been started yet. Big visible code with copy button — onboarding for friends.
 */
export const LobbyView = ({ gameId }: { gameId: string }) => {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState('');
  const players = useGameStore(s => s.gameData?.players) ?? [];
  const voiceUrl = useGameStore(s => s.gameData?.voiceUrl) ?? null;
  const setVoiceUrl = useGameStore(s => s.setVoiceUrl);
  const isAdmin = useGameStore(s => s.user?.role) === 'ADMIN';
  const hostId = useGameStore(s => s.gameData?.hostId) ?? null;
  const currentUsername = useGameStore(s => s.user?.username);
  const canManageRoom = isAdmin || (Boolean(currentUsername) && hostId === currentUsername);
  const canEditVoice = isAdmin || players.some(p => p.id === currentUsername);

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

  const copyLink = async () => {
    try {
      const url = `${window.location.origin}/room/${encodeURIComponent(gameId)}`;
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      useToastStore.getState().push('Link stanza copiato', 'success');
      setTimeout(() => setLinkCopied(false), 1500);
    } catch {
      useToastStore.getState().push('Impossibile copiare il link', 'error');
    }
  };

  const saveVoiceUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = voiceDraft.trim();
    if (!trimmed) return;
    if (!/^https:\/\//i.test(trimmed)) {
      useToastStore.getState().push('Il link vocale deve iniziare con https://', 'error');
      return;
    }
    setVoiceUrl(gameId, trimmed);
    setVoiceDraft('');
  };

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-lg w-full bg-card/80 backdrop-blur-md border border-border rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-3">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Stanza tattica
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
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
          </div>
          <button
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all"
            title="Copia link diretto alla stanza"
          >
            {linkCopied ? <Check size={13} className="text-emerald-400" /> : <Link2 size={13} />}
            {linkCopied ? 'Link copiato' : 'Copia link invito'}
          </button>
          <p className="text-sm text-muted-foreground">
            Condividi il codice o il link con i tuoi amici per farli entrare.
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
                  {p.id === hostId && <span className="ml-auto text-[10px] uppercase font-mono text-amber-400">host</span>}
                  {p.type === 'AI' && <span className="ml-auto text-[10px] uppercase font-mono opacity-60">bot</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {(voiceUrl || canEditVoice) && (
          <div className="space-y-2 pt-3 border-t border-border/50">
            <div className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <Mic size={12} /> Stanza vocale (opzionale)
            </div>
            {voiceUrl && (
              <div className="flex items-center gap-2">
                <a
                  href={voiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs font-semibold truncate hover:bg-emerald-500/20 transition-colors"
                >
                  Apri chat vocale: {voiceUrl}
                </a>
                {canEditVoice && (
                  <button
                    type="button"
                    onClick={() => setVoiceUrl(gameId, null)}
                    className="p-2 rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10 transition-colors"
                    title="Rimuovi link vocale"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
            {canEditVoice && (
              <form onSubmit={saveVoiceUrl} className="flex gap-2">
                <input
                  type="url"
                  value={voiceDraft}
                  onChange={e => setVoiceDraft(e.target.value)}
                  placeholder="https://meet.jit.si/... o Discord"
                  className="flex-1 px-3 py-1.5 bg-black/40 border border-white/10 focus:border-primary/50 rounded-lg text-xs text-white placeholder-white/30 outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-xs font-bold transition-colors"
                >
                  Salva
                </button>
              </form>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 pt-4 text-xs text-muted-foreground border-t border-border/50">
          <Hourglass size={14} className="text-primary animate-pulse" />
          {canManageRoom
            ? 'Apri "Ingranaggio" in alto per aggiungere bot e avviare la partita.'
            : 'In attesa che l\'host avvii la partita…'}
        </div>
      </div>
    </div>
  );
};
