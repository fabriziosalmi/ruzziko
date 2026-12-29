import { Continent, Territory } from './Map';

/**
 * Calculates the number of armies a player receives at the start of their turn.
 * 
 * Rules:
 * 1. Base: floor(owned_territories / 3). Minimum is 3.
 * 2. Bonus: sum of bonus armies from fully controlled continents.
 * (Cards bonus will be implemented separately)
 */
export const calculateReinforcements = (territoriesCount: number, ownedContinents: Continent[]): number => {
  const base = Math.max(3, Math.floor(territoriesCount / 3));
  const continentBonus = ownedContinents.reduce((sum, continent) => sum + continent.bonusArmies, 0);
  return base + continentBonus;
};

/**
 * Validates if a fortify move is legal.
 * Errors are stable English strings (consumed by tests and i18n layer);
 * UI is responsible for translation.
 */
export const validateFortify = (source: Territory, target: Territory, amount: number, playerId: string): boolean => {
  if (source.ownerId !== playerId) {
    throw new Error('You do not own the source territory');
  }
  if (target.ownerId !== playerId) {
    throw new Error('Cannot fortify enemy territory');
  }
  if (!source.connections.includes(target.id)) {
    throw new Error('Territories are not connected');
  }
  if (amount <= 0) {
    throw new Error('Must move at least 1 army');
  }
  if (amount >= source.armies) {
    throw new Error('Must leave at least 1 army behind');
  }

  return true;
};
