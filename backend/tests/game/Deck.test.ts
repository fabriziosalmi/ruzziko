import { buildDeck, Card } from '../../src/game/Cards';
import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';

describe('Card deck & draw', () => {
  test('buildDeck has one card per territory plus 2 jollies', () => {
    const tids = ['a', 'b', 'c', 'd', 'e'];
    const deck = buildDeck(tids);
    expect(deck.length).toBe(tids.length + 2);
    expect(deck.filter(c => c.symbol === 'JOLLY').length).toBe(2);
    const territoryCards = deck.filter(c => c.symbol !== 'JOLLY');
    expect(new Set(territoryCards.map(c => c.territoryId)).size).toBe(tids.length);
  });

  test('Game starts with a deck and players have 0 cards', () => {
    const g = new Game('test');
    g.addPlayer(new Player('p1', 'A', '#fff'));
    g.addPlayer(new Player('p2', 'B', '#000'));
    g.start('italy', { randomSetup: true });
    expect(g.deck.length).toBeGreaterThan(0);
    g.players.forEach(p => expect(p.cards).toEqual([]));
  });

  test('drawCard reshuffles discard when deck is empty', () => {
    const g = new Game('test');
    g.deck = [];
    g.discard = [new Card('CANNON', 'x'), new Card('INFANTRY', 'y'), new Card('JOLLY')];
    const drawn = g.drawCard();
    expect(drawn).not.toBeNull();
    expect(g.deck.length + (drawn ? 1 : 0)).toBe(3);
  });
});
