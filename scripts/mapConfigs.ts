export interface MapConfig {
  exclude: string[];
  aliases: Record<string, string>;
  continents: {
    id: string;
    name: string;
    bonus: number;
    territories: string[];
  }[];
  seaRoutes: [string, string][];
}

export const europeConfig: MapConfig = {
  exclude: [
    'GI', 'VA', 'SM', 'MC', 'LI', 'AD', 'SJ', 'FO', 'AX', 'IM', 'JE', 'GG', 'MT', 'CY'
  ],
  aliases: {
    'LU': 'BE', // Luxembourg into Belgium
    'XK': 'RS'  // Kosovo into Serbia (for gameplay simplicity)
  },
  continents: [
    {
      id: "EU_WEST",
      name: "Europa Occidentale",
      bonus: 5,
      territories: ['PT', 'ES', 'FR', 'IE', 'GB', 'BE', 'NL']
    },
    {
      id: "EU_CENTRAL",
      name: "Europa Centrale",
      bonus: 5,
      territories: ['DE', 'CH', 'IT', 'AT', 'CZ', 'SK', 'HU', 'PL']
    },
    {
      id: "EU_SOUTH",
      name: "Europa Meridionale",
      bonus: 4,
      territories: ['SI', 'HR', 'BA', 'ME', 'AL', 'MK', 'GR', 'BG', 'RO', 'RS']
    },
    {
      id: "EU_NORTH",
      name: "Europa Settentrionale",
      bonus: 4,
      territories: ['IS', 'NO', 'SE', 'FI', 'DK', 'EE', 'LV', 'LT']
    },
    {
      id: "EU_EAST",
      name: "Europa Orientale",
      bonus: 6,
      territories: ['RU', 'BY', 'UA', 'MD', 'GE', 'AM', 'AZ', 'TR']
    }
  ],
  seaRoutes: [
    ['IS', 'GB'],
    ['IE', 'FR'],
    ['GB', 'FR'],
    ['GB', 'NO'],
    ['SE', 'DK'],
    ['IT', 'GR'],
    ['ES', 'IT'],
    ['GR', 'TR'],
    ['TR', 'RU'],
  ]
};

export const worldConfig: MapConfig = {
  // Escludiamo decine di isole minuscole per pulire la mappa
  exclude: [
    'AQ', 'BV', 'CC', 'CX', 'FK', 'HM', 'IO', 'TF', 'UM', 'VG', 'VI', 'BQ', 'CW', 'SX',
    'AI', 'BM', 'KY', 'MS', 'PN', 'SH', 'TC', 'GS', 'WF', 'AS', 'GU', 'MP', 'PR', 'EH',
    'NU', 'TK', 'BL', 'MF', 'PM', 'YT', 'RE', 'GP', 'MQ', 'GF', 'AW', 'FO', 'GL', 'SJ',
    'AX', 'IM', 'JE', 'GG', 'GI', 'VA', 'SM', 'MC', 'LI', 'AD', 'MO', 'HK', 'TV', 'WS',
    'VU', 'TV', 'TO', 'ST', 'SC', 'SB', 'PW', 'NR', 'MV', 'MH', 'KM', 'KI', 'FM', 'CV'
  ],
  aliases: {
    // Raggruppamenti per sfoltire ulteriormente gli stati
    'LU': 'BE', 'XK': 'RS', 'RW': 'BI', 'BI': 'TZ', 'LS': 'ZA', 'SZ': 'ZA',
    'GM': 'SN', 'GW': 'SN', 'DJ': 'ET', 'ER': 'ET', 'GQ': 'GA', 'TL': 'ID',
    'BN': 'MY', 'SG': 'MY', 'KW': 'IQ', 'BH': 'SA', 'QA': 'SA', 'LB': 'SY',
    'PS': 'IL', 'CY': 'TR', 'MT': 'IT', 'JM': 'CU', 'BS': 'CU', 'HT': 'DO'
  },
  continents: [
    // Non definendoli manualmente, lo script li metterà in "Tutto" se vogliamo, ma per fare un adapter serio:
    // ...possiamo generare i continenti proceduralmente per ora, o mettere tutto in "Mondo".
  ],
  seaRoutes: [
    // Rotte classiche di Risiko
    ['BR', 'SN'], // Brasile - Africa (Senegal)
    ['US', 'RU'], // Alaska - Kamchatka (assumendo US = Alaska e RU = Kamchatka)
    ['GL', 'IS'], // Groenlandia - Islanda
    ['ID', 'AU'], // Indonesia - Australia
    ['MG', 'ZA']  // Madagascar - Sud Africa
  ]
};
