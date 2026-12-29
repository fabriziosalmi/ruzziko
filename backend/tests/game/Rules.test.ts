import { Game } from '../../src/game/Game';
import { Player } from '../../src/game/Player';
import { Territory, Continent } from '../../src/game/Map';
import { calculateReinforcements } from '../../src/game/Rules';

describe('Reinforcements Logic (Draft Phase)', () => {
  test('Base reinforcements: territories / 3, minimum 3', () => {
    // 5 territories => 5/3 = 1 (but min is 3) -> 3
    expect(calculateReinforcements(5, [])).toBe(3);
    
    // 11 territories => 11/3 = 3.66 -> 3
    expect(calculateReinforcements(11, [])).toBe(3);
    
    // 12 territories => 12/3 = 4
    expect(calculateReinforcements(12, [])).toBe(4);
    
    // 42 territories => 42/3 = 14
    expect(calculateReinforcements(42, [])).toBe(14);
  });

  test('Bonus reinforcements for continents', () => {
    // Player has 12 territories and fully controls 1 continent with bonus 5
    const continent = new Continent('NA', 'North America', 5, []);
    
    // 12 / 3 = 4, plus 5 from continent = 9
    expect(calculateReinforcements(12, [continent])).toBe(9);
  });
});
