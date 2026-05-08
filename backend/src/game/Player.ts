import { Objective } from './Objectives';
import { Card } from './Cards';

export type PlayerType = 'HUMAN' | 'AI';
export type AIDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | null;

export class Player {
  public objective: Objective | null = null;
  public cards: Card[] = [];
  // Set to true when player conquers any territory in the current turn — gates card draw.
  public conqueredThisTurn: boolean = false;

  constructor(
    public id: string,
    public name: string,
    public color: string,
    public type: PlayerType = 'HUMAN',
    public difficulty: AIDifficulty = null,
    public armiesToPlace: number = 0
  ) {}
}
