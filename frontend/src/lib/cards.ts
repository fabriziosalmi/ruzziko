import type { CardDTO } from '../../../shared/types';

/**
 * Returns valid 3-card combinations the player can trade right now.
 * Mirrors backend Cards.calculateCardBonus rules:
 *  - 3 of a kind
 *  - 1 of each (3 different non-jolly symbols)
 *  - any combo containing exactly 1 jolly (jolly + 2 anything = 12)
 */
export const findValidTriples = (cards: CardDTO[]): number[][] => {
  const out: number[][] = [];
  const seen = new Set<string>();
  const push = (a: number, b: number, c: number) => {
    const key = [a, b, c].sort((x, y) => x - y).join('-');
    if (!seen.has(key)) { seen.add(key); out.push([a, b, c]); }
  };
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      for (let k = j + 1; k < cards.length; k++) {
        const trio = [cards[i]!, cards[j]!, cards[k]!];
        const symbols = trio.map(c => c.symbol);
        const jollies = symbols.filter(s => s === 'JOLLY').length;
        if (jollies > 1) continue;
        if (jollies === 1) { push(i, j, k); continue; }
        const allSame = symbols.every(s => s === symbols[0]);
        const allDiff = new Set(symbols).size === 3;
        if (allSame || allDiff) push(i, j, k);
      }
    }
  }
  return out;
};
