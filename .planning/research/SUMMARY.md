# Project Research Summary

**Project:** ZorkStyleGame — Browser-Based Multiplayer Text RPG
**Domain:** Browser game client, WebSocket routing, NPC AI, quest system (brownfield — backend substantially built)
**Researched:** 2026-02-20
**Confidence:** HIGH

## Executive Summary

ZorkStyleGame is a multiplayer text RPG with a substantially complete Node.js/Express/MySQL backend (70+ services, 30 command handlers, combat, chat, economy, crafting, party, and skills all implemented) but zero frontend and an unwired WebSocket layer. The backend's `ws` WebSocket server currently handles only ping/echo — the 30 command handlers in `server/commands/` exist but are never invoked from the WebSocket message router. The primary work remaining is four tightly-ordered deliverables: (1) wire the WebSocket message router to existing command handlers, (2) build the browser game client, (3) implement the NPC AI game loop with schema migrations, and (4) build the quest system on top of NPCs. This sequence is a hard dependency chain — each phase blocks the next.

The recommended approach is emphatically convention-preserving: vanilla HTML/CSS/JS with no framework, native WebSocket API, setInterval-based NPC tick, and direct SQL via existing mysql2 patterns. The project's zero-bundler/zero-ORM/CommonJS constraints are firm and all research confirmed these are not only acceptable but the correct choices for this type and scale of product. The entire existing service layer (damage calculation, experience gain, loot drops, chat broadcast, inventory, location, visibility, combat state machine) is ready to consume — almost no new algorithmic backend logic needs to be invented. The work is wiring, content, AI behavior, and UI.

The highest risks are a known party persistence bug (in-memory only, data lost on restart), a missing JWT refresh token implementation (players get logged out after 24 hours), XSS exposure through unsanitized user strings if `innerHTML` is used in the client, NPC aggro race conditions (two players trigger the same monster simultaneously), and WebSocket broadcast scope (NPC tick events must not broadcast to every connected client globally). All five risks have clear prevention strategies documented in research and should be addressed proactively rather than reactively.

## Key Findings

### Recommended Stack

The backend is locked: Node.js, Express 5.2.1, `ws` 8.19.0, MySQL via mysql2 3.16.1, CommonJS, 2-space indent, no bundler, no ORM. These cannot change. The frontend must conform to the same zero-build-step philosophy.

For the frontend: Tailwind CSS 3.4.x via CDN Play script during development (the PRD explicitly specifies Tailwind), native `window.WebSocket` with a small custom reconnect wrapper (~60 lines), a plain module-scope state object with a central dispatch function, and ES2022 modules loaded via `<script type="module">`. The NPC game loop lives entirely on the server as a `setInterval`/`setTimeout`-recursive tick in a new `server/services/npcGameLoop.js`. New server modules needed are `server/commandRouter.js` (dispatch WebSocket commands to the 30 existing handlers) and `server/services/npcGameLoop.js` (NPC tick, spawn check).

**Core technologies:**
- Vanilla HTML/CSS/JS (ES2022 modules): frontend — zero-bundler project constraint; component frameworks add no value to an append-only text stream UI
- Tailwind CSS 3.4.x via CDN: styling — PRD explicitly specifies it; v3 is the stable CDN-compatible version (v4 breaks CDN compatibility)
- Native `window.WebSocket` + thin reconnect wrapper: real-time client — browser native, speaks same protocol as server's `ws` library; Socket.IO is incompatible without a server-side library change
- `setInterval`/`setTimeout`-recursive tick: NPC game loop — standard for this scale; no worker threads needed (I/O-bound, not CPU-bound); follows pattern already in `stateSyncService.js`
- Plain module-scope state object: client state management — no reactive framework needed; mirrors server's existing `switch(message.type)` dispatch pattern
- `<canvas>` 2D API: minimap — zero dependencies; ASCII fallback acceptable for v1

**Critical version requirements:**
- Tailwind 3.4.x (not v4) — CDN Play script only exists for v3

### Expected Features

The backend's existing service layer means UI for economy (shop, auction, crafting) is "render server results" rather than "implement business logic." This substantially reduces UI scope for those features. The single highest-priority dependency blocking all client features is wiring the WebSocket command router.

**Must have (table stakes):**
- Multi-panel game layout (output pane, stats, chat, inventory, command input) — genre-defining; players leave without this
- Scrollable output pane with auto-scroll + manual scroll coexistence — message history is essential for text RPG comprehension
- Command input with Up/Down history navigation (50 entries) — expected by any player with MUD or terminal experience
- Clickable action buttons for exits, combat, and context actions (hybrid input) — bridges MUD tradition with modern browser expectations; PRD explicitly specifies this
- Color-coded message categories (combat, chat, system, loot, NPC speech) — mixed output stream is illegible without color
- Character stats panel always visible (HP, MP, level, XP, location) — players make combat decisions from this; hiding it behind a command is unacceptable
- Dark theme with monospace font for output — MUD aesthetic is a trust signal for this audience
- Login, character selection, and registration screens — entry gate, depends on existing auth/character REST routes
- WebSocket auto-reconnect with JWT re-auth — manual page refresh on disconnect is unacceptable in a real-time game
- NPC presence visible in room descriptions — NPCs invisible until targeted feel non-existent
- Monster respawning (spawn points with timers and caps) — world dies within minutes without respawn
- Basic NPC dialogue (keyword matching) — minimum viable NPC interaction; without it NPCs are obstacles
- Quest definition data model, NPC-linked acceptance, objective tracking, completion and rewards — full quest loop; any subset is non-functional

**Should have (competitive/differentiating):**
- Minimap panel (ASCII grid, current zone, player position highlighted) — major QoL; `mapGenerator.js` already exists server-side
- Tabbed chat channels (local/party/global) — party communication buried in global noise is a friction point; backend already tags by channel
- Inventory panel with click-to-equip — approachable to non-MUD players; inventory API already exists
- Combat log panel (separate from main output) — prevents combat messages from being lost in chat noise during party fights
- Session persistence across refresh (localStorage JWT, auto-auth on load) — depends on JWT refresh token fix being implemented first
- "Who's online" panel or command — playerSessionManager already exists; low implementation cost
- NPC patrol routes and ambient emotes — makes world feel inhabited; implemented as NPC tick behaviors
- Multi-step quest chains (prerequisite system) — narrative arcs increase player investment
- Party quest credit sharing — party members sharing a kill quest each get individual progress credit

**Defer (v2+):**
- NPC faction/reputation system — high complexity (reputation data model does not exist); shopReputationService could be a foundation
- NPC memory of past player interactions — very high complexity; data modeling challenge
- Guild system — high complexity; party system could inform architecture but new tables and UI required
- Dynamic quest objectives reacting to world events — world event system does not exist
- Repeatable daily/weekly quests — timer/cooldown infrastructure needed; post-v1 content
- Offline whisper message queuing — new migration + login hook; lower priority than core loop
- Sound/audio feedback — zero dependencies (Web Audio API), meaningful immersion return; schedule after core is stable
- Context-sensitive action menus on entity click (popup menu on entity name) — requires structured entity data in room payloads; schedule after room payload format is settled

**Never build (anti-features):**
- Procedurally generated world/quests/dialogue — explicitly out of scope in PROJECT.md
- Full graphical map with pixel art — different asset pipeline; contradicts text RPG aesthetic
- React/Vue/Svelte/Angular — build pipeline; contradicts zero-bundler constraint
- Socket.IO — incompatible with existing `ws` server without adding server-side library
- Redux/Zustand/MobX — designed for component frameworks; no value here
- ORM — explicitly excluded in PROJECT.md; maintain direct mysql2 queries
- Worker threads for NPC loop — overkill; I/O-bound tick
- Complex A* NPC pathfinding — waypoint patrol is sufficient for MUD-scale NPCs
- Instanced dungeons — contradicts shared living world design in PROJECT.md
- Pay-to-win mechanics, OAuth, mobile app, user-generated content tools — all explicitly excluded in PROJECT.md

### Architecture Approach

The architecture is four new components wired into the existing 70+ service layer, with a strict build order enforced by hard dependencies. The WebSocket router is the single wire connecting the browser to everything the backend already does. The browser client is a static `public/` directory served by Express with a multi-panel CSS Grid layout, a central GameState object, and a panel-per-module rendering architecture. The NPC game loop is a server-side async tick (setTimeout recursion preferred over setInterval to prevent tick stacking) that runs NPC behavior state machines and broadcasts events only to room-scoped client subscriptions. The quest system hooks into existing event chains (death handler, movement, inventory) via a questObjectiveTracker module.

Two database migrations are blockers: the `npcs` table needs AI state columns (`ai_state`, `current_location_id`, `home_location_id`, `max_health`, `respawn_seconds`, `patrol_route_json`, `loot_table_json`, etc.) before the NPC loop can function; the `quests` table needs `objectives_json` and `quest_giver_npc_id` before quest assignments can be implemented. Party persistence also requires new `parties` and `party_members` tables — this is a known critical bug in the existing codebase.

**Major components:**
1. **WebSocket Message Router** (`server/commandRouter.js`, `server/websocket/authHandler.js`) — authenticates WebSocket connections via first-message JWT, maps `characterId` to `clientId` in playerSessionManager, dispatches `{ type: "command", input: "..." }` messages to the 30 existing command handlers via a command registry Map
2. **Browser Game Client** (`public/`) — static files served by Express; CSS Grid multi-panel layout; GameState singleton mutated by WebSocket messages; panel-per-module renderers; native WebSocket client with exponential backoff reconnect; JWT stored in localStorage with client-side expiry detection
3. **NPC Game Loop** (`server/services/npcGameLoop.js`, `npcBehaviorService.js`, `npcSpawnService.js`) — setTimeout-recursive tick at 3s for behavior (idle/wander/patrol/combat/dead state machine), 30s for spawn checks; room-scoped broadcasts only; skips NPCs in rooms with no players; defers to combatStateManager during combat
4. **Quest System** (`server/services/questService.js`, `questObjectiveTracker.js`, `questRewardService.js`) — quest definitions with objectives_json, per-character progress_json in character_quests, event hooks into deathHandlerService/movement/inventory, in-memory quest cache per character to avoid per-kill DB reads, SELECT FOR UPDATE on completion to prevent reward duplication
5. **Party Persistence Fix** (`database/migrations/`) — parties and party_members tables; DB sync on all partyService state mutations; restore from DB on server startup

### Critical Pitfalls

1. **WebSocket router becomes a 500-line god switch** — create a command registry Map at startup; each handler is an isolated module; auth/character validation runs as middleware before dispatch; the router catches errors per-dispatch and sends structured error responses rather than swallowing exceptions
2. **NPC aggro race conditions (two players trigger same monster)** — set a synchronous `npc.inCombat = true` flag before any `await` in the aggro path; add a unique DB constraint on `(npc_id, is_active)` in the combat table; serialize enrollment via playerActionQueue pattern
3. **XSS via innerHTML on user-submitted content** — always use `element.textContent` for user strings; use a server-side whitelist for formatted game text; add `Content-Security-Policy: default-src 'self'; script-src 'self'` header to Express; sanitize names and chat at ingestion
4. **Output panel DOM memory growth** — cap output panel at 500-1000 DOM nodes; remove oldest node from top when appending beyond the cap (DOM ring buffer); batch multiple messages arriving in the same tick via `requestAnimationFrame`
5. **NPC tick broadcasts sent to all clients globally** — maintain `roomSubscriptions: Map<locationId, Set<clientId>>` updated on player movement; NPC events broadcast only to clients in the NPC's current location; quest progress sent only to the specific character's client via `sendToClient()`
6. **Quest completion race condition in party play** — use `SELECT ... FOR UPDATE` on character_quests row when updating progress near completion threshold; unique constraint on `(character_id, quest_id)` with status check; two-step completion (mark then reward) so constraint violation in step 1 aborts step 2
7. **JWT expiry causes mid-session logout** — client decodes JWT exp claim at login and stores expiry timestamp; warn player 5 minutes before expiry; implement `/api/auth/refresh` endpoint (listed as active requirement) before frontend ships

## Implications for Roadmap

Based on the strict dependency chain identified in all four research files, the following phase structure is recommended. The ordering is non-negotiable — each phase is a hard prerequisite for the next.

### Phase 1: Foundation — WebSocket Router + Party Persistence Fix
**Rationale:** The WebSocket router is the single most leveraged deliverable in the project. Without it, 30 existing command handlers are dead code and zero client features can function. Party persistence is a critical bug (data lost on restart) that will corrupt all multiplayer testing if not fixed first. These two items can be built in parallel and should ship together.
**Delivers:** Authenticated WebSocket sessions; character selection via WebSocket; all 30 command handlers reachable from the client; party state that survives server restart
**Addresses:** Table stakes — the entire "WebSocket auto-reconnect" and "command input" requirements depend on this
**Avoids:** God-switch pitfall (command registry Map), reconnection race pitfall (session cleanup on close), broadcast scope pitfall (room subscription map established here)
**Research flag:** Standard patterns — well-documented; no phase research needed

### Phase 2: Browser Game Client — Login, Game UI, and Auth Flow
**Rationale:** Once the router exists, the client can be built and tested against real backend behavior. The client is the only way to manually test the entire backend. JWT refresh should be implemented during this phase because the client is where token expiry surfaces.
**Delivers:** Login screen, character selection, and multi-panel game UI (output, stats, chat, inventory, command input, action buttons); JWT refresh token endpoint; XSS prevention in DOM rendering; session persistence via localStorage
**Addresses:** All UI table stakes; dark theme; color-coded output; command history; clickable hybrid input; auto-reconnect
**Avoids:** XSS via innerHTML (use textContent); output panel DOM growth (cap at 500 nodes, requestAnimationFrame batching); multi-panel state sync issues (single GameState object, pure render functions); JWT logout pitfall (client-side expiry detection + /api/auth/refresh)
**Research flag:** Standard patterns — well-documented browser game UI; no phase research needed

### Phase 3: NPC Schema + Game Loop
**Rationale:** NPCs are the prerequisite for quests (players accept quests from NPCs; kill quests need monsters). The NPC schema migration must ship before any NPC code is written. NPC seed data (5-10 NPCs in the starting zone) must be created alongside the loop to enable testing. Monster spawning is part of this phase because it shares the same tick infrastructure.
**Delivers:** NPC AI state machine (idle/wander/patrol/combat/dead); monster respawning with configurable timers and caps; NPC ambient emotes; NPC patrol routes; NPC visibility in room descriptions; vendor NPC shop access wired to existing shopInventoryService; NPC dialogue (keyword matching via dialogue_json)
**Addresses:** Monster respawning (table stakes), NPC room presence (table stakes), basic NPC interaction (table stakes), vendor NPC (table stakes), NPC patrol and ambient emotes (differentiators)
**Avoids:** NPC tick stacking (setTimeout recursion, not setInterval); tick runs on main event loop starving player commands (async tick, batch DB writes, skip empty rooms); in-memory spawn Map drift (DB as source of truth for spawn counts); aggro race conditions (synchronous flag + unique DB constraint); NPC dialogue broadcasts to whole room (sendToClient only to initiating player)
**Research flag:** Standard patterns for tick-based AI; no phase research needed

### Phase 4: Quest System
**Rationale:** Quests require NPCs to give them and monsters to kill. The quest data model (objectives_json, quest_giver_npc_id) requires migrations built on top of the NPC schema. The quest objective tracker hooks into deathHandlerService (already exists) and movement/inventory events.
**Delivers:** Quest definitions with kill/fetch/visit/talk objective types; quest acceptance from NPC dialogue; active quest tracking (`quests` command + optional UI panel); automatic objective progress on kill/movement/inventory events; quest completion with reward distribution (XP via experienceGainService, gold via currencyService, items via inventoryService); WebSocket push on quest complete
**Addresses:** All quest table stakes; party quest credit sharing (per-character progress = no shared-progress complexity); multi-step quest chains (prerequisite system)
**Avoids:** Per-event DB reads (in-memory quest cache per character, invalidated on accept/abandon/complete); quest completion race in party (SELECT FOR UPDATE + unique constraint + two-step completion); missing quest push notification (detect completion at update time, not at player-query time)
**Research flag:** Standard patterns; no phase research needed

### Phase 5: World Content + Polish
**Rationale:** With all systems operational, the world needs content (zones, NPC definitions, quest data, item data) and the experience needs polish (minimap, combat log panel, inventory click-to-equip, tabbed chat, who's-online).
**Delivers:** Starting zone content (town, forest, dungeon); hand-crafted NPC definitions and dialogue; quest content (5-10 quests minimum); minimap ASCII panel; combat log panel; tabbed chat (local/party/global); inventory click-to-equip; "who's online" command/widget; sound/audio cues (optional)
**Addresses:** All differentiator features not yet delivered
**Avoids:** Scope creep into anti-feature territory (no procedural generation, no graphical assets, no voice chat)
**Research flag:** No research needed for content; minimap may need scoping decision (ASCII vs. tile) — defer tile art to v2

### Phase Ordering Rationale

- **Phase 1 before Phase 2:** Client needs a working router to send commands and receive responses. Building UI against a dead WebSocket is wasted iteration.
- **Phase 1 before Phase 3:** NPC events must broadcast to players. The room subscription map and sendToClient infrastructure are established in Phase 1.
- **Phase 3 before Phase 4:** Quests require NPC rows in the database to link quest_giver_npc_id. Kill quests require live monsters. The NPC schema migration is a strict prerequisite for quest migration.
- **Phase 2 can overlap with Phase 3:** The browser client can be developed and tested while the NPC loop is being built, as long as the Phase 1 router is complete.
- **Party persistence is a Phase 1 item, not Phase 5:** Any multiplayer test involving parties hits the data-loss bug. Fix early or waste all party-related testing effort.
- **JWT refresh is a Phase 2 item:** Without it, any QA session longer than 24 hours produces spurious auth failures. Implement alongside the client that surfaces the error.

### Research Flags

Phases with standard patterns (skip research-phase during planning):
- **Phase 1:** WebSocket auth-on-first-message and command registry patterns are well-documented; existing codebase is directly inspectable
- **Phase 2:** Multi-panel browser game UI is standard; Tailwind + vanilla JS patterns are well-established
- **Phase 3:** Tick-based NPC AI is standard game server pattern; existing services integrate cleanly
- **Phase 4:** Quest objective tracking with JSON fields is standard; hooks into existing death/movement/inventory events

No phases require a `/gsd:research-phase` invocation. All required patterns are either (a) directly present in the existing codebase, or (b) well-established patterns with clear implementations documented in this research cycle.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Zero ambiguity — PROJECT.md locks backend stack; PRD explicitly names Tailwind; zero-bundler constraint eliminates all framework options |
| Features | HIGH | Research based on 50+ years of MUD/text RPG precedent; backend service layer directly inspectable; feature dependencies traced from existing code |
| Architecture | HIGH | Direct codebase inspection (151-line websocket.js, 30 command handlers, 70+ services, 3 migration files); component interfaces confirmed; standard patterns for all new components |
| Pitfalls | HIGH | 13 pitfalls identified; 8 are grounded in CONCERNS.md (known bugs) or direct code inspection; 5 from established game server patterns |

**Overall confidence:** HIGH

### Gaps to Address

- **Map rendering format:** ASCII character grid is the recommended v1 approach; decision on whether to add tile image grid should be made during Phase 5 scoping. The server-side `mapGenerator.js` utility is procedural and may not apply directly to hand-crafted zones — assess reuse vs. new static map data format during Phase 3/5.
- **NPC count at launch:** Design NPC tick to handle 500 NPCs comfortably (3s tick with async batched writes handles this easily); actual zone NPC count should be defined in Phase 5 content planning.
- **`damageCalculationService.executeNpcAttack()`:** Architecture research notes this may not exist yet (NPC-as-attacker path). Verify during Phase 3 — it may need to be added or may exist under a different name.
- **lootDropService currency granting bug:** FEATURES.md notes this is a known incomplete bug in currency granting on monster death. Fix during Phase 3 alongside the NPC death handling wiring.
- **JWT expiry duration:** Currently 24 hours (`JWT_EXPIRES_IN`). The refresh token endpoint (Phase 2) should establish a shorter access token lifetime (e.g., 1 hour) with a longer-lived refresh token. Exact values should be decided during Phase 2 planning.

## Sources

### Primary (HIGH confidence — direct codebase inspection)
- `server/websocket.js` — current WebSocket implementation (151 lines, ping/echo only)
- `server/commands/*.js` — all 30 command handlers confirmed to export `isXCommand`, `executeXCommand`
- `server/services/playerSessionManager.js` — session tracking architecture confirmed
- `server/services/chatBroadcastService.js` — broadcast patterns, channel types
- `server/services/partyService.js` — confirmed in-memory only, no DB writes
- `database/migrations/011_create_npcs_table.sql` — NPC schema baseline (5 columns, needs AI columns)
- `database/migrations/012_create_quests_table.sql` — Quest schema (needs objectives_json, quest_giver_npc_id)
- `database/migrations/013_create_character_quests_table.sql` — Progress tracking with progress_json
- `server/index.js` — server entry point, no startup hooks for game loop
- `.planning/codebase/CONCERNS.md` — known bugs: party persistence, XSS, JWT refresh, broadcast bottleneck, corpseCache leak, auction house race conditions

### Secondary (MEDIUM confidence — established domain patterns)
- Tick-based NPC game loop: widely documented in browser game and MUD server literature; setTimeout recursion pattern prevents tick stacking
- WebSocket auth-on-first-message: standard pattern for `ws` library (browsers cannot send custom headers on WS upgrade)
- CSS Grid multi-panel layout for browser text RPGs: standard approach, multiple reference implementations exist
- DOM ring buffer for output panel: standard browser game UI practice for memory management
- Quest objective JSON storage: consistent with existing requirements_json and rewards_json schema pattern
- `SELECT FOR UPDATE` for race condition prevention: standard RDBMS pattern; consistent with existing auction house pattern in CONCERNS.md

---
*Research completed: 2026-02-20*
*Ready for roadmap: yes*
