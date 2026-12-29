import { Continent, Territory } from './Map';
import { MapId } from './MapFactory';

export const getComplexTestMap = () => {
  return {
    id: 'test_map' as MapId,
    name: 'Mappa di Test (Complessa)',
    continents: [
      new Continent('NORTH', 'Nord', 4, ['n1', 'n2', 'n3']),
      new Continent('SOUTH', 'Sud', 3, ['s1', 's2', 's3']),
      new Continent('EAST', 'Est', 5, ['e1', 'e2', 'e3'])
    ],
    territories: [
      // Nord
      new Territory('n1', 'Nord 1', 'NORTH', ['n2', 'n3', 's1']),
      new Territory('n2', 'Nord 2', 'NORTH', ['n1', 'n3', 'e1']),
      new Territory('n3', 'Nord 3', 'NORTH', ['n1', 'n2', 's2', 'e2']),
      
      // Sud
      new Territory('s1', 'Sud 1', 'SOUTH', ['n1', 's2', 's3']),
      new Territory('s2', 'Sud 2', 'SOUTH', ['n3', 's1', 's3', 'e3']),
      new Territory('s3', 'Sud 3', 'SOUTH', ['s1', 's2']),

      // Est
      new Territory('e1', 'Est 1', 'EAST', ['n2', 'e2']),
      new Territory('e2', 'Est 2', 'EAST', ['n3', 'e1', 'e3']),
      new Territory('e3', 'Est 3', 'EAST', ['s2', 'e2'])
    ]
  };
};
