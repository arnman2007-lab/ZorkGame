# Features Research

**Research Date:** 2026-02-20
**Research Type:** Project Research — Features dimension
**Milestone:** Subsequent (brownfield — backend substantially built)
**Question:** What features do multiplayer text RPG browser games (MUDs, text MMOs) have in their game client UI and NPC/quest systems? What's table stakes vs differentiating? What do modern players expect that classic MUDs lacked?

---

## Context

This project has a substantially built backend covering auth, character management, combat, party system, chat, economy, crafting, skills, and 30 command handlers. What remains is the frontend client UI, game world content, NPC AI, monster spawning, quest system, and WebSocket game loop wiring.

The research question covers two primary domains:
1. **Game client UI** — what the browser-based text adventure interface needs to be
2. **NPC and quest systems** — what players expect from NPCs, dialogue, and quests

---

## Table Stakes

*Must have or players leave immediately. These are genre-defining expectations set by decades of MUD and browser RPG precedent.*

### Game Client UI — Table Stakes

**Multi-panel layout**
- Complexity: Medium (CSS grid/flexbox with panel sizing)
- The main text output pane (large, scrollable, newest-at-bottom) is non-negotiable. Players need to see game narrative, combat results, chat, and system messages. Everything else is secondary but the output pane must exist and be readable.
- Dependencies: None — this is the foundation everything else is built on.

**Scrollable output pane with message persistence**
- Complexity: Low-Medium (JS scroll management, DOM appending)
- Messages must not disappear when new ones arrive. Players reference earlier combat results, NPC dialogue, and loot descriptions. The pane should auto-scroll to newest message but allow manual scroll-up to review history without snapping back.
- Dependencies: WebSocket message receiver, output rendering pipeline.

**Command input field**
- Complexity: Low
- A text input at the bottom of the screen for typing commands. Must support Enter to submit, Up/Down arrow for command history (minimum last 20 commands), and clear after submission. Players who come from classic MUDs expect this and will be confused without it.
- Dependencies: WebSocket message sender.

**Command history (Up/Down arrow navigation)**
- Complexity: Low (array-based history buffer in JS)
- This is expected by any player who has used a terminal or classic MUD. Without it, repeated commands require retyping. Stores the last 20-50 commands in session memory.
- Dependencies: Command input field.

**Character stats panel**
- Complexity: Low-Medium (panel rendering, WebSocket stat sync)
- HP, mana/energy, level, XP (with progress toward next level), and current location name must always be visible. Players make combat decisions based on HP. Hiding this behind a command is unacceptable UX for a real-time game.
- Dependencies: State sync from server (stateSyncService already exists).

**Current location display**
- Complexity: Low
- Room name and exits must be visible at all times or easily accessible with a single command/click. Players get lost without persistent location context. This can be inline in the output pane or in a dedicated panel.
- Dependencies: Movement system (already exists), location service (already exists).

**Dark theme / readable typography**
- Complexity: Low (CSS)
- The entire MUD tradition uses dark backgrounds with light text. Players attempting a text RPG in a bright-white UI will immediately distrust the experience. Monospace or terminal-adjacent fonts for game text; clean sans-serif for UI chrome. Color coding for message types (combat = red/orange, chat = green, system = gray, loot = yellow) is expected.
- Dependencies: CSS design decisions.

**Colored message categories**
- Complexity: Low (CSS classes on message elements)
- Every major MUD client (Mudlet, MUSHclient, tinyfugue) applies color to message streams. Without color, a mixed stream of combat, chat, movement, and NPC text becomes illegible. Minimum categories: combat damage, incoming damage, NPC speech, player chat, system messages, loot notifications, death/respawn.
- Dependencies: Server must tag message types in WebSocket payloads.

**Clickable action buttons for common commands**
- Complexity: Medium (button generation tied to current game state)
- This project has already decided on hybrid input (click + type). Clickable exits (North, South, etc.) and context-sensitive action buttons (Attack, Take, Examine, Talk) make the game accessible to players who are not MUD veterans. Without this, the entry barrier is high enough to lose casual players immediately.
- Dependencies: Server must send available exits and nearby interactable entities in room description payload. Significant dependency on what the server sends.

**Login and character selection screens**
- Complexity: Medium (HTML forms, API calls, character list rendering)
- Self-evident. Players cannot enter the game without these. Character selection must show character name, race, class, and level at minimum.
- Dependencies: Auth routes (already exist), character routes (already exist).

**WebSocket connection with auto-reconnect**
- Complexity: Medium (reconnect logic, token re-auth after reconnect)
- If the WebSocket drops, the player should see a brief "Reconnecting..." message and automatically reconnect and re-authenticate without losing their current game state. Requiring manual page refresh is unacceptable in a real-time game.
- Dependencies: JWT auth flow, WebSocket server.

**Chat input separated from command input, OR unified input with channel prefixes**
- Complexity: Low-Medium
- Players need to talk to others without accidentally sending chat as a game command, or vice versa. Two common patterns: a separate chat input field, or a unified input that uses prefixes (say/shout/tell). Either works; the project already has channel commands. A unified input with clear prefix conventions (e.g., `say hello` vs `attack goblin`) is simpler to implement.
- Dependencies: Chat broadcast service (already exists).

---

### NPC System — Table Stakes

**NPC presence in rooms (visible in room descriptions)**
- Complexity: Low-Medium (locationService must return NPC list per room)
- If NPCs exist in the world but are invisible until targeted, they are not real. Room descriptions must list present NPCs (vendors, quest-givers, guards) just as they list items. "A weathered blacksmith stands near the forge" must appear in `look` output.
- Dependencies: Location service, NPC data model, room description builder.

**Basic NPC interaction: TALK / GREET command**
- Complexity: Medium (keyword matching, dialogue tree lookup)
- The minimum viable NPC interaction is `talk to [npc]` or `greet [npc]` triggering a dialogue response. Even a single canned response makes an NPC feel present. Without any interaction beyond combat, NPCs are just obstacles.
- Dependencies: Dialogue data store, NPC service.

**Keyword-based dialogue responses**
- Complexity: Medium (keyword matching engine, dialogue data format)
- Players should be able to say keywords to NPCs (`ask innkeeper about room`, `ask guard about bandits`). This is the classic MUD dialogue pattern and is well understood by the target audience. Full branching dialogue trees are not table stakes but keyword recognition is.
- Dependencies: Dialogue data format, NPC interaction command handler.

**Vendor NPC with shop inventory**
- Complexity: Low (shopInventoryService already exists)
- The backend already has a complete shop system. A vendor NPC must be present in a room and, when interacted with, the `list` command shows their inventory and `buy`/`sell` work. The shop system is already built — the gap is tying NPC presence in rooms to shop access.
- Dependencies: shopInventoryService (already exists), NPC room presence.

**Monster respawning**
- Complexity: Medium (spawn timer, spawn point data, spawn cap per zone)
- Monsters must come back after being killed. A world where killed monsters never return is dead within minutes of first play. Spawn points need a timer (e.g., 5-minute respawn) and a cap (no more than N of a given monster type in a zone at once). Without respawning, combat progression stalls completely.
- Dependencies: Monster data model, spawn point data, server-side tick loop.

**Monster drops items and currency on death**
- Complexity: Low (lootDropService already exists — but currency granting has a known bug)
- Players must receive tangible rewards for combat. The loot system exists but has a known incomplete currency granting bug that must be fixed. This is table stakes because without loot, combat has no reward loop.
- Dependencies: lootDropService (exists, has bug in currency granting), currencyLootService.

---

### Quest System — Table Stakes

**Quest definition with objectives and rewards**
- Complexity: Medium (data format, database schema)
- Quests need a clear data format: quest ID, name, description, giver NPC, prerequisites, objectives array (kill X of Y, fetch item Z, visit location W), and rewards (XP, currency, items). Without this foundational data model, nothing else in the quest system can be built.
- Dependencies: Database migration for quests table, quest definition format.

**Quest acceptance from NPC**
- Complexity: Medium (NPC dialogue integration, quest state tracking)
- Players must be able to speak to a quest-giver NPC and receive a quest. The NPC must check whether the player already has the quest, has completed it, and whether prerequisites are met. This is the entry point to all quest content.
- Dependencies: NPC dialogue system, quest state tracking, character quest table.

**Active quest tracking visible to player**
- Complexity: Medium (quest state display panel or command output)
- Players need to know what quests they have active, what objectives remain, and their progress. Classic MUDs used `quests` command output. Modern players additionally expect a persistent sidebar or dedicated panel. At minimum, a `quests` command showing active quests with objective progress is required.
- Dependencies: Quest state table, quest display command.

**Objective progress tracking**
- Complexity: Medium (event hooks on kill, item pickup, room visit)
- Each quest objective type requires an event hook: kill objectives listen to combat kill events, fetch objectives listen to inventory acquisition, visit objectives trigger on room entry. The system must update progress automatically, not require player action.
- Dependencies: Combat kill events, inventory events, movement events — hooks into existing services.

**Quest completion and reward distribution**
- Complexity: Medium (completion detection, reward service, NPC turn-in dialogue)
- When all objectives are met, the player returns to the quest-giver NPC and turns in the quest. The system validates completion, distributes XP and item rewards, marks quest complete in the database, and the NPC acknowledges completion with a dialogue response. Without completion and reward, there is no closure to the quest loop.
- Dependencies: Quest state service, reward distribution (experienceGainService exists, currencyService exists, inventoryService exists), NPC dialogue.

---

## Differentiators

*Features that create competitive advantage or meaningfully elevate the experience above baseline expectations. Worth building after table stakes are solid.*

### Game Client UI — Differentiators

**Mini-map or ASCII room map panel**
- Complexity: Medium-High (map data model, ASCII rendering or SVG)
- A small map panel showing nearby rooms and exits in a spatial layout is a major QoL improvement over text-only navigation. Classic MUDs had no map and players used hand-drawn maps or external tools. A built-in map panel is a meaningful differentiator for browser-based play. The project already has a `mapGenerator.js` utility that may be leverageable.
- Dependencies: Map data structure in location service, client-side ASCII or SVG renderer.
- Note: The existing `mapGenerator.js` is procedural; zones are hand-crafted in this project, so a static map per zone may be simpler.

**Tabbed or filterable chat channels**
- Complexity: Medium (tab UI, filter logic per message tag)
- The backend supports local say, shout, whisper, global, party, and history channels. Displaying all channels in one pane becomes noisy. Tabs (or toggleable filters) for each channel type — or at minimum separating party chat from global chat — reduces cognitive load significantly. Players in active parties complain bitterly when party strategy chat is buried in global noise.
- Dependencies: Chat broadcast service (already exists, already tags messages by channel).

**Inventory panel with drag-to-equip or click-to-equip**
- Complexity: Medium-High (inventory UI grid, equip slot visualization, click event handlers)
- A visual inventory panel showing item icons (or styled colored text badges) with click-to-equip and click-to-use actions is much better than typing `equip sword`. This is a significant quality of life differentiator that makes the game approachable to players who have never typed a command in their life.
- Dependencies: Inventory API (exists), equipment service (exists), item data with type/slot information.

**Combat log panel (separate from main output)**
- Complexity: Low-Medium (separate scrollable div, filter combat messages)
- A dedicated combat log panel that only shows combat events (attacks, damage, special abilities, status effects) prevents combat messages from being lost in chat and movement noise. Particularly valuable during party combat when messages flood the main pane.
- Dependencies: Server must tag combat messages distinctly (likely already the case), client filters into separate pane.

**Context-sensitive action menus on entity click**
- Complexity: Medium-High (clickable entity names in output, action popup/menu)
- When a player sees "a cave troll" in the room description, clicking on that text should offer a small popup: [Attack] [Examine]. When they see an item: [Take] [Examine]. This makes the game feel like a modern browser application rather than a raw terminal and dramatically reduces command typing for new players.
- Dependencies: Server must send structured entity data (not just text), client-side rendering must make entity names clickable.

**Session persistence across page refresh (token in localStorage)**
- Complexity: Low (localStorage token storage, auto-auth on page load)
- Players who accidentally close or refresh the tab should be able to return to the game without re-authenticating. Storing the JWT in localStorage and auto-authenticating on page load provides this. Note: the project has a known bug where JWT refresh tokens are not implemented; this makes long sessions a problem regardless of localStorage.
- Dependencies: Auth flow, JWT handling. Note: JWT refresh token debt must be addressed for this to be reliable.

**Responsive layout (works at different browser widths)**
- Complexity: Low-Medium (CSS media queries, panel reflow)
- The game will be played in browser windows of varying sizes. A layout that completely breaks below 1200px wide is a problem. A minimum-viable responsive approach (collapsible side panels, single-column fallback) increases accessibility without requiring full mobile support.
- Dependencies: CSS architecture.

**Sound/audio feedback for key events**
- Complexity: Low (Web Audio API or HTML5 audio element)
- A subtle sound cue when the player is attacked, levels up, receives a whisper, or completes a quest adds significant immersion with very little implementation cost. Classic MUDs had no audio. Even minimal audio (3-5 sound effects) is meaningfully differentiating for a browser-based game.
- Dependencies: Sound asset files, Web Audio API.

---

### NPC System — Differentiators

**NPC patrol routes (waypoint-based movement)**
- Complexity: Medium (NPC tick loop, waypoint data, movement between rooms)
- NPCs that wander or patrol between rooms feel alive. A guard who walks back and forth along a corridor, a merchant who travels between two towns — these behaviors make the world feel inhabited rather than static. Implemented as periodic movement on server tick (e.g., every 30-60 seconds).
- Dependencies: NPC tick loop (game loop wiring), waypoint data per NPC, movement broadcasting.

**NPC emote/ambient behavior (idle actions)**
- Complexity: Low (random emote selection from emote list on tick)
- NPCs who occasionally emit ambient text ("The blacksmith hammers loudly at the forge", "The innkeeper hums softly to herself") make the world feel alive even without player interaction. Simple weighted random selection from a list of ambient strings on each NPC tick. Low implementation cost for high immersion return.
- Dependencies: NPC tick loop, ambient emote data per NPC.

**Quest-giver NPC with branching availability**
- Complexity: Medium (NPC dialogue checks player quest state)
- A quest-giver who says different things depending on whether the player has the quest, is in progress, has completed objectives, or has already turned it in provides much better feedback than a static NPC. "Come back when you've dealt with the bandits" versus "Ah, I see you've completed the task. Here is your reward."
- Dependencies: Quest state system, NPC dialogue system.

**NPC faction/reputation awareness**
- Complexity: High (reputation table per NPC faction, dialogue branching on rep)
- NPCs who react differently based on the player's faction standing (guards are friendly to law-abiding adventurers, hostile to wanted criminals; thieves guild members ignore players with low thievery reputation) create a sense of a living political world. High implementation cost but high replayability.
- Dependencies: Reputation/faction data model (likely does not exist yet), dialogue branching system.
- Note: The backend already has shopReputationService — this could be the foundation.

**NPC memory (remembers player interaction)**
- Complexity: High (NPC state store, memory persistence)
- NPCs who remember that a player previously helped them or previously was rude to them add narrative depth. Very high implementation cost and requires careful data modeling.
- Dependencies: NPC state persistence, dialogue system.
- Note: Defer to v2. Implementation complexity is high relative to current scope.

---

### Quest System — Differentiators

**Multi-step quest chains**
- Complexity: Medium-High (prerequisite system, sequential quest IDs)
- A quest chain where completing one quest unlocks the next from the same or a different NPC creates narrative arcs and player investment. Example: (1) Investigate the bandit camp, (2) Report to the captain, (3) Lead the raid. Requires the prerequisite system in quest definitions to be functional.
- Dependencies: Quest prerequisite checking, multiple NPC quest givers.

**Party quest sharing**
- Complexity: Medium (quest state linked to party ID or shared across members)
- When a party completes a kill objective, all party members who share the quest should receive progress credit. Without this, parties must split up to complete quests individually which kills the cooperative experience. Requires careful handling of individual vs party-credited objectives.
- Dependencies: Party system (exists), quest objective tracking system, party membership lookup.

**Quest journal with lore text**
- Complexity: Low-Medium (extended quest description field, styled journal UI)
- A quest journal that shows not just the objective ("Kill 5 bandits") but also background lore text ("The bandits have been raiding the supply road for months, and the town guard is overwhelmed...") adds narrative depth and makes quests feel meaningful rather than arbitrary chores.
- Dependencies: Quest data format (lore text field), quest journal UI panel.

**Dynamic quest objectives from world state**
- Complexity: Very High (world state queries in objective evaluation)
- Quests that react to world state ("protect the village during the orc raid" where the raid is a scheduled world event) create emergent gameplay. Very high complexity; defer to post-v1.
- Dependencies: World event system (does not exist), scheduled events infrastructure.

**Repeatable daily/weekly quests**
- Complexity: Medium (cooldown tracking on quest completion, reset timer)
- Repeatable quests provide ongoing content for players who exhaust the quest list. Implemented as a cooldown on quest completion timestamp. Important for long-term retention.
- Dependencies: Quest completion timestamp tracking, reset scheduler.

---

### Social Features — Differentiators

**Player roster / who's online list**
- Complexity: Low (playerSessionManager already exists, broadcast online count)
- A `who` command or sidebar widget showing currently online players (name, level, race/class, location zone) is a classic MUD feature that helps players find each other and adds social presence. Encourages party formation.
- Dependencies: playerSessionManager (exists), character lookup service.

**Tell/whisper with offline message queuing**
- Complexity: Medium (message queue for offline recipients, delivery on login)
- Whisper works in real-time; this differentiator extends it so a whisper to an offline player is queued and delivered when they next log in. Creates a persistent social layer.
- Dependencies: Message queue table (new migration), login event hook.

**Emote system**
- Complexity: Low (emote command parser, broadcast to room)
- `emote waves at the merchant` → "Thorin waves at the merchant" broadcast to the room. A standard MUD social feature that adds personality to interactions without requiring NPC dialogue. Players invest more in characters they can express through.
- Dependencies: Command handler, chat broadcast service.

**Guild system (player-formed groups)**
- Complexity: High (guild data model, membership, ranks, guild chat channel)
- Persistent player organizations with names, ranks, and a dedicated chat channel. Creates the strongest social bonds and long-term retention. High implementation cost — a v2 feature for this project.
- Dependencies: Party system (could inform architecture), new guild tables, additional chat channel.

---

## Anti-Features

*Things to deliberately NOT build. Explicitly deciding against these saves time and avoids scope creep.*

**Procedurally generated world content**
- Already out of scope per PROJECT.md. Hand-crafted zones with intentional design create a better first experience than infinite procedural mediocrity. Do not add procedural generation for zones, quests, or NPC dialogue.

**Full graphical map with pixel art / sprites**
- The game is a text adventure. Adding graphical assets for a map introduces a completely different asset pipeline (art direction, file hosting, load performance). An ASCII or simple SVG room connection map is acceptable. Pixel art is out of scope.

**Voice chat integration**
- The social layer is text-based. Adding WebRTC voice chat would require a separate audio infrastructure, moderation tooling, and browser permissions that are out of scope for v1 and arguably contradict the text RPG aesthetic.

**Mobile app / native app**
- Already out of scope per PROJECT.md. Web-first. Responsive browser layout is acceptable but native app builds are not.

**Complex NPC pathfinding (A* across large graphs)**
- MUD NPCs wander or follow simple patrol routes between adjacent rooms via a waypoint list. Full A* pathfinding across the entire world map is engineering overkill for the immersion return it provides. Waypoint-based patrol (room A → room B → room A) is sufficient.

**Real-time voiced NPC dialogue (text-to-speech)**
- Adds dependency on TTS API, increases latency, raises accessibility concerns, and breaks the text RPG aesthetic for most players.

**Pay-to-win mechanics or premium currency**
- Already out of scope per PROJECT.md. No purchasing power advantages. Do not add a second "gem" currency layer.

**User-generated content tools / world editor**
- Already out of scope per PROJECT.md. World content is curated by developers, not players. A world editor would require an admin UI, permission system, content review workflow, and database tooling not planned for v1.

**Instanced dungeons**
- The world is a shared living world per PROJECT.md. Instanced dungeons require separate room instance tracking, per-instance NPC state, instance lifecycle management, and fundamentally change the multiplayer architecture. Shared world with limited zone capacity is the intended design.

**Full branching cinematic dialogue (Mass Effect style)**
- Keyword-based dialogue is sufficient for a MUD-style game. Full dialogue trees with player choice consequences, relationship tracking, and narrative branching belong in a single-player RPG. This is a multiplayer text adventure.

**OAuth / social login**
- Already out of scope per PROJECT.md. Email/password is sufficient for v1.

**Auction house analytics / price history graphs**
- The auction house already exists. Adding financial analytics (price history, volume charts) is a quality-of-life feature for power traders in mature economies. The game world doesn't exist yet; no economy has formed to analyze.

---

## Feature Dependency Map

The following dependencies exist between the features above. Building in the wrong order creates blockers.

```
WebSocket game loop wiring (server-side)
  └── required by: ALL real-time features
      └── required by: Monster spawning, NPC tick loop, combat broadcasts, chat

NPC data model + room presence
  └── required by: NPC dialogue, vendor access, quest givers, ambient emotes, patrol

NPC dialogue system (keyword matching)
  └── required by: Quest acceptance, quest turn-in, vendor interaction, quest journal NPC text

Quest data model (objectives, rewards)
  └── required by: Quest acceptance, objective tracking, completion/reward, quest journal

Quest objective tracking (event hooks)
  └── requires: Combat kill events (from combat system), inventory events, movement events
  └── required by: Quest completion detection

Monster spawn system
  └── requires: Monster data definitions, spawn point data, NPC tick loop
  └── required by: Kill quest objectives (monsters must exist to kill)

Game client UI (output pane, command input)
  └── required by: All client features — nothing is visible without the UI foundation

Clickable action buttons
  └── requires: Server sends structured entity lists in room payloads (not just text)
  └── requires: Client-side rendering marks entity names as interactive

Character stats panel
  └── requires: stateSyncService sending periodic stat updates to connected client
```

---

## What Modern Players Expect That Classic MUDs Lacked

Classic MUDs (1978–2000s) were terminal-based with no visual aids, no persistent accounts accessible from a browser, and assumed players were technically sophisticated. Modern browser game players come with different expectations:

**Persistent visual context** — Classic MUDs required players to `look` to see their surroundings. Modern players expect current room, exits, HP, and key stats to always be visible without issuing a command. A static sidebar that always shows this is now baseline.

**Guided onboarding** — Classic MUDs had HELP commands and nothing else. Modern players expect a short tutorial, visible command hints, and contextual action buttons that teach the command vocabulary by example. "You can [take] the torch" is more learnable than expecting the player to know to type `take torch`.

**Hybrid input** — Text adventure purists type commands; casual browser game players click. This project has correctly identified hybrid input as a design goal. Clickable exits, clickable NPCs, and clickable items are the bridge between the text adventure tradition and modern browser game expectations.

**Readable mixed-channel output** — Classic MUDs had one output stream and players either used a client like Mudlet (which added color and tab filtering) or suffered. A browser-based game must build those client features into the UI. Color-coded channels and optional channel filtering are now expected.

**Account persistence that survives sessions** — Classic MUDs often required reconnecting to a specific server with a specific client. Modern players expect to open a browser tab and be back in the game, authenticated, without ceremony. JWT in localStorage with auto-reconnect provides this.

**Quest tracking** — Classic MUDs had no quest tracker; players kept notes on paper or in external documents. Modern players abandon content they cannot track. An in-UI quest log showing active quests and objective progress is now a minimum viable feature for quest content to be engaging.

**Feedback immediacy** — Classic MUDs had text latency and sparse feedback. Modern players expect instant feedback on every action: attack landed, item taken, movement succeeded. WebSocket real-time messaging already addresses latency; the client must render feedback immediately and clearly without requiring the player to parse walls of text.

---

## Notes on This Project's Specific Situation

**Existing backend reduces UI scope for economy features:** The auction house, trading, crafting, and shop systems are fully built on the backend. The client UI for these systems must be built but the business logic is done. This means the client UI for economy features can be simpler (the server handles validation, the client renders results).

**30 command handlers need WebSocket wiring before any client feature works:** The single highest-priority dependency across all client features is wiring the existing command handlers to the WebSocket message router. Without this, the client can send commands but nothing happens. This must be the first deliverable.

**Party persistence bug blocks multiplayer testing:** The party system is in-memory only. Any multiplayer UI testing involving parties will hit this bug. Fix party persistence early (already flagged in PROJECT.md as a known issue).

**NPC room presence is a data problem before it is a code problem:** NPCs must be defined in the database with location assignments before any NPC visibility code can be tested. The NPC data model and seed data (even 3-5 NPCs in the starting town) must be created as a precondition to NPC system development.

**Quest system requires NPC dialogue system first:** Players accept quests by talking to NPCs. The NPC dialogue system must be functional before quest acceptance can be implemented. The dependency is strict.

---

*Research completed: 2026-02-20*
