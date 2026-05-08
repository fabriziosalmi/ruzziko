import React from 'react';

interface DiceProps {
  value: number;
  color?: 'red' | 'blue';
  isRolling?: boolean;
}

export const Dice: React.FC<DiceProps> = ({ value, color = 'red', isRolling = false }) => {
  const getPips = (val: number) => {
    switch (val) {
      case 1: return <circle cx="50" cy="50" r="10" fill="currentColor" />;
      case 2: return (
        <>
          <circle cx="25" cy="25" r="10" fill="currentColor" />
          <circle cx="75" cy="75" r="10" fill="currentColor" />
        </>
      );
      case 3: return (
        <>
          <circle cx="25" cy="25" r="10" fill="currentColor" />
          <circle cx="50" cy="50" r="10" fill="currentColor" />
          <circle cx="75" cy="75" r="10" fill="currentColor" />
        </>
      );
      case 4: return (
        <>
          <circle cx="25" cy="25" r="10" fill="currentColor" />
          <circle cx="75" cy="25" r="10" fill="currentColor" />
          <circle cx="25" cy="75" r="10" fill="currentColor" />
          <circle cx="75" cy="75" r="10" fill="currentColor" />
        </>
      );
      case 5: return (
        <>
          <circle cx="25" cy="25" r="10" fill="currentColor" />
          <circle cx="75" cy="25" r="10" fill="currentColor" />
          <circle cx="50" cy="50" r="10" fill="currentColor" />
          <circle cx="25" cy="75" r="10" fill="currentColor" />
          <circle cx="75" cy="75" r="10" fill="currentColor" />
        </>
      );
      case 6: return (
        <>
          <circle cx="25" cy="20" r="10" fill="currentColor" />
          <circle cx="75" cy="20" r="10" fill="currentColor" />
          <circle cx="25" cy="50" r="10" fill="currentColor" />
          <circle cx="75" cy="50" r="10" fill="currentColor" />
          <circle cx="25" cy="80" r="10" fill="currentColor" />
          <circle cx="75" cy="80" r="10" fill="currentColor" />
        </>
      );
      default: return null;
    }
  };

  const bgClass = color === 'red' 
    ? 'bg-gradient-to-br from-red-500 to-red-800 border-red-900 text-white shadow-red-900/50' 
    : 'bg-gradient-to-br from-blue-500 to-blue-800 border-blue-900 text-white shadow-blue-900/50';

  return (
    <div 
      className={`relative w-10 h-10 rounded-xl border-b-[4px] border-r-[2px] shadow-lg flex items-center justify-center transition-transform duration-300 ${bgClass} ${isRolling ? 'animate-bounce' : 'hover:-translate-y-1 hover:rotate-6'}`}
    >
      {/* Glossy highlight effect for 3D realism */}
      <div className="absolute inset-0 bg-white/20 rounded-xl opacity-50 pointer-events-none" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 30%, 0 100%)' }}></div>
      
      {/* Pips */}
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md z-10 relative">
        {getPips(value)}
      </svg>
    </div>
  );
};
