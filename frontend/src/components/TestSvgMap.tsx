/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { TerritoryDTO as Territory } from '../../../shared/types';
import { useGameStore } from '../store/useGameStore';

interface SvgMapProps {
  territories: Territory[];
  onTerritoryClick: (territoryId: string) => void;
  selectedTerritoryId: string | null;
}

// Mappa Complessa: 9 poligoni
export const TestSvgMap = ({ territories, onTerritoryClick, selectedTerritoryId }: SvgMapProps) => {
  
  const targetTerritoryId = useGameStore(s => s.targetTerritoryId);
  const getTerritory = (id: string) => territories.find(t => t.id === id);
  const getOwnerColor = (ownerId: string | null) => {
    if (!ownerId) return '#e5e7eb';
    const player = useGameStore.getState().gameData?.players.find((p: any) => p.id === ownerId);
    
    // Per garantire che SVG non veda il fill vuoto e ignori il colore
    if (player && player.color) {
      return player.color;
    }
    
    // Fallback debug color (Pink) se il player non ha colore valido o id mismatch
    return '#ff00ff';
  };

  const getArmies = (id: string) => getTerritory(id)?.armies || 0;

  const getStyle = (id: string) => {
    const ownerId = getTerritory(id)?.ownerId || null;
    const isSource = selectedTerritoryId === id;
    const isTarget = targetTerritoryId === id;
    
    let strokeColor = '#1f2937';
    if (isSource) strokeColor = '#fbbf24'; // Giallo per sorgente
    if (isTarget) strokeColor = '#ef4444'; // Rosso/Arancio per target
    
    return {
      fill: getOwnerColor(ownerId),
      stroke: strokeColor,
      strokeWidth: (isSource || isTarget) ? 4 : 2,
      cursor: 'pointer',
      transition: 'fill 0.2s, stroke-width 0.2s'
    };
  };

  // Helper per disegnare un territorio con centro per etichette
  const drawPoly = (id: string, name: string, points: string, cx: number, cy: number) => (
    <g onClick={() => onTerritoryClick(id)}>
      <polygon points={points} style={getStyle(id)} className="hover:opacity-80" />
      <text x={cx} y={cy - 15} textAnchor="middle" fill="#fff" className="font-bold pointer-events-none drop-shadow-md text-sm">{name}</text>
      <circle cx={cx} cy={cy + 10} r="14" fill="#fff" className="pointer-events-none" />
      <text x={cx} y={cy + 15} textAnchor="middle" fill="#000" className="font-bold text-sm pointer-events-none">{getArmies(id)}</text>
    </g>
  );

  return (
    <div className="w-full max-w-4xl mx-auto border-2 border-border rounded-lg bg-blue-50 overflow-hidden relative shadow-lg">
      <svg viewBox="0 0 1000 700" className="w-full h-auto">
        
        {/* NORD */}
        {drawPoly('n1', 'Nord 1', '100,100 300,100 350,250 150,250', 225, 175)}
        {drawPoly('n2', 'Nord 2', '300,100 550,100 500,250 350,250', 425, 175)}
        {drawPoly('n3', 'Nord 3', '150,250 500,250 450,400 200,400', 325, 325)}

        {/* SUD */}
        {drawPoly('s1', 'Sud 1', '100,450 350,450 300,600 150,600', 225, 525)}
        {drawPoly('s2', 'Sud 2', '350,450 550,450 500,600 300,600', 425, 525)}
        {drawPoly('s3', 'Sud 3', '150,600 500,600 400,680 250,680', 325, 640)}

        {/* EST */}
        {drawPoly('e1', 'Est 1', '600,150 850,150 900,300 650,300', 750, 225)}
        {drawPoly('e2', 'Est 2', '650,300 900,300 850,450 600,450', 750, 375)}
        {drawPoly('e3', 'Est 3', '600,450 850,450 800,600 550,600', 700, 525)}

        {/* Connessioni Visive (Dashed Lines) */}
        <g stroke="#1f2937" strokeWidth="2" strokeDasharray="4,4" className="pointer-events-none opacity-50">
          {/* N <-> N */}
          <line x1="225" y1="175" x2="425" y2="175" />
          <line x1="225" y1="175" x2="325" y2="325" />
          <line x1="425" y1="175" x2="325" y2="325" />
          {/* S <-> S */}
          <line x1="225" y1="525" x2="425" y2="525" />
          <line x1="225" y1="525" x2="325" y2="640" />
          <line x1="425" y1="525" x2="325" y2="640" />
          {/* E <-> E */}
          <line x1="750" y1="225" x2="750" y2="375" />
          <line x1="750" y1="375" x2="700" y2="525" />
          
          {/* Inter-Continenti */}
          {/* N1 -> S1 */}
          <line x1="225" y1="175" x2="225" y2="525" />
          {/* N3 -> S2 */}
          <line x1="325" y1="325" x2="425" y2="525" />
          {/* N2 -> E1 */}
          <line x1="425" y1="175" x2="750" y2="225" />
          {/* N3 -> E2 */}
          <line x1="325" y1="325" x2="750" y2="375" />
          {/* S2 -> E3 */}
          <line x1="425" y1="525" x2="700" y2="525" />
        </g>

      </svg>
    </div>
  );
};
