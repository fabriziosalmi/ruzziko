import { useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { Target, MapPin, X, Plus, Swords, ArrowRight, MousePointerClick, ShieldAlert, SkipForward, Play, ChevronRight, ChevronLeft, Zap } from 'lucide-react';
import { calculateCombatOdds } from '../lib/combatOdds';

export const GameControls = ({ gameId }: { gameId: string }) => {
  const gameData = useGameStore(s => s.gameData);
  const user = useGameStore(s => s.user);
  const selectedTerritoryId = useGameStore(s => s.selectedTerritoryId);
  const targetTerritoryId = useGameStore(s => s.targetTerritoryId);
  const nextPhase = useGameStore(s => s.nextPhase);
  const draftArmies = useGameStore(s => s.draftArmies);
  const declareAttack = useGameStore(s => s.declareAttack);
  const blitzAttack = useGameStore(s => s.blitzAttack);
  const defendAttack = useGameStore(s => s.defendAttack);
  const fortifyArmies = useGameStore(s => s.fortifyArmies);
  const setupPlace = useGameStore(s => s.setupPlace);
  const moveAfterConquest = useGameStore(s => s.moveAfterConquest);
  const clearSelection = useGameStore(s => s.clearSelection);
  const [collapsed, setCollapsed] = useState(false);

  if (!gameData) return null;

  const phase = gameData.phase;
  const activePlayer = gameData.players?.[gameData.currentPlayerIndex];
  const isMyTurn = activePlayer?.id === user?.username;
  const isMeDefender = gameData.pendingAttack?.defenderId === user?.username;

  if (collapsed) {
    return (
      <div className="w-12 bg-card border-l border-border flex flex-col items-center py-4 gap-4 shadow-xl shrink-0 transition-all duration-300 relative z-20">
        <button 
          onClick={() => setCollapsed(false)}
          className="p-1.5 hover:bg-white/10 rounded-full transition-colors mb-4 text-white/70 hover:text-white"
          title="Espandi Azioni"
        >
          <ChevronLeft size={20} />
        </button>

        {/* Action Indicator */}
        <div className="flex flex-col items-center gap-2 w-full text-muted-foreground drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]">
          {phase === 'DRAFT' && isMyTurn && <Plus size={20} className="text-primary" />}
          {phase === 'ATTACK' && isMyTurn && <Swords size={20} className="text-destructive" />}
          {phase === 'DEFEND' && isMeDefender && <ShieldAlert size={20} className="text-destructive animate-pulse" />}
          {phase === 'FORTIFY' && isMyTurn && <ArrowRight size={20} className="text-secondary-foreground" />}
        </div>
      </div>
    );
  }

  const getTerritoryName = (id: string | null) => {
    if (!id) return '—';
    const t = gameData.territories.find((t: { id: string; ownerId: string | null; armies: number }) => t.id === id);
    return t ? t.name : id;
  };

  return (
    <div className="w-80 bg-card border-l border-border p-4 flex flex-col gap-5 shadow-xl overflow-y-auto h-full shrink-0 transition-all duration-300 relative z-20 [contain:layout_paint]">
      
      <button 
        onClick={() => setCollapsed(true)}
        className="absolute top-4 left-4 p-1.5 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white z-30"
        title="Collassa Azioni"
      >
        <ChevronRight size={20} />
      </button>

      {/* SELEZIONE TERRITORI */}
      <div className="pt-8">
        <h2 className="text-lg font-bold mb-3 uppercase tracking-wide text-primary flex items-center gap-2">
          <MousePointerClick size={18} /> Le tue Selezioni
        </h2>
        
        <div className="space-y-3 bg-muted/40 border border-border p-3 rounded-xl text-sm">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-muted-foreground flex items-center gap-1">
              <MapPin size={14} /> Sorgente:
            </span>
            <span className="font-semibold text-foreground truncate" title={getTerritoryName(selectedTerritoryId)}>
              {getTerritoryName(selectedTerritoryId)}
            </span>
          </div>
          
          <div className="flex flex-col gap-1 border-t pt-2">
            <span className="font-medium text-muted-foreground flex items-center gap-1">
              <Target size={14} /> Bersaglio:
            </span>
            <span className="font-semibold text-foreground truncate" title={getTerritoryName(targetTerritoryId)}>
              {getTerritoryName(targetTerritoryId)}
            </span>
          </div>

          {(selectedTerritoryId || targetTerritoryId) && (
            <div className="border-t pt-3 mt-1">
              <button 
                onClick={clearSelection} 
                className="w-full flex justify-center items-center gap-1 text-xs font-semibold bg-secondary/50 hover:bg-destructive hover:text-destructive-foreground text-foreground py-1.5 rounded transition-colors"
              >
                <X size={14} /> Annulla Selezione
              </button>
            </div>
          )}
        </div>
      </div>

      {/* AZIONI DI GIOCO */}
      <div className="flex-1 flex flex-col">
        <h2 className="text-lg font-bold mb-3 uppercase tracking-wide text-primary flex items-center gap-2">
          <Play size={18} /> Azioni
        </h2>
        
        <div className="bg-muted/40 border border-border p-4 rounded-xl flex-1 flex flex-col gap-4">

          {/* FASE SETUP MANUALE */}
          {phase === 'SETUP' && (() => {
            const sub = gameData.setupSubPhase;
            const myArmiesLeft = user ? gameData.setupArmiesRemaining?.[user.username] ?? 0 : 0;
            return (
              <div className="space-y-3 flex-1 flex flex-col">
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-md text-center">
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Schieramento iniziale</div>
                  <div className="text-lg font-black text-amber-600">{sub === 'CLAIM' ? 'Conquista territori' : 'Schiera armate'}</div>
                  <div className="text-xs text-muted-foreground mt-1">Armate residue: <span className="font-bold text-foreground">{myArmiesLeft}</span></div>
                </div>
                {isMyTurn ? (
                  <button
                    disabled={!selectedTerritoryId}
                    onClick={() => selectedTerritoryId && setupPlace(gameId, selectedTerritoryId)}
                    className="w-full py-3 bg-amber-600 text-white rounded-md text-sm font-black shadow-sm disabled:opacity-50 hover:bg-amber-700 transition-transform active:scale-95 uppercase tracking-wide flex justify-center items-center gap-2"
                  >
                    <Plus size={18} /> {sub === 'CLAIM' ? 'Rivendica territorio' : 'Aggiungi 1 armata'}
                  </button>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-center py-4 text-muted-foreground italic text-sm">
                    Attendi il turno degli altri…
                  </div>
                )}
              </div>
            );
          })()}

          {/* POST CONQUEST: scegli quante armate spostare */}
          {phase === 'POST_CONQUEST' && isMyTurn && gameData.pendingMove && (
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-md text-center shadow-inner">
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wide">Conquistato!</div>
                <div className="text-sm text-emerald-100/70 mt-1">Sposta da {gameData.pendingMove.minArmies} a {gameData.pendingMove.maxArmies} armate.</div>
              </div>
              <div className="flex gap-2 justify-center flex-wrap">
                {Array.from(new Set([gameData.pendingMove.minArmies, Math.floor((gameData.pendingMove.minArmies + gameData.pendingMove.maxArmies) / 2), gameData.pendingMove.maxArmies])).map((n, i) => (
                  <button
                    key={i}
                    onClick={() => moveAfterConquest(gameId, n)}
                    className="flex-1 py-2 bg-emerald-600 text-white rounded-md text-sm font-bold shadow-md hover:bg-emerald-500 transition-transform active:scale-95 border border-emerald-400/30"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* FASE RINFORZI */}
          {phase === 'DRAFT' && isMyTurn && (
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="p-3 bg-primary/10 border border-primary/20 rounded-md text-center shadow-inner">
                <div className="text-xs font-bold text-primary/70 mb-1 uppercase tracking-wide">Da schierare</div>
                <div className="text-4xl font-black text-primary drop-shadow-md">{activePlayer.armiesToPlace}</div>
              </div>
              
              <div className="flex gap-2">
                <button 
                  disabled={!selectedTerritoryId || activePlayer.armiesToPlace <= 0}
                  onClick={() => selectedTerritoryId && draftArmies(gameId, selectedTerritoryId, 1)}
                  className="flex-1 py-3 bg-primary text-primary-foreground rounded-md text-sm font-bold shadow-sm hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none transition-transform active:scale-95 flex justify-center items-center gap-1 tabular-nums"
                >
                  <Plus size={16} /> 1
                </button>
                <button 
                  disabled={!selectedTerritoryId || activePlayer.armiesToPlace <= 0}
                  onClick={() => selectedTerritoryId && draftArmies(gameId, selectedTerritoryId, Math.min(5, activePlayer.armiesToPlace))}
                  className="flex-1 py-3 bg-secondary text-secondary-foreground border border-border rounded-md text-sm font-bold shadow-sm hover:bg-secondary/80 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none transition-transform active:scale-95 flex justify-center items-center gap-1 tabular-nums"
                  title="Oppure Shift+click direttamente sul territorio"
                >
                  +5
                </button>
                <button 
                  disabled={!selectedTerritoryId || activePlayer.armiesToPlace <= 0}
                  onClick={() => selectedTerritoryId && draftArmies(gameId, selectedTerritoryId, activePlayer.armiesToPlace)}
                  className="flex-1 py-3 bg-primary/85 border border-primary text-primary-foreground rounded-md text-sm font-black uppercase tracking-widest shadow-sm hover:bg-primary disabled:bg-muted disabled:text-muted-foreground disabled:border-border disabled:cursor-not-allowed disabled:shadow-none transition-transform active:scale-95 flex justify-center items-center gap-1"
                >
                  Tutte
                </button>
              </div>
              
              <div className="mt-auto pt-4">
                <button 
                  disabled={activePlayer.armiesToPlace > 0}
                  onClick={() => nextPhase(gameId)}
                  className="w-full py-2.5 border-2 border-primary/50 text-primary rounded-md text-sm font-bold hover:bg-primary/10 disabled:opacity-50 disabled:border-border disabled:text-muted-foreground transition-colors flex justify-center items-center gap-2"
                >
                  <SkipForward size={16} /> Termina Rinforzi
                </button>
              </div>
            </div>
          )}

          {/* FASE ATTACCO */}
          {phase === 'ATTACK' && isMyTurn && (() => {
            const sourceT = gameData.territories.find((t: { id: string; ownerId: string | null; armies: number; connections: string[] }) => t.id === selectedTerritoryId);
            const targetT = gameData.territories.find((t: { id: string; ownerId: string | null; armies: number }) => t.id === targetTerritoryId);
            const sourceArmies = sourceT?.armies ?? 0;
            const maxDice = Math.max(1, Math.min(3, sourceArmies - 1));
            const validPair = Boolean(
              sourceT && targetT &&
              sourceT.ownerId === user?.username &&
              targetT.ownerId !== user?.username &&
              sourceT.connections.includes(targetT.id) &&
              sourceArmies > 1
            );
            const maxDefCap: 2 | 3 = gameData.settings?.maxDefenderDice === 2 ? 2 : 3;
            const odds = validPair ? calculateCombatOdds(sourceArmies, targetT!.armies, maxDefCap) : null;
            const winPct = odds ? Math.round(odds.winProbability * 100) : 0;
            return (
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="text-xs text-muted-foreground text-center px-2">
                Seleziona il tuo territorio (Sorgente) e un territorio nemico confinante (Bersaglio).
              </div>

              {odds && (
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/10 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-muted-foreground uppercase tracking-wider text-[10px]">Probabilità vittoria</span>
                    <span className={`font-mono tabular-nums ${winPct >= 70 ? 'text-emerald-400' : winPct >= 40 ? 'text-amber-400' : 'text-red-400'}`}>
                      {winPct}%
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono tabular-nums">
                    <span>Perdite attese Att: ~{odds.expectedAttackerLosses.toFixed(1)}</span>
                    <span>Dif: ~{odds.expectedDefenderLosses.toFixed(1)}</span>
                  </div>
                </div>
              )}
              
              <button 
                disabled={!selectedTerritoryId || !targetTerritoryId || sourceArmies <= 1}
                onClick={() => selectedTerritoryId && targetTerritoryId && declareAttack(gameId, selectedTerritoryId, targetTerritoryId, maxDice)}
                className="w-full py-3 bg-destructive text-destructive-foreground rounded-md text-sm font-black shadow-sm hover:bg-destructive/90 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none transition-transform active:scale-95 uppercase tracking-wide flex justify-center items-center gap-2"
              >
                <Swords size={18} /> Attacca ({maxDice} {maxDice === 1 ? 'Dado' : 'Dadi'})
              </button>

              <button 
                disabled={!validPair}
                onClick={() => selectedTerritoryId && targetTerritoryId && blitzAttack(gameId, selectedTerritoryId, targetTerritoryId, 1)}
                className="w-full py-2.5 bg-amber-600 text-white rounded-md text-xs font-black shadow-sm hover:bg-amber-500 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none transition-transform active:scale-95 uppercase tracking-wider flex justify-center items-center gap-1.5"
                title="Risolvi subito il combattimento fino alla conquista o a 1 armata residua"
              >
                <Zap size={14} /> Blitz fino a conquista
              </button>
              
              <div className="mt-auto pt-4">
                <button 
                  onClick={() => nextPhase(gameId)}
                  className="w-full py-2.5 border-2 border-border text-foreground rounded-md text-sm font-bold hover:bg-muted transition-colors flex justify-center items-center gap-2"
                >
                  <SkipForward size={16} /> Termina Attacchi
                </button>
              </div>
            </div>
          )})()}

          {/* FASE DIFESA (IN ATTESA O ATTIVA) */}
          {phase === 'DEFEND' && gameData.pendingAttack && (
            <div className="flex-1 flex flex-col">
              <div className="p-4 bg-destructive/10 border-2 border-destructive rounded-md shadow-inner">
                <h4 className="text-lg font-black text-destructive text-center mb-4 uppercase tracking-widest animate-pulse flex items-center justify-center gap-2">
                  <ShieldAlert size={20} /> ATTACCO!
                </h4>

                <div className="space-y-2 mb-4 bg-background p-3 rounded border text-sm">
                  <div className="flex justify-between border-b pb-1">
                    <span className="text-muted-foreground">Da:</span>
                    <span className="font-bold truncate max-w-[120px]">{getTerritoryName(gameData.pendingAttack.sourceTerritoryId)}</span>
                  </div>
                  <div className="flex justify-between border-b pb-1">
                    <span className="text-muted-foreground">Verso:</span>
                    <span className="font-bold truncate max-w-[120px]">{getTerritoryName(gameData.pendingAttack.targetTerritoryId)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <span className="text-muted-foreground">Dadi Attacco:</span>
                    <div className="flex gap-2">
                      {Array.from({ length: gameData.pendingAttack.attackerDiceCount ?? gameData.pendingAttack.attackerDice.length }).map((_, i) => (
                        <div
                          key={`hidden-${i}`}
                          className="w-8 h-8 rounded-md bg-red-600/80 border border-red-400/60 shadow flex items-center justify-center font-black text-white text-sm select-none"
                          title="Dado coperto finché non scegli la difesa"
                        >
                          ?
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                
                {isMeDefender ? (
                  <div className="mt-4 border-t-2 border-destructive/20 pt-4">
                    <p className="text-sm font-black mb-3 text-center text-destructive">Difenditi!</p>
                    <div className="flex gap-2">
                    {(() => {
                      const defTerritory = gameData.territories.find(t => t.id === gameData.pendingAttack?.targetTerritoryId);
                      const maxDefCap = gameData.settings?.maxDefenderDice === 2 ? 2 : 3;
                      const maxDefDice = Math.min(maxDefCap, defTerritory?.armies ?? 1);
                      return Array.from({ length: maxDefDice }, (_, i) => i + 1).map(dice => (
                        <button 
                          key={dice}
                          onClick={() => defendAttack(gameId, dice)}
                          className="flex-1 py-2 bg-destructive text-destructive-foreground rounded-md text-sm font-black shadow hover:bg-destructive/90 transition-transform active:scale-95"
                        >
                          {dice} {dice === 1 ? 'Dado' : 'Dadi'}
                        </button>
                      ));
                    })()}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 text-center">
                    <div className="inline-block w-6 h-6 border-4 border-destructive border-t-transparent rounded-full animate-spin mb-2"></div>
                    <p className="text-xs font-bold italic text-destructive">In attesa della difesa...</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FASE SPOSTAMENTO */}
          {phase === 'FORTIFY' && isMyTurn && (() => {
            const sourceArmies = gameData.territories.find((t: { id: string; ownerId: string | null; armies: number }) => t.id === selectedTerritoryId)?.armies ?? 0;
            const canMoveAll = sourceArmies > 1;
            return (
            <div className="space-y-3 flex-1 flex flex-col">
              <div className="text-xs text-muted-foreground text-center px-2">
                Sposta armate tra due tuoi territori confinanti. Devi lasciare almeno 1 armata.
              </div>
              <div className="text-[10px] text-amber-400/80 text-center font-bold">⚠ Lo spostamento termina il tuo turno</div>

              <div className="flex gap-2">
                <button 
                  disabled={!selectedTerritoryId || !targetTerritoryId}
                  onClick={() => selectedTerritoryId && targetTerritoryId && fortifyArmies(gameId, selectedTerritoryId, targetTerritoryId, 1)}
                  className="flex-1 py-3 bg-secondary text-secondary-foreground rounded-md text-sm font-bold shadow-sm disabled:opacity-50 hover:bg-secondary/90 transition-transform active:scale-95 flex justify-center items-center gap-1"
                >
                  <ArrowRight size={16} /> 1
                </button>
                <button 
                  disabled={!selectedTerritoryId || !targetTerritoryId || !canMoveAll}
                  onClick={() => selectedTerritoryId && targetTerritoryId && fortifyArmies(gameId, selectedTerritoryId, targetTerritoryId, sourceArmies - 1)}
                  className="flex-1 py-3 bg-secondary text-secondary-foreground rounded-md text-sm font-black uppercase tracking-widest shadow-sm disabled:opacity-50 hover:bg-secondary/90 transition-transform active:scale-95 flex justify-center items-center gap-1"
                >
                  <ArrowRight size={16} /> Tutte
                </button>
              </div>
              
              <div className="mt-auto pt-4">
                <button 
                  onClick={() => nextPhase(gameId)}
                  className="w-full py-2.5 bg-foreground text-background rounded-md text-sm font-black hover:bg-foreground/90 transition-colors uppercase tracking-wide flex justify-center items-center gap-2"
                >
                  <SkipForward size={16} /> Termina Turno
                </button>
              </div>
            </div>
          )})()}

          {/* ATTESA TURNO ALTRUI */}
          {!isMyTurn && phase !== 'SETUP' && phase !== 'DEFEND' && phase !== 'FINISHED' && (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
              <div className="w-12 h-12 border-4 border-muted border-t-primary rounded-full animate-spin mb-4"></div>
              <h3 className="font-bold text-lg text-primary mb-1">Turno Avversario</h3>
              <p className="text-sm text-muted-foreground">Osserva la mappa e pianifica la tua strategia.</p>
            </div>
          )}

      {/* GIOCO FINITO */}
      {phase === 'FINISHED' && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border-2 border-primary rounded-xl p-8 shadow-2xl text-center max-w-sm w-full">
            <h3 className="font-black text-3xl text-primary mb-4 uppercase tracking-widest">Partita Terminata!</h3>
            <p className="text-muted-foreground mb-6">Il dominatore del mondo è:</p>
            <div className="text-2xl font-bold bg-primary text-primary-foreground px-6 py-4 rounded-xl shadow-inner mb-6">
              {gameData.players.find(p => p.id === gameData.winnerId)?.name || 'Sconosciuto'}
            </div>
            <button 
              onClick={() => window.location.reload()} 
              className="w-full py-3 bg-secondary text-secondary-foreground font-bold rounded hover:bg-secondary/80 transition-colors"
            >
              Torna alla Lobby
            </button>
          </div>
        </div>
      )}

        </div>
      </div>
    </div>
  );
};
