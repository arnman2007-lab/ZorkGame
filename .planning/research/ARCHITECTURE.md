# Architecture Research: Browser Client, WebSocket Router, NPC Game Loop, Quest System

**Researched:** 2026-02-20
**Domain:** Browser game client architecture, real-time WebSocket messaging, tick-based NPC AI, quest data modeling
**Confidence:** HIGH (based on direct codebase inspection + established patterns for this domain)

---

## Summary

This document answers "What do I need to know to plan these components well?" for the four primary
gaps in the ZorkStyleGame backend: a browser game client, a WebSocket message router, an NPC game
loop, and a quest system with proper tracking.

The existing backend is substantially complete. Express routes, 70+ services, 30 command handlers,
and a WebSocket server all exist but are disconnected — the WebSocket handler currently only responds
to ping/echo. The command handlers follow a consistent pattern (`isXCommand`, `parseXCommand`,
`executeXCommand`) that makes routing straightforward to wire. The database already has `quests`,
`character_quests`, and `npcs` tables from migrations 011–013 but they are skeletal — the quest table
lacks objective tracking columns and the NPC table lacks AI state columns.

**Primary recommendation:** Build in this strict order — (1) WebSocket message router, (2) browser
client, (3) NPC game loop, (4) quest system. Each is a hard prerequisite for the next. Do not
attempt the client without a working router, and do not implement quests without NPCs to give them.

---

## User Constraints

No CONTEXT.md was found for this research invocation. The constraints below come from PROJECT.md.

### Locked Decisions
- Tech Stack: Node.js/Express backend, MySQL, WebSocket (ws library) — maintain existing architecture and conventions
- Frontend: No framework — plain HTML/CSS/JS (lightweight, no React/Vue/Angular)
- Database: MySQL only — all new persistent state must use properly migrated SQL tables
- ORM: Do NOT introduce Sequelize or any ORM — maintain existing mysql2 direct query pattern
- Out of scope: mobile app, procedurally generated world, pay-to-win, user-generated content, OAuth

### Claude's Discretion
- Internal organization of the browser client (panel layout specifics, CSS approach)
- WebSocket message format details (exact field names, envelope structure)
- NPC tick rate and behavior tree depth
- Quest objective data schema details

### Deferred Ideas (OUT OF SCOPE)
- Procedurally generated world content
- User-generated content tools
- Pay-to-win mechanics
- OAuth social login

---

## Existing Backend Integration Points

Understanding what already exists is critical before designing new components.

### What Exists and Is Ready to Use

| System | Location | Status | Notes |
|--------|----------|--------|-------|
| WebSocket server | `server/websocket.js` | EXISTS, not wired | Has `broadcast`, `sendToClient`, `getClients` |
| 30 command handlers | `server/commands/` | EXISTS, not invoked | All export `isXCommand`, `executeXCommand` |
| Session manager | `server/services/playerSessionManager.js` | EXISTS | Tracks userId→clientId mapping |
| Chat broadcast | `server/services/chatBroadcastService.js` | EXISTS | `SAY`, `SHOUT`, `WHISPER`, `GLOBAL`, `PARTY`, `SYSTEM` |
| Combat state | `server/services/combatStateManager.js` | EXISTS | Full turn-based combat machine |
| Movement/position | `server/services/playerPositionTracker.js` | EXISTS | In-memory characterId→locationId |
| Location/rooms | `server/services/locationService.js` | EXISTS | 2140-line service, handles exits |
| Visibility | `server/services/visibilityService.js` | EXISTS | What a character can see at a location |
| Inventory | `server/services/inventoryService.js` | EXISTS | Full CRUD |
| Party | `server/services/partyService.js` | EXISTS, not persisted | In-memory only, data lost on restart |
| NPC table | `database/migrations/011_create_npcs_table.sql` | TABLE ONLY | No AI state, no spawn columns |
| Quest table | `database/migrations/012_create_quests_table.sql` | TABLE ONLY | No objective type columns |
| character_quests | `database/migrations/013_create_character_quests_table.sql` | TABLE ONLY | `progress_json` field exists |

### Critical Gap: Session-to-WebSocket Binding

The `playerSessionManager` tracks `clientToUser` and `characterToUser` mappings but does NOT yet
connect a WebSocket `clientId` (from `websocket.js`) to a logged-in user/character. This binding
must be the first thing the WebSocket router establishes on connection authentication.

### Critical Gap: Party Persistence

`partyService.js` uses in-memory Maps (`activeParties`, `characterToParty`). There are no DB writes
for party state. A DB table for parties does not exist in the 35 migrations. The party persistence
fix requires a new migration to create a `parties` table and a `party_members` table.

---

## Component 1: WebSocket Message Router

### What It Does

Receives all incoming WebSocket messages, authenticates the sender, maps the command text to the
correct command handler, executes the handler, and sends the response back. This is the single
missing wire between the client and the existing backend logic.

### Authentication Flow

The WebSocket connection lifecycle requires authentication on first message, because the HTTP
`upgrade` handshake does not carry the JWT in a header (browsers do not allow custom headers in
`new WebSocket(url)`). The accepted pattern for the `ws` library is:

1. Client opens WS connection — server assigns `clientId` and sends `{ type: 'connected', clientId }`
2. Client immediately sends `{ type: 'auth', token: '<JWT>' }`
3. Server verifies JWT with existing `jwtHelper.verifyToken(token)`, rejects if invalid/blacklisted
4. Server registers the binding: `playerSessionManager.startSession(userId, clientId)`
5. Server sends `{ type: 'auth_ok', userId, characters: [...] }`
6. Client selects a character with `{ type: 'select_character', characterId }`
7. Server validates ownership, calls `playerSessionManager.setActiveCharacter(userId, characterId)`
8. Server sends `{ type: 'character_selected', character: {...} }` + initial room `look` result
9. All subsequent messages are processed with the `characterId` from the session

This reuses `jwtHelper.js` (existing), `playerSessionManager.js` (existing), and `db.queryOne`
(existing) for the ownership check — no new utilities needed.

### Message Envelope Format

All messages follow a consistent JSON envelope. This format is prescriptive — all client and server
code must use it.

**Client → Server (commands):**
```json
{
  "type": "command",
  "input": "attack goblin",
  "requestId": "req_1708400000_abc"
}
```

**Server → Client (command response):**
```json
{
  "type": "output",
  "requestId": "req_1708400000_abc",
  "text": "You attack the goblin for 12 damage!\n...",
  "data": { "combatId": 42, "playerHp": 88 }
}
```

**Server → Client (push events — no requestId):**
```json
{
  "type": "event",
  "event": "combat_update",
  "data": { "combatId": 42, "npcHp": 30, "turn": "player" }
}
```

**Server → Client (error):**
```json
{
  "type": "error",
  "requestId": "req_1708400000_abc",
  "code": "NOT_IN_COMBAT",
  "message": "You are not in combat."
}
```

The `requestId` is optional but critical for the client to match responses to the command that
triggered them (prevents output panel mixing from latency).

### Message Type Registry

| Client Message Type | Handler |
|--------------------|---------|
| `auth` | JWT verify → session start |
| `select_character` | DB ownership check → session update |
| `command` | Text dispatch to command handlers (see below) |
| `ping` | Pong response (already implemented in websocket.js) |

| Server Push Event Type | Trigger |
|-----------------------|---------|
| `output` | Response to a command |
| `event:room_update` | Someone enters/leaves the room |
| `event:chat` | Chat message received |
| `event:combat_update` | Combat state changed |
| `event:npc_action` | NPC did something in your room |
| `event:quest_update` | Quest progress changed |
| `event:level_up` | Character leveled up |
| `event:party_update` | Party membership changed |
| `notification` | System notification (item received, etc.) |

### Command Dispatch Architecture

The router reads `message.input` and dispatches through command handlers in priority order:

```
handleMessage(ws, clientId, message, wss, clients)
  ↓
requireAuth(clientId)  → if not authed, send error
  ↓
getCharacterId(clientId)  → from playerSessionManager
  ↓
dispatchCommand(characterId, input, wss, sendToClient)
  ↓
[for each registered command handler, in order]
  if isXCommand(input) → executeXCommand(characterId, input, context)
    ↓
  format result text
    ↓
  send { type: 'output', text, data }
  broadcast side effects if needed
```

The dispatch loop should short-circuit on first match. Order matters for ambiguous inputs:
movement commands before generic commands, combat commands only when in combat where relevant.

### Command Context Object

Command handlers that currently only accept `(characterId, input)` need access to `wss` and
`sendToClient` for broadcasting. Pass a `context` object as the third argument:

```javascript
const context = {
  wss,               // for broadcasting to others in the room
  sendToClient,      // for sending to the acting character's client
  clientId,          // the acting client's ID
  clients            // the full clients Map (for session-aware targeting)
};
```

Commands that do not broadcast (look, inventory, stats) ignore `context`. Commands that do broadcast
(say, attack, move) use `context.wss.broadcast()` or a filtered subset of clients.

### File Locations for New Code

| File | Purpose |
|------|---------|
| `server/websocket/commandDispatcher.js` | Registers handlers, dispatches commands |
| `server/websocket/authHandler.js` | Handles auth and select_character messages |
| `server/websocket/messageRouter.js` | Top-level switch replacing the current `handleMessage` |
| Update `server/websocket.js` | Import and call `messageRouter.handleMessage` instead of inline switch |

Alternatively, all router logic can live in `server/websocket.js` itself since it is currently
only 151 lines. The separate file approach is better for testability.

---

## Component 2: Browser Game Client

### Panel Layout

The project requires a "multi-panel layout (text output, stats, inventory, map, chat)". The
standard layout for text RPG browser clients is a fixed dark-themed HTML page with CSS Grid or
Flexbox panels. No JavaScript framework is used.

```
+------------------------------------------------------------------+
|  HEADER: Character name, HP bar, MP bar, Level, Zone name        |
+------------------------------------------------------------------+
|                          |            |                          |
|   MAIN OUTPUT            |  SIDE BAR  |   MAP PANEL             |
|   (scrollable text)      |            |   (ASCII or tile grid)  |
|                          |  Stats     |                          |
|   > You look around...   |  HP: 88    |   [#][#][.]             |
|   > A goblin attacks!    |  MP: 32    |   [#][@][#]             |
|   > You flee north.      |  Gold: 45  |   [.][#][#]             |
|                          |  XP: 1240  |                          |
|                          |------------|                          |
|                          |  Inventory |                          |
|                          |            |                          |
|                          |  [Sword]   |                          |
|                          |  [Potion]  |                          |
|                          |  [Armor]   |                          |
+-------------------------+|            +--------------------------+
|  CHAT PANEL (tab: local/global/party)  |  ACTION BUTTONS        |
|  [Chat history scrollable]             |  [Look] [Inv] [Stats]  |
|  [Input field + send button]           |  [N][W][S][E]  [Fight] |
+------------------------------------------------------------------+
|  COMMAND INPUT:  [ type a command...                    ] [SEND] |
+------------------------------------------------------------------+
```

### CSS Approach

Use CSS Grid for the overall layout. The page is 100vh, no scrolling of the page itself. Only the
text output panel and chat panel scroll internally. Dark theme with a monospace font for text output.

```css
body {
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  grid-template-columns: 1fr 200px 250px;
  height: 100vh;
  background: #1a1a2e;
  color: #e0e0e0;
  font-family: 'Courier New', monospace;
}
```

No CSS framework (Bootstrap/Tailwind) is needed. The styling surface is small and game-specific.
Plain CSS keeps the dependency count at zero for the frontend.

### JavaScript State Management

Plain JavaScript with a single state object — no Redux, no Zustand. The state object is the source
of truth for what is rendered in each panel.

```javascript
// client/js/state.js
const GameState = {
  auth: { token: null, userId: null },
  character: {
    id: null, name: null, level: null,
    hp: null, maxHp: null, mp: null, maxMp: null,
    gold: null, exp: null, statPoints: null,
    race: null, class: null
  },
  inventory: [],          // Array of item objects
  location: {
    id: null, name: null,
    description: null, exits: []
  },
  mapData: null,          // Grid for current zone
  chat: {
    local: [], global: [], party: [],
    activeTab: 'local'
  },
  combat: {
    active: false, combatId: null,
    npcName: null, npcHp: null, npcMaxHp: null,
    playerTurn: false
  },
  party: { active: false, members: [] },
  quests: []
};
```

State is mutated by WebSocket message handlers and by REST API responses. After any mutation, the
relevant panel's `render()` function is called. Panels do not call each other — they all read from
`GameState`.

### WebSocket Client

```javascript
// client/js/websocket.js
class GameClient {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.requestCallbacks = new Map(); // requestId → resolve fn
    this.reconnectDelay = 2000;
  }

  connect() {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => this.onOpen();
    this.ws.onmessage = (event) => this.onMessage(JSON.parse(event.data));
    this.ws.onclose = () => this.scheduleReconnect();
    this.ws.onerror = (err) => console.error('WS error', err);
  }

  onOpen() {
    const token = localStorage.getItem('jwt_token');
    if (token) this.send({ type: 'auth', token });
  }

  onMessage(msg) {
    // Route by type
    switch (msg.type) {
      case 'output': this.handleOutput(msg); break;
      case 'event':  this.handleEvent(msg);  break;
      case 'error':  this.handleError(msg);  break;
      case 'auth_ok': this.handleAuthOk(msg); break;
      // ...
    }
    // Resolve any waiting request callback
    if (msg.requestId && this.requestCallbacks.has(msg.requestId)) {
      this.requestCallbacks.get(msg.requestId)(msg);
      this.requestCallbacks.delete(msg.requestId);
    }
  }

  sendCommand(input) {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    this.send({ type: 'command', input, requestId });
    return requestId;
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }
}
```

### Authentication Flow (Client Side)

1. On page load: check `localStorage` for `jwt_token`
2. If present: connect WS, send `{ type: 'auth', token }`
3. If missing or WS auth fails: show login form, POST to `/api/auth/login`, store token, reconnect
4. On `auth_ok`: show character selection screen
5. On `character_selected`: hide selection screen, show game panels, send `look` command

### File Structure for Client

```
client/
├── index.html              # Single-page app shell with panel divs
├── login.html              # Separate login/register page
├── register.html           # Character creation steps
├── css/
│   ├── game.css            # Main game panel layout
│   ├── login.css           # Login/register page styles
│   └── variables.css       # CSS custom properties (colors, fonts)
├── js/
│   ├── main.js             # Entry point, initialization
│   ├── state.js            # GameState singleton
│   ├── websocket.js        # GameClient class
│   ├── api.js              # REST API helpers (fetch wrappers)
│   ├── panels/
│   │   ├── output.js       # Text output panel renderer
│   │   ├── stats.js        # Stats panel renderer
│   │   ├── inventory.js    # Inventory panel renderer
│   │   ├── map.js          # Map panel renderer (ASCII grid)
│   │   ├── chat.js         # Chat panel (tabs + input)
│   │   └── actions.js      # Action buttons panel
│   └── auth/
│       ├── login.js        # Login form handler
│       └── register.js     # Character creation flow
```

### Output Panel Design

The output panel is the core of the text RPG experience. It appends text, never clears. Each
message is a `<div>` with a CSS class for coloring. Auto-scrolls to bottom on new text.

```javascript
// panels/output.js
function appendOutput(text, type = 'normal') {
  const CLASS_MAP = {
    normal:  'output-normal',
    combat:  'output-combat',   // red/orange
    system:  'output-system',   // dim gray
    chat:    'output-chat',     // green
    loot:    'output-loot',     // gold
    error:   'output-error'     // bright red
  };
  const div = document.createElement('div');
  div.className = CLASS_MAP[type] || 'output-normal';
  div.textContent = text;
  outputEl.appendChild(div);
  outputEl.scrollTop = outputEl.scrollHeight;
}
```

### Map Panel Design

The map should start as an ASCII/character grid. The `mapGenerator.js` utility in `server/utils/`
already exists for procedural generation but the hand-crafted zones will use stored location data.
The client requests the current zone's map layout via REST (`GET /api/maps/:mapId`) and renders
a grid where the player's current position is highlighted.

Each cell is a `<span>` character: `#` for walls/blocked, `.` for open floors, `@` for the player,
`M` for monsters, `N` for friendly NPCs. Color-coded via CSS classes.

### Hybrid Command Input

The command input is a text `<input>` field + SEND button. Action buttons are shortcuts that
populate and submit the text field programmatically (not a separate code path). This means every
action goes through the same `sendCommand()` function:

```javascript
// Action button clicks
document.getElementById('btn-look').addEventListener('click', () => {
  sendCommand('look');
});
document.getElementById('btn-north').addEventListener('click', () => {
  sendCommand('go north');
});

// Text input submission
document.getElementById('cmd-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendCommand(e.target.value.trim());
});
```

Command history (up arrow) is stored in a local array — 50 entries, no persistence needed.

---

## Component 3: NPC Game Loop

### Architecture: Tick-Based Server Loop

The NPC game loop is a single `setInterval` on the server that processes all active NPCs on each
tick. This is the standard approach for game servers of this scale.

```
server/
└── services/
    └── npcGameLoop.js      # The tick manager
    └── npcBehaviorService.js  # Per-NPC behavior processing
    └── npcSpawnService.js     # Spawn point management
    └── npcAiService.js        # Behavior state machine
```

### Tick Rate

- **NPC tick: 3 seconds** — sufficient for text RPG pacing, low server load
- **Spawn check: 30 seconds** — check if spawn points need new NPCs
- **State sync: 10 seconds** — periodic sync of persistent NPC state to DB (optional, for restart recovery)

Using two separate intervals (not one mega-tick) prevents spawn check overhead on every 3-second tick.

### NPC State Model

The current `npcs` table (migration 011) only has:
```sql
id, location_id, name, description, dialogue_json, shop_inventory_json, is_hostile
```

This is insufficient for a live game loop. New columns (added via migration) are needed:

```sql
-- New migration: 036_add_npc_ai_columns.sql
ALTER TABLE npcs ADD COLUMN npc_type ENUM('monster', 'vendor', 'quest_giver', 'guard', 'ambient')
  NOT NULL DEFAULT 'ambient';
ALTER TABLE npcs ADD COLUMN ai_state ENUM('idle', 'patrol', 'wander', 'combat', 'dead')
  NOT NULL DEFAULT 'idle';
ALTER TABLE npcs ADD COLUMN current_location_id INT UNSIGNED DEFAULT NULL;
ALTER TABLE npcs ADD COLUMN home_location_id INT UNSIGNED NOT NULL;
ALTER TABLE npcs ADD COLUMN max_health INT UNSIGNED NOT NULL DEFAULT 50;
ALTER TABLE npcs ADD COLUMN current_health INT UNSIGNED NOT NULL DEFAULT 50;
ALTER TABLE npcs ADD COLUMN respawn_seconds INT UNSIGNED DEFAULT 120;
ALTER TABLE npcs ADD COLUMN last_death_at TIMESTAMP NULL DEFAULT NULL;
ALTER TABLE npcs ADD COLUMN wander_radius INT UNSIGNED DEFAULT 0;
ALTER TABLE npcs ADD COLUMN patrol_route_json JSON DEFAULT NULL;
ALTER TABLE npcs ADD COLUMN loot_table_json JSON DEFAULT NULL;
ALTER TABLE npcs ADD COLUMN xp_reward INT UNSIGNED DEFAULT 0;
```

`home_location_id` is the initial spawn location (for respawn). `current_location_id` is where the
NPC actually is (may differ from `location_id` if wandering). `location_id` becomes the "zone
anchor" — the area where the NPC is allowed to roam.

### NPC Type Classification

| Type | Behavior | is_hostile | Wanderable |
|------|----------|------------|------------|
| `monster` | Idle/wander → attack on sight | true | yes |
| `vendor` | Stay put, respond to shop commands | false | no |
| `quest_giver` | Stay put, respond to talk command | false | no |
| `guard` | Patrol route, attack hostiles | false | patrol route |
| `ambient` | Wander/idle, no combat | false | yes |

### Behavior State Machine

```
[DEAD] ──── respawn timer ────▶ [IDLE]
                                   │
                           ┌───────┴────────┐
                           ▼                ▼
                        [WANDER]        [PATROL]
                           │                │
                      player in         player in
                      range + hostile   range + hostile
                           │                │
                           └────────┬───────┘
                                    ▼
                                [COMBAT]
                                    │
                              player dies or
                              flees / out of range
                                    │
                                    ▼
                                 [IDLE]
```

The behavior is processed in `npcBehaviorService.processNpc(npc, tick)`:

```javascript
// server/services/npcBehaviorService.js
async function processNpc(npc, context) {
  switch (npc.ai_state) {
    case 'dead':    return await processDead(npc, context);
    case 'idle':    return await processIdle(npc, context);
    case 'wander':  return await processWander(npc, context);
    case 'patrol':  return await processPatrol(npc, context);
    case 'combat':  return await processCombat(npc, context);
  }
}
```

`context` carries `{ wss, tick, allNpcs, playerPositions }` so each behavior function can
broadcast NPC actions and query nearby player positions without additional lookups.

### Respawn Mechanism

When an NPC dies (in combat), it transitions to `ai_state = 'dead'` and `last_death_at = NOW()`.
On each spawn check tick (every 30s), the spawn service queries:

```sql
SELECT id, home_location_id, respawn_seconds, last_death_at
FROM npcs
WHERE ai_state = 'dead'
  AND TIMESTAMPDIFF(SECOND, last_death_at, NOW()) >= respawn_seconds;
```

For each eligible NPC, reset health, set `ai_state = 'idle'`, set `current_location_id = home_location_id`,
and broadcast `event:npc_spawn` to all clients in the home location.

### Wander Logic

For `wander`-type NPCs, each tick:
1. Check if NPC should wander (random chance, e.g., 20% per tick)
2. If yes, get exits from `current_location_id` via `locationService.getExitsFromLocation()`
3. Filter exits to only those within `wander_radius` Manhattan distance from `home_location_id`
4. Pick a random valid exit
5. Update `current_location_id` in DB
6. Broadcast `event:npc_move` to both the old and new room

### NPC-Player Combat Integration

When a monster NPC detects a player in its room (during idle/wander):
1. Query `playerPositionTracker.getPlayersAtLocation(locationId)` — this already exists in-memory
2. If players present and NPC is hostile: call existing `combatInitiationService.initiateCombat()`
   with the NPC as the aggressor
3. Set NPC `ai_state = 'combat'`
4. The existing combat state machine handles turns — NPC turn processing calls
   `damageCalculationService.executeNpcAttack()` (check if this exists, may need adding)

The existing combat services are designed for player-vs-NPC. The NPC game loop plugs into the same
combat state machine — it does not implement parallel combat logic.

### NPC Dialogue System

For vendor and quest-giver NPCs, dialogue is keyword-based. When a player sends `talk to <npc>` or
`say hello` near an NPC, the `talkCommand.js` handler (new) checks `dialogue_json` from the NPC
record. The JSON structure:

```json
{
  "greeting": "Welcome, traveler! How can I help you?",
  "keywords": {
    "quest": "I have a task for you. Speak to me of quests.",
    "shop": "Take a look at my wares.",
    "hello": "Greetings, adventurer!"
  },
  "quest_ids": [1, 2]
}
```

This is simple enough to implement without a full dialogue tree engine. A dialogue tree can be a
deferred enhancement. The `dialogue_json` column already exists on the `npcs` table.

### Game Loop Startup Integration

The NPC game loop must start after `server/index.js` initializes but the current `index.js` has no
startup hooks. Add to `server/index.js`:

```javascript
// After server.listen(...)
const npcGameLoop = require('./services/npcGameLoop');
npcGameLoop.start({ wss });
```

The loop must be stopped on graceful shutdown — integrate with existing `gracefulShutdownHandler.js`.

---

## Component 4: Quest System

### Existing Schema (What's There)

**`quests` table** (migration 012):
```sql
id, name, description, requirements_json, rewards_json, repeatable
```

**`character_quests` table** (migration 013):
```sql
id, character_id, quest_id, status (ENUM), progress_json, completed_at, created_at, updated_at
```

The schema is a reasonable foundation. The `progress_json` column in `character_quests` is the
flexible tracking field. The `requirements_json` and `rewards_json` in `quests` handle prerequisites
and reward definitions. What is missing:

1. `objectives_json` in `quests` — structured list of objectives with types and targets
2. NPC → quest linkage (which NPC gives which quest)
3. `quest_giver_npc_id` in `quests`
4. Level requirement in `requirements_json` (can be handled there, no schema change needed)

### Quest Definition Schema (JSON Fields)

**`quests.objectives_json`** (new column, migration 036 or 037):
```json
[
  {
    "id": "obj_1",
    "type": "kill",
    "target": "goblin",
    "target_npc_type": "monster",
    "required_count": 5,
    "description": "Kill 5 goblins"
  },
  {
    "id": "obj_2",
    "type": "fetch",
    "item_name": "Goblin Ear",
    "required_count": 3,
    "description": "Collect 3 Goblin Ears"
  },
  {
    "id": "obj_3",
    "type": "visit",
    "location_id": 12,
    "description": "Visit the Goblin Camp"
  }
]
```

**Objective types:**

| Type | Trigger | Progress Field |
|------|---------|----------------|
| `kill` | NPC death event | `{ "obj_1": { "current": 2, "required": 5 } }` |
| `fetch` | Inventory check on turn-in | `{ "obj_2": { "current": 1, "required": 3 } }` |
| `visit` | Player enters location | `{ "obj_3": { "visited": true } }` |
| `talk` | Player talks to target NPC | `{ "obj_4": { "spoken": true } }` |
| `escort` | NPC reaches destination | Advanced — defer to v2 |

**`quests.requirements_json`** (already exists, define the format):
```json
{
  "min_level": 1,
  "quest_ids_completed": [],
  "class": null,
  "race": null
}
```

**`quests.rewards_json`** (already exists, define the format):
```json
{
  "exp": 500,
  "gold": 100,
  "items": [
    { "item_id": 15, "quantity": 1 }
  ],
  "reputation": { "faction": "town_guard", "amount": 50 }
}
```

**`character_quests.progress_json`** (already exists):
```json
{
  "obj_1": { "current": 3, "required": 5 },
  "obj_2": { "current": 1, "required": 3 },
  "obj_3": { "visited": false }
}
```

### Quest Service Structure

```
server/services/
├── questService.js           # CRUD: get, assign, complete, abandon quests
├── questObjectiveTracker.js  # Update progress on kill/fetch/visit events
├── questRewardService.js     # Distribute rewards on completion
└── questValidationService.js # Check prerequisites, objective completion
```

**questService.js** functions:
- `getQuestById(questId)` — fetch quest definition
- `getCharacterQuests(characterId)` — get all quests for a character
- `assignQuest(characterId, questId)` — validate prerequisites, insert character_quests row
- `completeQuest(characterId, questId)` — validate all objectives done, distribute rewards
- `abandonQuest(characterId, questId)` — set status = 'abandoned'
- `getAvailableQuests(characterId, npcId)` — quests offered by this NPC that the character can take

**questObjectiveTracker.js** is called by event hooks in other services:
- Called by `deathHandlerService.js` when an NPC dies → update `kill` objectives
- Called by `playerPositionService.js` when character enters a location → update `visit` objectives
- Called by `talkCommand.js` when player talks to an NPC → update `talk` objectives

### NPC Quest Linkage

Add `quest_giver_npc_id` to the `quests` table (or use a separate `npc_quests` join table for
many-to-many). For v1, a simple `quest_giver_npc_id` FK column is sufficient:

```sql
-- Migration 037 or part of 036
ALTER TABLE quests ADD COLUMN quest_giver_npc_id BIGINT UNSIGNED DEFAULT NULL;
ALTER TABLE quests ADD FOREIGN KEY (quest_giver_npc_id) REFERENCES npcs(id) ON DELETE SET NULL;
```

When a player uses `talk <npc>` or a new `quests` command near the NPC, the server queries quests
by `quest_giver_npc_id = npc.id` and filters by the character's prerequisites.

### Quest Commands

| Command | Handler | Action |
|---------|---------|--------|
| `quests` | `questsCommand.js` | List active quests + progress |
| `quest <name>` | `questsCommand.js` | Show quest detail |
| `talk to <npc>` | `talkCommand.js` | Show dialogue + available quests |
| `accept quest <name>` | `questsCommand.js` | Assign quest |
| `turn in` / `complete quest` | `questsCommand.js` | Complete quest at quest-giver NPC |
| `abandon quest <name>` | `questsCommand.js` | Abandon quest |

### Progress Tracking Hook Pattern

```javascript
// In questObjectiveTracker.js
async function onNpcKilled(characterId, npcName, npcType) {
  // Get all in-progress quests for this character
  const activeQuests = await getCharacterQuests(characterId, 'in_progress');
  for (const cq of activeQuests) {
    const quest = await getQuestById(cq.quest_id);
    const killObjectives = quest.objectives.filter(o =>
      o.type === 'kill' && o.target === npcName.toLowerCase()
    );
    for (const obj of killObjectives) {
      await incrementObjectiveProgress(cq.id, obj.id);
    }
  }
}
```

This is called from `deathHandlerService.handleNpcDeath()` — which already exists and handles
loot drops. Adding a `questObjectiveTracker.onNpcKilled()` call there is a minimal addition.

---

## Component 5: Party State Persistence Fix

### Current Problem

`partyService.js` uses in-memory Maps. The DB has no `parties` table. On server restart, all
party data is lost and characters cannot rejoin their parties.

### Required Migrations

```sql
-- Migration 036_create_parties_table.sql
CREATE TABLE parties (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  leader_character_id INT UNSIGNED NOT NULL,
  state ENUM('active', 'disbanded') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  disbanded_at TIMESTAMP NULL DEFAULT NULL,
  FOREIGN KEY (leader_character_id) REFERENCES characters(id) ON DELETE CASCADE,
  INDEX idx_state (state),
  INDEX idx_leader (leader_character_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Migration 037_create_party_members_table.sql
CREATE TABLE party_members (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  party_id INT UNSIGNED NOT NULL,
  character_id INT UNSIGNED NOT NULL,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE CASCADE,
  FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
  UNIQUE KEY uq_character_party (character_id),
  INDEX idx_party_id (party_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### Sync Strategy

The in-memory Maps in `partyService.js` remain as the primary runtime source of truth (for
speed). The DB becomes the persistence layer. On all state changes, write to both:

- Party created → INSERT into `parties` + INSERT into `party_members`
- Member joined → INSERT into `party_members`
- Member left → DELETE from `party_members`
- Party disbanded → UPDATE `parties` SET state = 'disbanded', disbanded_at = NOW()

On server startup, restore active parties from DB into in-memory Maps:
```javascript
async function restorePartiesFromDb() {
  const rows = await db.query(`
    SELECT p.*, pm.character_id
    FROM parties p
    JOIN party_members pm ON pm.party_id = p.id
    WHERE p.state = 'active'
  `);
  // Rebuild activeParties Map and characterToParty Map
}
```

Call `restorePartiesFromDb()` in the server startup sequence in `server/index.js`.

---

## Suggested Build Order with Dependency Analysis

```
Phase A: WebSocket Message Router
  ├── Dependencies: Existing websocket.js, playerSessionManager.js, jwtHelper.js, command handlers
  ├── Produces: Authenticated WebSocket sessions, command dispatch
  └── Unblocks: Everything else

Phase B: Party Persistence Fix (can parallel with Phase A)
  ├── Dependencies: partyService.js, DB
  ├── Produces: parties + party_members tables, DB sync in partyService
  └── Unblocks: Reliable party state for frontend

Phase C: Browser Game Client (login + character selection)
  ├── Dependencies: Phase A (WebSocket router), existing REST /api/auth, /api/characters
  ├── Produces: Playable login → select character → game loop
  └── Unblocks: Manual testing of all game systems

Phase D: NPC Schema Migration + Game Loop
  ├── Dependencies: Phase A (to broadcast NPC events), existing combat services
  ├── Produces: NPC tick, wander, respawn, combat aggression
  └── Unblocks: Quest kill objectives, populated world

Phase E: Quest System
  ├── Dependencies: Phase D (NPC types, death hooks), Phase A (quest event broadcasts)
  ├── Produces: Quest assign, track, complete
  └── Unblocks: Complete game loop
```

**Strict dependencies:**
- Phase A must ship before Phase C (client needs router to function)
- Phase D must ship before Phase E (quests need NPCs)
- Phase B is independent but should ship with Phase A (data loss is a blocker for all testing)

---

## Data Flow Diagrams

### WebSocket Command Flow (After Router is Wired)

```
Browser                  WebSocket Server              Backend Services
  │                            │                              │
  │── { type:'auth',           │                              │
  │    token: 'eyJ...' } ─────▶│                              │
  │                            │── jwtHelper.verifyToken()   │
  │                            │── playerSessionManager      │
  │                            │   .startSession()           │
  │◀── { type:'auth_ok' } ─────│                              │
  │                            │                              │
  │── { type:'command',        │                              │
  │    input:'attack goblin',  │                              │
  │    requestId:'req_123' }──▶│                              │
  │                            │── commandDispatcher         │
  │                            │   .dispatch(charId, input) ─▶│
  │                            │                              │── attackCommand.executeAttackCommand()
  │                            │                              │── combatInitiationService.initiateCombat()
  │                            │                              │── damageCalculationService
  │                            │◀── { success, displayText }──│
  │                            │                              │
  │◀── { type:'output',        │                              │
  │     requestId:'req_123',   │                              │
  │     text:'You attack...' }─│                              │
  │                            │                              │
  │                 (broadcast to other players in room)       │
  │◀── { type:'event',         │◀── wss.broadcast()           │
  │     event:'combat_update'} │                              │
```

### NPC Tick Flow

```
Server                NPC Game Loop              Combat Services          WebSocket
  │                        │                          │                      │
  │── setInterval(3s) ────▶│                          │                      │
  │                        │── npcBehaviorService     │                      │
  │                        │   .processNpc(npc)       │                      │
  │                        │                          │                      │
  │                        │   [monster, idle]        │                      │
  │                        │   playerPositionTracker  │                      │
  │                        │   .getPlayersAtLocation()│                      │
  │                        │   players present?       │                      │
  │                        │   YES ──────────────────▶│                      │
  │                        │                          │── combatInitiation   │
  │                        │                          │   Service.initiate() │
  │                        │                          │── broadcast ────────▶│
  │                        │                          │                      │── event:combat_started
  │                        │                          │                      │   to player client
```

### Quest Objective Tracking Flow

```
Player kills Goblin
       │
       ▼
attackCommand.executeAttackCommand()
       │
       ▼
damageCalculationService (NPC health → 0)
       │
       ▼
deathHandlerService.handleNpcDeath(npcId, characterId)
       │
       ├──▶ lootDropService.generateLoot()
       │
       ├──▶ experienceGainService.awardXP()
       │
       └──▶ questObjectiveTracker.onNpcKilled(characterId, npcName)
                     │
                     ▼
             getCharacterQuests(characterId, 'in_progress')
                     │
                     ▼
             for each quest with matching kill objective:
               incrementObjectiveProgress(questId, objectiveId)
                     │
                     ▼
             checkQuestCompletion(characterId, questId)
                     │
                     ▼ if complete
             broadcast { type:'event', event:'quest_complete', ... }
```

### Client Panel Update Flow

```
WebSocket Message Received
       │
       ▼
GameClient.onMessage(msg)
       │
       ├── msg.type === 'output'
       │       └── outputPanel.appendOutput(msg.text, msg.style)
       │
       ├── msg.type === 'event'
       │       ├── event === 'stats_update'  → statsPanel.render(msg.data)
       │       ├── event === 'inventory'     → inventoryPanel.render(msg.data)
       │       ├── event === 'room_update'   → outputPanel.appendOutput + mapPanel.render()
       │       ├── event === 'chat'          → chatPanel.appendMessage(msg.data)
       │       ├── event === 'combat_update' → statsPanel.updateCombatDisplay(msg.data)
       │       └── event === 'quest_update'  → questPanel.render(msg.data)
       │
       └── msg.type === 'error'
               └── outputPanel.appendOutput(msg.message, 'error')
```

---

## Common Pitfalls

### Pitfall 1: WebSocket Auth Race on Reconnect
**What goes wrong:** Client reconnects after network drop, sends `auth` before previous session
fully cleaned up. `playerSessionManager` may have stale state for the old `clientId`.
**How to avoid:** In the WS `close` handler, call `playerSessionManager.endSession(userId)` and
`characterToClient` cleanup before any reconnect handling. Add a session cleanup guard: if a
userId already has a session with a different clientId, end the old session first.

### Pitfall 2: NPC Tick Concurrency with Combat
**What goes wrong:** NPC tick fires while an NPC is mid-combat (player's turn in progress). The
tick tries to process the NPC's behavior state, conflicts with the combat state machine.
**How to avoid:** In `npcBehaviorService.processNpc()`, skip processing if
`combatStateManager.isNpcInCombat(npc.id)` returns true. The combat state machine owns NPC
behavior during combat — the game loop defers.

### Pitfall 3: Quest Progress Double-Counting
**What goes wrong:** A party of 3 kills a goblin. All 3 get a kill event. All 3 progress the
same quest. But if the objective is "kill 5 goblins", is it shared or per-player?
**How to avoid:** Quest progress is always per-character (one row per `character_id + quest_id` in
`character_quests`). Each character who participates gets independent objective credit. This is the
standard MMORPG approach and avoids complex shared-progress logic.

### Pitfall 4: NPC Wander Leaving Zone
**What goes wrong:** NPC wanders through an exit into a different zone/map unintentionally.
**How to avoid:** Filter wander exits by `map_id` — NPCs should never wander to a location on a
different map. Enforce `wander_radius` as a Manhattan distance check from `home_location_id`
coordinates, not just exit count.

### Pitfall 5: Output Panel Memory Growth
**What goes wrong:** The output panel appends DOM nodes indefinitely. After hours of play, the
browser tabs consume gigabytes of RAM.
**How to avoid:** Cap the output panel at a maximum number of DOM nodes (e.g., 1000). When
appending and the count exceeds the cap, remove the oldest node from the top. This is a ring
buffer in the DOM.

### Pitfall 6: WebSocket Message Ordering
**What goes wrong:** Player sends `attack goblin` then immediately sends `look`. The attack
response arrives after the look response (DB write latency). Output panel shows look results,
then attack results — confusing ordering.
**How to avoid:** Use the `requestId` in responses to display output in request-submission order,
not arrival order. Alternatively, accept that ordering is best-effort and design output messages
to be self-contained and timestamped so players can interpret them.

### Pitfall 7: NPC Tick Slippage Under Load
**What goes wrong:** The NPC tick takes longer than 3 seconds to process all NPCs (high NPC count
or slow DB queries), causing ticks to stack up via `setInterval` drift.
**How to avoid:** Use `setTimeout` recursion instead of `setInterval`. At the end of each tick
handler, schedule the next tick only after the current one completes:
```javascript
async function tick() {
  await processAllNpcs();
  tickTimer = setTimeout(tick, NPC_TICK_MS);
}
```

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| JWT verification | Custom token parsing | Existing `jwtHelper.verifyToken()` |
| Password hashing | Custom hash function | Existing `passwordHasher.js` (bcrypt) |
| WebSocket server | Raw TCP socket handling | Existing `ws` library + `websocket.js` |
| Room visibility | Custom visibility queries | Existing `visibilityService.getLocationDescription()` |
| Combat math | Custom damage calculations | Existing `damageCalculationService` |
| Item spawning | Custom item generation | Existing `itemSpawningService` |
| XP calculation | Custom XP curves | Existing `experienceGainService` |
| Profanity filter | Custom word list | Existing `profanityFilter.js` |
| DB connection pool | Direct mysql2 usage | Existing `database.js` (`db.query`, `db.queryOne`, `db.transaction`) |
| Response formatting | Custom response objects | Existing `responseFormatter.js` |
| Loot drops | Custom drop table logic | Existing `lootDropService` |
| Chat broadcast | Custom WebSocket targeting | Existing `chatBroadcastService` |

**Key insight:** The 70+ existing services cover nearly all game logic. The work remaining is
wiring (WebSocket router), content (NPC/quest definitions), AI behavior (NPC loop), and client
(browser UI). Almost no new algorithmic backend logic needs to be invented.

---

## State of the Art

| Old Approach | Current Approach | Notes |
|--------------|-----------------|-------|
| Polling REST for game updates | WebSocket push events | Already implemented in ws library |
| jQuery DOM manipulation | Plain JS + `textContent` | No jQuery needed |
| PHP sessions for auth | JWT Bearer tokens | Already implemented |
| Separate game server process | Monolith Node.js | Correct for this scale |
| ORMs for game data | Direct SQL | Project constraint — maintain this |
| Ticker with setInterval | setTimeout recursion | Prevents tick stacking under load |

---

## Open Questions

1. **Map rendering — ASCII vs. tile image grid**
   - What we know: `mapGenerator.js` exists server-side; the client needs a map panel
   - What's unclear: Whether to use ASCII text chars or 16x16 image tiles for zones
   - Recommendation: Start ASCII (zero dependencies, works in monospace font), tile art is a
     deferred enhancement

2. **JWT refresh token**
   - What we know: PROJECT.md lists "JWT refresh token support" as an active bug fix
   - What's unclear: Whether to implement during client build or defer
   - Recommendation: Implement alongside the client (Phase C) since the client is where expired
     tokens surface. Without refresh, players get logged out mid-session.

3. **How many NPCs will the game loop need to handle at launch?**
   - What we know: 3 planned zones (town, forest, dungeon); each zone likely 10–30 NPCs
   - What's unclear: Total NPC count at launch
   - Recommendation: Design the loop to handle up to 500 NPCs comfortably. With 3s ticks and
     simple DB queries, 100 NPCs per tick is trivial on MySQL.

4. **Quest giver as `npcs` row vs. separate table**
   - What we know: `npcs` table exists; quests table has no NPC link yet
   - What's unclear: Whether one NPC can give multiple quests (likely yes)
   - Recommendation: Add `quest_giver_npc_id` to `quests` table first. If a later design requires
     multiple givers per quest, add a `npc_quests` join table as a subsequent migration.

---

## Sources

### Primary (HIGH confidence — direct codebase inspection)
- `server/websocket.js` — current WebSocket implementation, 151 lines, only ping/echo
- `server/commands/*.js` — all 30 command handlers confirmed to export `isXCommand`, `executeXCommand`
- `server/services/playerSessionManager.js` — session tracking with `clientToUser` map
- `server/services/chatBroadcastService.js` — `CHAT_MESSAGE_TYPES`, broadcast patterns
- `server/services/partyService.js` — confirmed in-memory only, no DB writes
- `database/migrations/011_create_npcs_table.sql` — NPC schema (5 columns, insufficient for AI)
- `database/migrations/012_create_quests_table.sql` — Quest schema (missing objectives_json)
- `database/migrations/013_create_character_quests_table.sql` — Progress tracking with `progress_json`
- `server/index.js` — server entry point, no startup hooks for game loop
- `.planning/codebase/CONCERNS.md` — party persistence confirmed as HIGH priority bug

### Secondary (MEDIUM confidence — established patterns for this problem domain)
- Tick-based NPC game loop pattern: widely documented in browser game / MUD server literature
- WebSocket auth-on-first-message: standard pattern for `ws` library (cannot send headers on WS upgrade in browsers)
- CSS Grid for multi-panel game UI: standard approach for browser text RPGs
- DOM ring buffer for output panel: standard browser game UI practice
- Quest objective JSON storage pattern: consistent with existing `requirements_json` and `rewards_json` in schema

---

## Metadata

**Confidence breakdown:**
- WebSocket router design: HIGH — directly maps to existing command handler interface
- Browser client layout: HIGH — standard pattern for text RPG browser games, no novel decisions
- NPC game loop: HIGH — tick-based server loop is well-understood, existing services integrate cleanly
- Quest system: HIGH — schema exists, JSON objective tracking is standard, hooks into existing death handler
- Party persistence: HIGH — direct code inspection confirms in-memory-only, clear fix path

**Research date:** 2026-02-20
**Valid until:** 2026-03-20 (stable domain, low risk of staleness)
