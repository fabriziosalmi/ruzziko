import { resolveCombat } from '../../src/game/Combat';

describe('Combat System (Italian Rules)', () => {
  test('Attacker vs Defender: basic dice comparison', () => {
    // resolveCombat(attackerDice, defenderDice)
    // Example: Attacker rolls [6, 4, 1], Defender rolls [5, 4, 2]
    // 6 vs 5 -> attacker wins
    // 4 vs 4 -> tie goes to defender
    // 1 vs 2 -> defender wins
    // Result: Attacker loses 2, Defender loses 1.
    const result = resolveCombat([6, 4, 1], [5, 4, 2]);
    expect(result.attackerLosses).toBe(2);
    expect(result.defenderLosses).toBe(1);
  });

  test('Attacker rolls fewer dice than defender', () => {
    // Attacker rolls [6, 1], Defender rolls [5, 4, 2]
    // 6 vs 5 -> attacker wins
    // 1 vs 4 -> defender wins
    // Result: Attacker loses 1, Defender loses 1.
    const result = resolveCombat([6, 1], [5, 4, 2]);
    expect(result.attackerLosses).toBe(1);
    expect(result.defenderLosses).toBe(1);
  });

  test('Defender rolls fewer dice than attacker', () => {
    // Attacker rolls [3, 2, 1], Defender rolls [4]
    // 3 vs 4 -> defender wins
    // Result: Attacker loses 1, Defender loses 0.
    const result = resolveCombat([3, 2, 1], [4]);
    expect(result.attackerLosses).toBe(1);
    expect(result.defenderLosses).toBe(0);
  });

  test('All ties go to the defender', () => {
    // Attacker [5, 3], Defender [5, 3]
    // 5 vs 5 -> defender wins
    // 3 vs 3 -> defender wins
    // Result: Attacker loses 2, Defender loses 0
    const result = resolveCombat([5, 3], [5, 3]);
    expect(result.attackerLosses).toBe(2);
    expect(result.defenderLosses).toBe(0);
  });

  test('Throws if too many dice', () => {
    expect(() => resolveCombat([6, 5, 4, 3], [3, 2, 1])).toThrow('Attacker max 3 dice');
    expect(() => resolveCombat([6, 5, 4], [4, 3, 2, 1])).toThrow('Defender max 3 dice');
  });
});
