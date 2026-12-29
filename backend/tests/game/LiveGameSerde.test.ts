/**
 * Round-trip serialization test: a Game -> JSON -> Game must preserve enough
 * state to keep playing (methods callable, types intact).
 *
 * We bypass Prisma entirely by exercising the (de)serialize helpers via JSON.
 * The DB layer is just transport.
 */
import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';
import { serializeGame, deserializeGame } from '../../src/game/LiveGameStore';

const roundTrip = (g: Game): Game => {
  const snap = JSON.parse(JSON.stringify(serializeGame(g)));
  return deserializeGame(snap);
};

describe('LiveGame serialization round-trip', () => {
  test('game in DRAFT phase survives round-trip and methods still work', () => {
    const g = new Game('rt');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    expect(g.phase).toBe('DRAFT');

    const restored = roundTrip(g);
    expect(restored.phase).toBe('DRAFT');
    expect(restored.players.length).toBe(2);
    expect(restored.territories.length).toBe(g.territories.length);

    // Methods on restored Game must still work
    const before = restored.currentPlayerIndex;
    restored.nextTurn();
    expect(restored.currentPlayerIndex).not.toBe(before);
    expect(restored.phase).toBe('DRAFT');
  });

  test('manual SETUP state survives and placeSetupArmy works post-restore', () => {
    const g = new Game('rt2');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: false });

    const restored = roundTrip(g);
    expect(restored.phase).toBe('SETUP');
    expect(restored.setupSubPhase).toBe('CLAIM');
    expect(Object.keys(restored.setupArmiesRemaining).length).toBe(2);

    // Make a claim on restored instance
    const tid = restored.territories[0]!.id;
    restored.placeSetupArmy('p1', tid);
    expect(restored.territories[0]!.ownerId).toBe('p1');
  });

  test('cards array round-trips correctly', () => {
    const g = new Game('rt3');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    g.players[0]!.cards.push({ symbol: 'CANNON', territoryId: 'x' } as any);
    g.players[0]!.cards.push({ symbol: 'JOLLY', territoryId: null } as any);

    const restored = roundTrip(g);
    expect(restored.players[0]!.cards.length).toBe(2);
    expect(restored.players[0]!.cards[0]!.symbol).toBe('CANNON');
  });

  test('paused state round-trips and defaults to false for legacy snapshots', () => {
    const g = new Game('rt4');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    g.paused = true;
    g.pausedBy = 'A';

    const restored = roundTrip(g);
    expect(restored.paused).toBe(true);
    expect(restored.pausedBy).toBe('A');

    const legacySnap = JSON.parse(JSON.stringify(serializeGame(g)));
    delete legacySnap.paused;
    delete legacySnap.pausedBy;
    const legacyRestored = deserializeGame(legacySnap);
    expect(legacyRestored.paused).toBe(false);
    expect(legacyRestored.pausedBy).toBeNull();
  });

  test('voiceUrl round-trips and drops non-https values', () => {
    const g = new Game('rt5');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    g.voiceUrl = 'https://meet.jit.si/ruzziko-alpha';

    expect(roundTrip(g).voiceUrl).toBe('https://meet.jit.si/ruzziko-alpha');

    const badSnap = JSON.parse(JSON.stringify(serializeGame(g)));
    badSnap.voiceUrl = 'javascript:alert(1)';
    expect(deserializeGame(badSnap).voiceUrl).toBeNull();
  });

  test('diceStats records rolls and round-trips safely', () => {
    const g = new Game('rt6');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    g.recordDiceRolls('p1', [6, 5, 4]);
    g.recordDiceRolls('p1', [2]);
    const restored = roundTrip(g);
    expect(restored.diceStats['p1']).toEqual({ rolls: 4, sum: 17 });
  });
});
