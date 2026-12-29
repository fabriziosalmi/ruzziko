import { Objective, checkVictoryCondition } from '../../src/game/Objectives';
import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';
import { Territory, Continent } from '../../src/game/Map';

describe('Objectives and Victory Conditions', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game();
    game.addPlayer(new Player('p1', 'Alice', 'red'));
    game.addPlayer(new Player('p2', 'Bob', 'blue'));
    
    // Inject mock territories directly to bypass map constraints in tests
    game.continents = [
      new Continent('NA', 'North America', 5, ['t1', 't2']),
      new Continent('AU', 'Oceania', 2, ['t3', 't4'])
    ];

    const territories = [];
    for (let i = 0; i < 42; i++) {
      let contId = 'EU';
      if (i === 0 || i === 1) contId = 'NA';
      if (i === 2 || i === 3) contId = 'AU';
      
      territories.push(new Territory(`t${i}`, `Territory ${i}`, contId, []));
    }
    game.territories = territories;
    game.phase = 'SETUP';
  });

  test('Territory Count Objective', () => {
    // 24 territories to win
    const objective: Objective = {
      id: 'obj_24',
      type: 'TERRITORIES',
      targetCount: 24,
      description: 'Conquista 24 territori'
    };

    // P1 owns 23 territories
    game.territories.slice(0, 23).forEach(t => t.ownerId = 'p1');
    expect(checkVictoryCondition('p1', objective, game)).toBe(false);

    // P1 gets the 24th
    game.territories[23]!.ownerId = 'p1';
    expect(checkVictoryCondition('p1', objective, game)).toBe(true);
  });

  test('Continent Control Objective', () => {
    // Control NA and AU
    const objective: Objective = {
      id: 'obj_na_au',
      type: 'CONTINENTS',
      targetContinents: ['NA', 'AU'],
      description: 'Conquista Nord America e Oceania'
    };

    // Give P1 NA
    game.territories.filter(t => t.continentId === 'NA').forEach(t => t.ownerId = 'p1');
    expect(checkVictoryCondition('p1', objective, game)).toBe(false); // Still missing AU

    // Give P1 AU
    game.territories.filter(t => t.continentId === 'AU').forEach(t => t.ownerId = 'p1');
    expect(checkVictoryCondition('p1', objective, game)).toBe(true);
  });

  test('Eliminate Player Objective', () => {
    // Destroy Blue (p2)
    const objective: Objective = {
      id: 'obj_destroy_blue',
      type: 'ELIMINATE_COLOR',
      targetColor: 'blue',
      description: 'Distruggi le armate blu'
    };

    // P2 still has 1 territory
    game.territories[0]!.ownerId = 'p2';
    expect(checkVictoryCondition('p1', objective, game)).toBe(false);

    // P2 loses last territory
    game.territories[0]!.ownerId = 'p1';
    expect(checkVictoryCondition('p1', objective, game)).toBe(true);
  });

  test('Fallback for Eliminate Player Objective', () => {
    // Destroy Red (p1). But P1 is holding this objective!
    // The fallback is usually: conquer 24 territories
    const objective: Objective = {
      id: 'obj_destroy_red',
      type: 'ELIMINATE_COLOR',
      targetColor: 'red',
      description: 'Distruggi le armate rosse'
    };

    // P1 has 23 territories -> false
    game.territories.slice(0, 23).forEach(t => t.ownerId = 'p1');
    expect(checkVictoryCondition('p1', objective, game)).toBe(false);

    // P1 gets 24 territories -> true (fallback activated)
    game.territories[23]!.ownerId = 'p1';
    expect(checkVictoryCondition('p1', objective, game)).toBe(true);
  });
});
