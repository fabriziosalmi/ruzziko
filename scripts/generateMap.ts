import * as fs from 'fs';
// @ts-ignore
import { parseStringPromise } from 'xml2js';

async function generateMap(mapId: string) {
  const jsonPath = `../maps/${mapId}.json`;
  const svgPath = `../maps/${mapId}.svg`;

  if (!fs.existsSync(jsonPath) || !fs.existsSync(svgPath)) {
    throw new Error(`File non trovati per la mappa: ${mapId}`);
  }

  const mapConfig = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  const regions = Object.keys(mapConfig.territories).map((id: string) => {
    const d = mapConfig.territories[id].d;
    if (!d) {
      // Fallback for maps without grouped "d" in JSON (like italy)
      return null;
    }
    const title = mapConfig.territories[id].name;

    // Rough centroid calculation
    const numbers = d.match(/-?\d+(\.\d+)?/g);
    let sumX = 0, sumY = 0, count = 0;
    if (numbers) {
      for (let i = 0; i < numbers.length; i += 2) {
        sumX += parseFloat(numbers[i]);
        sumY += parseFloat(numbers[i+1]);
        count++;
      }
    }
    let cx = count > 0 ? sumX / count : 0;
    let cy = count > 0 ? sumY / count : 0;

    // Manual overrides
    if (mapConfig.territories[id].cx !== undefined) cx = mapConfig.territories[id].cx;
    if (mapConfig.territories[id].cy !== undefined) cy = mapConfig.territories[id].cy;

    return {
      id,
      title,
      d,
      cx: Math.round(cx),
      cy: Math.round(cy)
    };
  }).filter(r => r !== null);

  console.log(`[${mapId}] Trovati e mappati ${regions.length} territori su ${Object.keys(mapConfig.territories).length} configurati.`);

  const className = mapId.charAt(0).toUpperCase() + mapId.slice(1); // italy -> Italy

  // Generate Backend Data
  let backendCode = `import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

export const get${className}Map = (): MapData => {
  return {
    id: '${mapId}',
    name: '${mapConfig.name.replace(/'/g, "\\'")}',
    continents: [
${mapConfig.continents.map((c: any) => `      new Continent('${c.id}', '${c.name.replace(/'/g, "\\'")}', ${c.bonus}, ${JSON.stringify(c.territories)})`).join(',\n')}
    ],
    territories: [
${regions.map((r: any) => `      new Territory('${r.id}', '${r.title.replace(/'/g, "\\'")}', '${mapConfig.continents.find((c: any) => c.territories.includes(r.id))?.id || ''}', ${JSON.stringify(mapConfig.territories[r.id].neighbors)})`).join(',\n')}
    ]
  };
};
`;

  fs.writeFileSync(`../backend/src/game/${className}MapData.ts`, backendCode);

  // Generate Frontend SVG Component
  let frontendCode = `import React from 'react';
import { Territory } from '../../../backend/src/game/Map';
import { useGameStore } from '../store/useGameStore';

interface SvgMapProps {
  territories: Territory[];
  onTerritoryClick: (territoryId: string) => void;
  selectedTerritoryId: string | null;
}

const regions = [
${regions.map((r: any) => `  { id: '${r.id}', title: '${r.title.replace(/'/g, "\\'")}', d: '${r.d}', cx: ${r.cx}, cy: ${r.cy} }`).join(',\n')}
];

const seaRoutes = [
${mapConfig.seaRoutes ? mapConfig.seaRoutes.map((r: any) => `  ['${r[0]}', '${r[1]}']`).join(',\n') : ''}
];

export const ${className}SvgMap = ({ territories, onTerritoryClick, selectedTerritoryId }: SvgMapProps) => {
  const getTerritory = (id: string) => territories.find(t => t.id === id);
  
  const getOwnerColor = (ownerId: string | null) => {
    if (!ownerId) return '#e5e7eb';
    const player = useGameStore.getState().gameData?.players.find((p: any) => p.id === ownerId);
    return player && player.color ? player.color : '#ff00ff';
  };

  const getArmies = (id: string) => getTerritory(id)?.armies || 0;

  const getStyle = (id: string) => {
    const ownerId = getTerritory(id)?.ownerId || null;
    const isSource = selectedTerritoryId === id;
    const isTarget = useGameStore.getState().targetTerritoryId === id;
    
    let strokeColor = '#1f2937';
    if (isSource) strokeColor = '#fbbf24';
    if (isTarget) strokeColor = '#ef4444';
    
    return {
      fill: getOwnerColor(ownerId),
      stroke: strokeColor,
      strokeWidth: (isSource || isTarget) ? 3 : 0.5,
      cursor: 'pointer',
      transition: 'fill 0.2s, stroke-width 0.2s'
    };
  };

  const renderSeaRoutes = () => {
    return seaRoutes.map((route, i) => {
      const r1 = regions.find(r => r.id === route[0]);
      const r2 = regions.find(r => r.id === route[1]);
      if (!r1 || !r2) return null;
      return (
        <line 
          key={i} 
          x1={r1.cx} y1={r1.cy} 
          x2={r2.cx} y2={r2.cy} 
          stroke="#fff" 
          strokeWidth="1.5" 
          strokeDasharray="4,4" 
          className="opacity-40 pointer-events-none" 
        />
      );
    });
  };

  return (
    <div className="w-full h-full flex items-center justify-center rounded-2xl overflow-hidden relative p-4 drop-shadow-2xl">
      <svg viewBox="${mapConfig.viewBox || "0 0 1000 1000"}" className="w-full max-h-[80vh] h-auto">
        {/* Rotte navali (dietro ai territori) */}
        <g id="sea-routes">
          {renderSeaRoutes()}
        </g>
        
        <g id="polygons">
          {regions.map((region) => (
            <g key={region.id} onClick={() => onTerritoryClick(region.id)}>
              <path
                id={region.id}
                d={region.d}
                style={getStyle(region.id)}
                className="hover:opacity-80 drop-shadow-sm"
              />
              <title>{region.title}</title>
              {/* Badge Armate */}
              <circle cx={region.cx} cy={region.cy} r="12" fill="#ffffff" stroke={getOwnerColor(getTerritory(region.id)?.ownerId)} strokeWidth="3" className="pointer-events-none drop-shadow-md transition-colors duration-300" />
              <text x={region.cx} y={region.cy + 4.5} textAnchor="middle" fill="#111827" className="font-black text-[12px] pointer-events-none">
                {getArmies(region.id)}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
};
`;

  fs.writeFileSync(`../frontend/src/components/${className}SvgMap.tsx`, frontendCode);
  console.log(`Generato ${className}MapData.ts e ${className}SvgMap.tsx`);
}

const mapId = process.argv[2] || 'italy';
generateMap(mapId).catch(console.error);
