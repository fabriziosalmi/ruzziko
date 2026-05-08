import { getItalyMap } from '../../src/game/ItalyMapData';
import { getEuropeMap } from '../../src/game/EuropeMapData';
import { getWorldMap } from '../../src/game/WorldMapData';
import { getRomeMap } from '../../src/game/RomeMapData';
import { getComplexTestMap } from '../../src/game/ComplexTestMap';
import { MapData } from '../../src/game/MapFactory';

describe('Test Draconiano su Tutte le Mappe', () => {
  const maps: MapData[] = [
    getItalyMap(),
    getEuropeMap() as MapData,
    getWorldMap() as MapData,
    getRomeMap(),
    getComplexTestMap()
  ];

  maps.forEach(mapData => {
    describe(`Mappa: ${mapData.name} (${mapData.id})`, () => {
      test('Deve avere almeno un territorio e un continente', () => {
        expect(mapData.territories.length).toBeGreaterThan(0);
        expect(mapData.continents.length).toBeGreaterThan(0);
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
        if (visited.size !== mapData.territories.length) {
          const unvisited = mapData.territories.filter(t => !visited.has(t.id)).map(t => t.id);
          throw new Error(`Territori isolati trovati nella mappa ${mapData.id}: ${unvisited.join(', ')}`);
        }
        expect(visited.size).toBe(mapData.territories.length);
      });

      test('Tutti i territori devono appartenere a un continente valido', () => {
        const continentIds = new Set(mapData.continents.map(c => c.id));
        mapData.territories.forEach(t => {
          expect(continentIds.has(t.continentId)).toBe(true);
        });
      });
    });
  });
});
