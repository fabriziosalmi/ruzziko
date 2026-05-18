import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { Swords } from 'lucide-react';
import { audioManager } from '../lib/audio';

const Die = ({ value, color, isLost }: { value: number, color: string, isLost: boolean }) => {
  return (
    <div 
      className={`relative w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black transition-all animate-dice-shake
        ${isLost ? 'opacity-40 grayscale scale-75 rotate-6' : 'scale-100'}`}
      style={{ 
        background: `linear-gradient(135deg, ${color} 0%, ${color} 60%, #00000040 100%)`,
        boxShadow: isLost ? 'inset 0 4px 10px rgba(0,0,0,0.5)' : `0 10px 25px -5px ${color}80, inset 0 2px 4px rgba(255,255,255,0.3)`,
        border: '1px solid rgba(255,255,255,0.2)',
        color: '#ffffff',
        textShadow: '0 2px 4px rgba(0,0,0,0.6)'
      }}
    >
      {value}
      {isLost && (
        <div className="absolute inset-0 flex items-center justify-center mix-blend-overlay">
          <div className="w-full h-1.5 bg-red-950 rotate-45 absolute rounded-full shadow-sm" />
          <div className="w-full h-1.5 bg-red-950 -rotate-45 absolute rounded-full shadow-sm" />
        </div>
      )}
    </div>
  );
};

export const DiceArena = () => {
  const combatResult = useGameStore(s => s.combatResult);
  const players = useGameStore(s => s.gameData?.players) ?? [];

  useEffect(() => {
    if (combatResult) {
      audioManager.playDiceRoll();
      if (combatResult.conquered) {
        setTimeout(() => audioManager.playConquest(), 400);
      }
    }
  }, [combatResult]);

  if (!combatResult) return null;

  const attacker = players.find(p => p.id === combatResult.attackerId);
  const defender = players.find(p => p.id === combatResult.defenderId);

  const attColor = attacker?.color ?? '#ef4444';
  const defColor = defender?.color ?? '#3b82f6';

  // Compare sorted dice to determine which specific dice were lost
  const comparisons = Math.min(combatResult.attackerRolls.length, combatResult.defenderRolls.length);
  
  const attLostFlags = combatResult.attackerRolls.map((roll, i) => {
    if (i >= comparisons) return false;
    return roll <= combatResult.defenderRolls[i];
  });
  
  const defLostFlags = combatResult.defenderRolls.map((roll, i) => {
    if (i >= comparisons) return false;
    return roll < combatResult.attackerRolls[i];
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm cursor-pointer" onClick={() => useGameStore.getState().clearCombatResult()}>
      <div className="bg-card border-border border shadow-2xl rounded-2xl p-8 max-w-lg w-full transform transition-all animate-in fade-in zoom-in duration-300">
        
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black uppercase tracking-widest text-primary flex items-center justify-center gap-3">
            <Swords size={28} className="text-amber-500 animate-pulse" />
            Scontro
            <Swords size={28} className="text-amber-500 animate-pulse" />
          </h2>
          {combatResult.conquered && (
            <p className="text-emerald-400 font-bold mt-2 animate-bounce uppercase tracking-widest text-sm">
              Territorio Conquistato!
            </p>
          )}
        </div>

        <div className="flex justify-between items-center gap-8">
          {/* Attacker Side */}
          <div className="flex-1 flex flex-col items-center gap-4">
            <div className="text-sm font-bold uppercase tracking-widest text-muted-foreground truncate max-w-[120px]">
              {attacker?.name ?? 'Attaccante'}
            </div>
            <div className="flex gap-2">
              {combatResult.attackerRolls.map((val, i) => (
                <Die key={`att-${i}`} value={val} color={attColor} isLost={attLostFlags[i]} />
              ))}
            </div>
            <div className="text-xs font-bold text-red-400">
              Persi: {combatResult.attackerLosses}
            </div>
          </div>

          <div className="text-2xl font-black text-muted-foreground/50 italic">VS</div>

          {/* Defender Side */}
          <div className="flex-1 flex flex-col items-center gap-4">
            <div className="text-sm font-bold uppercase tracking-widest text-muted-foreground truncate max-w-[120px]">
              {defender?.name ?? 'Difensore'}
            </div>
            <div className="flex gap-2">
              {combatResult.defenderRolls.map((val, i) => (
                <Die key={`def-${i}`} value={val} color={defColor} isLost={defLostFlags[i]} />
              ))}
            </div>
            <div className="text-xs font-bold text-red-400">
              Persi: {combatResult.defenderLosses}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
