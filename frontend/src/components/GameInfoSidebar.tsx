import { useMemo, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { CardsPanel } from './CardsPanel';
import { ContinentBar } from './ContinentBar';
import { Info, Target, Users, Bot, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';

export const GameInfoSidebar = ({ gameId }: { gameId: string }) => {
  const gameData = useGameStore(s => s.gameData);
  const user = useGameStore(s => s.user);
  const phase = gameData?.phase ?? 'SETUP';
  const [collapsed, setCollapsed] = useState(false);
  const [objectivePinned, setObjectivePinned] = useState(false);
  const [objectiveHover, setObjectiveHover] = useState(false);

  const territories = gameData?.territories;
  const continents = gameData?.continents;

  const { ownedCountByPlayer, continentBonusByPlayer, territoriesByContinent } = useMemo(() => {
    const owned = new Map<string, number>();
    const byCont = new Map<string, NonNullable<typeof territories>>();
    for (const t of territories ?? []) {
      if (t.ownerId) owned.set(t.ownerId, (owned.get(t.ownerId) ?? 0) + 1);
      const bucket = byCont.get(t.continentId);
      if (bucket) bucket.push(t);
      else byCont.set(t.continentId, [t]);
    }
    const contBonus = new Map<string, number>();
    for (const c of continents ?? []) {
      const ts = byCont.get(c.id);
      if (!ts || ts.length === 0) continue;
      const firstOwner = ts[0]!.ownerId;
      if (firstOwner && ts.every(t => t.ownerId === firstOwner)) {
        contBonus.set(firstOwner, (contBonus.get(firstOwner) ?? 0) + c.bonusArmies);
      }
    }
    return { ownedCountByPlayer: owned, continentBonusByPlayer: contBonus, territoriesByContinent: byCont };
  }, [territories, continents]);

  if (!gameData) return null;

  const activePlayer = gameData.players?.[gameData.currentPlayerIndex];
  const myPlayer = gameData.players?.find(p => p.id === user?.username);

  const getPhaseName = (phase: string) => {
    const phases: Record<string, string> = {
      'SETUP': 'PREPARAZIONE',
      'DRAFT': 'RINFORZI',
      'ATTACK': 'ATTACCO',
      'DEFEND': 'DIFESA',
      'POST_CONQUEST': 'CONQUISTA',
      'FORTIFY': 'SPOSTAMENTO',
      'FINISHED': 'FINE PARTITA'
    };
    return phases[phase] || phase;
  };

  if (collapsed) {
    return (
      <div className="w-12 bg-card border-r border-border flex flex-col items-center py-4 gap-4 shadow-xl shrink-0 transition-all duration-300 relative z-20">
        <button 
          onClick={() => setCollapsed(false)}
          className="p-1.5 hover:bg-white/10 rounded-full transition-colors mb-4 text-white/70 hover:text-white"
          title="Espandi Info"
        >
          <ChevronRight size={20} />
        </button>

        {/* Phase Indicator */}
        <div className="flex flex-col items-center gap-2 border-b border-white/10 pb-4 w-full">
          <Info size={20} className="text-primary drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
          <span className="text-[10px] font-black tracking-widest text-primary drop-shadow-[0_0_8px_rgba(239,68,68,0.8)] writing-vertical-rl rotate-180">
            {getPhaseName(phase)}
          </span>
        </div>

        {/* Active Player Indicator */}
        {activePlayer && (
          <div className="flex flex-col items-center gap-2 border-b border-white/10 pb-4 w-full" title={`Turno di: ${activePlayer.name}`}>
            <div className="w-4 h-4 rounded-full border-2 border-white/30 shadow-[0_0_10px_currentColor]" style={{ backgroundColor: activePlayer.color, color: activePlayer.color }}></div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-80 bg-card border-r border-border p-4 flex flex-col gap-5 shadow-xl overflow-y-auto h-full shrink-0 transition-all duration-300 relative z-20 [contain:layout_paint]">
      
      <button 
        onClick={() => setCollapsed(true)}
        className="absolute top-4 right-4 p-1.5 hover:bg-muted rounded-full transition-colors text-muted-foreground"
        title="Collassa Info"
      >
        <ChevronLeft size={20} />
      </button>

      {/* GLOBAL STATUS */}
      <div className="shrink-0">
        <h2 className="text-lg font-bold mb-3 uppercase tracking-wide text-primary flex items-center gap-2">
          <Info size={18} /> Info Partita
        </h2>
        
        <div className="space-y-2.5 bg-muted/40 border border-border p-3 rounded-xl">
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-muted-foreground">Fase Attuale:</span>
            <span className="bg-primary/10 text-primary px-2 py-1 rounded-md font-bold w-fit">
              {getPhaseName(phase)}
            </span>
          </div>
          
          <div className="flex flex-col gap-1 text-sm border-t pt-2">
            <span className="font-medium text-muted-foreground">Turno di:</span>
            <span className="font-bold flex items-center gap-2">
              {activePlayer ? (
                <>
                  <div className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: activePlayer.color }}></div>
                  {activePlayer.name} {activePlayer.type === 'AI' && <Bot size={14} className="text-muted-foreground" />}
                </>
              ) : '-'}
            </span>
          </div>

          {phase !== 'SETUP' && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] border-t pt-2">
              <span className={`px-2 py-0.5 rounded font-mono font-semibold border ${gameData.settings?.maxDefenderDice === 2 ? 'bg-blue-500/15 border-blue-500/35 text-blue-500' : 'bg-amber-500/15 border-amber-500/35 text-amber-500'}`}>
                {gameData.settings?.maxDefenderDice === 2 ? '3v2 Int.' : '3v3 ITA'}
              </span>
              {typeof gameData.deckCount === 'number' && (
                <span className="px-2 py-0.5 rounded bg-muted/60 font-mono tabular-nums text-muted-foreground" title={`Mazzo: ${gameData.deckCount} • Scarti: ${gameData.discardCount ?? 0}`}>
                  Mazzo {gameData.deckCount}
                </span>
              )}
              {myPlayer && activePlayer?.id === myPlayer.id && (
                <span className={`px-2 py-0.5 rounded font-semibold border ${myPlayer.conqueredThisTurn ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500' : 'bg-muted/60 border-transparent text-muted-foreground'}`}>
                  {myPlayer.conqueredThisTurn ? '✓ Carta turno' : 'Carta: da prendere'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* OBIETTIVO SEGRETO (Peek-to-Reveal + progresso) */}
      {myPlayer?.objective && (() => {
        const obj = myPlayer.objective;
        const revealed = objectivePinned || objectiveHover;
        let progressLabel: string | null = null;
        let progressPct = 0;

        if (obj.type === 'TERRITORIES' && obj.targetCount) {
          const owned = ownedCountByPlayer.get(myPlayer.id) ?? 0;
          progressPct = Math.min(100, Math.round((owned / obj.targetCount) * 100));
          progressLabel = `${owned} / ${obj.targetCount} territori`;
        } else if (obj.type === 'CONTINENTS' && obj.targetContinents && obj.targetContinents.length > 0) {
          const completed = obj.targetContinents.filter(contId => {
            const ts = territoriesByContinent.get(contId);
            return Boolean(ts && ts.length > 0 && ts.every(t => t.ownerId === myPlayer.id));
          }).length;
          progressPct = Math.min(100, Math.round((completed / obj.targetContinents.length) * 100));
          progressLabel = `${completed} / ${obj.targetContinents.length} continenti`;
        } else if (obj.type === 'ELIMINATE_COLOR' && obj.targetColor) {
          const targetP = gameData.players.find(p => p.color === obj.targetColor);
          if (targetP) {
            const left = ownedCountByPlayer.get(targetP.id) ?? 0;
            progressLabel = left === 0 ? 'Eliminato' : `${left} territori rimasti`;
            progressPct = left === 0 ? 100 : 0;
          }
        }

        return (
          <div className="shrink-0 relative">
            <h2 className="text-lg font-bold mb-3 uppercase tracking-wide text-primary flex items-center gap-2">
              <Target size={18} /> Obiettivo Segreto
              <button
                type="button"
                onClick={() => setObjectivePinned(v => !v)}
                className="ml-auto p-1 rounded hover:bg-white/10 text-muted-foreground hover:text-foreground transition-colors"
                title={objectivePinned ? 'Copri obiettivo' : 'Blocca visibile'}
              >
                {revealed ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
            </h2>
            <button
              type="button"
              onClick={() => setObjectivePinned(v => !v)}
              onMouseEnter={() => setObjectiveHover(true)}
              onMouseLeave={() => setObjectiveHover(false)}
              className="w-full text-left bg-muted/40 border border-red-500/35 hover:border-red-500/60 p-3.5 rounded-xl text-sm relative overflow-hidden transition-colors"
              aria-expanded={revealed}
            >
              {revealed ? (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="italic text-foreground leading-snug">{obj.description}</span>
                    <span className="border border-red-500/40 text-red-500 font-black text-[8px] uppercase tracking-widest px-1 py-0.5 rounded shrink-0">
                      Segreto
                    </span>
                  </div>
                  {progressLabel && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-muted-foreground">
                        <span>Progresso</span>
                        <span>{progressLabel}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-background/60 overflow-hidden">
                        <div
                          className="h-full bg-red-500 transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-1 flex items-center gap-2 text-xs font-semibold text-foreground/80 uppercase tracking-wider">
                  <EyeOff size={14} className="shrink-0 opacity-70" />
                  <span>Passa o clicca per svelare</span>
                </div>
              )}
            </button>
          </div>
        );
      })()}

      {/* CARTE */}
      {myPlayer && phase !== 'SETUP' && (
        <div className="shrink-0">
          <CardsPanel gameId={gameId} />
        </div>
      )}

      {/* CONTINENTI */}
      {phase !== 'SETUP' && gameData.continents.length > 0 && (
        <div className="shrink-0">
          <ContinentBar />
        </div>
      )}

      {/* PLAYERS LIST */}
      <div className="shrink-0">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-bold uppercase tracking-wide text-primary flex items-center gap-2">
            <Users size={18} /> Giocatori ({gameData.players.length}/8)
          </h2>
        </div>
        
        <ul className="space-y-1.5 text-sm bg-muted/40 border border-border p-3 rounded-xl">
          {gameData.players.map((p: { id: string; name: string; color: string; type: string; armiesToPlace: number; cardsCount: number }, index: number) => {
            const isCurrent = index === gameData.currentPlayerIndex && phase !== 'SETUP';
            const territoryCount = ownedCountByPlayer.get(p.id) ?? 0;
            return (
              <li key={p.id} className={`flex items-center gap-2 p-1.5 rounded-md ${isCurrent ? 'bg-primary/10 border border-primary/20' : ''}`}>
                <div className="w-3 h-3 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: p.color }}></div>
                <span className={`truncate flex items-center gap-1 ${isCurrent ? 'font-bold' : ''}`}>
                  {p.name} {p.type === 'AI' && <Bot size={14} className="text-muted-foreground" />}
                </span>
                {phase !== 'SETUP' && (() => {
                  const baseReinf = Math.max(3, Math.floor(territoryCount / 3));
                  const contBonus = continentBonusByPlayer.get(p.id) ?? 0;
                  const totalReinf = baseReinf + contBonus;
                  return (
                    <>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground tabular-nums" title={`${territoryCount} territori`}>
                        🏴{territoryCount}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary tabular-nums" title={`Prossimi rinforzi: +${totalReinf} (${baseReinf} terr. + ${contBonus} cont.)`}>
                        +{totalReinf}
                      </span>
                    </>
                  );
                })()}
                {p.cardsCount > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground" title={`${p.cardsCount} carte`}>
                    🂠{p.cardsCount}
                  </span>
                )}
                {(() => {
                  const stat = gameData.diceStats?.[p.id];
                  if (!stat || stat.rolls === 0) return null;
                  const avg = stat.sum / stat.rolls;
                  const lucky = avg >= 3.5;
                  return (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 tabular-nums ${lucky ? 'text-emerald-400' : 'text-amber-400'}`}
                      title={`Fortuna dadi: media ${avg.toFixed(2)} su ${stat.rolls} dadi (attesa 3.50)`}
                    >
                      🎲{avg.toFixed(1)}
                    </span>
                  );
                })()}
                {p.id === user?.username && <span className="ml-auto text-xs bg-secondary px-1.5 py-0.5 rounded text-secondary-foreground font-semibold">TU</span>}
              </li>
            );
          })}
          {gameData.players.length === 0 && <li className="text-muted-foreground italic">Nessun giocatore...</li>}
        </ul>
      </div>

    </div>
  );
};
