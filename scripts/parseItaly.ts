import * as fs from 'fs';
// @ts-ignore
import { parseStringPromise } from 'xml2js';

async function parseMap() {
  const xml = fs.readFileSync('../maps/italy.svg', 'utf8');
  const result = await parseStringPromise(xml);
  
  const paths = result.svg.g[0].path;
  
  const regions = paths.map((p: any) => {
    // Rough centroid calculation
    const numbers = p.$.d.match(/-?\d+(\.\d+)?/g);
    let sumX = 0, sumY = 0, count = 0;
    if (numbers) {
      for (let i = 0; i < numbers.length; i += 2) {
        sumX += parseFloat(numbers[i]);
        sumY += parseFloat(numbers[i+1]);
        count++;
      }
    }
    const cx = count > 0 ? sumX / count : 0;
    const cy = count > 0 ? sumY / count : 0;

    return {
      id: p.$.id,
      title: p.$.title,
      d: p.$.d,
      cx: Math.round(cx),
      cy: Math.round(cy)
    };
  });

  console.log(`Trovati ${regions.length} territori.`);

  // Mappa delle adiacenze e rotte navali
  const adjacencyAdapter: Record<string, string[]> = {
    'IT-21': ['IT-23', 'IT-25', 'IT-42', 'IT-45'], // Piemonte
    'IT-23': ['IT-21'], // Valle d'Aosta
    'IT-25': ['IT-21', 'IT-32', 'IT-34', 'IT-45'], // Lombardia
    'IT-32': ['IT-25', 'IT-34'], // Trentino
    'IT-34': ['IT-25', 'IT-32', 'IT-45', 'IT-36'], // Veneto
    'IT-36': ['IT-34'], // Friuli
    'IT-42': ['IT-21', 'IT-45', 'IT-52', 'FR-H'], // Liguria (+ Corsica via mare)
    'IT-45': ['IT-21', 'IT-25', 'IT-34', 'IT-42', 'IT-52', 'IT-57', 'SM'], // Emilia-Romagna
    'IT-52': ['IT-42', 'IT-45', 'IT-57', 'IT-55', 'IT-62', 'FR-H'], // Toscana (+ Corsica via mare)
    'IT-55': ['IT-52', 'IT-57', 'IT-62'], // Umbria
    'IT-57': ['IT-45', 'IT-52', 'IT-55', 'IT-62', 'IT-65', 'SM'], // Marche
    'IT-62': ['IT-52', 'IT-55', 'IT-57', 'IT-65', 'IT-67', 'IT-72', 'VA', 'IT-88'], // Lazio (+ Sardegna via mare)
    'IT-65': ['IT-57', 'IT-62', 'IT-67'], // Abruzzo
    'IT-67': ['IT-65', 'IT-62', 'IT-72', 'IT-75'], // Molise
    'IT-72': ['IT-62', 'IT-67', 'IT-75', 'IT-77'], // Campania
    'IT-75': ['IT-67', 'IT-72', 'IT-77'], // Puglia
    'IT-77': ['IT-72', 'IT-75', 'IT-78'], // Basilicata
    'IT-78': ['IT-77', 'IT-82'], // Calabria (+ Sicilia via mare)
    'IT-82': ['IT-78', 'MT', 'IT-88'], // Sicilia (+ Calabria, Malta, Sardegna via mare)
    'IT-88': ['FR-H', 'IT-62', 'IT-82'], // Sardegna (+ Corsica, Lazio, Sicilia via mare)
    'FR-H': ['IT-88', 'IT-42', 'IT-52'], // Corse (+ Sardegna, Liguria, Toscana via mare)
    'MT': ['IT-82'], // Malta (+ Sicilia via mare)
    'SM': ['IT-45', 'IT-57'], // San Marino
    'VA': ['IT-62'], // Vaticano
  };

  // Ensure bidirectionality
  for (const [id, neighbors] of Object.entries(adjacencyAdapter)) {
    for (const n of neighbors) {
      if (!adjacencyAdapter[n]) adjacencyAdapter[n] = [];
      if (!adjacencyAdapter[n].includes(id)) {
        adjacencyAdapter[n].push(id);
      }
    }
  }

  // Rotte navali visive per il frontend
  const seaRoutes = [
    ['IT-88', 'FR-H'],
    ['IT-88', 'IT-62'],
    ['IT-88', 'IT-82'],
    ['IT-82', 'IT-78'],
    ['IT-82', 'MT'],
    ['FR-H', 'IT-42'],
    ['FR-H', 'IT-52'],
  ];

  // Generate ItalyMapData.ts
  let backendCode = `import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

export const getItalyMap = (): MapData => {
  return {
    id: 'italy',
    name: 'Italia',
    continents: [
      new Continent('IT', 'Italia', 5, [
${regions.map((r: any) => `        '${r.id}'`).join(',\n')}
      ])
    ],
    territories: [
${regions.map((r: any) => `      new Territory('${r.id}', '${r.title.replace(/'/g, "\\'")}', 'IT', ${JSON.stringify(adjacencyAdapter[r.id] || [])})`).join(',\n')}
    ]
  };
};
`;

  fs.writeFileSync('../backend/src/game/ItalyMapData.ts', backendCode);

  // Generate ItalySvgMap.tsx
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
${seaRoutes.map(r => `  ['${r[0]}', '${r[1]}']`).join(',\n')}
];

export const ItalySvgMap = ({ territories, onTerritoryClick, selectedTerritoryId }: SvgMapProps) => {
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
      <svg viewBox="240 -10 480 560" className="w-full max-h-[80vh] h-auto">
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

  fs.writeFileSync('../frontend/src/components/ItalySvgMap.tsx', frontendCode);
  console.log("Generato ItalyMapData.ts e ItalySvgMap.tsx");
}

parseMap().catch(console.error);
