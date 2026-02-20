# Roadmap: ZorkStyleGame

## Overview

The backend is substantially built — 70+ services, 30 command handlers, auth, combat, economy, crafting, party, and chat all exist but are unwired to any client. The work remaining is: wire the WebSocket message router to activate those handlers, build the browser game client players interact with, implement the NPC and monster AI systems, build the quest system on top of NPCs, and populate the world with three hand-crafted zones of content. Each phase delivers a coherent, independently testable capability. The dependency chain is strict: the router must come first, then the client, then NPC/monster systems, then quests (which depend on NPCs), then world content (which depends on all systems being operational).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Foundation** - Wire WebSocket router, fix party persistence, add rate limiting, and validate server startup
- [ ] **Phase 2: Auth and Character Flow** - Login, register, character selection, and character creation screens with JWT refresh
- [ ] **Phase 3: Game UI** - Multi-panel in-game interface with color output, minimap, chat tabs, clickable input, and command history
- [ ] **Phase 4: NPC System** - NPC schema migration, AI state machine, keyword dialogue, patrol routes, and vendor wiring
- [ ] **Phase 5: Monster System** - Monster spawn points, population caps, respawn timers, loot drops, and auto-aggro
- [ ] **Phase 6: Quest System** - Quest data model, NPC-linked acceptance, objective tracking, quest chains, party credit, and reward distribution
- [ ] **Phase 7: World Content** - Starting town, forest zone, dungeon zone with item tables, NPC definitions, and monster definitions

## Phase Details

### Phase 1: Foundation
**Goal**: The server correctly routes all player commands and persists multiplayer state across restarts
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, INFRA-04, INFRA-05
**Success Criteria** (what must be TRUE):
  1. A WebSocket client can authenticate and send any of the 30 supported text commands; the server dispatches to the correct handler and returns a structured response (no commands silently fail)
  2. Party state (membership, leadership, chat history) survives a server restart and is fully restored when players reconnect
  3. Repeated login or economy API calls beyond a defined threshold are rejected with HTTP 429 (rate limiting is active and observable)
  4. The NPC game loop tick fires on a regular interval without blocking player command responses (both run concurrently without noticeable lag)
  5. The server refuses to start and prints a clear error message if any required environment variable is missing or the database is unreachable
**Plans**: TBD

Plans:
- [ ] 01-01: WebSocket command router and authentication middleware
- [ ] 01-02: Party persistence migration and DB sync
- [ ] 01-03: Rate limiting, NPC tick scaffold, and server startup validation

### Phase 2: Auth and Character Flow
**Goal**: Players can create accounts, log in, and reach their characters without being unexpectedly signed out
**Depends on**: Phase 1
**Requirements**: CLIENT-08, CLIENT-09, CLIENT-10, CLIENT-11
**Success Criteria** (what must be TRUE):
  1. A new visitor can register an account with email and password, receive a confirmation, and immediately be taken to character selection
  2. A returning player can log in, be taken to their character list, and enter the world with a single click on their character
  3. A player who has been logged in for an extended session is never dropped mid-game due to token expiry — the client silently refreshes the JWT before it expires
  4. A player can create a new character by choosing a name, race, and class; the character immediately appears in their character list
**Plans**: TBD

Plans:
- [ ] 02-01: JWT refresh endpoint and client-side token management
- [ ] 02-02: Login, register, and character selection screens
- [ ] 02-03: Character creation screen and flow

### Phase 3: Game UI
**Goal**: Players can interact with the living game world through a readable, responsive multi-panel interface
**Depends on**: Phase 2
**Requirements**: CLIENT-01, CLIENT-02, CLIENT-03, CLIENT-04, CLIENT-05, CLIENT-06, CLIENT-07
**Success Criteria** (what must be TRUE):
  1. The game renders in a persistent dark multi-panel layout with visually distinct panes for text output, character stats, inventory, and chat — all visible simultaneously without scrolling
  2. Messages in the text output pane are color-coded by type (combat text appears in red, chat in green, loot in yellow, system messages in gray), making a mixed-stream output readable at a glance
  3. An ASCII minimap panel shows the player's current room, available exits, and any nearby players without requiring a typed command
  4. The player can switch between Local, Party, Global, and Whisper chat tabs; messages only appear in the appropriate tab
  5. Clicking an exit name or entity name in the output pane triggers the corresponding command without typing
  6. The client automatically reconnects to the server after a disconnect and resumes the session without requiring a manual page refresh
**Plans**: TBD

Plans:
- [ ] 03-01: CSS Grid multi-panel layout, dark theme, and output pane with color coding
- [ ] 03-02: Stats panel, inventory panel, and command input with history navigation
- [ ] 03-03: Minimap panel and ASCII room renderer
- [ ] 03-04: Tabbed chat channels and clickable entity names
- [ ] 03-05: WebSocket client with exponential backoff reconnect and session restoration

### Phase 4: NPC System
**Goal**: Non-player characters exist in the world, move through it, speak to players, and connect to game systems
**Depends on**: Phase 1
**Requirements**: NPC-01, NPC-02, NPC-03, NPC-04, NPC-05
**Success Criteria** (what must be TRUE):
  1. When a player types LOOK in a room containing NPCs, the NPCs appear in the room description with their names and a brief description
  2. A player can type TALK followed by an NPC name and receive a contextual dialogue response based on keyword matching in the player's message
  3. NPCs move between rooms on defined patrol routes and periodically emit ambient emotes that appear in the room's text stream for players in the same room
  4. A player can BUY or SELL items through NPC dialogue with a vendor NPC, and the transaction is processed through the existing shop system
  5. The NPC database table contains AI state, current health, home location, respawn timer, patrol route, and loot table columns (migration has run without errors)
**Plans**: TBD

Plans:
- [ ] 04-01: NPC schema migration and NPC data loader
- [ ] 04-02: NPC AI state machine and game loop integration
- [ ] 04-03: NPC dialogue system (keyword matching)
- [ ] 04-04: NPC patrol routes, ambient emotes, and vendor shop wiring

### Phase 5: Monster System
**Goal**: Hostile monsters populate the world, respawn after death, drop loot, and attack players on sight
**Depends on**: Phase 4
**Requirements**: MON-01, MON-02, MON-03, MON-04
**Success Criteria** (what must be TRUE):
  1. Monsters appear in rooms according to defined spawn points; a zone never exceeds its population cap regardless of respawn timing
  2. After a monster is killed, it reappears in its spawn room after its configurable respawn delay has elapsed
  3. Killing a monster causes it to drop items and currency; the currency appears in the player's wallet and the items appear in the room for looting
  4. When a player enters a room containing a hostile monster, the monster immediately initiates combat without requiring the player to type ATTACK first
**Plans**: TBD

Plans:
- [ ] 05-01: Monster spawn point schema, seed data, and spawn service
- [ ] 05-02: Monster respawn timers, population cap enforcement, and loot drop currency fix
- [ ] 05-03: Monster auto-aggro and NPC attack path wiring

### Phase 6: Quest System
**Goal**: Players can accept, track, and complete structured quests that reward meaningful progression
**Depends on**: Phase 4, Phase 5
**Requirements**: QUEST-01, QUEST-02, QUEST-03, QUEST-04, QUEST-05, QUEST-06, QUEST-07
**Success Criteria** (what must be TRUE):
  1. A player can TALK to a quest-giving NPC and accept a quest through dialogue; the quest appears in their active quest list immediately
  2. Killing a monster, picking up an item, or entering a specific room automatically advances the relevant quest objective counter without any additional player action
  3. When a player completes all objectives for a quest, they receive XP, currency, and/or item rewards automatically; a completion message appears in their output
  4. A quest chain with a prerequisite quest is locked until the prerequisite is completed; completing the prerequisite immediately makes the follow-up quest available from the NPC
  5. Party members who have all accepted the same quest each receive individual objective credit when any party member kills a monster or performs the tracked action
  6. A player can type QUESTS or open the quest panel to see all active quests with current objective progress shown as numbers (e.g., Wolves Slain: 3/5)
**Plans**: TBD

Plans:
- [ ] 06-01: Quest schema migration and quest data model
- [ ] 06-02: Quest acceptance via NPC dialogue and active quest storage
- [ ] 06-03: Quest objective tracker (kill, fetch, visit event hooks)
- [ ] 06-04: Quest completion, reward distribution, and party credit sharing
- [ ] 06-05: Quest chain prerequisite system and QUESTS command UI

### Phase 7: World Content
**Goal**: Three fully populated zones give players places to explore, fight, and begin their adventure
**Depends on**: Phase 4, Phase 5, Phase 6
**Requirements**: WORLD-01, WORLD-02, WORLD-03, WORLD-04, WORLD-05, WORLD-06
**Success Criteria** (what must be TRUE):
  1. A new player starts in the starting town, can navigate between multiple connected rooms, interact with vendors, speak to quest-givers, and rest at the inn — all without any commands returning "nothing here" or empty results
  2. A player who travels to the forest encounters nature-themed rooms with distinct environmental descriptions, hostile monsters appropriate to the zone, and loot tables containing forest-appropriate items
  3. A player who enters the dungeon encounters combat-focused rooms, at least one trap encounter, treasure containers, and a boss monster with distinct stats and a unique loot table
  4. Every zone has item tables covering zone-appropriate weapons, armor, consumables, and crafting materials; no item slot in the loot system references an undefined item ID
  5. Every NPC referenced in zone content has a complete definition including dialogue, AI behavior type, and (for vendors) shop inventory
  6. Every monster spawn point in all three zones references a monster definition with full stat tables (HP, damage, XP value, loot table)
**Plans**: TBD

Plans:
- [ ] 07-01: Item tables for all zones (weapons, armor, consumables, crafting materials)
- [ ] 07-02: Monster definitions and stat tables for all zones
- [ ] 07-03: NPC definitions, dialogue, and vendor inventories for all zones
- [ ] 07-04: Starting town zone rooms, connections, and spawn configuration
- [ ] 07-05: Forest zone rooms, connections, and spawn configuration
- [ ] 07-06: Dungeon zone rooms, traps, boss encounter, and spawn configuration

## Progress

**Execution Order:**
Phases execute in dependency order: 1 → 2 → 3 → 4 → 5 → 6 → 7
Note: Phase 3 (Game UI) and Phase 4 (NPC System) can be developed in parallel after Phase 1 completes. Phase 5 depends on Phase 4. Phase 6 depends on Phases 4 and 5. Phase 7 depends on Phases 4, 5, and 6.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 0/3 | Not started | - |
| 2. Auth and Character Flow | 0/3 | Not started | - |
| 3. Game UI | 0/5 | Not started | - |
| 4. NPC System | 0/4 | Not started | - |
| 5. Monster System | 0/3 | Not started | - |
| 6. Quest System | 0/5 | Not started | - |
| 7. World Content | 0/6 | Not started | - |
