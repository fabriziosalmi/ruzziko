import { Continent, Territory } from './Map';

import { getComplexTestMap } from './ComplexTestMap';
import { getItalyMap } from './ItalyMapData';
import { getEuropeMap } from './EuropeMapData';
import { getWorldMap } from './WorldMapData';
import { getRomeMap } from './RomeMapData';

export type MapId = 'world' | 'europe' | 'italy' | 'rome' | 'test_map';

export interface MapData {
  id: MapId;
  name: string;
  continents: Continent[];
  territories: Territory[];
}

const maps: Record<MapId, MapData> = {
  world: getWorldMap() as MapData,
  europe: getEuropeMap() as MapData,
  italy: getItalyMap(),
  rome: getRomeMap(),
  test_map: getComplexTestMap()
};

export const getMapData = (id: MapId): MapData => {
  const map = maps[id];
  if (!map) throw new Error(`Map ${id} non trovata`);
  return map;
};
