import { getItalyMap } from '../../src/game/ItalyMapData';

describe('Mappa Italia (Test Draconiano)', () => {
  const mapData = getItalyMap();

  test('Deve avere esattamente 24 territori', () => {
    expect(mapData.territories.length).toBe(24);
  });

  test('Ogni territorio deve avere almeno 1 adiacenza', () => {
    mapData.territories.forEach(t => {
      expect(t.connections.length).toBeGreaterThan(0);
    });
  });

  test('Le adiacenze devono essere bidirezionali (se A tocca B, B tocca A)', () => {
    mapData.territories.forEach(t => {
      t.connections.forEach(adjId => {
        const neighbor = mapData.territories.find(nt => nt.id === adjId);
        expect(neighbor).toBeDefined();
        if (neighbor) {
          expect(neighbor.connections).toContain(t.id);
        }
      });
    });
  });

  test("L'intera mappa deve essere un singolo grafo connesso (nessuna isola isolata)", () => {
    const visited = new Set<string>();
    const territoriesMap = new Map(mapData.territories.map(t => [t.id, t]));
    
    // Parti dal primo territorio
    const startNode = mapData.territories[0]!.id;
    const queue = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const currentTerritory = territoriesMap.get(currentId)!;
      
      for (const adjId of currentTerritory.connections) {
        if (!visited.has(adjId)) {
          visited.add(adjId);
          queue.push(adjId);
        }
      }
    }

    // Tutti i territori devono essere stati visitati
    expect(visited.size).toBe(mapData.territories.length);
  });

  test('Tutti i territori devono appartenere a un continente valido', () => {
    const continentIds = new Set(mapData.continents.map(c => c.id));
    mapData.territories.forEach(t => {
      expect(continentIds.has(t.continentId)).toBe(true);
    });
  });
});
