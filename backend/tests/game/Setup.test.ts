import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';

const buildGame = () => {
  const g = new Game('s');
  g.addPlayer(new Player('p1', 'A', '#f00'));
  g.addPlayer(new Player('p2', 'B', '#00f'));
  g.start('italy', { randomSetup: false });
  return g;
};

describe('Double-start guard', () => {
  test('start() throws if the game is already started', () => {
    const g = new Game('dup');
    g.addPlayer(new Player('p1', 'A', '#f00'));
    g.addPlayer(new Player('p2', 'B', '#00f'));
    g.start('italy', { randomSetup: true });
    // Second start must not wipe the in-progress state.
    expect(() => g.start('italy', { randomSetup: true })).toThrow(/già iniziata|already/);
    expect(g.phase).toBe('DRAFT');
  });
});

describe('Manual SETUP phase', () => {
  test('starts in SETUP/CLAIM with all territories unowned', () => {
    const g = buildGame();
    expect(g.phase).toBe('SETUP');
    expect(g.setupSubPhase).toBe('CLAIM');
    expect(g.territories.every(t => t.ownerId === null)).toBe(true);
    expect(g.setupArmiesRemaining['p1']).toBeGreaterThan(0);
    expect(g.setupArmiesRemaining['p2']).toBeGreaterThan(0);
  });

  test('claim transfers a territory and advances the active player', () => {
    const g = buildGame();
    const tid = g.territories[0]!.id;
    g.placeSetupArmy('p1', tid);
    expect(g.territories[0]!.ownerId).toBe('p1');
    expect(g.territories[0]!.armies).toBe(1);
    expect(g.players[g.currentPlayerIndex]?.id).toBe('p2');
  });

  test('cannot claim already-owned territory', () => {
    const g = buildGame();
    const tid = g.territories[0]!.id;
    g.placeSetupArmy('p1', tid);
    expect(() => g.placeSetupArmy('p2', tid)).toThrow(/already claimed/);
  });

  test('cannot place out of turn', () => {
    const g = buildGame();
    const tid = g.territories[0]!.id;
    expect(() => g.placeSetupArmy('p2', tid)).toThrow(/Not your turn/);
  });

  test('after all territories claimed, switches to REINFORCE', () => {
    const g = buildGame();
    // claim all in order p1, p2, p1, p2…
    for (let i = 0; i < g.territories.length; i++) {
      const player = g.players[g.currentPlayerIndex]!;
      g.placeSetupArmy(player.id, g.territories[i]!.id);
    }
    expect(g.setupSubPhase).toBe('REINFORCE');
  });

  test('REINFORCE adds 1 army to own territory and ends in DRAFT', () => {
    const g = buildGame();
    // Burn all territories then drain remaining armies for both players.
    for (let i = 0; i < g.territories.length; i++) {
      g.placeSetupArmy(g.players[g.currentPlayerIndex]!.id, g.territories[i]!.id);
    }
    // Now in REINFORCE: keep placing on any owned territory until done.
    let safety = 1000;
    while (g.phase === 'SETUP' && safety-- > 0) {
      const player = g.players[g.currentPlayerIndex]!;
      const own = g.territories.find(t => t.ownerId === player.id);
      g.placeSetupArmy(player.id, own!.id);
    }
    expect(g.phase).toBe('DRAFT');
    expect(g.setupSubPhase).toBeNull();
    // Total armies on the board should equal initial count per player * players.
    const total = g.territories.reduce((s, t) => s + t.armies, 0);
    expect(total).toBe(40 + 40); // 2 players => 40 each (classic standard)
  });
});
