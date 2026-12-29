import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { Swords } from 'lucide-react';
import { audioManager } from '../lib/audio';

const Die = ({ value, color, isLost, dim = false }: { value: number; color: string; isLost: boolean; dim?: boolean }) => {
  return (
    <div
      className={`relative w-12 h-12 rounded-xl flex items-center justify-center text-xl font-black tabular-nums transition-transform duration-150 ${
        isLost ? 'opacity-40 grayscale scale-90' : dim ? 'opacity-60' : 'scale-100'
      }`}
      style={{
        background: `linear-gradient(135deg, ${color} 0%, ${color} 65%, #00000040 100%)`,
        boxShadow: isLost
          ? 'inset 0 3px 8px rgba(0,0,0,0.45)'
          : `0 6px 16px -4px ${color}80, inset 0 1px 3px rgba(255,255,255,0.25)`,
        border: '1px solid rgba(255,255,255,0.18)',
        color: '#ffffff',
        textShadow: '0 1px 3px rgba(0,0,0,0.6)',
      }}
    >
      {value}
      {isLost && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-8 h-0.5 bg-red-950/80 rotate-45 absolute rounded-full" />
          <div className="w-8 h-0.5 bg-red-950/80 -rotate-45 absolute rounded-full" />
        </div>
      )}
    </div>
  );
};

export const DiceArena = () => {
  const combatResult = useGameStore(s => s.combatResult);
  const clearCombatResult = useGameStore(s => s.clearCombatResult);
  const players = useGameStore(s => s.gameData?.players) ?? [];

  useEffect(() => {
    if (!combatResult) return;
    audioManager.playDiceRoll();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (combatResult.conquered) {
      timer = setTimeout(() => audioManager.playConquest(), 350);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearCombatResult();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [combatResult, clearCombatResult]);

  if (!combatResult) return null;

  const attacker = players.find(p => p.id === combatResult.attackerId);
  const defender = players.find(p => p.id === combatResult.defenderId);

  const attColor = attacker?.color ?? '#b55845';
  const defColor = defender?.color ?? '#2f7f86';

  const maxRows = Math.max(combatResult.attackerRolls.length, combatResult.defenderRolls.length);
  const rows = Array.from({ length: maxRows }, (_, i) => {
    const a = combatResult.attackerRolls[i];
    const d = combatResult.defenderRolls[i];
    const compared = a !== undefined && d !== undefined;
    const attWins = compared && a > d;
    const defWins = compared && d >= a;
    return { i, a, d, compared, attWins, defWins };
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm cursor-pointer p-4"
      onClick={clearCombatResult}
      role="dialog"
      aria-label="Risultato scontro"
    >
      <div
        className="bg-[#0c1626] border border-white/10 shadow-2xl rounded-2xl p-6 max-w-sm w-full space-y-5"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-center space-y-1">
          <h2 className="text-lg font-black uppercase tracking-widest text-foreground flex items-center justify-center gap-2">
            <Swords size={18} className="text-amber-400" />
            Scontro
          </h2>
          {combatResult.conquered && (
            <p className="text-emerald-400 font-bold uppercase tracking-widest text-xs">
              Territorio Conquistato!
            </p>
          )}
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <div className="truncate">{attacker?.name ?? 'Attaccante'}</div>
          <div className="w-6" />
          <div className="truncate">{defender?.name ?? 'Difensore'}</div>
        </div>

        {/* Paired duel rows */}
        <div className="space-y-2.5">
          {rows.map(({ i, a, d, compared, attWins, defWins }) => (
            <div key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 justify-items-center">
              <div>
                {a !== undefined ? (
                  <Die value={a} color={attColor} isLost={defWins} dim={!compared} />
                ) : (
                  <div className="w-12 h-12" />
                )}
              </div>
              <div
                className={`w-6 text-center font-mono font-black text-base ${
                  !compared ? 'text-muted-foreground/30' : attWins ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {compared ? (attWins ? '>' : '≤') : '·'}
              </div>
              <div>
                {d !== undefined ? (
                  <Die value={d} color={defColor} isLost={attWins} dim={!compared} />
                ) : (
                  <div className="w-12 h-12" />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Loss totals */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pt-3 border-t border-white/10 text-center text-xs font-bold tabular-nums">
          <div className={combatResult.attackerLosses > 0 ? 'text-red-400' : 'text-muted-foreground'}>
            Persi: {combatResult.attackerLosses}
          </div>
          <div className="text-[10px] text-muted-foreground/60 uppercase">Esc</div>
          <div className={combatResult.defenderLosses > 0 ? 'text-red-400' : 'text-muted-foreground'}>
            Persi: {combatResult.defenderLosses}
          </div>
        </div>
      </div>
    </div>
  );
};
