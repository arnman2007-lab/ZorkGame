# Pitfalls Research

**Research Date:** 2026-02-20
**Question:** What do multiplayer browser game projects commonly get wrong when building game client UIs, NPC AI loops, and quest systems on top of a Node.js/WebSocket backend? What are the critical mistakes to avoid?

---

## Domain Pitfalls

### Pitfall 1: No Client-Side Reconnection Strategy

**What goes wrong:** The WebSocket client connects once and treats disconnects as fatal. Players see a dead screen, lose game state context, and must manually refresh. In a text RPG where state is narrated sequentially, a missed burst of output during a disconnect means the player has no idea what happened while they were gone.

**Why this project is at risk:** `server/websocket.js` generates a new `clientId` on every connection (`client_${Date.now()}_${random}`). There is no session token passed at connection time, no character-to-client mapping restored on reconnect, and no message queue that holds output for a briefly-disconnected client. The client map is keyed on ephemeral clientIds — a reconnect is indistinguishable from a brand-new connection.

**Warning signs:**
- Client code opens `new WebSocket(url)` with no retry loop
- Server assigns a new clientId with no check for an existing authenticated session
- Chat or combat output delivered during the gap is permanently lost
- Players complain the game "froze" during brief network hiccups

**Prevention strategy:**
- On connection, the client sends its JWT immediately; the server maps `characterId → ws/clientId`
- Server maintains a short-lived output ring buffer (last 20–50 messages) per character that is replayed on reconnect
- Client implements exponential backoff reconnection: 1s → 2s → 4s → 8s → cap at 30s
- Server sends a heartbeat/ping every 30s; client closes and reconnects if no pong received within 10s
- The existing `wss.sendToClient(clientId, message)` pattern must be updated to look up by `characterId`, not `clientId`

**Phase:** WebSocket message router phase (wiring client commands to command handlers).

---

### Pitfall 2: WebSocket Message Router Becomes a God Switch

**What goes wrong:** A single `handleMessage()` switch statement in `websocket.js` accumulates every command type — `attack`, `move`, `take`, `drop`, `craft`, `party`, `quest` — until it is unmaintainable and impossible to test in isolation. Error handling in one arm silently swallows errors in another.

**Why this project is at risk:** The existing `handleMessage()` in `server/websocket.js` already uses a bare `switch` on `message.type` with a catch-all default. There are ~30 existing command handlers in `server/commands/` that need to be routed through this mechanism. Putting all routing logic inline will create an untestable 500+ line function.

**Warning signs:**
- `handleMessage()` exceeds 100 lines
- Adding a new command requires editing `websocket.js` directly
- Test coverage for individual commands requires spinning up a full WebSocket server
- One command handler throwing causes the entire switch to swallow the error silently

**Prevention strategy:**
- Create a command registry: a `Map<string, handlerFn>` built at startup by registering each command module
- Each handler receives `(ws, clientId, characterId, message)` and returns a structured result
- Auth and character ownership validation run as middleware before dispatch, not inside each handler
- The router catches errors per-dispatch and sends a structured error message without crashing the connection
- Match the existing pattern: services return `{ error, code }` or `{ success, data }` — handlers map this to WebSocket messages

**Phase:** WebSocket message router phase.

---

### Pitfall 3: Client UI Rendering Blocks on Sequential Text Output

**What goes wrong:** Game output is appended to a scrolling text div synchronously, causing layout thrashing when many messages arrive in a burst (entering a busy room, party combat events, NPC spawns). On low-power devices, the UI stutters. Worse: auto-scroll logic fights user-initiated scrolling, scrolling down while the player is trying to read.

**Why this project is at risk:** This is a text RPG with real-time multiplayer — combat events, NPC dialogue, party chat, and movement notifications can all arrive within the same tick. A naive `div.innerHTML += newText` approach inside a WebSocket `onmessage` handler will trigger reflow on every message.

**Warning signs:**
- Text output div uses `innerHTML +=` inside the message handler
- Auto-scroll runs unconditionally on every append
- 10+ messages arriving in 100ms causes visible jank
- The scroll position jumps when a player is reading older text

**Prevention strategy:**
- Buffer incoming messages in a JS array; flush to DOM in a single `requestAnimationFrame` batch
- Use `document.createDocumentFragment()` to build multiple message elements before a single DOM append
- Track whether the user has scrolled up manually; only auto-scroll if they are already at the bottom (check `scrollHeight - scrollTop - clientHeight < threshold`)
- Limit the number of DOM nodes in the output panel (remove oldest entries when count exceeds ~500 to prevent memory growth)
- Assign semantic CSS classes to message types (`combat`, `chat`, `system`, `quest`) so players can visually scan output

**Phase:** Frontend client UI phase.

---

### Pitfall 4: Multi-Panel UI State Gets Out of Sync with Server State

**What goes wrong:** The stats panel shows HP from last login, the inventory panel shows an item the player just dropped, and the map panel shows the previous room — because each panel manages its own update logic independently. Players make decisions based on stale data.

**Why this project is at risk:** The backend already maintains authoritative state across many services (playerPositionTracker, combatStateManager, inventoryService). Without a deliberate client-side state model, the frontend will request updates per-panel ad hoc, leading to inconsistent snapshots.

**Warning signs:**
- Each UI panel has its own WebSocket message handlers and local variables
- Panels request state independently via HTTP after a WebSocket event
- HP shown in stats panel differs from HP shown in combat output
- Inventory panel doesn't update when another player gives an item via trade

**Prevention strategy:**
- Define a single client-side state object: `{ character, inventory, location, combat, party, quests }`
- All incoming WebSocket messages mutate this central state first; panels observe and re-render from it
- The server sends targeted update events (`character_stat_update`, `inventory_change`, `location_change`) rather than full state snapshots on every change
- On initial connect/reconnect, the server sends a full state snapshot to bootstrap the client model
- Keep panels as pure render functions: `renderStats(state.character)` — no local state in panels

**Phase:** Frontend client UI phase.

---

### Pitfall 5: NPC AI Loop Runs on the Main Node.js Event Loop

**What goes wrong:** A `setInterval` NPC tick fires every second, iterates over every active NPC, computes patrol paths, checks aggro ranges, and triggers attack calculations — all synchronously on the main thread. Under load with many NPCs, this starves WebSocket message processing and HTTP request handling, causing visible latency spikes for players.

**Why this project is at risk:** The existing codebase already has fragile `setTimeout`-based timing in `combatStateManager.js` (turn timers) and `playerActionQueue.js` (queue processing). Adding an NPC tick loop naively using the same pattern will compound the problem. The connection pool limit of 10 means NPC AI that triggers DB writes per tick will saturate the pool.

**Warning signs:**
- NPC tick function contains synchronous CPU-heavy path calculations
- NPC DB updates (position, health, state) fire on every tick without batching
- Response time for player commands increases when many NPCs are active
- The NPC loop uses `setInterval` without tracking whether the previous tick completed

**Prevention strategy:**
- NPC ticks must be async and non-blocking: `async function npcTick()` that awaits DB operations
- Guard against overlapping ticks: `if (tickRunning) return;` — prevent a slow tick from stacking
- Batch NPC DB writes: accumulate all NPC state changes during a tick, then write in a single transaction
- Start with a coarse tick interval (5–10s for patrol/wander, not 1s) — players perceive NPC movement at ~5s intervals as natural
- Track active NPCs in an in-memory Map; only include NPCs that are in rooms with players (skip empty-room NPC processing entirely)
- Add cleanup to `gracefulShutdownHandler.js` to clear the NPC tick interval on shutdown

**Phase:** NPC AI behavior system phase.

---

### Pitfall 6: Monster Spawning Ignores the In-Memory Map Cleanup Problem

**What goes wrong:** Each spawned monster instance is added to an in-memory Map (spawn tracking, combat enrollment) but the cleanup paths are incomplete — a monster that dies without cleanup code being reached (server crash, disconnect mid-combat) leaves a ghost entry. Over hours of uptime, the spawn Map grows without bound and monster counts drift away from the defined spawn limits.

**Why this project is at risk:** CONCERNS.md explicitly documents that `corpseCache`, `characterQueues`, `activeBoosts`, and `trainingCooldowns` Maps all grow without automated cleanup. The NPC/spawn system will introduce new in-memory Maps following the same pattern into a codebase already known to have this problem.

**Warning signs:**
- Spawn count for a zone is higher than the configured maximum
- Dead monsters reappear immediately because the spawn check uses a stale Map count
- Memory usage climbs steadily over a day of uptime
- A server restart "fixes" the monster count problem temporarily

**Prevention strategy:**
- Store authoritative spawn state in the database, not in-memory Maps — query DB to determine current live monster count in a zone before spawning
- In-memory Maps for active monsters act as a performance cache only, with the DB as source of truth
- Implement a reconciliation tick (hourly) that compares in-memory spawn counts to DB state and corrects drift
- Implement TTL-based cleanup for in-memory monster tracking: if a monster has been in the Map for longer than its maximum possible lifespan, force cleanup
- Use the existing corpseService cleanup pattern as a reference for death/cleanup flows

**Phase:** Monster spawning system phase.

---

### Pitfall 7: NPC Aggro and Combat Enrollment Causes Race Conditions

**What goes wrong:** Two players enter an NPC's aggro range simultaneously. The NPC's aggro check runs twice concurrently, both checks see the NPC as unaggressed, and the NPC is enrolled in two separate combats at once — leading to the NPC receiving two sets of attacks and dealing damage from two combat loops.

**Why this project is at risk:** The existing `combatStateManager.js` uses `setTimeout` for turn timers and in-memory Maps for combat state. CONCERNS.md already flags race condition risks in the action queue. An NPC aggro system layered on top, triggering combat enrollment, will inherit these risks without additional guards.

**Warning signs:**
- NPC health decreases faster than expected (receiving damage from multiple combat loops)
- NPC exists in two combat records simultaneously in the DB
- Monster loot drops twice when the NPC dies

**Prevention strategy:**
- Add an `aggroLock` flag to the NPC's in-memory state entry; check-and-set atomically using a single synchronous assignment before any async operations
- Serialize combat enrollment: use the same `playerActionQueue` pattern to queue all enrollment operations per NPC
- Database combat records should have a unique constraint on `(npc_id, is_active)` to prevent duplicate active combats at the DB level
- Implement the "check-then-act" pattern: `if (npc.inCombat) return; npc.inCombat = true; await enrollInCombat(...)` — the synchronous flag set prevents double-enrollment even in a single-threaded event loop if no await occurs between check and set

**Phase:** NPC AI behavior system phase.

---

### Pitfall 8: Quest State Is Tracked Only in the Database Without Event-Driven Updates

**What goes wrong:** Quest objective progress (kill 10 wolves, collect 5 pelts) is checked by querying the database on every kill/loot event. With multiple players on the same quest in a party, every kill triggers N database reads (one per party member with the quest active), multiplying DB load. Quest completion is detected only when the player explicitly asks, not proactively pushed.

**Why this project is at risk:** The connection pool limit of 10 means per-event DB reads for quest tracking across a party will quickly saturate connections during group combat. The existing pattern of in-memory state for party/combat state suggests quest tracking will likely follow the same pattern — fast to implement but fragile.

**Warning signs:**
- Quest progress check triggers a SELECT on every kill event
- Quest completion notification is delayed or missed if the player doesn't trigger a specific action
- Party members on the same quest all query the DB independently on the same kill event

**Prevention strategy:**
- Cache active quest objectives in memory per character at login: `questCache.get(characterId)` returns active objectives
- On kill/loot/visit events, check the cache first; only write to DB when progress actually changes
- Emit a `quest_progress` event from the kill/loot handler; a quest service subscribes to this event and processes updates asynchronously
- Quest completion detection runs at update time, not at player-query time; push a `quest_complete` WebSocket message immediately when the threshold is crossed
- Cache invalidation: clear a character's quest cache on quest acceptance, abandonment, and completion

**Phase:** Quest system phase.

---

### Pitfall 9: Quest Completion Race Condition in Party Play

**What goes wrong:** Two party members loot the last required quest item from a shared corpse simultaneously. Both loot events see the quest as incomplete, both credit the item, and both players receive quest completion and rewards — the reward is duplicated.

**Why this project is at risk:** CONCERNS.md documents an identical pattern in the auction house: concurrent bid attempts can slip through even with transactions. The corpse loot system already has edge cases noted as untested. Quest completion layered on top of loot without explicit locking creates the same class of bug.

**Warning signs:**
- Two party members receive quest completion messages within the same second for the same objective
- Quest reward items appear twice in player inventory
- Quest record in DB shows completion timestamp nearly identical for two characters

**Prevention strategy:**
- Use DB transactions with row-level locking (`SELECT ... FOR UPDATE`) when updating quest progress that is close to the completion threshold
- Add a unique constraint on `(character_id, quest_id, status='complete')` in the quest table to make duplicate completions impossible at the DB level
- Quest completion is a two-step operation: (1) mark quest as `completing` in a transaction, (2) distribute rewards — if step 1 fails due to constraint violation, skip step 2
- Apply the same caution as the auction house bidding: "transactions mitigate most cases but row-level locking is the safe fix"

**Phase:** Quest system phase.

---

### Pitfall 10: WebSocket Broadcasts Sent for Events the Client Doesn't Need

**What goes wrong:** Every NPC move, every monster tick, and every quest progress update is broadcast to all connected clients. A player in the starting town receives NPC patrol updates from the dungeon three zones away. With 50 players and 200 active NPCs, broadcast volume overwhelms the single-threaded Node.js event loop.

**Why this project is at risk:** CONCERNS.md documents the WebSocket broadcast bottleneck: `chatBroadcastService.js` and `movementBroadcastService.js` already use single broadcast loops. The NPC tick system and quest system will add new broadcast sources on top of an already-acknowledged scaling limit.

**Warning signs:**
- Client receives messages for rooms the character is not in
- `wss.broadcast()` call count per second scales with number of NPCs, not number of players
- Main thread event loop lag increases linearly with NPC count
- Adding more NPCs slows down player command response times

**Prevention strategy:**
- Implement room-scoped broadcasting: maintain a `roomSubscriptions: Map<locationId, Set<clientId>>` updated on player movement
- NPC events only broadcast to clients subscribed to the NPC's current location
- Quest progress updates are sent only to the specific character's WebSocket connection using `wss.sendToClient()`
- Add broadcast batching: accumulate messages destined for the same client within a 50ms window, send as a batch array
- This is consistent with the existing `wss.sendToClient(clientId, message)` pattern — extend it with room-scoped targeting

**Phase:** WebSocket message router phase; revisit during NPC AI phase.

---

### Pitfall 11: Frontend Auth Token Management Causes Unexpected Logouts

**What goes wrong:** The client stores the JWT in `localStorage`, makes no attempt to detect expiry before sending commands, and discovers the token is expired only when the server returns a 401. The player is mid-combat and gets bounced to the login screen with no warning.

**Why this project is at risk:** CONCERNS.md documents that there is no refresh token support — fixed expiry with no renewal path. The JWT expires in 24 hours by default (`JWT_EXPIRES_IN`). A player who logs in, leaves the browser open overnight, and returns the next day will experience a silent auth failure on their first action.

**Warning signs:**
- Players report being "randomly logged out" in the middle of sessions
- WebSocket connections are closed with an auth error after ~24 hours
- The client has no logic to parse the JWT expiry claim before sending requests

**Prevention strategy:**
- On login, decode the JWT client-side (no verification needed — just read `exp` claim) and store the expiry timestamp
- 5 minutes before expiry, show a visible warning: "Your session expires in 5 minutes. Save your progress."
- Add a `/api/auth/refresh` endpoint that issues a new token if the current one is still valid — implement this before the frontend, as it's a backend-first fix listed in the active requirements
- The WebSocket connection handler should detect 401 on the auth handshake and redirect to login cleanly, not silently drop the connection
- Store the token in `sessionStorage` rather than `localStorage` so it is cleared when the browser tab is closed (prevents the "stale token next day" scenario for players who don't remember to log out)

**Phase:** Frontend client UI phase (detection/warning); auth route phase (refresh token endpoint).

---

### Pitfall 12: NPC Dialogue System Blocks Room-Wide Broadcasts

**What goes wrong:** NPC dialogue is implemented as a broadcast to the entire room on every interaction. Ten players all talking to the same quest-giver simultaneously floods every player in the room with all ten dialogue sequences interleaved, creating an unreadable wall of text.

**Why this project is at risk:** The existing chat broadcast architecture (`chatBroadcastService.js`) broadcasts to the room by default. NPC dialogue built on the same infrastructure will inherit room-wide broadcast behavior unless explicitly scoped to the interacting player.

**Warning signs:**
- A player in the room sees another player's NPC conversation text
- Multiple simultaneous NPC interactions produce interleaved dialogue output for uninvolved players
- The room broadcast function is called for `npc_dialogue` message types

**Prevention strategy:**
- NPC dialogue is always directed to the initiating player only via `wss.sendToClient(clientId, dialogueMessage)`
- Only observable actions are room-broadcast: "Thalindra speaks to the innkeeper" (not the dialogue content itself)
- Dialogue state (current conversation node, pending menu options) is stored per-player, not per-NPC
- This prevents the broadcast bottleneck and maintains immersion for non-participating players

**Phase:** NPC AI behavior system phase.

---

### Pitfall 13: Missing Input Sanitization Opens XSS Vector in Game Client

**What goes wrong:** Player-submitted strings (chat messages, character names, party names) are stored in the database, retrieved, and rendered as HTML in the game client's text output panel. A player submits `<script>alert('pwned')</script>` as a chat message; every client that receives the broadcast executes it.

**Why this project is at risk:** CONCERNS.md explicitly flags this: "Party names, character names, chat messages not sanitized; potential for XSS or injection if data exposed via API." The backend currently relies on SQL prepared statements for injection protection but has no XSS sanitization. The frontend does not yet exist — if the text output panel uses `innerHTML` to render messages (a natural choice for colored/styled text), XSS is trivially achievable.

**Warning signs:**
- Text output panel uses `element.innerHTML = message.text`
- Server sends raw user-submitted strings in WebSocket `text` fields without escaping
- No Content-Security-Policy header on the HTML page

**Prevention strategy:**
- Default to `element.textContent = message.text` for all user-submitted content — never `innerHTML`
- For server-controlled formatting (bold room names, colored combat output), use a whitelist of safe HTML tags processed server-side before sending, or use a client-side allow-list renderer
- Add a `Content-Security-Policy` header: `default-src 'self'; script-src 'self'` to the Express app
- Server-side: sanitize all user strings at ingestion time (character names, party names, chat) using a library like `sanitize-html` or minimal regex strip
- This is not blocked on any other phase — implement during the frontend client phase before any user-submitted content touches the DOM

**Phase:** Frontend client UI phase (DOM rendering); backend hardening for new string inputs.

---

## Summary Table

| # | Pitfall | Domain | Phase |
|---|---------|--------|-------|
| 1 | No client-side reconnection strategy | WebSocket / Client | WebSocket router |
| 2 | WebSocket router becomes a god switch | WebSocket / Architecture | WebSocket router |
| 3 | Client UI rendering blocks on sequential text output | Frontend | Frontend client |
| 4 | Multi-panel UI state out of sync with server | Frontend / State | Frontend client |
| 5 | NPC AI loop runs on the main event loop | NPC / Performance | NPC AI phase |
| 6 | Monster spawning ignores in-memory Map cleanup | NPC / Memory | Monster spawning |
| 7 | NPC aggro causes combat enrollment race conditions | NPC / Concurrency | NPC AI phase |
| 8 | Quest state tracked per-event without caching | Quest / Performance | Quest system |
| 9 | Quest completion race condition in party play | Quest / Concurrency | Quest system |
| 10 | Broadcasts sent for irrelevant events | WebSocket / Performance | WebSocket router + NPC |
| 11 | Frontend auth token management causes logouts | Auth / Frontend | Frontend + auth route |
| 12 | NPC dialogue broadcasts to whole room | NPC / UX | NPC AI phase |
| 13 | Missing input sanitization opens XSS vector | Security / Frontend | Frontend client |

---

*Research completed: 2026-02-20*
