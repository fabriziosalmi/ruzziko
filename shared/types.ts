// Types shared between backend and frontend.
// Plain interfaces only — no runtime classes — so the file is freely
// importable from either side without bringing in cross-package code.

export type GamePhase = 'SETUP' | 'DRAFT' | 'ATTACK' | 'DEFEND' | 'POST_CONQUEST' | 'FORTIFY' | 'FINISHED';
export type SetupSubPhase = 'CLAIM' | 'REINFORCE' | null;
export type PlayerType = 'HUMAN' | 'AI';
export type AIDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | null;
export type CardSymbol = 'CANNON' | 'INFANTRY' | 'CAVALRY' | 'JOLLY';

export interface TerritoryDTO {
  id: string;
  name: string;
  continentId: string;
  connections: string[];
  ownerId: string | null;
  armies: number;
}

export interface ContinentDTO {
  id: string;
  name: string;
  bonusArmies: number;
  territoryIds: string[];
}

export interface CardDTO {
  symbol: CardSymbol;
  territoryId: string | null;
}

export interface ObjectiveDTO {
  id: string;
  description: string;
  type: 'TERRITORIES' | 'CONTINENTS' | 'ELIMINATE_COLOR';
  targetCount?: number;
  targetContinents?: string[];
  targetColor?: string;
}

export interface PlayerDTO {
  id: string;
  name: string;
  color: string;
  type: PlayerType;
  difficulty: AIDifficulty;
  armiesToPlace: number;
  objective: ObjectiveDTO | null;
  // Only populated for the local player; opponents always get `[]`.
  cards: CardDTO[];
  // Always present (public info — opponents can see how many cards each player holds).
  cardsCount: number;
  conqueredThisTurn: boolean;
}

export interface PendingMoveDTO {
  sourceTerritoryId: string;
  targetTerritoryId: string;
  minArmies: number;
  maxArmies: number;
}

export interface PendingAttackDTO {
  attackerId: string;
  defenderId: string | null;
  sourceTerritoryId: string;
  targetTerritoryId: string;
  attackerDice: number[];
  attackerDiceCount: number;
  movingArmies: number;
}

export interface GameLogDTO {
  time: number;
  msg: string;
}

export interface GameStateDTO {
  id: string;
  players: PlayerDTO[];
  currentPlayerIndex: number;
  phase: GamePhase;
  continents: ContinentDTO[];
  territories: TerritoryDTO[];
  mapId: string | null;
  logs: GameLogDTO[];
  settings: {
    randomSetup: boolean;
    turnTimerSeconds: number | null;
    maxDefenderDice?: 2 | 3;
  };
  deckCount?: number;
  discardCount?: number;
  pendingAttack: PendingAttackDTO | null;
  pendingMove: PendingMoveDTO | null;
  turnStartedAt: number;
  winnerId: string | null;
  paused?: boolean;
  pausedBy?: string | null;
  voiceUrl?: string | null;
  hostId?: string | null;
  diceStats?: Record<string, { rolls: number; sum: number }>;
  setupSubPhase: SetupSubPhase;
  setupArmiesRemaining: Record<string, number>;
}

export interface AuthUserDTO {
  id: string;
  username: string;
  email: string | null;
  role: string;
  elo: number;
}
