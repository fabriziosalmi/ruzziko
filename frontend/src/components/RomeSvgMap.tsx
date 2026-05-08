/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { TerritoryDTO as Territory } from '../../../shared/types';
import { useGameStore } from '../store/useGameStore';
import { ROME_SHAPES, ROME_VIEWBOX } from '../lib/romeGeometry';

interface SvgMapProps {
  territories: Territory[];
  onTerritoryClick: (territoryId: string) => void;
  selectedTerritoryId: string | null;
}

export const RomeSvgMap = ({ territories, onTerritoryClick, selectedTerritoryId }: SvgMapProps) => {
  // Subscribe to the bits we read so the map re-renders when target/owner color changes.
  const targetTerritoryId = useGameStore(s => s.targetTerritoryId);
  const players = useGameStore(s => s.gameData?.players) ?? [];
  const territoriesById = new Map(territories.map(t => [t.id, t]));

  const getOwnerColor = (ownerId: string | null) => {
    if (!ownerId) return '#e5e7eb';
    const p = players.find(pp => pp.id === ownerId);
    return p && p.color ? p.color : '#ff00ff';
  };

  const viewBox = `${ROME_VIEWBOX.x} ${ROME_VIEWBOX.y} ${ROME_VIEWBOX.w} ${ROME_VIEWBOX.h}`;
  // Larger label radius for higher zoom levels at the centre of Rome
  const labelR = Math.max(ROME_VIEWBOX.w, ROME_VIEWBOX.h) * 0.012;

  return (
    <div className="w-full max-w-5xl mx-auto rounded-3xl bg-black/20 backdrop-blur-sm border border-white/10 p-6 relative shadow-[0_0_50px_rgba(0,0,0,0.5)]">
      <svg viewBox={viewBox} className="w-full h-auto" style={{ filter: 'drop-shadow(0px 20px 20px rgba(0,0,0,0.6))' }}>
        <g>
          {ROME_SHAPES.map(shape => {
            const t = territoriesById.get(shape.id);
            const ownerId = t?.ownerId ?? null;
            const isSource = selectedTerritoryId === shape.id;
            const isTarget = targetTerritoryId === shape.id;
            const isConnected = selectedTerritoryId && territoriesById.get(selectedTerritoryId)?.connections.includes(shape.id);
            const isEnemy = isConnected && ownerId !== territoriesById.get(selectedTerritoryId)?.ownerId;
            
            // Add inset inner shadow and better stroke
            const stroke = isSource ? '#fbbf24' : isTarget ? '#ef4444' : '#1f2937';
            const strokeW = (isSource || isTarget) ? labelR * 0.5 : labelR * 0.15;
            
            return (
              <g key={shape.id} onClick={() => onTerritoryClick(shape.id)} style={{ cursor: 'pointer' }} className="group">
                <path
                  d={shape.d}
                  fill={getOwnerColor(ownerId)}
                  stroke={stroke}
                  strokeWidth={strokeW}
                  className={`transition-all duration-300 ${isConnected ? 'brightness-110 drop-shadow-lg' : 'hover:brightness-110'}`}
                />
                <title>{shape.id} — {shape.name}{ownerId ? ` (${ownerId})` : ''}</title>
                <circle
                  cx={shape.cx}
                  cy={shape.cy}
                  r={labelR}
                  fill="#ffffff"
                  stroke={getOwnerColor(ownerId)}
                  strokeWidth={labelR * 0.25}
                  className="pointer-events-none drop-shadow-xl"
                />
                <text
                  x={shape.cx}
                  y={shape.cy + labelR * 0.35}
                  textAnchor="middle"
                  fill="#111827"
                  className="font-black pointer-events-none drop-shadow-sm"
                  style={{ fontSize: labelR * 1.3 }}
                >
                  {t?.armies ?? 0}
                </text>
              </g>
            );
          })}
          
          {/* Connection Lines Overlay */}
          {selectedTerritoryId && (
            <g className="pointer-events-none">
              {territoriesById.get(selectedTerritoryId)?.connections.map(connId => {
                const sourceShape = ROME_SHAPES.find(s => s.id === selectedTerritoryId);
                const targetShape = ROME_SHAPES.find(s => s.id === connId);
                if (!sourceShape || !targetShape) return null;
                
                const isTarget = targetTerritoryId === connId;
                const isEnemy = territoriesById.get(connId)?.ownerId !== territoriesById.get(selectedTerritoryId)?.ownerId;
                
                return (
                  <line
                    key={`conn-${connId}`}
                    x1={sourceShape.cx}
                    y1={sourceShape.cy}
                    x2={targetShape.cx}
                    y2={targetShape.cy}
                    stroke={isTarget ? '#ef4444' : isEnemy ? '#f87171' : '#60a5fa'}
                    strokeWidth={isTarget ? labelR * 0.8 : labelR * 0.4}
                    strokeDasharray={isTarget ? 'none' : `${labelR * 1.5},${labelR * 1.5}`}
                    opacity={isTarget ? 1 : 0.85}
                    className={isTarget ? "animate-pulse drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]" : "animate-dash-flow drop-shadow-[0_0_6px_rgba(255,255,255,0.4)]"}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
