export class Territory {
  public ownerId: string | null = null;
  public armies: number = 0;

  constructor(
    public id: string,
    public name: string,
    public continentId: string,
    public connections: string[] = []
  ) {}
}

export class Continent {
  constructor(
    public id: string,
    public name: string,
    public bonusArmies: number,
    public territoryIds: string[] = []
  ) {}
}
