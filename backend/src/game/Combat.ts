export interface CombatResult {
  attackerLosses: number;
  defenderLosses: number;
  attackerRolls: number[];
  defenderRolls: number[];
}

export const resolveCombat = (attackerDice: number[], defenderDice: number[]): CombatResult => {
  if (attackerDice.length > 3) throw new Error('Attacker max 3 dice');
  if (defenderDice.length > 3) throw new Error('Defender max 3 dice');
  if (attackerDice.length === 0 || defenderDice.length === 0) throw new Error('Must roll at least 1 die');

  // Sort descending
  const attackerSorted = [...attackerDice].sort((a, b) => b - a);
  const defenderSorted = [...defenderDice].sort((a, b) => b - a);

  let attackerLosses = 0;
  let defenderLosses = 0;

  // Compare up to the minimum number of dice rolled
  const comparisons = Math.min(attackerSorted.length, defenderSorted.length);

  for (let i = 0; i < comparisons; i++) {
    const aDice = attackerSorted[i];
    const dDice = defenderSorted[i];
    
    if (aDice !== undefined && dDice !== undefined) {
      if (aDice > dDice) {
        defenderLosses++;
      } else {
        // Tie goes to the defender
        attackerLosses++;
      }
    }
  }

  return { 
    attackerLosses, 
    defenderLosses,
    attackerRolls: attackerSorted,
    defenderRolls: defenderSorted
  };
};

/**
 * Utility to roll N 6-sided dice
 */
export const rollDice = (count: number): number[] => {
  if (count < 1 || count > 3) throw new Error('Invalid number of dice');
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * 6) + 1);
  }
  return rolls;
};
