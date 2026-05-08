import { useGameStore } from '../store/useGameStore';
import { Crown, Map as MapIcon } from 'lucide-react';

/**
 * Per-continent ownership readout. For each continent, shows the dominant owner
 * (only if they hold every territory in it) and how close the leading player is
 * to grabbing the bonus. Crucial for strategic awareness in a friends-only game.
 */
export const ContinentBar = () => {
  const gameData = useGameStore(s => s.gameData);
  if (!gameData || gameData.continents.length === 0) return null;

  const playersById = new Map(gameData.players.map(p => [p.id, p]));

  const rows = gameData.continents.map(c => {
    const territories = gameData.territories.filter(t => t.continentId === c.id);
    const total = territories.length;
    const counts = new Map<string, number>();
    for (const t of territories) {
      if (!t.ownerId) continue;
      counts.set(t.ownerId, (counts.get(t.ownerId) ?? 0) + 1);
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted[0];
    const fullyOwned = top && top[1] === total;
    return { c, total, top, fullyOwned };
  });

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
        <MapIcon size={12} /> Continenti
      </h3>
      <ul className="space-y-1.5">
        {rows.map(({ c, total, top, fullyOwned }) => {
          const owner = top ? playersById.get(top[0]) : null;
          const pct = top ? Math.round((top[1] / total) * 100) : 0;
          return (
            <li
              key={c.id}
              className={`relative px-2.5 py-2 rounded-lg border text-xs overflow-hidden ${
                fullyOwned ? 'border-amber-400/60 bg-amber-400/10' : 'border-border bg-muted/30'
              }`}
              title={`${c.name}: ${top ? `${top[1]}/${total}` : 'libero'} • bonus +${c.bonusArmies}`}
            >
              {top && (
                <div
                  className="absolute inset-y-0 left-0 opacity-15"
                  style={{ width: `${pct}%`, backgroundColor: owner?.color ?? '#666' }}
                />
              )}
              <div className="relative flex items-center gap-2">
                <span className="font-bold flex-1 truncate">{c.name}</span>
                {fullyOwned && <Crown size={12} className="text-amber-400 shrink-0" />}
                <span className="font-mono tabular-nums opacity-70">+{c.bonusArmies}</span>
              </div>
              <div className="relative flex items-center gap-1.5 mt-0.5 text-[10px]">
                {owner ? (
                  <>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: owner.color }} />
                    <span className="truncate">{owner.name}</span>
                    <span className="ml-auto font-mono tabular-nums opacity-60">{top![1]}/{total}</span>
                  </>
                ) : (
                  <span className="italic opacity-50">— nessuno —</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
