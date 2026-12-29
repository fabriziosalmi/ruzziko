import { useMemo, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { CreditCard, Star, Repeat, X } from 'lucide-react';
import type { CardSymbol } from '../../../shared/types';
import { findValidTriples } from '../lib/cards';

const SYMBOL_LABEL: Record<CardSymbol, string> = {
  CANNON: 'Cannone',
  INFANTRY: 'Fante',
  CAVALRY: 'Cavallo',
  JOLLY: 'Jolly',
};
const SYMBOL_BG: Record<CardSymbol, string> = {
  CANNON: 'bg-orange-600',
  INFANTRY: 'bg-blue-600',
  CAVALRY: 'bg-emerald-600',
  JOLLY: 'bg-purple-600',
};

export const CardsPanel = ({ gameId }: { gameId: string }) => {
  const gameData = useGameStore(s => s.gameData);
  const user = useGameStore(s => s.user);
  const tradeCards = useGameStore(s => s.tradeCards);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const me = gameData?.players.find(p => p.id === user?.username);
  const cards = useMemo(() => me?.cards ?? [], [me?.cards]);
  const isMyTurn = gameData?.players[gameData.currentPlayerIndex]?.id === user?.username;
  const inDraft = gameData?.phase === 'DRAFT';
  const validTriples = useMemo(() => findValidTriples(cards), [cards]);
  const canTrade = isMyTurn && inDraft && validTriples.length > 0;

  if (!gameData || !me) return null;

  const toggle = (idx: number) => {
    setSelected(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : (prev.length < 3 ? [...prev, idx] : prev));
  };

  const isValidSelection = selected.length === 3 && validTriples.some(trio =>
    [...trio].sort().join('-') === [...selected].sort().join('-')
  );

  const submit = () => {
    if (!isValidSelection) return;
    tradeCards(gameId, selected);
    setSelected([]);
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={cards.length === 0}
        className={`relative w-full px-3 py-2 rounded-lg border text-sm font-bold flex items-center justify-between gap-2 transition-colors ${
          canTrade ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25 animate-pulse' :
          cards.length > 0 ? 'bg-muted/40 border-border hover:bg-muted/60 text-foreground' :
          'bg-muted/20 border-border/50 text-muted-foreground/60 cursor-not-allowed'
        }`}
      >
        <span className="flex items-center gap-2">
          <CreditCard size={16} />
          Le tue carte
        </span>
        <span className="font-mono px-2 py-0.5 rounded bg-black/30 text-xs">
          {cards.length}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Le tue carte" onClick={() => setOpen(false)}>
          <div className="bg-card w-full max-w-2xl rounded-xl shadow-2xl border border-border" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center px-6 py-4 border-b">
              <h2 className="text-lg font-black uppercase tracking-wide flex items-center gap-2">
                <CreditCard size={20} className="text-primary" /> Carte ({cards.length})
              </h2>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-muted">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {cards.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground italic">
                  Nessuna carta. Le ottieni conquistando almeno 1 territorio nel tuo turno.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    {cards.map((card, idx) => {
                      const isSel = selected.includes(idx);
                      const order = selected.indexOf(idx);
                      return (
                        <button
                          key={idx}
                          onClick={() => canTrade && toggle(idx)}
                          disabled={!canTrade}
                          className={`relative aspect-[2/3] rounded-lg p-3 flex flex-col justify-between text-left transition-all ${
                            isSel ? 'ring-4 ring-primary scale-95' : 'ring-2 ring-transparent hover:scale-[1.02]'
                          } ${SYMBOL_BG[card.symbol]} text-white shadow-lg ${!canTrade ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                        >
                          {isSel && (
                            <span className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center font-black text-xs">
                              {order + 1}
                            </span>
                          )}
                          <div className="font-black text-xs uppercase tracking-widest opacity-80">
                            {SYMBOL_LABEL[card.symbol]}
                          </div>
                          <div className="flex items-center justify-center flex-1">
                            {card.symbol === 'JOLLY' ? (
                              <Star size={48} className="drop-shadow" />
                            ) : (
                              <div className="text-4xl font-black">{SYMBOL_LABEL[card.symbol].charAt(0)}</div>
                            )}
                          </div>
                          <div className="text-[10px] font-mono opacity-80 truncate">
                            {card.territoryId ?? '— jolly —'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {!canTrade && (
                    <div className="text-xs text-center text-muted-foreground italic">
                      {!inDraft ? 'Puoi cambiare le carte solo nella fase Rinforzi.' :
                       !isMyTurn ? 'Non è il tuo turno.' :
                       'Nessuna combinazione valida (servono 3 uguali, 3 diverse, o un jolly + 2).'}
                    </div>
                  )}

                  {canTrade && (
                    <div className="border-t pt-4 space-y-3">
                      <div className="text-xs text-muted-foreground text-center">
                        Selezione: <span className="font-bold text-foreground">{selected.length}/3</span>
                        {selected.length === 3 && (
                          <span className={`ml-2 ${isValidSelection ? 'text-emerald-500' : 'text-destructive'}`}>
                            {isValidSelection ? '✓ combinazione valida' : '✗ combinazione non valida'}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setSelected([])}
                          disabled={selected.length === 0}
                          className="flex-1 py-2.5 bg-secondary text-secondary-foreground rounded-md text-sm font-bold hover:bg-secondary/80 disabled:opacity-50"
                        >
                          Annulla
                        </button>
                        <button
                          onClick={submit}
                          disabled={!isValidSelection}
                          className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-md text-sm font-black uppercase tracking-wide hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          <Repeat size={16} /> Cambia
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
