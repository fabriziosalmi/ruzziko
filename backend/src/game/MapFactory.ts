import { MapData, MapId } from './Map';

import { getComplexTestMap } from './ComplexTestMap';
import { getItalyMap } from './ItalyMapData';
import { getEuropeMap } from './EuropeMapData';
import { getWorldMap } from './WorldMapData';
import { getRomeMap } from './RomeMapData';

export type { MapData, MapId };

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
