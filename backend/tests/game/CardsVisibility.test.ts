import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';
import { Card } from '../../src/game/Cards';
import { sanitizeGameForPlayer } from '../../src/socket';

describe('Per-player game state sanitization', () => {
  let g: Game;

  beforeEach(() => {
    g = new Game('vis');
    g.addPlayer(new Player('alice', 'Alice', '#f00'));
    g.addPlayer(new Player('bob', 'Bob', '#00f'));
    g.start('italy', { randomSetup: true });
    // Give each player some cards
    g.players[0]!.cards = [new Card('CANNON', 't1'), new Card('JOLLY')];
    g.players[1]!.cards = [new Card('INFANTRY', 't2')];
  });

  test('viewer sees own cards but not opponents', () => {
    const view = sanitizeGameForPlayer(g, 'alice');
    const alice = view.players.find(p => p.id === 'alice')!;
    const bob = view.players.find(p => p.id === 'bob')!;
    expect(alice.cards.length).toBe(2);
    expect(alice.cards[0]!.symbol).toBe('CANNON');
    expect(bob.cards).toEqual([]);
    // But cardsCount is public for both
    expect(alice.cardsCount).toBe(2);
    expect(bob.cardsCount).toBe(1);
  });

  test('viewer only sees own objective', () => {
    const view = sanitizeGameForPlayer(g, 'alice');
    const alice = view.players.find(p => p.id === 'alice')!;
    const bob = view.players.find(p => p.id === 'bob')!;
    expect(alice.objective).not.toBeNull();
    expect(bob.objective).toBeNull();
  });

  test('null viewer (unauthenticated) sees no private data', () => {
    const view = sanitizeGameForPlayer(g, null);
    for (const p of view.players) {
      expect(p.cards).toEqual([]);
      expect(p.objective).toBeNull();
    }
  });

  test('public game state is otherwise unchanged', () => {
    const view = sanitizeGameForPlayer(g, 'alice');
    expect(view.territories.length).toBe(g.territories.length);
    expect(view.phase).toBe(g.phase);
    expect(view.mapId).toBe(g.mapId);
  });
});
