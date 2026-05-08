import { MapData } from './MapFactory';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export const validateMap = (map: MapData): ValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const territoryById = new Map(map.territories.map(t => [t.id, t]));
  const continentIds = new Set(map.continents.map(c => c.id));

  if (map.territories.length === 0) errors.push('No territories');
  if (map.continents.length === 0) errors.push('No continents');

  for (const t of map.territories) {
    if (!continentIds.has(t.continentId)) {
      errors.push(`Territory ${t.id} references unknown continent ${t.continentId}`);
    }
    const seen = new Set<string>();
    for (const c of t.connections) {
      if (c === t.id) errors.push(`Territory ${t.id} references itself`);
      if (seen.has(c)) errors.push(`Territory ${t.id} has duplicate connection ${c}`);
      seen.add(c);
      if (!territoryById.has(c)) {
        errors.push(`Territory ${t.id} references unknown neighbor ${c}`);
      }
    }
  }

  for (const t of map.territories) {
    for (const c of t.connections) {
      const n = territoryById.get(c);
      if (n && !n.connections.includes(t.id)) {
        errors.push(`Asymmetric edge: ${t.id} -> ${c} but not back`);
      }
    }
  }

  // Connectivity (BFS)
  if (map.territories.length > 0) {
    const visited = new Set<string>();
    const queue = [map.territories[0]!.id];
    visited.add(queue[0]!);
    while (queue.length) {
      const id = queue.shift()!;
      const t = territoryById.get(id);
      if (!t) continue;
      for (const c of t.connections) {
        if (!visited.has(c)) {
          visited.add(c);
          queue.push(c);
        }
      }
    }
    if (visited.size !== map.territories.length) {
      const unreached = map.territories.filter(t => !visited.has(t.id)).map(t => t.id);
      errors.push(`Map graph not connected; unreachable: ${unreached.join(',')}`);
    }
  }

  // Continent territory list consistency (warning only — territories carry continentId already)
  for (const c of map.continents) {
    for (const tid of c.territoryIds) {
      const t = territoryById.get(tid);
      if (!t) {
        warnings.push(`Continent ${c.id} lists unknown territory ${tid}`);
      } else if (t.continentId !== c.id) {
        warnings.push(`Continent ${c.id} lists territory ${tid} which belongs to ${t.continentId}`);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
};
