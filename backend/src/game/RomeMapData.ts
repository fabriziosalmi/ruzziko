import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

// Auto-generated from maps/rome.svg via scripts/parseRome.ts. Do not hand-edit:
// regenerate with `npx ts-node scripts/parseRome.ts`.

export const getRomeMap = (): MapData => {
  return {
    id: 'rome',
    name: 'Roma',
    continents: [
      new Continent('CENTRO', 'Centro Storico (Rioni)', 5, ['R.XXI','R.XVII','R.XX','R.XIII','R.II','R.XIV','R.X','R.IV','R.XVIII','R.XIX','R.III','R.XV','R.XVI','R.I','R.VI','R.IX','R.V','R.XXII','R.VII','R.XII','R.XI','R.VIII']),
      new Continent('NORD', 'Roma Nord', 4, ['Q.IV','Q.I','Q.XVI','Q.XV','Q.II','Q.III','Q.XVIII','Q.XVII']),
      new Continent('EST', 'Roma Est', 4, ['Q.XXIII','Q.XXIV','Q.XXII','Q.VII','Q.VI','Q.VIII','Q.V']),
      new Continent('SUD_EST', 'Roma Sud-Est', 4, ['Q.XXV','Q.IX','Q.XXVIII','Q.XXVI','Q.XX','Q.XI','Q.XIX','Q.X']),
      new Continent('OVEST', 'Roma Ovest', 3, ['Q.XII','Q.XIII','Q.XXVII','Q.XIV']),
      new Continent('LITORALE', 'Litorale & EUR', 3, ['Q.XXXV','Q.XXXIV','Q.XXXIII','Q.XXXII','Q.XXXI','Q.XXI','Q.XXIX','Q.XXX'])
    ],
    territories: [
      new Territory('R.I', 'Monti', 'CENTRO', ['Q.IX','Q.V','Q.VI','Q.VIII','R.II','R.III','R.IV','R.IX','R.X','R.XII','R.XIX','R.XV','R.XVIII','R.XXI']),
      new Territory('R.II', 'Trevi', 'CENTRO', ['R.I','R.III','R.IV','R.IX','R.X','R.XI','R.XIII','R.XVI','R.XVII','R.XVIII']),
      new Territory('R.III', 'Colonna', 'CENTRO', ['R.I','R.II','R.IV','R.IX','R.VII','R.VIII','R.XIII','R.XVI']),
      new Territory('R.IV', 'Campo Marzio', 'CENTRO', ['Q.I','Q.II','Q.III','Q.XV','R.I','R.II','R.III','R.V','R.VI','R.VIII','R.XIII','R.XVI','R.XXII']),
      new Territory('R.V', 'Ponte', 'CENTRO', ['R.IV','R.VI','R.VII','R.VIII','R.XIII','R.XIV','R.XXII']),
      new Territory('R.VI', 'Parione', 'CENTRO', ['R.IV','R.V','R.VII','R.VIII','R.XI','R.XIII','R.XIV']),
      new Territory('R.VII', 'Regola', 'CENTRO', ['Q.XII','R.III','R.IX','R.V','R.VI','R.VIII','R.XI','R.XII','R.XIII']),
      new Territory('R.VIII', 'Sant Eustachio', 'CENTRO', ['R.III','R.IV','R.IX','R.V','R.VI','R.VII','R.XI','R.XIII','R.XXII']),
      new Territory('R.IX', 'Pigna', 'CENTRO', ['R.I','R.II','R.III','R.VII','R.VIII','R.X','R.XI','R.XIII']),
      new Territory('R.X', 'Campitelli', 'CENTRO', ['R.I','R.II','R.IX','R.XI','R.XII','R.XIII','R.XIX','R.XXI']),
      new Territory('R.XI', 'Sant Angelo', 'CENTRO', ['R.II','R.IX','R.VI','R.VII','R.VIII','R.X','R.XII','R.XIII']),
      new Territory('R.XII', 'Ripa', 'CENTRO', ['Q.XI','Q.XII','R.I','R.VII','R.X','R.XI','R.XIII','R.XIX','R.XX','R.XXI']),
      new Territory('R.XIII', 'Trastevere', 'CENTRO', ['Q.XI','Q.XII','Q.XIII','Q.XIV','R.II','R.III','R.IV','R.IX','R.V','R.VI','R.VII','R.VIII','R.X','R.XI','R.XII','R.XIV','R.XX','R.XXI']),
      new Territory('R.XIV', 'Borgo', 'CENTRO', ['Q.XIII','Q.XIV','R.V','R.VI','R.XIII','R.XXII']),
      new Territory('R.XV', 'Esquilino', 'CENTRO', ['Q.IX','Q.V','Q.VI','Q.VII','Q.VIII','R.I','R.XIX','R.XVI','R.XVII','R.XVIII','R.XXI']),
      new Territory('R.XVI', 'Ludovisi', 'CENTRO', ['Q.III','Q.IV','R.II','R.III','R.IV','R.XV','R.XVII','R.XVIII']),
      new Territory('R.XVII', 'Sallustiano', 'CENTRO', ['Q.III','Q.IV','Q.V','R.II','R.XV','R.XVI','R.XVIII']),
      new Territory('R.XVIII', 'Castro Pretorio', 'CENTRO', ['Q.III','Q.IV','Q.V','Q.VI','R.I','R.II','R.XV','R.XVI','R.XVII']),
      new Territory('R.XIX', 'Celio', 'CENTRO', ['Q.IX','Q.X','Q.XX','R.I','R.X','R.XII','R.XV','R.XXI']),
      new Territory('R.XX', 'Testaccio', 'CENTRO', ['Q.X','Q.XI','Q.XII','Q.XX','R.XII','R.XIII','R.XXI']),
      new Territory('R.XXI', 'San Saba', 'CENTRO', ['Q.IX','Q.X','Q.XX','R.I','R.X','R.XII','R.XIII','R.XIX','R.XV','R.XX']),
      new Territory('R.XXII', 'Prati', 'CENTRO', ['Q.I','Q.III','Q.XIII','Q.XIV','Q.XV','R.IV','R.V','R.VIII','R.XIV']),
      new Territory('Q.I', 'Flaminio', 'NORD', ['Q.II','Q.III','Q.XIII','Q.XV','Q.XVIII','R.IV','R.XXII']),
      new Territory('Q.II', 'Parioli', 'NORD', ['Q.I','Q.III','Q.IV','Q.V','Q.XV','Q.XVII','Q.XVIII','R.IV']),
      new Territory('Q.III', 'Pinciano', 'NORD', ['Q.I','Q.II','Q.IV','Q.XV','Q.XVII','R.IV','R.XVI','R.XVII','R.XVIII','R.XXII']),
      new Territory('Q.IV', 'Salario', 'NORD', ['Q.II','Q.III','Q.V','Q.XVII','R.XVI','R.XVII','R.XVIII']),
      new Territory('Q.V', 'Nomentano', 'EST', ['Q.II','Q.IV','Q.VI','Q.XVI','Q.XVII','Q.XXI','R.I','R.XV','R.XVII','R.XVIII']),
      new Territory('Q.VI', 'Tiburtino', 'EST', ['Q.V','Q.VII','Q.XXI','Q.XXII','R.I','R.XV','R.XVIII']),
      new Territory('Q.VII', 'Prenestino Labicano', 'EST', ['Q.IX','Q.VI','Q.VIII','Q.XIX','Q.XX','Q.XXII','Q.XXIV','R.XV']),
      new Territory('Q.VIII', 'Tuscolano', 'EST', ['Q.IX','Q.VII','Q.XIX','Q.XX','Q.XXIV','Q.XXV','Q.XXVI','R.I','R.XV']),
      new Territory('Q.IX', 'Appio Latino', 'SUD_EST', ['Q.VII','Q.VIII','Q.X','Q.XX','Q.XXVI','R.I','R.XIX','R.XV','R.XXI']),
      new Territory('Q.X', 'Ostiense', 'SUD_EST', ['Q.IX','Q.XI','Q.XII','Q.XX','Q.XXXII','R.XIX','R.XX','R.XXI']),
      new Territory('Q.XI', 'Portuense', 'SUD_EST', ['Q.X','Q.XII','Q.XX','Q.XXXII','R.XII','R.XIII','R.XX']),
      new Territory('Q.XII', 'Gianicolense', 'OVEST', ['Q.X','Q.XI','Q.XIII','R.VII','R.XII','R.XIII','R.XX']),
      new Territory('Q.XIII', 'Aurelio', 'OVEST', ['Q.I','Q.XII','Q.XIV','Q.XV','Q.XXVII','R.XIII','R.XIV','R.XXII']),
      new Territory('Q.XIV', 'Trionfale', 'OVEST', ['Q.XIII','Q.XV','Q.XXVII','R.XIII','R.XIV','R.XXII']),
      new Territory('Q.XV', 'Della Vittoria', 'NORD', ['Q.I','Q.II','Q.III','Q.XIII','Q.XIV','Q.XVIII','R.IV','R.XXII']),
      new Territory('Q.XVI', 'Monte Sacro', 'NORD', ['Q.V','Q.XVII','Q.XXI','Q.XXVIII']),
      new Territory('Q.XVII', 'Trieste', 'NORD', ['Q.II','Q.III','Q.IV','Q.V','Q.XVI','Q.XVIII','Q.XXI']),
      new Territory('Q.XVIII', 'Tor Di Quinto', 'NORD', ['Q.I','Q.II','Q.XV','Q.XVII']),
      new Territory('Q.XIX', 'Prenestino Centocelle', 'SUD_EST', ['Q.VII','Q.VIII','Q.XXII','Q.XXIII','Q.XXIV']),
      new Territory('Q.XX', 'Ardeatino', 'SUD_EST', ['Q.IX','Q.VII','Q.VIII','Q.X','Q.XI','Q.XXVI','Q.XXXI','Q.XXXII','R.XIX','R.XX','R.XXI']),
      new Territory('Q.XXI', 'Pietralata', 'LITORALE', ['Q.V','Q.VI','Q.XVI','Q.XVII','Q.XXII','Q.XXIX','Q.XXVIII','Q.XXX']),
      new Territory('Q.XXII', 'Collatino', 'EST', ['Q.VI','Q.VII','Q.XIX','Q.XXI','Q.XXIII','Q.XXIX']),
      new Territory('Q.XXIII', 'Alessandrino', 'EST', ['Q.XIX','Q.XXII','Q.XXIV']),
      new Territory('Q.XXIV', 'Don Bosco', 'EST', ['Q.VII','Q.VIII','Q.XIX','Q.XXIII','Q.XXV','Q.XXVI']),
      new Territory('Q.XXV', 'Appio Claudio', 'SUD_EST', ['Q.VIII','Q.XXIV','Q.XXVI']),
      new Territory('Q.XXVI', 'Appio Pignatelli', 'SUD_EST', ['Q.IX','Q.VIII','Q.XX','Q.XXIV','Q.XXV']),
      new Territory('Q.XXVII', 'Primavalle', 'OVEST', ['Q.XIII','Q.XIV']),
      new Territory('Q.XXVIII', 'Monte Sacro Alto', 'SUD_EST', ['Q.XVI','Q.XXI','Q.XXIX','Q.XXX']),
      new Territory('Q.XXIX', 'Ponte Mammolo', 'LITORALE', ['Q.XXI','Q.XXII','Q.XXVIII','Q.XXX']),
      new Territory('Q.XXX', 'San Basilio', 'LITORALE', ['Q.XXI','Q.XXIX','Q.XXVIII']),
      new Territory('Q.XXXI', 'Giuliano Dalmata', 'LITORALE', ['Q.XX','Q.XXXII']),
      new Territory('Q.XXXII', 'Europa', 'LITORALE', ['Q.X','Q.XI','Q.XX','Q.XXXI','Q.XXXV']),
      new Territory('Q.XXXIII', 'Lido Di Ostia Ponente', 'LITORALE', ['Q.XXXIV']),
      new Territory('Q.XXXIV', 'Lido Di Ostia Levante', 'LITORALE', ['Q.XXXIII','Q.XXXV']),
      new Territory('Q.XXXV', 'Lido Di Castel Fusano', 'LITORALE', ['Q.XXXII','Q.XXXIV'])
    ]
  };
};
