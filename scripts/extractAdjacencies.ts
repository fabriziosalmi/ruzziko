import * as fs from 'fs';
// @ts-ignore
import { parseStringPromise } from 'xml2js';
import { europeConfig, worldConfig } from './mapConfigs';
type MapConfig = any;

function parsePath(d: string) {
  const points: {x: number, y: number}[] = [];
  const numbers = d.match(/-?\d+(\.\d+)?/g);
  if (numbers) {
    for (let i = 0; i < numbers.length; i += 2) {
      points.push({
        x: parseFloat(numbers[i]),
        y: parseFloat(numbers[i+1])
      });
    }
  }
  return points;
}

function getDistance(p1: {x: number, y: number}, p2: {x: number, y: number}) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

function checkAdjacency(points1: {x: number, y: number}[], points2: {x: number, y: number}[], threshold = 2.0) {
  for (const p1 of points1) {
    for (const p2 of points2) {
      if (getDistance(p1, p2) <= threshold) {
        return true;
      }
    }
  }
  return false;
}

async function run(mapId: string) {
  let config: MapConfig = { exclude: [], aliases: {}, continents: [], seaRoutes: [] };
  if (mapId === 'europe') config = europeConfig;
  if (mapId === 'world') config = worldConfig;

  const svgPath = `../maps/${mapId}.svg`;
  if (!fs.existsSync(svgPath)) {
    throw new Error(`File non trovato: ${svgPath}`);
  }

  const xml = fs.readFileSync(svgPath, 'utf8');
  const result = await parseStringPromise(xml);
  
  let allPaths: any[] = [];
  const extractPaths = (node: any) => {
    if (node.path) allPaths = allPaths.concat(node.path);
    if (node.g) node.g.forEach((gNode: any) => extractPaths(gNode));
  };
  extractPaths(result.svg);

  const rawTerritories = allPaths.map(p => ({
    id: p.$.id,
    title: p.$.title,
    d: p.$.d,
    points: parsePath(p.$.d)
  })).filter(t => !config.exclude.includes(t.id));

  // Raggruppa i path usando gli aliases
  const groupedTerritories: Record<string, {id: string, title: string, d: string, points: {x:number, y:number}[]}> = {};
  
  for (const t of rawTerritories) {
    const finalId = config.aliases[t.id] || t.id;
    if (!groupedTerritories[finalId]) {
      groupedTerritories[finalId] = { id: finalId, title: t.title, d: t.d, points: [...t.points] };
    } else {
      // Append path and points
      groupedTerritories[finalId].d += ' ' + t.d;
      groupedTerritories[finalId].points.push(...t.points);
    }
  }

  const territories = Object.values(groupedTerritories);
  const adjacencies: Record<string, string[]> = {};
  
  for (let i = 0; i < territories.length; i++) {
    const t1 = territories[i];
    adjacencies[t1.id] = [];
    let closestNeighborId: string | null = null;
    let minDistance = Infinity;

    for (let j = 0; j < territories.length; j++) {
      if (i === j) continue;
      const t2 = territories[j];
      
      // Calculate distance between bounding boxes or roughly
      // We will check all points to find the minimum distance between the two territories
      let dist = Infinity;
      for (const p1 of t1.points) {
        for (const p2 of t2.points) {
          const d = getDistance(p1, p2);
          if (d < dist) dist = d;
        }
      }

      if (dist < minDistance) {
        minDistance = dist;
        closestNeighborId = t2.id;
      }

      if (dist <= 2.0) {
        adjacencies[t1.id].push(t2.id);
      }
    }

    // Fallback: If isolated, connect to the closest neighbor to ensure graph connectivity
    if (adjacencies[t1.id].length === 0 && closestNeighborId) {
      adjacencies[t1.id].push(closestNeighborId);
    }
  }

  // Connect disjoint components
  while (true) {
    const components: string[][] = [];
    const visited = new Set<string>();

    for (const t of territories) {
      if (!visited.has(t.id)) {
        const comp: string[] = [];
        const queue = [t.id];
        visited.add(t.id);
        while (queue.length > 0) {
          const curr = queue.shift()!;
          comp.push(curr);
          for (const n of adjacencies[curr]) {
            if (!visited.has(n)) {
              visited.add(n);
              queue.push(n);
            }
          }
        }
        components.push(comp);
      }
    }

    if (components.length <= 1) break;

    // Connect component 0 to the closest node in any other component
    const compA = components[0];
    let bestDist = Infinity;
    let bestPair: [string, string] | null = null;

    for (let i = 1; i < components.length; i++) {
      const compB = components[i];
      for (const idA of compA) {
        const tA = territories.find(t => t.id === idA)!;
        for (const idB of compB) {
          const tB = territories.find(t => t.id === idB)!;
          // compute distance
          for (const p1 of tA.points) {
            for (const p2 of tB.points) {
              const d = getDistance(p1, p2);
              if (d < bestDist) {
                bestDist = d;
                bestPair = [idA, idB];
              }
            }
          }
        }
      }
    }

    if (bestPair) {
      adjacencies[bestPair[0]].push(bestPair[1]);
      adjacencies[bestPair[1]].push(bestPair[0]);
    } else {
      break; // should not happen
    }
  }

  // Aggiungi le seaRoutes del config
  for (const route of config.seaRoutes) {
    if (adjacencies[route[0]] && adjacencies[route[1]]) {
      if (!adjacencies[route[0]].includes(route[1])) adjacencies[route[0]].push(route[1]);
      if (!adjacencies[route[1]].includes(route[0])) adjacencies[route[1]].push(route[0]);
    }
  }

  const mapConfigOut = {
    id: mapId,
    name: mapId.toUpperCase(),
    viewBox: result.svg.$?.viewBox || "0 0 1000 1000",
    continents: config.continents.length > 0 ? config.continents : [
      {
        id: "ALL",
        name: "Tutto",
        bonus: 5,
        territories: territories.map(t => t.id)
      }
    ],
    territories: {} as any,
    seaRoutes: config.seaRoutes
  };

  territories.forEach(t => {
    mapConfigOut.territories[t.id] = {
      name: t.title,
      d: t.d, // Salviamo il path raggruppato
      neighbors: adjacencies[t.id]
    };
  });

  fs.writeFileSync(`../maps/${mapId}.json`, JSON.stringify(mapConfigOut, null, 2));
  console.log(`Creato maps/${mapId}.json con ${territories.length} territori raggruppati.`);
}

const mapId = process.argv[2] || 'europe';
run(mapId).catch(console.error);