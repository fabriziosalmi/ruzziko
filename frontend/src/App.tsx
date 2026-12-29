import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { useGameStore } from './store/useGameStore';
import { useToastStore } from './store/useToastStore';
import { API_URL, normalizeGameId } from './lib/api';
import { Toaster } from './components/Toaster';
import { Leaderboard } from './components/Leaderboard';
import { RecentMatches } from './components/RecentMatches';
import { TurnBanner } from './components/TurnBanner';
import { QuickHelp } from './components/QuickHelp';
import { TestSvgMap } from './components/TestSvgMap';
// Heavy SVG maps with thousands of inline path coordinates are lazy-loaded so
// the main bundle stays small. Each map becomes its own chunk fetched only
// when that mapId is selected.
const ItalySvgMap  = lazy(() => import('./components/ItalySvgMap').then(m => ({ default: m.ItalySvgMap })));
const EuropeSvgMap = lazy(() => import('./components/EuropeSvgMap').then(m => ({ default: m.EuropeSvgMap })));
const WorldSvgMap  = lazy(() => import('./components/WorldSvgMap').then(m => ({ default: m.WorldSvgMap })));
const RomeSvgMap   = lazy(() => import('./components/RomeSvgMap').then(m => ({ default: m.RomeSvgMap })));
import { LobbyView } from './components/LobbyView';
import { GameControls } from './components/GameControls';
import { GameInfoSidebar } from './components/GameInfoSidebar';
import { DiceArena } from './components/DiceArena';
import { MapViewport } from './components/MapViewport';
import { audioManager } from './lib/audio';
import { Shield, Settings, X, Plus, LogOut, Play, Pause, Mic, Volume2, VolumeX, Sun, Moon, Wifi, Activity, User, Signal } from 'lucide-react';

const TABLE_WORDS = ['ALFA', 'ROMA', 'NORD', 'MARE', 'VENTO', 'TORRE', 'ARCO', 'CARTA'];
const generateRoomCode = () => {
  const word = TABLE_WORDS[Math.floor(Math.random() * TABLE_WORDS.length)] ?? 'ALFA';
  const num = 10 + Math.floor(Math.random() * 89);
  return `${word}-${num}`;
};

const MAP_REGISTRY = [
  { id: 'italy', label: 'Italia', className: 'bg-green-600 hover:bg-green-700' },
  { id: 'europe', label: 'Europa', className: 'bg-blue-600 hover:bg-blue-700' },
  { id: 'world', label: 'Mondo', className: 'bg-purple-600 hover:bg-purple-700' },
  { id: 'rome', label: 'Roma — 57 quartieri', className: 'bg-amber-600 hover:bg-amber-700' },
] as const;

function App() {
  const token = useGameStore(s => s.token);
  const user = useGameStore(s => s.user);
  const setToken = useGameStore(s => s.setToken);
  const logout = useGameStore(s => s.logout);
  const connectSocket = useGameStore(s => s.connectSocket);
  const disconnectSocket = useGameStore(s => s.disconnectSocket);
  const connected = useGameStore(s => s.connected);
  const socket = useGameStore(s => s.socket);
  const gameData = useGameStore(s => s.gameData);
  const selectTerritory = useGameStore(s => s.selectTerritory);
  const draftArmies = useGameStore(s => s.draftArmies);
  const clearSelection = useGameStore(s => s.clearSelection);
  const selectedTerritoryId = useGameStore(s => s.selectedTerritoryId);
  const shiftHeldRef = useRef(false);
  const togglePause = useGameStore(s => s.togglePause);
  const startGame = useGameStore(s => s.startGame);
  const [audioEnabled, setAudioEnabled] = useState(() => audioManager.isEnabled());
  const [theme, setTheme] = useState<'war-room' | 'atlas'>(() => {
    try {
      return localStorage.getItem('ruzziko_theme') === 'atlas' ? 'atlas' : 'war-room';
    } catch {
      return 'war-room';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('ruzziko_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const navigate = useNavigate();
  const roomMatch = useMatch('/room/:roomId');
  const routeRoomId = roomMatch?.params.roomId ? normalizeGameId(roomMatch.params.roomId) : null;
  const autoJoinedRef = useRef<string | null>(null);
  const [gameId, setGameId] = useState(routeRoomId ?? '');
  const activeGameId = routeRoomId ?? gameId;
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [randomSetup, setRandomSetup] = useState(true);
  const [maxDefenderDice, setMaxDefenderDice] = useState<2 | 3>(3);
  const [pingMs, setPingMs] = useState<number | null>(null);
  
  const isAdmin = user?.role === 'ADMIN';
  const isHost = Boolean(user?.username && gameData?.hostId === user.username);
  const canManageRoom = isAdmin || isHost;
  const isLobby = Boolean(gameData && gameData.phase === 'SETUP' && !gameData.setupSubPhase);

  // Auto-rejoin / deep-link when landing on /room/:roomId (including after F5 or login)
  useEffect(() => {
    if (!routeRoomId) {
      autoJoinedRef.current = null;
      return;
    }
    if (token && user && !connected && autoJoinedRef.current !== routeRoomId) {
      autoJoinedRef.current = routeRoomId;
      connectSocket(routeRoomId);
    }
  }, [routeRoomId, token, user, connected, connectSocket]);

  const joinRoomByCode = (rawCode: string) => {
    const normalized = normalizeGameId(rawCode);
    if (!normalized) {
      useToastStore.getState().push('Codice stanza non valido', 'error');
      return;
    }
    setGameId(normalized);
    if (routeRoomId !== normalized) {
      navigate(`/room/${encodeURIComponent(normalized)}`);
    } else if (!connected) {
      autoJoinedRef.current = normalized;
      connectSocket(normalized);
    }
  };

  const leaveRoom = () => {
    autoJoinedRef.current = null;
    disconnectSocket();
    navigate('/');
  };

  // Global keyboard helpers: Escape closes modal/clears selection; Shift enables +5 draft clicks
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftHeldRef.current = true;
      if (e.key !== 'Escape') return;
      if (isAdminModalOpen) {
        setIsAdminModalOpen(false);
      } else {
        clearSelection();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isAdminModalOpen, clearSelection]);

  const handleTerritoryClick = (territoryId: string) => {
    if (shiftHeldRef.current && gameData && gameData.phase === 'DRAFT' && !gameData.paused) {
      const activePlayer = gameData.players[gameData.currentPlayerIndex];
      const t = gameData.territories.find(item => item.id === territoryId);
      if (activePlayer && activePlayer.id === user?.username && t && t.ownerId === user.username && activePlayer.armiesToPlace > 0) {
        draftArmies(activeGameId, territoryId, Math.min(5, activePlayer.armiesToPlace));
        return;
      }
    }
    selectTerritory(territoryId);
  };

  // Ping measurement tied to socket connection and hidden-tab visibility
  useEffect(() => {
    if (!connected || !socket) return;
    const measure = () => {
      if (document.visibilityState === 'hidden' || !socket.connected) return;
      const start = Date.now();
      socket.volatile.emit('ping_check', {}, () => {
        setPingMs(Date.now() - start);
      });
    };
    measure();
    const interval = setInterval(measure, 5000);
    return () => clearInterval(interval);
  }, [connected, socket]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const toast = useToastStore.getState().push;
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = authMode === 'login'
        ? { username, password }
        : { username, email: email || undefined, password, inviteCode: inviteCode || undefined };
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        setToken(data.token, data.user);
        toast(authMode === 'login' ? `Bentornato ${data.user.username}` : 'Account creato', 'success');
        return;
      }
      const err = await res.json().catch(() => ({}));
      toast(err.error || (authMode === 'login' ? 'Password o utente non corretti' : 'Impossibile creare l’account'), 'error');
    } catch {
      toast('Connessione interrotta — riprova tra un istante', 'error');
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground relative overflow-hidden">
        {/* Decorative Background — tactical pattern only */}
        <div className="absolute inset-0 z-0 bg-[#060d1f] bg-tactical-animated" />

        <form onSubmit={handleAuth} className="p-10 bg-card/95 backdrop-blur-md border border-border/50 rounded-2xl shadow-2xl space-y-6 max-w-sm w-full relative z-10">
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-black tracking-tighter text-primary">RUZZIKO</h1>
            <p className="text-sm text-muted-foreground font-medium">Il dominio del mondo ti aspetta.</p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-black/40 border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${authMode === 'login' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-white'}`}
            >
              Accedi
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${authMode === 'register' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-white'}`}
            >
              Registrati
            </button>
          </div>
          
          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-[10px] font-black mb-1.5 uppercase tracking-widest text-muted-foreground">Nome Utente</label>
              <input 
                name="username"
                autoComplete="username"
                className="w-full px-4 py-3 bg-black/40 border border-white/10 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-xl outline-none transition-all font-medium text-white placeholder-white/20 shadow-inner"
                value={username} onChange={e => setUsername(e.target.value)} required 
                placeholder="Generale"
              />
            </div>
            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-[10px] font-black mb-1.5 uppercase tracking-widest text-muted-foreground">Email <span className="opacity-50 lowercase font-normal">(opzionale)</span></label>
                  <input 
                    type="email"
                    name="email"
                    autoComplete="email"
                    className="w-full px-4 py-3 bg-black/40 border border-white/10 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-xl outline-none transition-all font-medium text-white placeholder-white/20 shadow-inner"
                    value={email} onChange={e => setEmail(e.target.value)} 
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black mb-1.5 uppercase tracking-widest text-muted-foreground">Codice invito <span className="opacity-50 lowercase font-normal">(se richiesto dal server)</span></label>
                  <input 
                    name="inviteCode"
                    autoComplete="off"
                    className="w-full px-4 py-3 bg-black/40 border border-white/10 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-xl outline-none transition-all font-medium text-white placeholder-white/20 shadow-inner"
                    value={inviteCode} onChange={e => setInviteCode(e.target.value)} 
                    placeholder="opzionale"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-[10px] font-black mb-1.5 uppercase tracking-widest text-muted-foreground">Password</label>
              <input 
                type="password"
                name="password"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                className="w-full px-4 py-3 bg-black/40 border border-white/10 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-xl outline-none transition-all font-medium text-white placeholder-white/20 shadow-inner"
                value={password} onChange={e => setPassword(e.target.value)} required 
                placeholder="••••••••"
              />
            </div>
          </div>
          
          <button type="submit" className="w-full py-4 bg-gradient-to-br from-primary to-red-700 text-white rounded-xl font-black tracking-widest uppercase shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.02] transition-all mt-6 border border-white/10">
            {authMode === 'login' ? 'Entra al tavolo' : 'Crea account'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="h-dvh bg-background text-foreground flex flex-col overflow-hidden">
      {/* Header ultra-compatto — icone only */}
      <div className="flex justify-between items-center px-4 py-1.5 bg-card/80 backdrop-blur-xl border-b border-white/5 shrink-0 z-30 relative shadow-sm">
        <h1 className="text-xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-500 drop-shadow-sm">RUZZIKO</h1>
        <div className="flex items-center gap-1.5">
          {/* Ping indicator */}
          {connected && pingMs !== null && (
            <div className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono tabular-nums ${
              pingMs < 80 ? 'text-emerald-400' : pingMs < 200 ? 'text-amber-400' : 'text-red-400'
            }`} title={`Latenza: ${pingMs}ms`}>
              <Signal size={10} />
              {pingMs}ms
            </div>
          )}
          <button
            type="button"
            onClick={() => setTheme(t => (t === 'atlas' ? 'war-room' : 'atlas'))}
            className="p-2 border border-border/40 bg-white/5 text-foreground rounded-lg hover:bg-white/10 transition-all"
            title={theme === 'atlas' ? 'Tema War Room (scuro)' : 'Tema Atlante Storico (chiaro)'}
            aria-label={theme === 'atlas' ? 'Passa al tema War Room' : 'Passa al tema Atlante Storico'}
          >
            {theme === 'atlas' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setAudioEnabled(audioManager.toggle())}
            className={`p-2 border rounded-lg transition-all ${
              audioEnabled
                ? 'border-border/40 bg-white/5 text-foreground hover:bg-white/10'
                : 'border-border/40 bg-white/5 text-muted-foreground hover:text-foreground'
            }`}
            title={audioEnabled ? 'Disattiva audio' : 'Attiva audio'}
            aria-label={audioEnabled ? 'Disattiva audio' : 'Attiva audio'}
          >
            {audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <QuickHelp />
          {connected && gameData?.voiceUrl && /^https:\/\//i.test(gameData.voiceUrl) && (
            <a
              href={gameData.voiceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 border border-emerald-500/40 text-emerald-400 rounded-lg hover:bg-emerald-500/10 transition-all"
              title="Apri stanza vocale"
              aria-label="Apri stanza vocale"
            >
              <Mic size={16} />
            </a>
          )}
          {connected && gameData && gameData.phase !== 'SETUP' && gameData.phase !== 'FINISHED' && (
            <button
              onClick={() => togglePause(activeGameId)}
              className={`p-2 border rounded-lg transition-all ${
                gameData.paused
                  ? theme === 'atlas'
                    ? 'border-emerald-700/60 text-emerald-800 bg-emerald-500/15 hover:bg-emerald-500/25'
                    : 'border-emerald-400/60 text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25'
                  : theme === 'atlas'
                    ? 'border-amber-700/60 text-amber-800 bg-amber-500/15 hover:bg-amber-500/25'
                    : 'border-amber-400/60 text-amber-300 bg-amber-500/15 hover:bg-amber-500/25'
              }`}
              title={gameData.paused ? 'Riprendi partita' : 'Metti in pausa la partita'}
              aria-label={gameData.paused ? 'Riprendi partita' : 'Metti in pausa la partita'}
            >
              {gameData.paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
          {connected && (
            <button
              onClick={leaveRoom}
              className="p-2 border border-orange-500/40 text-orange-400 rounded-lg hover:bg-orange-500/10 transition-all"
              title="Esci dalla stanza"
              aria-label="Esci dalla stanza"
            >
              <X size={16} />
            </button>
          )}
          {canManageRoom && (
            <button
              onClick={() => setIsAdminModalOpen(true)}
              className="p-2 border border-primary/40 text-primary rounded-lg hover:bg-primary/10 transition-all"
              title="Gestione Stanza"
              aria-label="Gestione Stanza"
            >
              <Settings size={16} />
            </button>
          )}
          <button onClick={logout} className="p-2 border border-border/40 bg-white/5 rounded-lg hover:bg-destructive/20 hover:text-destructive hover:border-destructive/50 transition-all" title="Logout" aria-label="Esci dall'account">
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {connected && !isLobby && <TurnBanner />}

      {connected && gameData?.paused && (
        <div
          className={`border-b px-4 py-2 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-3 shrink-0 z-20 ${
            theme === 'atlas'
              ? 'bg-amber-500/20 border-amber-700/40 text-amber-950'
              : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
          }`}
        >
          <Pause size={14} className={theme === 'atlas' ? 'text-amber-800' : 'text-amber-300'} />
          <span>Partita in pausa{gameData.pausedBy ? ` (da ${gameData.pausedBy})` : ''}</span>
          <button
            onClick={() => togglePause(activeGameId)}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black tracking-wider transition-colors flex items-center gap-1"
          >
            <Play size={10} /> Riprendi
          </button>
        </div>
      )}

      {!connected ? (
        <div className="flex-1 relative bg-[#060d1f] bg-tactical-animated flex items-center justify-center overflow-y-auto py-10">
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl w-full mx-auto px-4 relative z-10">
            <div className="space-y-6 p-8 glass-panel rounded-2xl">
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-black uppercase tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-500">Siediti al tavolo</h2>
                <p className="text-sm text-muted-foreground">Apri una nuova partita o entra con il codice di un amico</p>
              </div>
              <button
                type="button"
                onClick={() => joinRoomByCode(generateRoomCode())}
                className="w-full py-3 bg-gradient-to-br from-primary to-red-700 text-white rounded-xl font-black tracking-widest uppercase shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] transition-all border border-white/10 flex items-center justify-center gap-2"
              >
                <Plus size={18} /> Apri una nuova tavola
              </button>
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-muted-foreground/60">
                <span className="h-px flex-1 bg-white/10" />
                <span>oppure entra</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <div className="flex gap-3">
                <input
                  placeholder="es. ALFA-42"
                  className="flex-1 px-4 py-3 bg-black/40 border border-white/10 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 rounded-xl outline-none transition-all font-medium text-white placeholder-white/20 uppercase placeholder:normal-case tracking-widest"
                  value={gameId} onChange={e => setGameId(e.target.value.toUpperCase())}
                />
                <button
                  onClick={() => joinRoomByCode(gameId)}
                  className="px-6 py-3 bg-secondary text-secondary-foreground rounded-xl font-black tracking-widest uppercase hover:bg-secondary/80 transition-all border border-white/10"
                >
                  Entra
                </button>
              </div>
            </div>

            <div className="space-y-3 p-6 glass-panel rounded-2xl">
              <h2 className="text-lg font-black uppercase tracking-widest text-primary flex items-center gap-2">
                <Activity size={16} /> Classifica
              </h2>
              <Leaderboard currentUsername={user?.username} />
            </div>

            <div className="space-y-3 p-6 glass-panel rounded-2xl md:col-span-2">
              <h2 className="text-lg font-black uppercase tracking-widest text-primary flex items-center gap-2">
                <Activity size={16} /> Partite recenti
              </h2>
              <RecentMatches currentUsername={user?.username} />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col relative overflow-hidden bg-[#060d1f] bg-tactical-animated">
          
          <div className="flex-1 flex overflow-hidden">
            {/* Colonna Sinistra: Info di gioco e Giocatori (nascosta in lobby) */}
            {!isLobby && <GameInfoSidebar gameId={activeGameId} />}
            
            {/* Colonna Centrale: Mappa SVG (o lobby se la partita non è iniziata) */}
            <div className="flex-1 flex flex-col items-center justify-center p-2 overflow-auto relative">
              {gameData && (gameData.phase === 'SETUP' && !gameData.setupSubPhase) ? (
                <LobbyView gameId={activeGameId} />
              ) : gameData?.territories && gameData.territories.length > 0 ? (
                <MapViewport>
                <Suspense fallback={
                  <div className="flex flex-col items-center gap-3 text-slate-200">
                    <div className="w-10 h-10 border-4 border-white/20 border-t-primary rounded-full animate-spin" />
                    <span className="text-sm font-semibold animate-pulse">Caricamento mappa…</span>
                  </div>
                }>
                {gameData.mapId === 'italy' ? (
                  <ItalySvgMap 
                    territories={gameData.territories} 
                    onTerritoryClick={handleTerritoryClick} 
                    selectedTerritoryId={selectedTerritoryId}
                  />
                ) : gameData.mapId === 'europe' ? (
                  <EuropeSvgMap 
                    territories={gameData.territories} 
                    onTerritoryClick={handleTerritoryClick} 
                    selectedTerritoryId={selectedTerritoryId}
                  />
                ) : gameData.mapId === 'world' ? (
                  <WorldSvgMap
                    territories={gameData.territories}
                    onTerritoryClick={handleTerritoryClick}
                    selectedTerritoryId={selectedTerritoryId}
                  />
                ) : gameData.mapId === 'rome' ? (
                  <RomeSvgMap
                    territories={gameData.territories}
                    onTerritoryClick={handleTerritoryClick}
                    selectedTerritoryId={selectedTerritoryId}
                  />
                ) : (
                  <TestSvgMap
                    territories={gameData.territories}
                    onTerritoryClick={handleTerritoryClick}
                    selectedTerritoryId={selectedTerritoryId}
                  />
                )}
                </Suspense>
                </MapViewport>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 w-full max-w-3xl text-muted-foreground">
                  <div className="w-8 h-8 border-2 border-white/15 border-t-primary rounded-full animate-spin" />
                  <span className="text-sm font-medium">Preparazione della mappa…</span>
                </div>
              )}
            </div>
            
            {/* Colonna Destra: Controlli e Azioni (nascosta in lobby) */}
            {!isLobby && <GameControls gameId={activeGameId} />}
          </div>

          <DiceArena />

          {/* Slim Cartographic Status Strip */}
          <div className="h-9 bg-card border-t border-border flex items-center justify-between px-4 shrink-0 text-[11px] font-medium text-muted-foreground z-30 relative gap-4 [contain:layout_paint]">
            <div className="flex items-center gap-2 shrink-0">
              <Wifi size={11} className="text-emerald-500" />
              <span className="font-mono uppercase tracking-wider text-foreground/80 text-[10px]">
                {activeGameId || '—'}
              </span>
            </div>

            <div className="flex-1 min-w-0 truncate font-mono text-[11px]">
              {gameData?.logs && gameData.logs.length > 0 ? (() => {
                const latest = gameData.logs[gameData.logs.length - 1]!;
                const timeStr = new Date(latest.time).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                return (
                  <span className="truncate">
                    <span className="text-primary/60 mr-2 tabular-nums">[{timeStr}]</span>
                    <span className="text-foreground/90">{latest.msg}</span>
                  </span>
                );
              })() : (
                <span className="italic opacity-50">In attesa di eventi…</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isAdmin ? <Shield size={12} className="text-amber-500" /> : <User size={12} className="text-muted-foreground" />}
              <span className="font-mono text-[10px] tracking-wider text-foreground/80">
                {user?.username}
              </span>
            </div>
          </div>

        </div>
      )}

      {/* Room Host / Admin Settings Modal */}
      {canManageRoom && isAdminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Gestione Stanza"
          onClick={() => setIsAdminModalOpen(false)}
        >
          <div className="bg-card w-full max-w-md rounded-xl shadow-2xl overflow-hidden border border-border" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center px-6 py-4 border-b bg-muted/30">
              <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                <Settings size={20} /> Impostazioni Admin
              </h2>
              <button 
                onClick={() => setIsAdminModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
                aria-label="Chiudi"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {gameData?.phase === 'SETUP' ? (
                <>
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase text-muted-foreground">Bot e Giocatori</h3>
                    <button 
                      onClick={() => socket?.emit('add_bot', { gameId: activeGameId })}
                      disabled={gameData.players.length >= 8}
                      className="w-full bg-secondary text-secondary-foreground px-4 py-2.5 rounded-md font-semibold hover:bg-secondary/80 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                    >
                      <Plus size={18} /> Aggiungi Bot ({gameData.players.length}/8)
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase text-muted-foreground">Avvia Partita</h3>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground mb-2 select-none">
                      <input
                        type="checkbox"
                        checked={randomSetup}
                        onChange={e => setRandomSetup(e.target.checked)}
                      />
                      Schieramento casuale (deselezionato = setup manuale "a giro")
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-black/40 border border-white/10 rounded-lg mb-2">
                      <button
                        type="button"
                        onClick={() => setMaxDefenderDice(3)}
                        className={`py-1.5 text-[11px] font-bold rounded transition-colors ${maxDefenderDice === 3 ? 'bg-amber-600 text-white' : 'text-muted-foreground hover:text-white'}`}
                      >
                        Classico ITA (3v3)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMaxDefenderDice(2)}
                        className={`py-1.5 text-[11px] font-bold rounded transition-colors ${maxDefenderDice === 2 ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-white'}`}
                      >
                        Risk Int. (3v2)
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {MAP_REGISTRY.map(m => (
                        <button
                          key={m.id}
                          onClick={() => { startGame(activeGameId, m.id, randomSetup, 120, maxDefenderDice); setIsAdminModalOpen(false); }}
                          disabled={gameData.players.length < 2}
                          className={`w-full py-2.5 text-white rounded-md text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${m.className}`}
                        >
                          <Play size={16} /> Avvia Partita ({m.label})
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-6 text-muted-foreground italic">
                  La partita è già iniziata. Le impostazioni sono bloccate.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Toaster />
    </div>
  );
}

export default App;
