import { Game } from './Game';
import { MapData } from './MapFactory';

export interface Objective {
  id: string;
  description: string;
  type: 'TERRITORIES' | 'CONTINENTS' | 'ELIMINATE_COLOR';
  targetCount?: number;
  targetContinents?: string[]; // continent IDs
  targetColor?: string;
}

/**
 * Canonical 6-card objective decks per map. Uses continent IDs from each
 * map's `getXxxMap()`. Maps with a single continent (italy, world) fall back
 * to the dynamic pool builder below — there's no point in canonical
 * continent-objectives when the whole map IS one continent.
 *
 * Eliminate-color objectives are added on top of these per-game (one per
 * non-self color) by `buildObjectivePool`, so don't list them here.
 */
const CANONICAL_OBJECTIVES_BY_MAP: Partial<Record<string, Omit<Objective, 'id'>[]>> = {
  europe: [
    { type: 'TERRITORIES', targetCount: 24, description: 'Conquista 24 territori in qualunque parte d\'Europa' },
    { type: 'CONTINENTS', targetContinents: ['EU_WEST', 'EU_NORTH'],   description: 'Conquista interamente Europa Occidentale e Settentrionale' },
    { type: 'CONTINENTS', targetContinents: ['EU_SOUTH', 'EU_EAST'],   description: 'Conquista interamente Europa Meridionale e Orientale' },
    { type: 'CONTINENTS', targetContinents: ['EU_CENTRAL', 'EU_NORTH'],description: 'Conquista interamente Europa Centrale e Settentrionale' },
    { type: 'CONTINENTS', targetContinents: ['EU_CENTRAL', 'EU_SOUTH'],description: 'Conquista interamente Europa Centrale e Meridionale' },
    { type: 'CONTINENTS', targetContinents: ['EU_WEST', 'EU_EAST'],    description: 'Conquista interamente Europa Occidentale e Orientale' },
  ],
  rome: [
    { type: 'TERRITORIES', targetCount: 35, description: 'Conquista 35 territori (Rioni o Quartieri)' },
    { type: 'CONTINENTS', targetContinents: ['CENTRO'],              description: 'Conquista tutto il Centro Storico (i 22 Rioni)' },
    { type: 'CONTINENTS', targetContinents: ['NORD', 'EST'],         description: 'Conquista interamente Roma Nord e Roma Est' },
    { type: 'CONTINENTS', targetContinents: ['SUD_EST', 'OVEST'],    description: 'Conquista interamente Roma Sud-Est e Roma Ovest' },
    { type: 'CONTINENTS', targetContinents: ['LITORALE', 'NORD'],    description: 'Conquista interamente Litorale & EUR e Roma Nord' },
    { type: 'CONTINENTS', targetContinents: ['CENTRO', 'LITORALE'],  description: 'Conquista il Centro Storico e il Litorale' },
  ],
  test_map: [
    { type: 'TERRITORIES', targetCount: 7, description: 'Conquista 7 dei 9 territori' },
    { type: 'CONTINENTS', targetContinents: ['NORTH', 'SOUTH'], description: 'Conquista Nord e Sud' },
    { type: 'CONTINENTS', targetContinents: ['NORTH', 'EAST'],  description: 'Conquista Nord ed Est' },
    { type: 'CONTINENTS', targetContinents: ['SOUTH', 'EAST'],  description: 'Conquista Sud ed Est' },
    { type: 'CONTINENTS', targetContinents: ['NORTH'],          description: 'Conquista interamente il Nord (3 territori)' },
    { type: 'CONTINENTS', targetContinents: ['EAST'],           description: 'Conquista interamente l\'Est (3 territori)' },
  ],
};

/**
 * Build an objective pool tailored to the given map.
 *
 * Strategy:
 * - 1 generic territory-count objective (always reachable, fallback)
 * - For maps with >= 3 continents, add a few "control 2 continents" combos
 *   biased to small + medium continent pairs.
 * - One "control 1 big continent + 24 territories" objective if map is large.
 * - One "eliminate <color>" objective per opposing player color.
 */
export const buildObjectivePool = (map: MapData, playerColors: string[]): Objective[] => {
  const pool: Objective[] = [];

  // If a canonical deck exists for this map, use it (classic style). Otherwise
  // fall back to the dynamic generator below — useful for maps without
  // multiple continents (italy, world) where canonical objectives don't apply.
  const canonical = CANONICAL_OBJECTIVES_BY_MAP[map.id];
  if (canonical && canonical.length > 0) {
    canonical.forEach((o, i) => pool.push({ ...o, id: `obj_canon_${map.id}_${i}` }));
  } else {
    const territoryCount = map.territories.length;
    const targetTerritories = Math.min(24, Math.max(8, Math.ceil(territoryCount * 0.6)));

    pool.push({
      id: 'obj_territories',
      type: 'TERRITORIES',
      targetCount: targetTerritories,
      description: `Conquista ${targetTerritories} territori`
    });

    if (map.continents.length >= 3) {
      const continents = [...map.continents].sort((a, b) => a.territoryIds.length - b.territoryIds.length);
      const pairs: [typeof continents[number], typeof continents[number]][] = [];
      pairs.push([continents[0]!, continents[1]!]);
      if (continents.length >= 3) pairs.push([continents[0]!, continents[continents.length - 1]!]);
      if (continents.length >= 4) pairs.push([continents[1]!, continents[continents.length - 2]!]);
      for (const [a, b] of pairs) {
        pool.push({
          id: `obj_cont_${a.id}_${b.id}`,
          type: 'CONTINENTS',
          targetContinents: [a.id, b.id],
          description: `Conquista interamente ${a.name} e ${b.name}`
        });
      }
    }
  }

  // Eliminate-color objectives are always layered on top of the deck so each
  // game has exactly one "kill <X>" mission per opposing color.
  for (const color of playerColors) {
    pool.push({
      id: `obj_eliminate_${color}`,
      type: 'ELIMINATE_COLOR',
      targetColor: color,
      description: `Elimina il giocatore ${color}`
    });
  }

  return pool;
};

/**
 * Pick one objective per player from the pool, avoiding "eliminate yourself".
 */
export const assignObjectives = (
  pool: Objective[],
  players: { id: string; color: string }[]
): Map<string, Objective> => {
  const assignments = new Map<string, Objective>();
  const usedBaseIds = new Set<string>();
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  for (const player of players) {
    const candidate = shuffled.find(o => {
      if (usedBaseIds.has(o.id)) return false;
      if (o.type === 'ELIMINATE_COLOR' && o.targetColor === player.color) return false;
      return true;
    }) ?? shuffled.find(o => !(o.type === 'ELIMINATE_COLOR' && o.targetColor === player.color))
       ?? pool[0]!;
    usedBaseIds.add(candidate.id);
    assignments.set(player.id, { ...candidate, id: `${candidate.id}_${player.id}` });
  }
  return assignments;
};

export const checkVictoryCondition = (playerId: string, objective: Objective, game: Game): boolean => {
  const player = game.players.find(p => p.id === playerId);
  if (!player) return false;

  const playerTerritories = game.territories.filter(t => t.ownerId === playerId);

  if (objective.type === 'TERRITORIES' && objective.targetCount) {
    return playerTerritories.length >= objective.targetCount;
  }

  if (objective.type === 'CONTINENTS' && objective.targetContinents) {
    return objective.targetContinents.every(contId => {
      const continentTerritories = game.territories.filter(t => t.continentId === contId);
      if (continentTerritories.length === 0) return false;
      return continentTerritories.every(t => t.ownerId === playerId);
    });
  }

  if (objective.type === 'ELIMINATE_COLOR' && objective.targetColor) {
    const targetPlayer = game.players.find(p => p.color === objective.targetColor);
    // Fallback to 24-territory victory if target color is self or absent
    if (objective.targetColor === player.color || !targetPlayer) {
      return playerTerritories.length >= 24;
    }
    const targetTerritories = game.territories.filter(t => t.ownerId === targetPlayer.id);
    return targetTerritories.length === 0;
  }

  return false;
};
