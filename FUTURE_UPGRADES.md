# Future Upgrades & Ideas

A running list of improvements to revisit later.

---

## Players in Room — Dedicated UI Panel

**Current behavior:** Players currently in the same room are listed in the `#location-players` div inside the main location display area (left column, below NPCs).

**Future upgrade:** Move the player list to a dedicated panel on the right sidebar, alongside (or between) the inventory, minimap, and equipment sections. This would give it a more permanent, always-visible home and reduce clutter in the main room description area.

**Possible approach:**
- Add a `#room-players-panel` section in `#game-sidebar` (similar to `#quick-stats-panel`, `#currency-panel`, etc.)
- Remove `#location-players` from the main location display
- Update `updateLocationPlayers()` in `game.html` to target the new sidebar panel instead
- On mobile, the panel would naturally appear in the slide-in sidebar

---

## World Shaping — Admin Exit Editor + Minimap Walls + Large Map

These three features belong together and should be done as a group.

### 1. Admin Exit Editor (carve out walls/paths)

**Problem:** Right now every room connects to all 4 neighbors — the whole 1000×1000 grid is fully open. Mountains, lakes, buildings, dense forest, etc. need to block movement. A player should not be able to walk straight through a cliff face.

**Goal:** An admin tool to add/remove exits between specific rooms, shaping the world into realistic terrain. Examples:
- Mountain range: remove north/south exits for a band of tiles, leaving only a narrow pass
- Forest path: only 1–2 exits through thick woods
- Building rooms: only connect via doorways (single exit in/out)
- Rivers: remove east/west exits except at bridge tiles

**Possible approach:**
- Admin panel page: search/select a location by title or coordinates
- Show its current exits (n/s/e/w) as toggles
- Toggling removes or restores the exit row in `location_exits` (and the reverse direction too)
- Bulk tool: "remove all exits in region X1,Y1 → X2,Y2 except direction Z" for shaping large terrain bands quickly

### 2. Minimap Wall Visualization

**Problem:** Currently the minimap shows a fog-of-war grid but all grid lines look identical — no visual difference between a passable edge and a wall. Players have no spatial sense of where they can and can't go.

**Goal:** Draw the gap between two tiles as a bright/white line where there is NO exit in that direction (a wall), keep the gap dark where there IS a passable exit. The classic "graph paper" effect — players can visually map rooms just like old-school RPG players did on real graph paper.

**Depends on:** Admin Exit Editor first — currently every room has 4 exits so all lines would look identical anyway.

**Possible approach:**
- Server already sends `exits` array with `location_update`
- Store exits per explored tile in `minimapCanvas.js`: `_walls['x,y'] = { n: false, s: true, e: true, w: false }` (true = wall/blocked)
- In the `draw()` loop, after filling each tile, draw 1–2px bright lines on the blocked sides
- Wall color: `#e2e8f0` (slate-200) or white to stand out against dark tile colors
- Only draw walls for explored tiles (fog of war tiles show nothing)

---

## Character Window — Race/Class/Gender Portrait Art

**Context:** The character window paperdoll currently uses a generic dark silhouette SVG as the portrait placeholder.

**Future upgrade:** Replace the silhouette with actual portrait art per race + gender combination (and optionally class). For example, a female Orc Warrior would show a specific portrait, a male Human Mage another, etc.

**Approach options:**
- AI-generated portraits per race/gender, stored as static assets in `/public/images/portraits/`
- Naming convention: `{race}_{gender}.jpg` (e.g. `orc_female.jpg`, `human_male.jpg`)
- The character window already reads `character.race` and `character.gender` from the server — just swap the `<img>` src when the window opens
- Class-specific variants optional (lower priority)

---

### 3. Large Overview Map

**Problem:** No way for a player to see the big picture of where they are on the 1000×1000 island.

**Goal:** A full-screen or large-panel map view showing the entire world, with the player's position marked and explored areas shaded differently from unexplored fog.

**Depends on:** Admin Exit Editor + terrain data (map is more useful once regions are properly shaped)

**Possible approach:**
- A `/map` command or Map button that opens a modal overlay
- Render the full explored area as a scaled-down canvas (e.g. 500×500px = 2px per tile)
- Color tiles by terrain type (town = amber, forest = green, mountain = gray, dungeon = dark red, water = blue) pulled from location title or a future `terrain_type` column
- Player position shown as a blinking amber dot

---

## NPC Roaming / Wandering Movement

**Context:** NPC minimap markers currently pulse to signal "alive" but NPCs are static — they stay at a fixed `location_id` forever.

**Future upgrade:** NPCs with a roaming behavior wander between nearby tiles on a timer, and other players in the area can see them move on the minimap.

**What's needed:**

### Server-side (websocket.js / new npcRoamService.js)
- Add `roam_radius` column to `npcs` table (null = stationary, integer = max tiles from home)
- Add `home_location_id` column so roaming NPCs return home after a while
- A `setInterval`-based roam tick (every 5–15 seconds per NPC) that picks a random valid exit from the NPC's current room and moves them
- Broadcast `npc_moved` WS message to players in both the old and new room:
  - Old room: NPC disappears from their room display and minimap
  - New room: NPC appears in room display and minimap

### Client-side (game.html + minimapCanvas.js)
- Handle `npc_moved` WS message: update `updateLocationNpcs()` display and minimap markers
- Minimap: when an NPC leaves a tile, clear that tile's marker; when they arrive, add it
- The existing pulse animation already signals "alive" — a moving NPC could use a slightly faster pulse rate

### Admin
- Add `roam_radius` field to the NPC editor in admin panel
- Stationary NPCs (merchants, quest givers) keep `roam_radius = null`

**Priority:** Medium — adds life to the world but not critical for core gameplay.

---

## Pre-Launch: Graceful Server Restarts & Zero-Downtime Deploys

Before going live, implement a proper maintenance/restart workflow so players aren't abruptly disconnected mid-session.

### 1. In-Game Maintenance Warning
- Admin triggers a countdown broadcast ("Server restarting in 5 minutes for maintenance")
- Warning repeats at 5min, 2min, 1min, 30sec
- At shutdown: save all connected character states (HP, location, inventory) before closing connections
- Send a final "Server is restarting. You will be reconnected shortly." message

### 2. Graceful Shutdown Handler
- Trap `SIGTERM` / `SIGINT` in the Node process
- On signal: broadcast warning, wait for a short drain period, save all characters, then `process.exit(0)`
- Prevents characters getting stuck in combat or losing progress mid-action

### 3. PM2 Cluster Mode (Zero-Downtime)
- Use PM2's `reload` (not `restart`) which cycles workers one at a time
- WebSocket connections are stateful so this needs session affinity (sticky sessions) or shared in-memory state (Redis) to work properly
- For a small player base, a brief planned downtime window is simpler than full zero-downtime

### 4. Maintenance Window Strategy
- Schedule restarts during lowest-traffic hours (e.g. 2–4am)
- Post advance notice in game and on any community channels
- Only server-side code changes (Node.js files) require a restart — static assets (HTML, CSS, JS bundles, images) do not

**Priority:** Required before public launch.

---

## Agent Integration — Ned, Stella & Lyra in the Admin Panel

**Idea:** Embed the three AI agents into their respective admin sections so they feel like part of the tool rather than a separate workflow.

- **Ned** (NPC Creator) — lives in the NPCs section
- **Stella** (Storyteller/Lore Keeper) — lives in a new Lore section
- **Lyra** (Map Design Sorceress) — lives in the Maps section

### Option A — Clipboard Bridge (free, no API cost)
Each section gets an "Ask Ned / Ask Stella / Ask Lyra" panel. Admin fills in a short description, clicks the button, and a fully-formed prompt (including the agent's Skills.md system context + relevant DB context like current map ID or nearby NPC names) is copied to the clipboard. Admin pastes it into Claude Code, gets the result, pastes the JSON output back into an "Import" field in the admin to save directly to the DB.

No API costs. Keeps the existing Claude Code workflow. Agents still feel integrated.

### Option B — Anthropic API (richer but has per-request cost)
Each agent panel sends requests directly to the Anthropic API using the Skills.md file as the system prompt. Responses stream back in real time. For Ned/Lyra, structured JSON output gets a "Save to DB" button. For Stella, lore text can be saved to the LoreArchive folder or linked to a location.

**Deferred because:** API costs would accumulate quickly given the large system prompts. Revisit if a cost-effective model tier becomes available, or if the game monetizes enough to cover it.

**Priority:** Low / Nice-to-have. Option A is the practical path when ready to build.
