import { validateMap } from '../../src/game/MapValidator';
import { Continent, Territory } from '../../src/game/Map';
import { MapId } from '../../src/game/MapFactory';

describe('MapValidator', () => {
  test('clean symmetric map passes', () => {
    const result = validateMap({
      id: 'test_map' as MapId,
      name: 'OK',
      continents: [new Continent('C1', 'C', 1, ['a', 'b'])],
      territories: [
        Object.assign(new Territory('a', 'A', 'C1', ['b']), {}),
        Object.assign(new Territory('b', 'B', 'C1', ['a']), {})
      ]
    });
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  test('catches asymmetric edges', () => {
    const result = validateMap({
      id: 'test_map' as MapId,
      name: 'BAD',
      continents: [new Continent('C1', 'C', 1, ['a', 'b'])],
      territories: [
        new Territory('a', 'A', 'C1', ['b']),
        new Territory('b', 'B', 'C1', [])
      ]
    });
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('Asymmetric'))).toBe(true);
  });

  test('catches duplicate connections and self-references', () => {
    const result = validateMap({
      id: 'test_map' as MapId,
      name: 'DUP',
      continents: [new Continent('C1', 'C', 1, [])],
      territories: [
        new Territory('a', 'A', 'C1', ['b', 'b', 'a']),
        new Territory('b', 'B', 'C1', ['a'])
      ]
    });
    expect(result.errors.some(e => e.includes('duplicate'))).toBe(true);
    expect(result.errors.some(e => e.includes('itself'))).toBe(true);
  });

  test('catches disconnected graph', () => {
    const result = validateMap({
      id: 'test_map' as MapId,
      name: 'DISCONNECTED',
      continents: [new Continent('C1', 'C', 1, [])],
      territories: [
        new Territory('a', 'A', 'C1', ['b']),
        new Territory('b', 'B', 'C1', ['a']),
        new Territory('island', 'I', 'C1', [])
      ]
    });
    expect(result.errors.some(e => e.includes('not connected') || e.includes('No territories') || e.includes('at least 1'))).toBe(true);
  });

  test('catches unknown continent reference', () => {
    const result = validateMap({
      id: 'test_map' as MapId,
      name: 'BAD_CONT',
      continents: [new Continent('C1', 'C', 1, [])],
      territories: [new Territory('a', 'A', 'NOPE', [])]
    });
    expect(result.ok).toBe(false);
  });
});
