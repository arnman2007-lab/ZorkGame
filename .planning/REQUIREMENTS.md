# Requirements: ZorkStyleGame

**Defined:** 2026-02-20
**Core Value:** Players can immerse themselves in a living, breathing fantasy world through text — exploring rooms, fighting monsters, and adventuring with others in real time.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Infrastructure (INFRA)

- [ ] **INFRA-01**: WebSocket message router connects incoming client commands to existing command handlers (wires all 30 dead command handlers)
- [ ] **INFRA-02**: Party state is persisted to MySQL database (not lost on server restart)
- [ ] **INFRA-03**: Rate limiting is applied to auth and economy API endpoints
- [ ] **INFRA-04**: NPC game loop tick runs on server using setInterval without blocking the event loop
- [ ] **INFRA-05**: Server startup validates database connectivity and all required environment variables before accepting connections

### Frontend Client (CLIENT)

- [ ] **CLIENT-01**: Player sees multi-panel dark game UI with text output pane, stats panel, inventory panel, and chat panel
- [ ] **CLIENT-02**: Text output is color-coded by message type (combat=red, chat=green, loot=yellow, system=gray)
- [ ] **CLIENT-03**: Player sees ASCII minimap panel showing current room, exits, and nearby players
- [ ] **CLIENT-04**: Player can switch between tabbed chat channels (local, party, global, whisper)
- [ ] **CLIENT-05**: Player can click exits and nearby entity names to trigger commands without typing
- [ ] **CLIENT-06**: Player can use Up/Down arrow keys to scroll through previously typed commands
- [ ] **CLIENT-07**: WebSocket client automatically reconnects with exponential backoff on disconnect
- [ ] **CLIENT-08**: Client proactively refreshes JWT tokens before expiry so sessions do not drop mid-game
- [ ] **CLIENT-09**: Player can log in with email and password from a login screen
- [ ] **CLIENT-10**: Player can view their characters and enter the world from a character selection screen
- [ ] **CLIENT-11**: Player can create a new character with name, race, and class from a character creation screen

### NPC System (NPC)

- [ ] **NPC-01**: NPCs appear in room descriptions when a player looks around
- [ ] **NPC-02**: Player can TALK to an NPC and receive keyword-based dialogue responses
- [ ] **NPC-03**: NPCs follow defined patrol routes and emit ambient emotes to make the world feel alive
- [ ] **NPC-04**: Vendor NPCs are connected to the existing shop system (buy/sell via NPC dialogue)
- [ ] **NPC-05**: NPC database schema includes AI state, current health, respawn timer, and loot table reference (migration required)

### Monster System (MON)

- [ ] **MON-01**: Monsters spawn at defined spawn points with per-zone population caps
- [ ] **MON-02**: Dead monsters respawn after a configurable timer delay
- [ ] **MON-03**: Monsters drop items and currency on death (fixes known currency granting bug in itemSpawningService)
- [ ] **MON-04**: Hostile monsters automatically attack players who enter their room

### Quest System (QUEST)

- [ ] **QUEST-01**: Quest data model stores objectives (kill/fetch/visit), rewards, prerequisites, and quest-giver NPC reference
- [ ] **QUEST-02**: Player can accept a quest through NPC dialogue interaction
- [ ] **QUEST-03**: Quest objectives are automatically tracked when relevant actions occur (kill event, item pickup, room visit)
- [ ] **QUEST-04**: Multi-step quest chains are supported (quests that unlock after a prerequisite quest is completed)
- [ ] **QUEST-05**: Party members share objective progress for quests they have accepted
- [ ] **QUEST-06**: Quest completion grants XP, currency, and/or item rewards automatically
- [ ] **QUEST-07**: Player can view active quests with current progress via QUESTS command or a UI panel

### World Content (WORLD)

- [ ] **WORLD-01**: Starting town zone exists with shops, quest-givers, inn, guards, and multiple connected rooms
- [ ] **WORLD-02**: Forest zone exists with outdoor rooms, nature-themed monsters, and environmental descriptions
- [ ] **WORLD-03**: Dungeon zone exists with combat-focused rooms, traps, treasure, and at least one boss encounter
- [ ] **WORLD-04**: Item tables exist for all zones (zone-appropriate weapons, armor, consumables, crafting materials)
- [ ] **WORLD-05**: NPC definitions exist for all zones (vendors, quest-givers, guards, ambient NPCs with dialogue)
- [ ] **WORLD-06**: Monster definitions with full stat tables exist for all zones

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Social

- **SOCL-01**: Who's online roster panel showing currently logged-in players
- **SOCL-02**: Context-sensitive action menus when clicking entity names in text output
- **SOCL-03**: Guild system (create, invite, guild chat, guild bank)

### PvP

- **PVP-01**: Designated PvP zones where players can attack each other
- **PVP-02**: PvP combat uses existing combat system with player-specific modifiers

### Polish

- **POLSH-01**: Sound/audio feedback for level-ups, combat hits, whisper notifications
- **POLSH-02**: Achievements system (milestone tracking and rewards)
- **POLSH-03**: Player character inspect (view another player's equipment and stats)

### Content Expansion

- **CONT-01**: Additional world zones beyond the initial three
- **CONT-02**: Dungeon instances for party-only challenges
- **CONT-03**: Seasonal events and world events

## Out of Scope

| Feature | Reason |
|---------|--------|
| Procedurally generated world | Hand-crafted zones give better intentional design for v1 |
| Mobile app | Web-first; mobile requires separate effort |
| Pay-to-win mechanics | Not compatible with fair multiplayer design |
| User-generated content tools | Curated world only for v1 |
| OAuth (Google/GitHub login) | Email/password sufficient for v1 |
| Full graphical pixel art map | Text-first aesthetic; minimap is sufficient |
| Instanced dungeons | Shared living world is the core design intent |
| Cinematic branching dialogue | Keyword-based NPC dialogue fits the MUD aesthetic |
| A* pathfinding for NPCs | Waypoint patrol routes are sufficient |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFRA-01 | Phase 1 | Pending |
| INFRA-02 | Phase 1 | Pending |
| INFRA-03 | Phase 1 | Pending |
| INFRA-04 | Phase 1 | Pending |
| INFRA-05 | Phase 1 | Pending |
| CLIENT-08 | Phase 2 | Pending |
| CLIENT-09 | Phase 2 | Pending |
| CLIENT-10 | Phase 2 | Pending |
| CLIENT-11 | Phase 2 | Pending |
| CLIENT-01 | Phase 3 | Pending |
| CLIENT-02 | Phase 3 | Pending |
| CLIENT-03 | Phase 3 | Pending |
| CLIENT-04 | Phase 3 | Pending |
| CLIENT-05 | Phase 3 | Pending |
| CLIENT-06 | Phase 3 | Pending |
| CLIENT-07 | Phase 3 | Pending |
| NPC-01 | Phase 4 | Pending |
| NPC-02 | Phase 4 | Pending |
| NPC-03 | Phase 4 | Pending |
| NPC-04 | Phase 4 | Pending |
| NPC-05 | Phase 4 | Pending |
| MON-01 | Phase 5 | Pending |
| MON-02 | Phase 5 | Pending |
| MON-03 | Phase 5 | Pending |
| MON-04 | Phase 5 | Pending |
| QUEST-01 | Phase 6 | Pending |
| QUEST-02 | Phase 6 | Pending |
| QUEST-03 | Phase 6 | Pending |
| QUEST-04 | Phase 6 | Pending |
| QUEST-05 | Phase 6 | Pending |
| QUEST-06 | Phase 6 | Pending |
| QUEST-07 | Phase 6 | Pending |
| WORLD-01 | Phase 7 | Pending |
| WORLD-02 | Phase 7 | Pending |
| WORLD-03 | Phase 7 | Pending |
| WORLD-04 | Phase 7 | Pending |
| WORLD-05 | Phase 7 | Pending |
| WORLD-06 | Phase 7 | Pending |

**Coverage:**
- v1 requirements: 38 total
- Mapped to phases: 38
- Unmapped: 0

---
*Requirements defined: 2026-02-20*
*Last updated: 2026-02-20 after roadmap creation — traceability updated to reflect 7-phase structure; CLIENT split into Phase 2 (auth/character flow: CLIENT-08..11) and Phase 3 (game UI: CLIENT-01..07)*
