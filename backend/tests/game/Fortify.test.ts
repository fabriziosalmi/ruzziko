import { validateFortify } from '../../src/game/Rules';
import { Territory } from '../../src/game/Map';

describe('Fortify Phase Rules', () => {
  test('Cannot move more armies than present minus 1', () => {
    const t1 = new Territory('t1', 'T1', 'NA', ['t2']);
    const t2 = new Territory('t2', 'T2', 'NA', ['t1']);
    
    t1.ownerId = 'p1';
    t2.ownerId = 'p1';
    t1.armies = 5;

    // Moving 4 is valid (leaves 1)
    expect(validateFortify(t1, t2, 4, 'p1')).toBe(true);

    // Moving 5 throws
    expect(() => validateFortify(t1, t2, 5, 'p1')).toThrow('Must leave at least 1 army behind');
  });

  test('Cannot fortify to enemy territory', () => {
    const t1 = new Territory('t1', 'T1', 'NA', ['t2']);
    const t2 = new Territory('t2', 'T2', 'NA', ['t1']);
    
    t1.ownerId = 'p1';
    t2.ownerId = 'p2';
    t1.armies = 5;

    expect(() => validateFortify(t1, t2, 2, 'p1')).toThrow('Cannot fortify enemy territory');
  });

  test('Cannot fortify non-adjacent territory', () => {
    const t1 = new Territory('t1', 'T1', 'NA', ['t3']); // NOT connected to t2
    const t2 = new Territory('t2', 'T2', 'NA', ['t4']);
    
    t1.ownerId = 'p1';
    t2.ownerId = 'p1';
    t1.armies = 5;

    expect(() => validateFortify(t1, t2, 2, 'p1')).toThrow('Territories are not connected');
  });

  test('Cannot fortify from unowned territory', () => {
    const t1 = new Territory('t1', 'T1', 'NA', ['t2']);
    const t2 = new Territory('t2', 'T2', 'NA', ['t1']);
    
    t1.ownerId = 'p2'; // Player is p1
    t2.ownerId = 'p1';
    t1.armies = 5;

    expect(() => validateFortify(t1, t2, 2, 'p1')).toThrow('You do not own the source territory');
  });
});
