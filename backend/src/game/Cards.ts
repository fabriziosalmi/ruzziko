export type CardSymbol = 'CANNON' | 'INFANTRY' | 'CAVALRY' | 'JOLLY';

export class Card {
  constructor(
    public symbol: CardSymbol,
    public territoryId: string | null = null // Null for Jolly
  ) {}
}

const SYMBOLS: CardSymbol[] = ['CANNON', 'INFANTRY', 'CAVALRY'];

/**
 * Build a fresh shuffled deck for a given map: one card per territory, evenly split
 * across the three symbols, plus 2 jolly cards.
 */
export const buildDeck = (territoryIds: string[]): Card[] => {
  const cards: Card[] = territoryIds.map((tid, i) => new Card(SYMBOLS[i % 3]!, tid));
  cards.push(new Card('JOLLY'));
  cards.push(new Card('JOLLY'));
  // Fisher-Yates
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
};

/**
 * Calculates armies from exchanging 3 cards according to standard Italian Risiko! rules.
 * 3 Cannons = 4
 * 3 Infantry = 6
 * 3 Cavalry = 8
 * 3 Different = 10
 * Jolly + 2 of anything = 12
 */
export const calculateCardBonus = (cards: Card[]): number => {
  if (cards.length !== 3) {
    throw new Error('You must exchange exactly 3 cards');
  }

  const symbols = cards.map(c => c.symbol);
  
  if (symbols.includes('JOLLY')) {
    const jollyCount = symbols.filter(s => s === 'JOLLY').length;
    if (jollyCount > 1) {
      throw new Error('Invalid combination: max 1 Jolly allowed');
    }
    // Jolly + 2 same or different = 12
    return 12;
  }

  // Count occurrences of each symbol
  const cannons = symbols.filter(s => s === 'CANNON').length;
  const infantry = symbols.filter(s => s === 'INFANTRY').length;
  const cavalry = symbols.filter(s => s === 'CAVALRY').length;

  if (cannons === 3) return 4;
  if (infantry === 3) return 6;
  if (cavalry === 3) return 8;

  if (cannons === 1 && infantry === 1 && cavalry === 1) return 10;

  throw new Error('Invalid card combination');
};
