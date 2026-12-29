import { Player } from './Player';
import { Territory, Continent } from './Map';
import { getMapData, MapId } from './MapFactory';
import { calculateReinforcements } from './Rules';
import { Objective, buildObjectivePool, assignObjectives } from './Objectives';
import { Card, buildDeck } from './Cards';

export type GamePhase = 'SETUP' | 'DRAFT' | 'ATTACK' | 'DEFEND' | 'POST_CONQUEST' | 'FORTIFY' | 'FINISHED';
export type SetupSubPhase = 'CLAIM' | 'REINFORCE' | null;

export interface GameSettings {
  randomSetup: boolean;
  turnTimerSeconds: number | null;
  maxDefenderDice?: 2 | 3;
}

export interface GameLog {
  time: number;
  msg: string;
}

export interface PendingAttack {
  attackerId: string;
  defenderId: string | null;
  sourceTerritoryId: string;
  targetTerritoryId: string;
  attackerDice: number[];
  movingArmies: number;
}

export interface PendingMove {
  sourceTerritoryId: string;
  targetTerritoryId: string;
  minArmies: number;
  maxArmies: number;
}

// Standard Risiko initial-army count per player.
const INITIAL_ARMIES_BY_PLAYER_COUNT: Record<number, number> = {
  2: 40, 3: 35, 4: 30, 5: 25, 6: 20, 7: 18, 8: 16
};

const shuffle = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

export class Game {
  public id: string;
  public players: Player[] = [];
  public currentPlayerIndex: number = 0;
  public phase: GamePhase = 'SETUP';
  public continents: Continent[] = [];
  public territories: Territory[] = [];
  public mapId: string | null = null;
  public deck: Card[] = [];
  public discard: Card[] = [];
  public logs: GameLog[] = [];
  public settings: GameSettings = {
    randomSetup: true,
    turnTimerSeconds: null
  };

  public pendingAttack: PendingAttack | null = null;
  public pendingMove: PendingMove | null = null;
  public turnStartedAt: number = 0;
  public winnerId: string | null = null;
  public paused: boolean = false;
  public pausedBy: string | null = null;
  public voiceUrl: string | null = null;
  public hostId: string | null = null;
  public diceStats: Record<string, { rolls: number; sum: number }> = {};

  // Manual SETUP bookkeeping
  public setupSubPhase: SetupSubPhase = null;
  // Per-player remaining initial armies during the REINFORCE sub-phase.
  public setupArmiesRemaining: Record<string, number> = {};

  constructor(id: string = '') {
    this.id = id;
  }

  addLog(msg: string) {
    this.logs.push({ time: Date.now(), msg });
    if (this.logs.length > 50) this.logs.shift();
  }

  recordDiceRolls(playerId: string | null | undefined, dice: number[]) {
    if (!playerId || dice.length === 0) return;
    const entry = this.diceStats[playerId] ?? { rolls: 0, sum: 0 };
    entry.rolls += dice.length;
    entry.sum += dice.reduce((acc, v) => acc + v, 0);
    this.diceStats[playerId] = entry;
  }

  addPlayer(player: Player) {
    this.players.push(player);
  }

  start(mapId: MapId = 'world', settings?: Partial<GameSettings>) {
    // Reject double-start. Without this guard, a quick double-click on
    // "Avvia partita" would wipe an in-progress game silently.
    if (this.phase !== 'SETUP' || this.mapId !== null) {
      throw new Error('La partita è già iniziata');
    }
    if (this.players.length < 2 || this.players.length > 8) {
      throw new Error('A game requires between 2 and 8 players');
    }

    this.settings = { randomSetup: true, turnTimerSeconds: null, ...(settings || {}) };

    const mapData = getMapData(mapId);
    this.mapId = mapData.id;
    this.continents = mapData.continents;
    this.territories = mapData.territories.map(t => Object.assign(Object.create(Object.getPrototypeOf(t)), t, {
      connections: [...t.connections],
      ownerId: null,
      armies: 0
    }));

    this.currentPlayerIndex = 0;
    this.deck = buildDeck(this.territories.map(t => t.id));
    this.discard = [];

    // Continent-aware random objective per player
    const pool = buildObjectivePool(mapData, this.players.map(p => p.color));
    const assignments = assignObjectives(pool, this.players);
    this.players.forEach(p => {
      p.objective = assignments.get(p.id) ?? null;
      p.cards = [];
      p.conqueredThisTurn = false;
    });

    const initialPerPlayer = INITIAL_ARMIES_BY_PLAYER_COUNT[this.players.length] ?? 20;

    if (this.settings.randomSetup) {
      const shuffledTerritories = shuffle(this.territories);
      shuffledTerritories.forEach((t, i) => {
        const player = this.players[i % this.players.length];
        if (player) {
          t.ownerId = player.id;
          t.armies = 1;
        }
      });

      // Distribute remaining initial armies (Risiko standard) on owned territories.
      this.players.forEach(p => {
        const owned = this.territories.filter(t => t.ownerId === p.id);
        if (owned.length === 0) return;
        let remaining = Math.max(0, initialPerPlayer - owned.length);
        let idx = 0;
        while (remaining > 0) {
          owned[idx % owned.length]!.armies += 1;
          idx++;
          remaining--;
        }
      });

      this.phase = 'DRAFT';
      this.setupSubPhase = null;
      this.prepareTurn();
    } else {
      // Manual SETUP: claim territories round-robin, then reinforce armies round-robin.
      this.setupSubPhase = 'CLAIM';
      this.setupArmiesRemaining = {};
      this.players.forEach(p => { this.setupArmiesRemaining[p.id] = initialPerPlayer; });
      this.phase = 'SETUP';
    }
  }

  /**
   * Manual SETUP placement. During CLAIM the player takes an unowned territory
   * (placing 1 army). During REINFORCE they add 1 army to an already-owned
   * territory. Throws on invalid moves; returns the (possibly new) sub-phase.
   */
  placeSetupArmy(playerId: string, territoryId: string): SetupSubPhase {
    if (this.phase !== 'SETUP') throw new Error('Not in SETUP phase');
    const player = this.players[this.currentPlayerIndex];
    if (!player || player.id !== playerId) throw new Error('Not your turn');
    const territory = this.territories.find(t => t.id === territoryId);
    if (!territory) throw new Error('Unknown territory');

    if (this.setupSubPhase === 'CLAIM') {
      if (territory.ownerId !== null) throw new Error('Territory already claimed');
      territory.ownerId = playerId;
      territory.armies = 1;
      this.setupArmiesRemaining[playerId] = (this.setupArmiesRemaining[playerId] ?? 0) - 1;
    } else if (this.setupSubPhase === 'REINFORCE') {
      if (territory.ownerId !== playerId) throw new Error('Not your territory');
      if ((this.setupArmiesRemaining[playerId] ?? 0) <= 0) throw new Error('No setup armies left');
      territory.armies += 1;
      this.setupArmiesRemaining[playerId] = (this.setupArmiesRemaining[playerId] ?? 0) - 1;
    } else {
      throw new Error('SETUP sub-phase not active');
    }

    // Advance the active player. If we just finished CLAIM (no unowned left), switch.
    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;

    if (this.setupSubPhase === 'CLAIM') {
      const stillUnowned = this.territories.some(t => t.ownerId === null);
      if (!stillUnowned) {
        this.setupSubPhase = 'REINFORCE';
        // Skip players who already have 0 setup armies remaining (handled below)
      }
    }

    // Skip players who have 0 armies left in REINFORCE; if no one has any, start the game.
    if (this.setupSubPhase === 'REINFORCE') {
      let attempts = 0;
      while (attempts < this.players.length && (this.setupArmiesRemaining[this.players[this.currentPlayerIndex]!.id] ?? 0) <= 0) {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        attempts++;
      }
      const everyoneDone = this.players.every(p => (this.setupArmiesRemaining[p.id] ?? 0) <= 0);
      if (everyoneDone) {
        // Setup complete: kick off the actual game.
        this.setupSubPhase = null;
        this.currentPlayerIndex = 0;
        this.phase = 'DRAFT';
        this.prepareTurn();
      }
    }

    return this.setupSubPhase;
  }

  nextTurn() {
    // Capture the player who just finished their turn BEFORE skipping any
    // eliminated players, so conquering a territory still awards a card.
    const previousPlayer = this.players[this.currentPlayerIndex];

    let loopCount = 0;
    do {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
      loopCount++;

      if (loopCount > this.players.length) {
        this.phase = 'FINISHED';
        this.pendingAttack = null;
        this.pendingMove = null;
        return;
      }

      const nextPlayer = this.players[this.currentPlayerIndex];
      if (nextPlayer) {
        const hasTerritories = this.territories.some(t => t.ownerId === nextPlayer.id);
        if (hasTerritories) break;
      }
    } while (true);

    if (previousPlayer && previousPlayer.conqueredThisTurn) {
      const drawn = this.drawCard();
      if (drawn) {
        previousPlayer.cards.push(drawn);
        this.addLog(`${previousPlayer.name} pesca una carta (totale: ${previousPlayer.cards.length}).`);
      }
      previousPlayer.conqueredThisTurn = false;
    }

    this.pendingAttack = null;
    this.pendingMove = null;
    this.phase = 'DRAFT';
    this.turnStartedAt = Date.now();
    this.prepareTurn();
  }

  prepareTurn() {
    const currentPlayer = this.players[this.currentPlayerIndex];
    if (currentPlayer) {
      let ownedTerritoriesCount = 0;
      const byContinent = new Map<string, Territory[]>();
      for (const t of this.territories) {
        if (t.ownerId === currentPlayer.id) ownedTerritoriesCount += 1;
        const bucket = byContinent.get(t.continentId);
        if (bucket) bucket.push(t);
        else byContinent.set(t.continentId, [t]);
      }
      const ownedContinents = this.continents.filter(c => {
        const continentTerritories = byContinent.get(c.id);
        return Boolean(continentTerritories && continentTerritories.length > 0 && continentTerritories.every(t => t.ownerId === currentPlayer.id));
      });

      currentPlayer.armiesToPlace = calculateReinforcements(ownedTerritoriesCount, ownedContinents);
      this.turnStartedAt = Date.now();
    }
  }

  drawCard(): Card | null {
    if (this.deck.length === 0 && this.discard.length > 0) {
      this.deck = this.discard;
      this.discard = [];
      // Shuffle the recycled discard pile.
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j]!, this.deck[i]!];
      }
    }
    return this.deck.pop() ?? null;
  }
}
