import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type { GameStateDTO, AuthUserDTO } from '../../../shared/types';
import { API_URL, normalizeGameId } from '../lib/api';
import { useToastStore } from './useToastStore';

interface GameState {
  socket: Socket | null;
  connected: boolean;
  token: string | null;
  user: AuthUserDTO | null;
  gameData: GameStateDTO | null;
  selectedTerritoryId: string | null;
  targetTerritoryId: string | null;
  
  // Auth & Connection
  setToken: (token: string, user: AuthUserDTO) => void;
  logout: () => void;
  connectSocket: (gameId: string) => void;
  disconnectSocket: () => void;
  
  // Map Interaction
  selectTerritory: (territoryId: string) => void;
  clearSelection: () => void;

  // Combat Animation State
  combatResult: {
    attackerId: string;
    defenderId: string;
    attackerRolls: number[];
    defenderRolls: number[];
    attackerLosses: number;
    defenderLosses: number;
    conquered: boolean;
  } | null;
  clearCombatResult: () => void;

  // Game Actions
  startGame: (gameId: string, mapId?: string, randomSetup?: boolean, turnTimerSeconds?: number | null, maxDefenderDice?: 2 | 3) => void;
  nextPhase: (gameId: string) => void;
  draftArmies: (gameId: string, territoryId: string, armies: number) => void;
  declareAttack: (gameId: string, sourceId: string, targetId: string, diceCount: number) => void;
  blitzAttack: (gameId: string, sourceId: string, targetId: string, minRemaining?: number) => void;
  defendAttack: (gameId: string, diceCount: number) => void;
  fortifyArmies: (gameId: string, sourceId: string, targetId: string, armies: number) => void;
  tradeCards: (gameId: string, cardIndices: number[]) => void;
  moveAfterConquest: (gameId: string, armies: number) => void;
  setupPlace: (gameId: string, territoryId: string) => void;
  togglePause: (gameId: string) => void;
  grantTime: (gameId: string) => void;
  setVoiceUrl: (gameId: string, voiceUrl: string | null) => void;
}

// Keep references so network/visibility listeners are cleaned up on disconnect/logout.
let detachResilienceListeners: (() => void) | null = null;

export const useGameStore = create<GameState>((set, get) => ({
  socket: null,
  connected: false,
  token: localStorage.getItem('token'),
  user: (() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      localStorage.removeItem('user');
      return null;
    }
  })(),
  gameData: null,
  selectedTerritoryId: null,
  targetTerritoryId: null,
  combatResult: null,

  setToken: (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user });
  },

  logout: () => {
    detachResilienceListeners?.();
    detachResilienceListeners = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    const { socket } = get();
    if (socket) socket.disconnect();
    set({ token: null, user: null, socket: null, connected: false, gameData: null, selectedTerritoryId: null, targetTerritoryId: null, combatResult: null });
  },

  clearCombatResult: () => set({ combatResult: null }),

  disconnectSocket: () => {
    detachResilienceListeners?.();
    detachResilienceListeners = null;
    const { socket } = get();
    if (socket) socket.disconnect();
    set({ socket: null, connected: false, gameData: null, selectedTerritoryId: null, targetTerritoryId: null, combatResult: null });
  },

  connectSocket: (gameId: string) => {
    const { user, token, socket: existingSocket } = get();
    if (!user || !token) return;

    const normalized = normalizeGameId(gameId);
    if (!normalized) {
      useToastStore.getState().push('Codice stanza non valido', 'error');
      return;
    }

    if (existingSocket) existingSocket.disconnect();

    const socket = io(API_URL, { auth: { token } });

    socket.on('connect', () => {
      set({ connected: true });
      socket.emit('join_game', { gameId: normalized, color: '', type: 'HUMAN' });
    });

    socket.on('connect_error', (err) => {
      console.error('Socket connection error:', err.message);
      if (/auth|token/i.test(err.message)) {
        useToastStore.getState().push('Sessione scaduta, accedi di nuovo', 'error');
        get().logout();
      } else {
        useToastStore.getState().push(`Connessione fallita: ${err.message}`, 'error');
      }
    });

    socket.on('disconnect', () => set({ connected: false }));
    socket.on('game_state', (data) => set({ gameData: data }));
    socket.on('combat_result', (data) => {
      set({ combatResult: data });
      // Auto-clear after animation (3.5 seconds)
      setTimeout(() => set({ combatResult: null }), 2500);
    });
    socket.on('error', (msg: string) => {
      useToastStore.getState().push(typeof msg === 'string' ? msg : 'Errore', 'error');
    });

    detachResilienceListeners?.();
    const wakeCheck = () => {
      if (document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
      } else {
        socket.volatile.emit('ping_check', {}, () => {});
      }
    };
    window.addEventListener('online', wakeCheck);
    document.addEventListener('visibilitychange', wakeCheck);
    detachResilienceListeners = () => {
      window.removeEventListener('online', wakeCheck);
      document.removeEventListener('visibilitychange', wakeCheck);
    };

    set({ socket });
  },

  selectTerritory: (territoryId: string) => {
    const { selectedTerritoryId, gameData } = get();
    const phaseCurrent = gameData?.phase;

    // Se non ho selezionato nulla, seleziono il source
    if (!selectedTerritoryId) {
      set({ selectedTerritoryId: territoryId });
      return;
    }

    // Se ho già un source e clicco lo stesso, deseleziono
    if (selectedTerritoryId === territoryId) {
      set({ selectedTerritoryId: null, targetTerritoryId: null });
      return;
    }

    // Se ho un source e clicco un altro, imposto come target (utile per attack/fortify)
    if (phaseCurrent === 'ATTACK' || phaseCurrent === 'FORTIFY') {
      set({ targetTerritoryId: territoryId });
    } else {
      // In altre fasi, semplicemente cambio la selezione principale
      set({ selectedTerritoryId: territoryId });
    }
  },

  clearSelection: () => {
    set({ selectedTerritoryId: null, targetTerritoryId: null });
  },

  startGame: (gameId, mapId = 'italy', randomSetup = false, turnTimerSeconds = null, maxDefenderDice = 3) => {
    const { socket } = get();
    if (socket) {
      socket.emit('start_game', { gameId, mapId, settings: { randomSetup, turnTimerSeconds, maxDefenderDice } });
    }
  },

  nextPhase: (gameId) => {
    const { socket } = get();
    if (socket) socket.emit('next_phase', { gameId });
    set({ selectedTerritoryId: null, targetTerritoryId: null });
  },

  draftArmies: (gameId, territoryId, armies) => {
    const { socket } = get();
    if (socket) socket.emit('draft', { gameId, territoryId, armies });
  },

  declareAttack: (gameId, sourceId, targetId, diceCount) => {
    const { socket } = get();
    if (socket) socket.emit('attack', { gameId, sourceId, targetId, diceCount });
  },

  blitzAttack: (gameId, sourceId, targetId, minRemaining = 1) => {
    const { socket } = get();
    if (socket) socket.emit('attack_blitz', { gameId, sourceId, targetId, minRemaining });
  },

  defendAttack: (gameId, diceCount) => {
    const { socket } = get();
    if (socket) socket.emit('defend', { gameId, diceCount });
  },

  fortifyArmies: (gameId, sourceId, targetId, armies) => {
    const { socket } = get();
    if (socket) socket.emit('fortify', { gameId, sourceId, targetId, armies });
    set({ selectedTerritoryId: null, targetTerritoryId: null });
  },

  tradeCards: (gameId, cardIndices) => {
    const { socket } = get();
    if (socket) socket.emit('trade_cards', { gameId, cardIndices });
  },

  moveAfterConquest: (gameId, armies) => {
    const { socket } = get();
    if (socket) socket.emit('move_after_conquest', { gameId, armies });
  },

  setupPlace: (gameId, territoryId) => {
    const { socket } = get();
    if (socket) socket.emit('setup_place', { gameId, territoryId });
  },

  togglePause: (gameId) => {
    const { socket } = get();
    if (socket) socket.emit('toggle_pause', { gameId });
  },

  grantTime: (gameId) => {
    const { socket } = get();
    if (socket) socket.emit('grant_time', { gameId });
  },

  setVoiceUrl: (gameId, voiceUrl) => {
    const { socket } = get();
    if (socket) socket.emit('set_voice_url', { gameId, voiceUrl });
  }
}));
