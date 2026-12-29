import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';

describe('Game Settings & Phases', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game();
    game.addPlayer(new Player('p1', 'Alice', 'red'));
    game.addPlayer(new Player('p2', 'Bob', 'blue'));
  });

  test('Random Setup skips SETUP phase and assigns territories', () => {
    game.start('europe', { randomSetup: true });
    
    expect(game.phase).toBe('DRAFT');
    expect(game.territories[0]!.ownerId).not.toBeNull();
    expect(game.territories[1]!.ownerId).not.toBeNull();
  });

  test('Manual Setup goes to SETUP phase with empty territories', () => {
    game.start('europe', { randomSetup: false });
    
    expect(game.phase).toBe('SETUP');
    expect(game.territories[0]!.ownerId).toBeNull();
  });
});
