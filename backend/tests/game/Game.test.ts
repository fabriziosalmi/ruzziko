import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';

describe('Risk Game Engine', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game();
  });

  test('should initialize a game with players and specific map', () => {
    game.addPlayer(new Player('p1', 'Alice', 'red', 'HUMAN'));
    game.addPlayer(new Player('p2', 'Bob', 'blue', 'HUMAN'));
    game.addPlayer(new Player('p3', 'Bot-Easy', 'green', 'AI', 'EASY'));

    expect(game.players.length).toBe(3);
    expect(game.players[0]?.name).toBe('Alice');
    expect(game.players[2]?.type).toBe('AI');
    expect(game.players[2]?.difficulty).toBe('EASY');
    
    game.start('europe');
    // randomSetup is the default — game enters DRAFT directly
    expect(game.phase).toBe('DRAFT');
    expect(game.mapId).toBe('europe');
    expect(game.continents.length).toBeGreaterThan(0);
    expect(game.territories.length).toBeGreaterThan(0);
  });

  test('should not allow starting a game with less than 2 players or more than 8', () => {
    game.addPlayer(new Player('p1', 'Alice', 'red'));
    expect(() => game.start()).toThrow('A game requires between 2 and 8 players');

    for (let i = 2; i <= 9; i++) {
      game.addPlayer(new Player(`p${i}`, `Player${i}`, 'color'));
    }
    expect(() => game.start()).toThrow('A game requires between 2 and 8 players');
  });
});
