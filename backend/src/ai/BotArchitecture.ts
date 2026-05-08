/**
 * WORKER BOT ARCHITECTURE
 * 
 * I bot (AI) non gireranno sincronicamente nel thread Node.js principale.
 * Per permettere all'AI di "imparare giocando" (es. Reinforcement Learning / Q-Learning), 
 * l'AI sarà un "Client Bot" esterno (che può essere scritto in Python o JS).
 * 
 * Il Bot Client:
 * 1. Si connetterà via WebSocket (`socket.io-client`).
 * 2. Invierà l'evento `join_game` con type='AI'.
 * 3. Ascolterà `game_state`.
 * 4. Quando è il suo turno, il bot elaborerà il GameState.
 * 5. Invierà comandi come un normale utente (es. `bot_action`, `attack`, `fortify`).
 * 
 * Questo permette di:
 * - Tenere il backend Node.js leggero e concentrato solo sulla validazione (Game Engine).
 * - Avere script Python indipendenti che giocano migliaia di partite da soli contro se stessi
 *   sfruttando il backend in locale per addestrarsi (RL).
 */

export const botInfo = "See comments for architecture";
