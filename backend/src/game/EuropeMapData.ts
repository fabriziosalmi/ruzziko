import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

export const getEuropeMap = (): MapData => {
  return {
    id: 'europe',
    name: 'EUROPE',
    continents: [
      new Continent('EU_WEST', 'Europa Occidentale', 5, ["PT","ES","FR","IE","GB","BE","NL"]),
      new Continent('EU_CENTRAL', 'Europa Centrale', 5, ["DE","CH","IT","AT","CZ","SK","HU","PL"]),
      new Continent('EU_SOUTH', 'Europa Meridionale', 4, ["SI","HR","BA","ME","AL","MK","GR","BG","RO","RS"]),
      new Continent('EU_NORTH', 'Europa Settentrionale', 4, ["IS","NO","SE","FI","DK","EE","LV","LT"]),
      new Continent('EU_EAST', 'Europa Orientale', 6, ["RU","BY","UA","MD","GE","AM","AZ","TR"])
    ],
    territories: [
      new Territory('RU', 'Russia', 'EU_EAST', ["UA","PL","NO","LV","LT","GE","FI","EE","BY","AZ","TR"]),
      new Territory('NL', 'Netherlands', 'EU_WEST', ["BE","DE"]),
      new Territory('UA', 'Ukraine', 'EU_EAST', ["RU","SK","RO","PL","MD","HU","BY"]),
      new Territory('TR', 'Türkiye', 'EU_EAST', ["GR","GE","BG","AZ","AM","RU"]),
      new Territory('SE', 'Sweden', 'EU_NORTH', ["NO","FI","DK"]),
      new Territory('SI', 'Slovenia', 'EU_SOUTH', ["IT","HU","HR","AT"]),
      new Territory('SK', 'Slovakia', 'EU_CENTRAL', ["UA","PL","HU","CZ","AT"]),
      new Territory('RS', 'Serbia', 'EU_SOUTH', ["RO","ME","MK","HU","HR","BA","BG","AL"]),
      new Territory('RO', 'Romania', 'EU_SOUTH', ["UA","RS","MD","HU","BG"]),
      new Territory('PT', 'Portugal', 'EU_WEST', ["ES"]),
      new Territory('PL', 'Poland', 'EU_CENTRAL', ["RU","UA","SK","LT","DE","CZ","BY"]),
      new Territory('NO', 'Norway', 'EU_NORTH', ["RU","SE","FI","GB","IS"]),
      new Territory('ME', 'Montenegro', 'EU_SOUTH', ["RS","HR","BA","AL"]),
      new Territory('MK', 'North Macedonia', 'EU_SOUTH', ["RS","GR","BG","AL"]),
      new Territory('MD', 'Moldova', 'EU_EAST', ["UA","RO"]),
      new Territory('LV', 'Latvia', 'EU_NORTH', ["RU","LT","EE","BY"]),
      new Territory('BE', 'Belgium', 'EU_WEST', ["NL","FR","DE"]),
      new Territory('LT', 'Lithuania', 'EU_NORTH', ["RU","PL","LV","BY"]),
      new Territory('IT', 'Italy', 'EU_CENTRAL', ["SI","HR","FR","CH","AT","GR","ES"]),
      new Territory('IS', 'Iceland', 'EU_NORTH', ["GB","NO"]),
      new Territory('IE', 'Ireland', 'EU_WEST', ["GB","FR"]),
      new Territory('HU', 'Hungary', 'EU_CENTRAL', ["UA","SI","SK","RS","RO","HR","AT"]),
      new Territory('HR', 'Croatia', 'EU_SOUTH', ["SI","RS","ME","IT","HU","BA"]),
      new Territory('GR', 'Greece', 'EU_SOUTH', ["TR","MK","BG","AL","IT"]),
      new Territory('GE', 'Georgia', 'EU_EAST', ["RU","TR","AZ","AM"]),
      new Territory('FR', 'France', 'EU_WEST', ["BE","IT","ES","DE","CH","GB","IE"]),
      new Territory('FI', 'Finland', 'EU_NORTH', ["RU","SE","NO"]),
      new Territory('EE', 'Estonia', 'EU_NORTH', ["RU","LV"]),
      new Territory('ES', 'Spain', 'EU_WEST', ["PT","FR","IT"]),
      new Territory('GB', 'United Kingdom', 'EU_WEST', ["IE","FR","IS","NO"]),
      new Territory('DK', 'Denmark', 'EU_NORTH', ["DE","SE"]),
      new Territory('DE', 'Germany', 'EU_CENTRAL', ["NL","PL","BE","FR","DK","CZ","CH","AT"]),
      new Territory('CZ', 'Czechia', 'EU_CENTRAL', ["SK","PL","DE","AT"]),
      new Territory('CH', 'Switzerland', 'EU_CENTRAL', ["IT","FR","DE","AT"]),
      new Territory('BY', 'Belarus', 'EU_EAST', ["RU","UA","PL","LV","LT"]),
      new Territory('BA', 'Bosnia and Herzegovina', 'EU_SOUTH', ["RS","ME","HR"]),
      new Territory('BG', 'Bulgaria', 'EU_SOUTH', ["TR","RS","RO","MK","GR"]),
      new Territory('AZ', 'Azerbaijan', 'EU_EAST', ["RU","TR","GE","AM"]),
      new Territory('AT', 'Austria', 'EU_CENTRAL', ["SI","SK","IT","HU","DE","CZ","CH"]),
      new Territory('AM', 'Armenia', 'EU_EAST', ["TR","GE","AZ"]),
      new Territory('AL', 'Albania', 'EU_SOUTH', ["RS","ME","MK","GR"])
    ]
  };
};
