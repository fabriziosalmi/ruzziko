import { calculateCardBonus, Card } from '../../src/game/Cards';

describe('Card Tris Reinforcements (Draft Phase)', () => {
  test('3 Cannons gives 4 armies', () => {
    const cards = [new Card('CANNON', 't1'), new Card('CANNON', 't2'), new Card('CANNON', 't3')];
    expect(calculateCardBonus(cards)).toBe(4);
  });

  test('3 Infantry gives 6 armies', () => {
    const cards = [new Card('INFANTRY', 't1'), new Card('INFANTRY', 't2'), new Card('INFANTRY', 't3')];
    expect(calculateCardBonus(cards)).toBe(6);
  });

  test('3 Cavalry gives 8 armies', () => {
    const cards = [new Card('CAVALRY', 't1'), new Card('CAVALRY', 't2'), new Card('CAVALRY', 't3')];
    expect(calculateCardBonus(cards)).toBe(8);
  });

  test('1 of each (Tris misto) gives 10 armies', () => {
    const cards = [new Card('CANNON', 't1'), new Card('INFANTRY', 't2'), new Card('CAVALRY', 't3')];
    expect(calculateCardBonus(cards)).toBe(10);
  });

  test('1 Jolly + 2 of anything gives 12 armies', () => {
    const cards = [new Card('JOLLY'), new Card('CANNON', 't2'), new Card('INFANTRY', 't3')];
    expect(calculateCardBonus(cards)).toBe(12);
  });

  test('Invalid combinations throw errors', () => {
    const cards = [new Card('CANNON', 't1'), new Card('CANNON', 't2'), new Card('INFANTRY', 't3')];
    expect(() => calculateCardBonus(cards)).toThrow('Invalid card combination');

    const twoCards = [new Card('CANNON', 't1'), new Card('CANNON', 't2')];
    expect(() => calculateCardBonus(twoCards)).toThrow('You must exchange exactly 3 cards');
  });
});