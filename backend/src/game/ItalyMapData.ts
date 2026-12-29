import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

export const getItalyMap = (): MapData => {
  return {
    id: 'italy',
    name: 'Italia',
    continents: [
      new Continent('IT', 'Italia', 5, [
        'FR-H',
        'MT',
        'SM',
        'VA',
        'IT-21',
        'IT-23',
        'IT-25',
        'IT-32',
        'IT-34',
        'IT-36',
        'IT-42',
        'IT-45',
        'IT-52',
        'IT-55',
        'IT-57',
        'IT-62',
        'IT-65',
        'IT-67',
        'IT-72',
        'IT-75',
        'IT-77',
        'IT-78',
        'IT-82',
        'IT-88'
      ])
    ],
    territories: [
      new Territory('FR-H', 'Corse', 'IT', ["IT-88","IT-42","IT-52"]),
      new Territory('MT', 'Malta', 'IT', ["IT-82"]),
      new Territory('SM', 'San Marino', 'IT', ["IT-45","IT-57"]),
      new Territory('VA', 'Vatican City', 'IT', ["IT-62"]),
      new Territory('IT-21', 'Piemonte', 'IT', ["IT-23","IT-25","IT-42","IT-45"]),
      new Territory('IT-23', 'Valle d\'Aosta', 'IT', ["IT-21"]),
      new Territory('IT-25', 'Lombardia', 'IT', ["IT-21","IT-32","IT-34","IT-45"]),
      new Territory('IT-32', 'Trentino-Alto Adige', 'IT', ["IT-25","IT-34"]),
      new Territory('IT-34', 'Veneto', 'IT', ["IT-25","IT-32","IT-45","IT-36"]),
      new Territory('IT-36', 'Friuli-Venezia Giulia', 'IT', ["IT-34"]),
      new Territory('IT-42', 'Liguria', 'IT', ["IT-21","IT-45","IT-52","FR-H"]),
      new Territory('IT-45', 'Emilia-Romagna', 'IT', ["IT-21","IT-25","IT-34","IT-42","IT-52","IT-57","SM"]),
      new Territory('IT-52', 'Toscana', 'IT', ["IT-42","IT-45","IT-57","IT-55","IT-62","FR-H"]),
      new Territory('IT-55', 'Umbria', 'IT', ["IT-52","IT-57","IT-62"]),
      new Territory('IT-57', 'Marche', 'IT', ["IT-45","IT-52","IT-55","IT-62","IT-65","SM"]),
      new Territory('IT-62', 'Lazio', 'IT', ["IT-52","IT-55","IT-57","IT-65","IT-67","IT-72","VA","IT-88"]),
      new Territory('IT-65', 'Abruzzo', 'IT', ["IT-57","IT-62","IT-67"]),
      new Territory('IT-67', 'Molise', 'IT', ["IT-65","IT-62","IT-72","IT-75"]),
      new Territory('IT-72', 'Campania', 'IT', ["IT-62","IT-67","IT-75","IT-77"]),
      new Territory('IT-75', 'Puglia', 'IT', ["IT-67","IT-72","IT-77"]),
      new Territory('IT-77', 'Basilicata', 'IT', ["IT-72","IT-75","IT-78"]),
      new Territory('IT-78', 'Calabria', 'IT', ["IT-77","IT-82"]),
      new Territory('IT-82', 'Sicilia', 'IT', ["IT-78","MT","IT-88"]),
      new Territory('IT-88', 'Sardegna', 'IT', ["FR-H","IT-62","IT-82"])
    ]
  };
};
