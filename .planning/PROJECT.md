# ZorkStyleGame

## What This Is

A multiplayer text adventure RPG playable in a web browser, built in the style of Zork. Players explore a classic fantasy world through typed commands and clickable actions, forming parties, fighting monsters, crafting items, trading, and completing quests together in real time. The backend is substantially built; the primary work remaining is the frontend client, game world content, NPC/quest systems, and wiring everything into a cohesive game loop.

## Core Value

Players can immerse themselves in a living, breathing fantasy world through text — exploring rooms, fighting monsters, and adventuring with others in real time.

## Requirements

### Validated

<!-- Existing backend capabilities confirmed in codebase. -->

- ✓ User registration and login with JWT authentication — existing
- ✓ Multiple characters per account with race and class selection — existing
- ✓ Inventory management (take, drop, use, equip items) — existing
- ✓ Turn-based combat system (damage calculation, initiative, special abilities, combat log) — existing
- ✓ Party system (create, invite, chat, XP sharing) — existing (note: not yet persisted to DB)
- ✓ Chat channels: local say, shout, whisper, global, party, history — existing
- ✓ Currency system and currency transactions — existing
- ✓ Auction house for player-to-player market — existing
- ✓ Direct player-to-player trading (initiate, offer, accept, cancel) — existing
- ✓ Crafting system (recipes, quality tiers, batch crafting, crafting XP) — existing
- ✓ Death, respawn, corpse loot system with death penalties — existing
- ✓ Skill system (training, mastery, decay, skill XP) — existing
- ✓ Character leveling (XP curves, stat points, level-up rewards) — existing
- ✓ Shop system (vendor inventory, reputation, restock) — existing
- ✓ Location and movement system with room connections — existing
- ✓ Player session management — existing
- ✓ WebSocket real-time communication and broadcasting — existing
- ✓ ~30 text command handlers (look, examine, take, drop, attack, craft, party, etc.) — existing

### Active

<!-- Current scope. Building toward these. -->

**Frontend:**
- [ ] Modern dark game UI with multi-panel layout (text output, stats, inventory, map, chat)
- [ ] Hybrid command input (clickable action buttons + freeform text entry)
- [ ] WebSocket client for real-time game updates
- [ ] Character creation and selection screens
- [ ] Authentication UI (login, register)

**Game World Content:**
- [ ] Starting town zone (hub area with shops, NPCs, inn)
- [ ] Forest zone (outdoor exploration, environmental encounters)
- [ ] Dungeon zone (combat-heavy, traps, loot)
- [ ] Item tables (weapons, armor, consumables, crafting materials)
- [ ] NPC definitions (vendors, quest-givers, guards)
- [ ] Monster definitions and stat tables

**NPC System:**
- [ ] NPC AI behavior loops (patrol, wander, idle, respawn on timer)
- [ ] Monster spawning system (spawn points, rates, monster types per zone)
- [ ] NPC dialogue system (keyword-based or menu conversation)

**Quest System:**
- [ ] Quest definition format (objectives, rewards, prerequisites)
- [ ] Quest assignment by quest-giving NPCs
- [ ] Quest objective tracking (kill X, fetch item, visit location)
- [ ] Quest completion and reward distribution

**Critical Bug Fixes:**
- [ ] Party state persistence to database (currently in-memory only, lost on restart)
- [ ] JWT refresh token support (current fixed-expiry tokens require re-login)
- [ ] Rate limiting on auth and economy API endpoints

**Game Loop Wiring:**
- [ ] WebSocket message router connecting client commands to command handlers
- [ ] Game loop: NPC tick, spawn checks, state sync
- [ ] Server startup validation (DB connectivity, env vars, service initialization)

### Out of Scope

- Mobile app — web-first
- Procedurally generated world — hand-crafted zones with intentional design
- Pay-to-win mechanics — no purchasing power advantages
- User-generated content tools — curated world only for v1
- OAuth social login — email/password sufficient for v1
- ORM/Sequelize migration — maintain existing mysql2 direct query pattern

## Context

- **Backend is substantially built**: Express.js + WebSocket server, MySQL with 25+ migrations, 70+ services covering all major RPG systems, 30 command handlers
- **Primary gaps**: No frontend client, no game world content, no NPC AI, no quest system, command handlers exist but aren't wired to WebSocket router
- **Known technical debt**: Party state not persisted to DB (data loss on restart), no rate limiting, in-memory Map growth without cleanup, currency granting incomplete in loot drops
- **Development workflow**: Ralph Loop will be used for iterative execution — phases must be atomic with independently verifiable success criteria
- **World theme**: Classic fantasy (elves, dwarves, orcs, dragons, high fantasy)
- **Player interaction**: Shared living world — players can see each other in rooms, chat, party up, trade, and engage in PvP in designated zones

## Constraints

- **Tech Stack**: Node.js/Express backend, MySQL, WebSocket (ws library) — maintain existing architecture and conventions
- **Frontend**: No framework decided — keep it lightweight; plain HTML/CSS/JS or minimal framework acceptable
- **Ralph Loop compatibility**: Each phase must deliver a testable, working slice of functionality; avoid phases with non-verifiable outputs
- **Database**: MySQL — all new persistent state must be stored in properly migrated tables

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Shared living world (not instanced) | Core multiplayer fantasy — players affect each other's world | — Pending |
| Hybrid input (click + type) | Accessible to newcomers, satisfying for text adventure fans | — Pending |
| Hand-crafted zones | Intentional game design > infinite procedural mediocrity for v1 | — Pending |
| Classic fantasy theme | Familiar genre lowers barrier for world content creation | — Pending |
| Build frontend without framework | Minimize dependency overhead for a game-specific UI | — Pending |
| Fix party persistence early | Data loss on server restart blocks all multiplayer testing | — Pending |

---
*Last updated: 2026-02-20 after initialization*
