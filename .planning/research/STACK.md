# Stack Research: Browser Game Client + NPC Game Loop

**Research Date:** 2026-02-20
**Research Type:** Project Research — Stack dimension
**Question:** What is the standard 2025 stack for a browser-based multiplayer text RPG game client with WebSocket communication, and what patterns are needed for NPC AI game loops?

---

## Context: What Already Exists

The backend is substantially built and must not be re-platformed:

- **Runtime:** Node.js with Express 5.2.1
- **Real-time:** `ws` 8.19.0 (WebSocket server, JSON message passing)
- **Database:** MySQL via `mysql2` 3.16.1 (direct queries, no ORM)
- **Auth:** `jsonwebtoken` 9.0.3 + `bcrypt` 6.0.0
- **Build:** No bundler, no transpilation — `node server/index.js` directly
- **Tests:** Node.js native test runner (no Jest/Vitest)
- **Conventions:** CommonJS (`require`), 2-space indent, JSDoc, no linting toolchain

The server serves JSON from `localhost:3000`. The WebSocket server is attached to the same HTTP server. There is no `public/` directory — the frontend is entirely absent.

The PRD explicitly names Tailwind CSS for frontend styling.

---

## Research Findings

### 1. Frontend Framework Approach

**Decision: Vanilla HTML/CSS/JS (no SPA framework)**

**Confidence: High**

**Rationale:**

The PROJECT.md constraint explicitly states "keep it lightweight; plain HTML/CSS/JS or minimal framework acceptable." The PRD targets "Build frontend without framework" as an explicit key decision.

For a text-based RPG game client, a JavaScript framework like React, Vue, or Svelte would add:
- Build pipeline complexity (Vite/webpack) incompatible with the existing zero-bundler convention
- A component model that doesn't map naturally to a game's event-driven DOM updates
- Dependency overhead with no clear benefit for this UI pattern

Text adventure UIs are fundamentally append-only message streams combined with periodically updated stat panels — exactly what vanilla DOM manipulation excels at. The browser's native `WebSocket` API, `document.querySelector`, `innerHTML`, and `addEventListener` are sufficient and directly mirror the server's existing patterns.

**What NOT to use:**
- React 18+ — requires build toolchain, JSX compilation; overkill for DOM manipulation
- Vue 3 — same build complexity; reactive binding not needed for append-only text streams
- Svelte 5 — compiled framework; contradicts zero-bundler convention
- Angular — enterprise-scale overhead; inappropriate for this use case

**Recommended approach:** Single `public/` directory with:
- `index.html` — auth/character screens
- `game.html` — game client
- `css/` — Tailwind CDN build (see below)
- `js/` — hand-organized ES modules loaded via `<script type="module">`

Express can serve this statically: `app.use(express.static('public'))`.

---

### 2. CSS: Tailwind CSS

**Recommendation: Tailwind CSS 3.4.x via CDN Play CDN for development, CLI build for production**

**Confidence: High**

**Rationale:**

The PRD explicitly specifies Tailwind CSS. Tailwind is the correct choice for this project:
- Dark theme support via `dark:` variant and `bg-gray-900` utility classes
- No build step required during development via the Tailwind CDN Play script
- Production optimization via `npx tailwindcss` CLI (standalone binary, no Node package needed)
- Multi-panel grid layouts trivially expressible with `grid`, `flex`, `gap-*`, `col-span-*`
- Color-coded text (chat types, item rarity, combat output) via `text-green-400`, `text-red-500`, etc.

**Development setup (zero-config start):**
```html
<script src="https://cdn.tailwindcss.com"></script>
```

**Production build:**
```bash
npx tailwindcss -i ./public/css/input.css -o ./public/css/output.css --minify
```
Add to `package.json` scripts as `"build:css"`. No `tailwind.config.js` needed for basic usage; add if custom theme values (fonts, colors, breakpoints) are required.

**Version:** Tailwind CSS 3.4.x (LTS). Tailwind v4 launched in 2025 with a new engine, but v4 changes the config format significantly and the CDN Play script is only available for v3. Use v3 for stability and CDN compatibility.

**What NOT to use:**
- Bootstrap — pre-built component aesthetics clash with the custom dark terminal aesthetic
- Plain CSS with BEM — verbose for the complexity of a multi-panel game layout
- CSS-in-JS (emotion, styled-components) — requires framework and build step

---

### 3. WebSocket Client: Native Browser API

**Recommendation: Native `WebSocket` API with a thin custom reconnection wrapper**

**Confidence: High**

**Rationale:**

The browser has built-in WebSocket support (`window.WebSocket`) that directly speaks the same protocol as the server's `ws` library. No library is needed for the base connection.

However, the browser's native `WebSocket` does not reconnect automatically on drop. The server-side `ws` library drops connections on network errors, and the frontend must handle:
1. Exponential backoff reconnection
2. Heartbeat (ping/pong) to detect stale connections
3. Message queuing during reconnect

This is a small, self-contained wrapper (~60 lines) that should be written in-house rather than imported as a dependency. The library `reconnecting-websocket` (npm: `reconnecting-websocket` ~4.4.0) is a popular option, but it's a browser-side library loaded via `<script>` — for this project's zero-bundler pattern, writing it inline is cleaner and removes an external dependency.

**Recommended pattern (in-house, ~60 lines):**

```javascript
// public/js/websocket-client.js
class GameWebSocket {
  constructor(url, onMessage) {
    this.url = url;
    this.onMessage = onMessage;
    this.reconnectDelay = 1000;
    this.maxDelay = 30000;
    this.connect();
  }

  connect() {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.reconnectDelay = 1000; // reset on successful connect
      this.startHeartbeat();
    };
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type !== 'pong') this.onMessage(msg);
    };
    this.ws.onclose = () => {
      this.stopHeartbeat();
      setTimeout(() => this.connect(), this.reconnectDelay);
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxDelay);
    };
  }

  send(type, data) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...data }));
    }
  }

  startHeartbeat() {
    this.heartbeat = setInterval(() => this.send('ping', {}), 30000);
  }

  stopHeartbeat() {
    clearInterval(this.heartbeat);
  }
}
```

The server already handles `ping` → `pong` in `websocket.js`.

**What NOT to use:**
- Socket.IO — adds a server-side library dependency and changes the WebSocket protocol; the existing `ws` server is not Socket.IO-compatible without adding the `socket.io` package to the backend
- `reconnecting-websocket` npm package — valid but unnecessary dependency when the pattern is small enough to own

---

### 4. Frontend State Management: Module-Level State Objects

**Recommendation: Plain JavaScript module-level state objects (no state management library)**

**Confidence: High**

**Rationale:**

The game client needs to track:
- `gameState.character` — current character stats, HP, mana, level, XP
- `gameState.location` — current room, exits, visible players, visible items
- `gameState.inventory` — item list
- `gameState.combat` — active combat state, turn indicator
- `gameState.chat` — recent messages per channel

This is a fixed-shape object that is updated by WebSocket messages from the server. It doesn't need reactive bindings, computed properties, or a subscription graph. A plain module-scope object with a central `dispatch(messageType, payload)` function that mutates state and then calls targeted DOM update functions is sufficient and matches the codebase's existing patterns.

**Recommended pattern:**

```javascript
// public/js/state.js
export const gameState = {
  character: null,
  location: null,
  inventory: [],
  combat: null,
  chat: { local: [], party: [], global: [] }
};

export function applyServerMessage(msg) {
  switch (msg.type) {
    case 'location_update': gameState.location = msg.data; renderLocation(); break;
    case 'stats_update':   gameState.character = msg.data; renderStats(); break;
    case 'chat_message':   pushChat(msg); renderChat(); break;
    // ...
  }
}
```

This directly mirrors the server's existing `switch (message.type)` dispatch in `websocket.js`.

**What NOT to use:**
- Redux / Zustand / Jotai — reactive state libraries for component frameworks; no value without React
- MobX — observable tree for reactive rendering; not useful without a reactive view layer
- RxJS — event stream library; correct pattern but adds complexity for a simple game loop

---

### 5. NPC Game Loop: setInterval-Based Tick on the Server

**Recommendation: Server-side tick loop using `setInterval` with a dedicated `gameLoop.js` module**

**Confidence: High**

**Rationale:**

NPC AI and game world ticks are a server-side concern only. The client never runs NPC logic. The server needs a periodic tick that:
1. Advances NPC behavior (patrol, wander, idle → combat transitions)
2. Checks monster spawn points (respawn timers, max-population caps)
3. Emits state to relevant players via `wss.broadcast()`

Node.js `setInterval` is the correct and standard mechanism for this. For a text RPG with 10-50 concurrent players and non-realtime turn-based combat, a tick every 1-5 seconds is appropriate. There is no performance reason to use worker threads for this workload.

The existing codebase already uses `setInterval` in `stateSyncService.js`, `shopStockRefreshService.js`, and `skillDecayService.js` — the game loop should follow the same pattern.

**Recommended pattern:**

```javascript
// server/gameLoop.js
const NPC_TICK_INTERVAL_MS = 2000;    // NPC AI tick: 2 seconds
const SPAWN_CHECK_INTERVAL_MS = 10000; // Spawn checks: 10 seconds

function startGameLoop(wss) {
  const npcTick = setInterval(() => tickNPCs(wss), NPC_TICK_INTERVAL_MS);
  const spawnTick = setInterval(() => checkSpawns(wss), SPAWN_CHECK_INTERVAL_MS);

  return { npcTick, spawnTick }; // return for cleanup in gracefulShutdownHandler
}

async function tickNPCs(wss) {
  // For each active NPC: evaluate behavior state, move/attack/idle
  // Broadcast changes to players in affected locations
}

async function checkSpawns(wss) {
  // For each spawn point: check timer, spawn if below population cap
  // Broadcast new NPC appearance to players in location
}

module.exports = { startGameLoop };
```

Called from `server/index.js` after database init: `startGameLoop(wss)`.

The `gracefulShutdownHandler.js` should be updated to clear the returned interval IDs on shutdown (it already has a pattern for this from the existing concerns).

**What NOT to use:**
- Worker threads — not needed; NPC tick is I/O-bound (database queries), not CPU-bound
- `node-cron` — adds a dependency for simple periodic tasks that `setInterval` handles directly
- External job queues (Bull, BullMQ) — Redis dependency inappropriate for v1 scope
- Game engine frameworks (Phaser, three.js) — these are rendering engines for graphical games

**Tick rates by system:**

| System | Interval | Rationale |
|--------|----------|-----------|
| NPC AI behavior tick | 2000ms | NPCs don't need sub-second updates in a text RPG |
| Monster spawn checks | 10000ms | Spawning is rare; expensive DB check |
| Combat turn timer warning | 5000ms (existing) | Already in combatStateManager.js |
| State sync (auto-save) | 30000ms (existing) | Already in stateSyncService.js |
| Shop restock | 86400000ms (existing) | Already in shopStockRefreshService.js |

---

### 6. WebSocket Message Protocol: Extend Existing Pattern

**Recommendation: Extend the existing `{ type, data }` JSON message format with a command routing layer**

**Confidence: High**

**Rationale:**

The server's `websocket.js` currently handles only `ping`, `echo`, and falls back to `ack`. The 30 command handlers in `server/commands/` exist but are not wired to the WebSocket message router. The gap is a `command` message type that routes to the appropriate handler.

The cleanest pattern that fits existing conventions:

**Client sends:**
```json
{ "type": "command", "command": "attack", "args": ["goblin"] }
{ "type": "command", "command": "say",    "args": ["hello"] }
{ "type": "command", "command": "move",   "args": ["north"] }
```

**Server routes:**
```javascript
// In handleMessage(), add:
case 'command':
  await routeCommand(ws, clientId, message, wss, clients);
  break;
```

```javascript
// server/commandRouter.js
async function routeCommand(ws, clientId, message, wss, clients) {
  const { command, args } = message;
  const session = getSessionByClientId(clientId); // from playerSessionManager
  if (!session) {
    return ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
  }
  // Route to appropriate command handler
  if (isAttackCommand(command)) return executeAttack({ session, args, wss });
  if (isSayCommand(command))   return executeSay({ session, args, wss });
  // ...
}
```

**Server sends (game events to client):**
```json
{ "type": "location_update", "data": { "title": "...", "description": "...", "exits": [...] } }
{ "type": "stats_update",    "data": { "hp": 80, "maxHp": 100, "level": 5 } }
{ "type": "chat_message",   "data": { "channel": "local", "from": "Thorin", "text": "Hello" } }
{ "type": "combat_start",   "data": { "enemy": "Goblin", "yourTurn": true } }
{ "type": "combat_result",  "data": { "action": "attack", "damage": 12, "log": "..." } }
{ "type": "notification",   "data": { "level": "info", "text": "You leveled up!" } }
```

**WebSocket Authentication:** The WebSocket connection must be authenticated. The recommended pattern for this server:

1. Client connects to WebSocket
2. Client immediately sends `{ "type": "auth", "token": "<JWT>" }`
3. Server validates JWT, attaches `userId`/`characterId` to the client entry in the `clients` Map
4. Unauthenticated clients can only send `auth` and `ping` messages

This avoids the complexity of WebSocket query-string token passing and keeps auth consistent with the existing JWT pattern.

---

### 7. Game UI Layout: CSS Grid Multi-Panel

**Recommendation: CSS Grid layout with Tailwind utilities**

**Confidence: High**

**Rationale:**

A text RPG game client needs a fixed multi-panel layout inspired by classic MUD clients:

```
+------------------+------------+----------+
| LOCATION TEXT    | CHARACTER  | MINIMAP  |
| (scrollable,     | STATS      |          |
|  main output)    |            |          |
+------------------+ (HP, MP,   +----------+
| CHAT             | XP, level) | INVENTORY|
| (tabs: local,    |            |          |
|  party, global)  |            |          |
+------------------+------------+----------+
| COMMAND INPUT    (full width)             |
+-------------------------------------------+
```

This maps to a `grid-cols-3` Tailwind layout with `overflow-y-auto` on the text output and chat panels. The scrollable text output area should use the "scroll to bottom on new content" pattern common to terminal UIs:

```javascript
function appendToOutput(text, cssClass) {
  const p = document.createElement('p');
  p.className = cssClass;
  p.textContent = text;
  outputEl.appendChild(p);
  outputEl.scrollTop = outputEl.scrollHeight; // auto-scroll
}
```

**Panel breakdown:**
- **Location output** (main, large): Append-only paragraph list. Color-coded text by message type (combat = red, loot = yellow, system = gray, NPC speech = cyan).
- **Character stats**: Periodically replaced HTML on `stats_update` messages. Health bar via `div` with `width` style set to `${(hp/maxHp)*100}%`.
- **Chat**: Tabbed panel. Each channel is a separate `div` with `hidden`/`block` toggling.
- **Inventory**: List of item entries. Replaced wholesale on inventory change events.
- **Minimap**: `<canvas>` element. Draw grid squares using 2D context. Only required if minimap feature is scoped.
- **Command input**: `<input>` with history navigation (up/down arrow keys) via a command history array.

---

### 8. Command Input: Hybrid Click + Type

**Recommendation: Text input with command history + contextual clickable action buttons**

**Confidence: High**

**Rationale:**

The PROJECT.md specifies "hybrid command input (clickable action buttons + freeform text entry)." The implementation is:

1. **Text input** (`<input type="text">`) with:
   - `Enter` to submit → send `{ type: "command", command: parsed }` via WebSocket
   - Up/Down arrow keys → navigate command history array (max 50 entries)
   - Tab completion for known commands (optional, phase 2)

2. **Contextual action buttons** rendered dynamically based on game state:
   - When in a room: buttons for each available exit direction
   - When in combat: Attack, Defend, Flee, Use Skill buttons
   - When near NPC: Talk, Trade buttons
   - When viewing item: Take, Examine buttons

Buttons simply call `sendCommand('attack goblin')` — identical to what the player would type. This means no special server-side handling for click vs. type; the command layer is unified.

---

### 9. JWT Token Handling on the Client

**Recommendation: localStorage with auto-inject into WebSocket auth + REST Authorization header**

**Confidence: High**

**Rationale:**

The existing backend uses JWT Bearer tokens in `Authorization` headers for REST endpoints. For the WebSocket, the token must be sent as the first message after connection (see §6 above). The client workflow:

1. Login → POST `/api/auth/login` → receive `{ token }`
2. Store in `localStorage.setItem('token', token)`
3. All REST fetch calls: `headers: { Authorization: 'Bearer ' + localStorage.getItem('token') }`
4. WebSocket connect → send `{ type: 'auth', token: localStorage.getItem('token') }`
5. On 401 response from any endpoint → clear token → redirect to login

**Known gap:** The backend has no JWT refresh token endpoint despite the PRD listing it (CONCERNS.md flags this as missing). Until refresh is implemented, the client should handle token expiry by catching 401 responses and redirecting to login with a "session expired" message.

**What NOT to use:**
- `sessionStorage` — lost on tab close; poor UX for "remember me" expectation
- `httpOnly` cookies — would require server changes and CORS configuration; contradicts existing JWT pattern
- In-memory only — lost on page refresh; requires re-login every time

---

## Summary Recommendation Table

| Component | Recommendation | Version | Confidence |
|-----------|---------------|---------|-----------|
| Frontend approach | Vanilla HTML/CSS/JS (no framework) | ES2022 modules (native) | High |
| CSS framework | Tailwind CSS | 3.4.x | High |
| WebSocket client | Native `window.WebSocket` + thin reconnect wrapper | Native (no library) | High |
| Frontend state management | Plain module-scope state object | Native | High |
| NPC game loop | `setInterval`-based tick in `server/gameLoop.js` | Native | High |
| WebSocket auth | First-message JWT auth pattern | — | High |
| Command routing | `server/commandRouter.js` wiring 30 existing handlers | — | High |
| UI layout | CSS Grid, multi-panel, append-only text output | Tailwind 3.4.x | High |
| Token storage | `localStorage` | Native | High |
| Minimap rendering | `<canvas>` 2D API | Native | Medium |

---

## What NOT to Use (Summary)

| Technology | Reason Not Recommended |
|-----------|----------------------|
| React / Vue / Svelte | Requires build toolchain; contradicts zero-bundler project constraint |
| Socket.IO | Changes WebSocket protocol; incompatible with existing `ws` server |
| Redux / Zustand | State management library designed for component frameworks |
| Worker threads for game loop | Overkill; NPC tick is I/O-bound, not CPU-bound |
| `node-cron` | Unnecessary dependency; `setInterval` is sufficient |
| Bull/BullMQ | Requires Redis; inappropriate for v1 scope |
| Bootstrap | Visual aesthetic conflicts with custom dark terminal UI |
| ORM (Sequelize) | Explicitly out of scope in PROJECT.md |
| Tailwind v4 | CDN Play script only available for v3; use v3 for CDN compatibility |

---

## Implementation Notes for Downstream Planning

### File structure to create:
```
public/
├── index.html          # Login + character selection
├── game.html           # Main game client
├── css/
│   └── output.css      # Tailwind compiled output (or use CDN during dev)
└── js/
    ├── api.js           # REST API helpers (fetch wrapper with JWT)
    ├── websocket-client.js  # Thin reconnecting WebSocket wrapper
    ├── state.js         # Game state object + applyServerMessage()
    ├── ui/
    │   ├── output.js    # Text output panel (append, color-code)
    │   ├── stats.js     # Character stats panel
    │   ├── chat.js      # Chat panel + tab switching
    │   ├── inventory.js # Inventory panel
    │   ├── map.js       # Minimap canvas renderer
    │   └── input.js     # Command input + history + action buttons
    └── screens/
        ├── login.js     # Login form handler
        ├── register.js  # Registration form handler
        └── character-select.js  # Character selection + creation
```

### Server additions to create:
```
server/
├── gameLoop.js          # startGameLoop(wss): setInterval NPC + spawn ticks
└── commandRouter.js     # routeCommand(): dispatch WebSocket commands to handlers
```

### Express static serving (add to server/index.js):
```javascript
app.use(express.static('public'));
```

### Tailwind CDN (for development, add to HTML `<head>`):
```html
<script src="https://cdn.tailwindcss.com"></script>
```

### Package.json script additions:
```json
"build:css": "npx tailwindcss -i ./public/css/input.css -o ./public/css/output.css --minify"
```

---

*Research by: GSD Project Researcher*
*Feeds into: Roadmap creation, phase planning*
