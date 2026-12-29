/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useRef, useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { CardsPanel } from './CardsPanel';
import { ContinentBar } from './ContinentBar';
import { Info, Target, Users, Bot, ChevronLeft, ChevronRight } from 'lucide-react';

export const GameInfoSidebar = ({ gameId }: { gameId: string }) => {
  const { gameData, user } = useGameStore();
  const phase = gameData?.phase ?? 'SETUP';
  const [collapsed, setCollapsed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [gameData?.logs]);

  if (!gameData) return null;

  const activePlayer = gameData.players?.[gameData.currentPlayerIndex];
  const myPlayer = gameData.players?.find((p: any) => p.id === user?.username);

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
      <div className="w-12 bg-black/40 backdrop-blur-2xl border-r border-white/10 flex flex-col items-center py-4 gap-4 shadow-2xl shrink-0 transition-all duration-300 relative z-20">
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
    <div className="w-80 bg-black/40 backdrop-blur-2xl border-r border-white/10 p-5 flex flex-col gap-6 shadow-2xl overflow-y-auto h-full shrink-0 transition-all duration-300 relative z-20">
      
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
        
        <div className="space-y-3 bg-black/20 backdrop-blur-md border border-white/5 p-3 rounded-xl shadow-inner">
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
        </div>
      </div>

      {/* OBIETTIVO SEGRETO */}
      {myPlayer?.objective && (
        <div className="shrink-0 relative group">
          <h2 className="text-lg font-bold mb-3 uppercase tracking-wide text-primary flex items-center gap-2">
            <Target size={18} /> Obiettivo Segreto
          </h2>
          <div className="bg-red-950/20 backdrop-blur-md border border-red-500/20 p-4 rounded-xl text-sm italic text-red-100 shadow-inner relative overflow-hidden">
            <div className="absolute -right-4 -top-4 w-16 h-16 bg-red-600/10 rounded-full blur-2xl pointer-events-none group-hover:bg-red-600/20 transition-all"></div>
            <div className="absolute top-2 right-2 border-2 border-red-500/40 text-red-500/40 font-black text-[8px] uppercase tracking-widest px-1 py-0.5 rounded rotate-12 pointer-events-none">
              Classified
            </div>
            {myPlayer.objective.description}
          </div>
        </div>
      )}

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
        
        <ul className="space-y-2 text-sm bg-black/20 backdrop-blur-md border border-white/5 p-3 rounded-xl shadow-inner">
          {gameData.players.map((p: { id: string; name: string; color: string; type: string; armiesToPlace: number; cardsCount: number }, index: number) => {
            const isCurrent = index === gameData.currentPlayerIndex && phase !== 'SETUP';
            const territoryCount = gameData.territories.filter((t: any) => t.ownerId === p.id).length;
            return (
              <li key={p.id} className={`flex items-center gap-2 p-1.5 rounded-md ${isCurrent ? 'bg-primary/10 border border-primary/20' : ''}`}>
                <div className="w-3 h-3 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: p.color }}></div>
                <span className={`truncate flex items-center gap-1 ${isCurrent ? 'font-bold' : ''}`}>
                  {p.name} {p.type === 'AI' && <Bot size={14} className="text-muted-foreground" />}
                </span>
                {phase !== 'SETUP' && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground" title={`${territoryCount} territori`}>
                    🏴{territoryCount}
                  </span>
                )}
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
