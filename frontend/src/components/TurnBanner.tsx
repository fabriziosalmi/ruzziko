import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { audioManager } from '../lib/audio';
import { Swords, Plus, ArrowRight, ShieldAlert, Hourglass, MoveRight } from 'lucide-react';

const PHASE_VERB: Record<string, { verb: string; icon: LucideIcon; tone: string }> = {
  DRAFT:        { verb: 'Schiera rinforzi',     icon: Plus,        tone: 'from-amber-500 to-orange-600' },
  ATTACK:       { verb: 'Scegli un attacco',    icon: Swords,      tone: 'from-red-500 to-rose-700' },
  DEFEND:       { verb: 'Difenditi',            icon: ShieldAlert, tone: 'from-rose-500 to-red-700' },
  POST_CONQUEST:{ verb: 'Sposta le armate',     icon: MoveRight,   tone: 'from-emerald-500 to-green-700' },
  FORTIFY:      { verb: 'Sposta o termina',     icon: ArrowRight,  tone: 'from-blue-500 to-indigo-700' },
  SETUP:        { verb: 'Schieramento iniziale',icon: Plus,        tone: 'from-amber-400 to-amber-600' },
};

/**
 * Top-of-the-screen banner that makes it impossible to miss whose turn it is and
 * which phase we're in. Shows a live countdown if `turnTimerSeconds` is set.
 */
export const TurnBanner = () => {
  const gameData = useGameStore(s => s.gameData);
  const username = useGameStore(s => s.user?.username);
  const grantTime = useGameStore(s => s.grantTime);
  const [now, setNow] = useState(() => Date.now());
  const prevSpotlightRef = useRef<boolean>(false);
  const prevPhaseRef = useRef<string | null>(null);

  const active = gameData?.players[gameData.currentPlayerIndex];
  const isMyTurn = Boolean(active && active.id === username);
  const isMeDefender = gameData?.pendingAttack?.defenderId === username;
  const spotlightIsMe = gameData?.phase === 'DEFEND' ? isMeDefender : isMyTurn;

  // Tick once per second only when the banner needs a countdown and tab is visible.
  useEffect(() => {
    if (!gameData?.settings.turnTimerSeconds || gameData.paused) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'hidden') setNow(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, [gameData?.settings.turnTimerSeconds, gameData?.paused]);

  // Play audio cues on turn start / victory transitions.
  useEffect(() => {
    const phase = gameData?.phase ?? null;
    if (phase === 'FINISHED' && prevPhaseRef.current && prevPhaseRef.current !== 'FINISHED') {
      audioManager.playVictory();
    } else if (phase && phase !== 'SETUP' && phase !== 'FINISHED' && spotlightIsMe && !prevSpotlightRef.current) {
      audioManager.playTurnStart();
    }
    prevSpotlightRef.current = spotlightIsMe;
    prevPhaseRef.current = phase;
  }, [gameData?.phase, spotlightIsMe]);

  // Reactive tab title so players on another tab notice immediately when it's their turn.
  useEffect(() => {
    const baseTitle = 'Ruzziko — Tactical Conquest Engine';
    if (gameData && gameData.phase !== 'SETUP' && gameData.phase !== 'FINISHED' && !gameData.paused && spotlightIsMe) {
      document.title = '● Tocca a te! — Ruzziko';
    } else {
      document.title = baseTitle;
    }
    return () => {
      document.title = baseTitle;
    };
  }, [gameData, spotlightIsMe]);

  if (!gameData) return null;
  if (gameData.phase === 'FINISHED') return null;

  if (!active) return null;

  // During DEFEND, the spotlight should be on the defender, not the attacker.
  const spotlightPlayer = gameData.phase === 'DEFEND'
    ? gameData.players.find(p => p.id === gameData.pendingAttack?.defenderId) ?? active
    : active;

  const phaseInfo = PHASE_VERB[gameData.phase] ?? PHASE_VERB.SETUP!;
  const Icon = phaseInfo.icon;

  let secondsLeft: number | null = null;
  if (gameData.settings.turnTimerSeconds && gameData.turnStartedAt && gameData.phase !== 'SETUP') {
    const elapsed = (now - gameData.turnStartedAt) / 1000;
    secondsLeft = Math.max(0, Math.ceil(gameData.settings.turnTimerSeconds - elapsed));
  }

  const playerLabel = spotlightIsMe ? 'TOCCA A TE' : `Turno di ${spotlightPlayer.name}`;

  return (
    <div
      className={`relative w-full px-6 py-3 text-white shadow-lg overflow-hidden bg-gradient-to-r ${phaseInfo.tone} ${spotlightIsMe ? 'animate-pulse-soft' : ''}`}
      style={{
        boxShadow: spotlightIsMe ? `0 0 0 2px ${spotlightPlayer.color}, 0 4px 12px rgba(0,0,0,.4)` : undefined,
      }}
      role="status"
      aria-live="polite"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full border-2 border-white/40 shadow-inner shrink-0"
            style={{ backgroundColor: spotlightPlayer.color }}
            aria-label={`Colore di ${spotlightPlayer.name}`}
          />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-80">
              {playerLabel}
            </div>
            <div className="font-black text-xl tracking-tight flex items-center gap-2 truncate">
              <Icon size={20} className="shrink-0" />
              {phaseInfo.verb}
            </div>
          </div>
        </div>

        {secondsLeft !== null && (
          <div className="flex items-center gap-2 shrink-0">
            {!spotlightIsMe && secondsLeft <= 20 && !gameData.paused && gameData.id && (
              <button
                type="button"
                onClick={() => grantTime(gameData.id)}
                className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-wider shadow transition-colors"
                title={`Concedi 60 secondi extra a ${spotlightPlayer.name}`}
              >
                +60s
              </button>
            )}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/30 backdrop-blur ${secondsLeft <= 10 ? 'text-amber-200 animate-pulse' : ''}`}>
              <Hourglass size={16} />
              <span className="font-mono font-black tabular-nums text-lg">
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
