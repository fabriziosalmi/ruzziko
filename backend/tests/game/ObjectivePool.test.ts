import { buildObjectivePool, assignObjectives } from '../../src/game/Objectives';
import { getEuropeMap } from '../../src/game/EuropeMapData';

describe('Objective pool & assignment', () => {
  const map = getEuropeMap();
  const colors = ['#dc2626', '#2563eb', '#16a34a'];

  test('pool contains a TERRITORIES, multiple CONTINENTS and one ELIMINATE per color', () => {
    const pool = buildObjectivePool(map, colors);
    expect(pool.some(o => o.type === 'TERRITORIES')).toBe(true);
    expect(pool.filter(o => o.type === 'CONTINENTS').length).toBeGreaterThanOrEqual(1);
    expect(pool.filter(o => o.type === 'ELIMINATE_COLOR').length).toBe(colors.length);
  });

  test('assignObjectives never assigns a player to eliminate themselves', () => {
    const pool = buildObjectivePool(map, colors);
    const players = colors.map((c, i) => ({ id: `p${i}`, color: c }));
    const assignments = assignObjectives(pool, players);
    for (const p of players) {
      const obj = assignments.get(p.id)!;
      if (obj.type === 'ELIMINATE_COLOR') {
        expect(obj.targetColor).not.toBe(p.color);
      }
    }
  });

  test('every player gets an objective', () => {
    const pool = buildObjectivePool(map, colors);
    const players = colors.map((c, i) => ({ id: `p${i}`, color: c }));
    const assignments = assignObjectives(pool, players);
    expect(assignments.size).toBe(players.length);
  });

  test('Europe uses the canonical 6-card deck (1 territori + 5 continenti)', () => {
    const pool = buildObjectivePool(map, []);
    const territories = pool.filter(o => o.type === 'TERRITORIES');
    const continents = pool.filter(o => o.type === 'CONTINENTS');
    expect(territories.length).toBe(1);
    expect(continents.length).toBe(5);
    // Continents listed must all reference real Europe continent IDs
    const validContIds = new Set(map.continents.map(c => c.id));
    for (const c of continents) {
      expect(c.targetContinents!.every(id => validContIds.has(id))).toBe(true);
    }
  });
});
