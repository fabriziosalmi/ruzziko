/**
 * Exact combat outcome probabilities for Risiko (tie goes to defender,
 * up to 3 attacking dice vs up to 3 defending dice) computed via dynamic
 * programming with memoization. Runs in <1ms for typical army stacks.
 */

export interface CombatOdds {
  winProbability: number; // 0..1
  expectedAttackerLosses: number;
  expectedDefenderLosses: number;
}

// Single-roll outcome distribution: [attackerLosses, defenderLosses, probability]
type OutcomeDist = Array<{ aLoss: number; dLoss: number; prob: number }>;

const singleRollCache = new Map<string, OutcomeDist>();

const getSingleRollDist = (aDice: number, dDice: number): OutcomeDist => {
  const key = `${aDice}v${dDice}`;
  const cached = singleRollCache.get(key);
  if (cached) return cached;

  const counts = new Map<string, { aLoss: number; dLoss: number; count: number }>();
  let total = 0;

  const rollA = (remaining: number, acc: number[]) => {
    if (remaining === 0) {
      const aSorted = [...acc].sort((x, y) => y - x);
      const rollD = (dRem: number, dAcc: number[]) => {
        if (dRem === 0) {
          const dSorted = [...dAcc].sort((x, y) => y - x);
          let aLoss = 0;
          let dLoss = 0;
          const comps = Math.min(aSorted.length, dSorted.length);
          for (let i = 0; i < comps; i++) {
            if (aSorted[i]! > dSorted[i]!) dLoss++;
            else aLoss++;
          }
          const k = `${aLoss},${dLoss}`;
          const entry = counts.get(k) ?? { aLoss, dLoss, count: 0 };
          entry.count += 1;
          counts.set(k, entry);
          total += 1;
          return;
        }
        for (let v = 1; v <= 6; v++) {
          dAcc.push(v);
          rollD(dRem - 1, dAcc);
          dAcc.pop();
        }
      };
      rollD(dDice, []);
      return;
    }
    for (let v = 1; v <= 6; v++) {
      acc.push(v);
      rollA(remaining - 1, acc);
      acc.pop();
    }
  };

  rollA(aDice, []);
  const dist: OutcomeDist = [...counts.values()].map(c => ({
    aLoss: c.aLoss,
    dLoss: c.dLoss,
    prob: c.count / total,
  }));
  singleRollCache.set(key, dist);
  return dist;
};

/**
 * Computes exact odds when attacking from a territory with `sourceArmies`
 * against a territory with `defenderArmies`. The attacker always leaves at
 * least 1 army behind, so available attackers = sourceArmies - 1.
 */
export const calculateCombatOdds = (sourceArmies: number, defenderArmies: number, maxDefenderDice: 2 | 3 = 3): CombatOdds => {
  const maxAttackers = Math.max(0, Math.floor(sourceArmies) - 1);
  const def = Math.max(0, Math.floor(defenderArmies));

  if (def === 0) {
    return { winProbability: 1, expectedAttackerLosses: 0, expectedDefenderLosses: 0 };
  }
  if (maxAttackers === 0) {
    return { winProbability: 0, expectedAttackerLosses: 0, expectedDefenderLosses: 0 };
  }

  // Cap DP table for very large late-game stacks to stay instant in browser.
  const cap = 60;
  const startA = Math.min(maxAttackers, cap);
  const startD = Math.min(def, cap);

  const memo = new Map<string, CombatOdds>();

  const solve = (a: number, d: number): CombatOdds => {
    if (d <= 0) return { winProbability: 1, expectedAttackerLosses: 0, expectedDefenderLosses: 0 };
    if (a <= 0) return { winProbability: 0, expectedAttackerLosses: 0, expectedDefenderLosses: 0 };
    const key = `${a},${d}`;
    const hit = memo.get(key);
    if (hit) return hit;

    const aDice = Math.min(3, a);
    const dDice = Math.min(maxDefenderDice, d);
    const dist = getSingleRollDist(aDice, dDice);

    let winProbability = 0;
    let expectedAttackerLosses = 0;
    let expectedDefenderLosses = 0;

    for (const o of dist) {
      const next = solve(a - o.aLoss, d - o.dLoss);
      winProbability += o.prob * next.winProbability;
      expectedAttackerLosses += o.prob * (o.aLoss + next.expectedAttackerLosses);
      expectedDefenderLosses += o.prob * (o.dLoss + next.expectedDefenderLosses);
    }

    const res = { winProbability, expectedAttackerLosses, expectedDefenderLosses };
    memo.set(key, res);
    return res;
  };

  return solve(startA, startD);
};
