import { useEffect, useState, useRef } from 'react';
import { Dice } from './Dice';

interface RollingDiceProps {
  value: number;
  color?: 'red' | 'blue';
  /** Slight stagger so multiple dice in a row feel less synchronous. */
  delayMs?: number;
}

const ROLL_DURATION_MS = 600;
const TICK_MS = 60;

/**
 * Wraps `<Dice />` so that each new value is animated with a brief shake +
 * rapidly-changing face for ~0.6s before settling on the real number. The
 * effect runs once per mount or whenever `value` changes.
 */
export const RollingDice = ({ value, color = 'red', delayMs = 0 }: RollingDiceProps) => {
  const [shown, setShown] = useState<number>(value);
  const [rolling, setRolling] = useState(true);
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
    setTimeout(() => setRolling(true), 0);
    let stopped = false;
    const startTimer = setTimeout(() => {
      const tick = setInterval(() => {
        setShown((1 + Math.floor(Math.random() * 6)));
      }, TICK_MS);
      const settle = setTimeout(() => {
        clearInterval(tick);
        if (!stopped) {
          setShown(valueRef.current);
          setRolling(false);
        }
      }, ROLL_DURATION_MS);
      // Cleanup nested timers if the component unmounts mid-roll
      return () => { clearInterval(tick); clearTimeout(settle); };
    }, delayMs);
    return () => { stopped = true; clearTimeout(startTimer); };
  }, [value, delayMs]);

  return (
    <div className={rolling ? 'animate-dice-shake' : ''}>
      <Dice value={shown} color={color} />
    </div>
  );
};
