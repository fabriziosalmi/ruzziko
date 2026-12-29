import { Territory, Continent } from '../../src/game/Map';

describe('Map Model', () => {
  test('should create territories and continents', () => {
    const na = new Continent('NA', 'North America', 5, ['alaska', 'nw_territory']);
    const alaska = new Territory('alaska', 'Alaska', 'NA', ['nw_territory']);
    const nw = new Territory('nw_territory', 'Northwest Territory', 'NA', ['alaska']);

    expect(na.bonusArmies).toBe(5);
    expect(alaska.continentId).toBe('NA');
    expect(alaska.connections).toContain('nw_territory');
    expect(alaska.ownerId).toBeNull();
    expect(alaska.armies).toBe(0);
  });
});
