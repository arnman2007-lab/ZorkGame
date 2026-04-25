---
name: FOW, Achievements & Journal System
description: Minimap fog-of-war fix, full achievement system (DB, admin UI, game hooks, journal), and character window journal/quests tabs — completed 2026-04-15 to 2026-04-17
type: project
---

## Minimap FOW Fix (2026-04-15)

**Problem:** FOW was only revealing 1 tile (the tile the player stood on).

**Root causes fixed:**
1. Reveal shape was Euclidean circle — changed to Chebyshev square (simpler, matches user expectation of "3×3 / 5×5 grid")
2. Default `FOW_REVEAL_RADIUS` changed from 5 → 2 (gives a 5×5 square)
3. Server default `fow_reveal_radius` changed from `'5'` → `'2'` in `_buildGameSettings`
4. `handleMove` in websocket.js was calling `getCharacterLocation(charId)` without `includeViewport: true` — so nearby tile colors/exits were never sent on moves; now always sends nearbyExits
5. SW cache was stale — bumped STATIC_CACHE_NAME each time JS changes

**Files:** `public/js/minimapCanvas.js`, `server/websocket.js`, `public/sw.js`, `build.js`

---

## Achievement System (2026-04-15 to 2026-04-17)

### DB Tables
- `achievements` (migration 044, already existed): `id, name, description, category, points, icon, requirements_json, rewards_json, is_hidden`
- `character_achievements` (migration 044, already existed): `id, character_id, achievement_id, progress_json, unlocked_at`
- **Migration 083 (applied manually):** Added `min_level` to `achievements`, `tracked` to `character_achievements`

### requirements_json format
```json
{ "type": "kill", "target_name": "Field Mouse", "count": 5 }
```
Types: `kill`, `gather`, `travel`, `death`, `craft`
- `kill` / `gather` / `craft`: need `target_name` (leave blank = match any)
- `travel` / `death`: no target, just a count

### rewards_json format
```json
{ "xp": 100, "copper": 500, "sp": 1 }
```

### progress_json format (in character_achievements)
```json
{ "count": 3 }
```
Achievement unlocks when `count >= requirements_json.count`.

### Key Services
- `server/services/adminAchievementService.js` — DB CRUD for achievement definitions
- `server/services/achievementGameService.js` — in-memory cache per-character, DB upsert on events, awards rewards, sends WS notifications

### Game Event Hooks (websocket.js)
- **Kill:** after mob combat victory → `achievementGame.onKill(charId, mobName, ws)`
- **Death:** in `handlePlayerDeath` → `achievementGame.onDeath(charId, ws)`
- **Travel:** after each move in `handleMove` → `achievementGame.onTravel(charId, ws)`
- **Gather:** after `handleInvPickup` → `achievementGame.onGather(charId, itemName, ws)`
- **Craft:** call `achievementGame.onCraft(charId, itemName, ws)` from crafting handler when that's built

### WS Messages Sent by Server
- `achievement_progress` — `{ achievementId, current, required }` — on every event increment
- `achievement_unlocked` — `{ achievementName, achievementId, description }` — on completion

### WS Messages FROM Client
- `achievement_track` — `{ achievementId, tracked: true|false }` — toggle tracking
- `request_journal` — requests all achievements with progress for this character
- `request_quests` — requests all active quests with progress

### WS Messages TO Client (responses)
- `achievement_track_result` — `{ success, achievementId, tracked }`
- `journal_data` — `{ achievements: [...] }`
- `quests_data` — `{ quests: [...] }`

### Admin UI (admin/index.html)
- Sidebar: "Achievements" link after Quests
- Section: list table + modal
- Modal fields: Name, Description, Type dropdown, Target (autocomplete, blank = any), Count, Min Level, XP/Copper/SP rewards, Hidden checkbox
- **Min Level:** achievement only shows in player journal if `char.level >= min_level`
- autocomplete uses existing `/api/admin/autocomplete?type=kill&q=...` endpoint

### Admin Routes (admin.js)
```
GET    /api/admin/achievements
GET    /api/admin/achievements/:id
POST   /api/admin/achievements
PATCH  /api/admin/achievements/:id
DELETE /api/admin/achievements/:id
```
Each mutating route calls `achievementGame.invalidateCache()` to bust the 60-second in-memory cache.

### Player-Facing REST Routes (characters.js)
Added but **NOT USED** (replaced by WS — see below):
- `GET /api/characters/:id/achievements` — returns level-gated achievements with progress
- `POST /api/characters/:id/achievements/:achId/track` — toggle tracking
- `GET /api/characters/:id/quests/active` — returns in-progress quests

**Why REST was abandoned:** The `authenticate` middleware relies on a Bearer token from `TokenStorage.getToken()`. If the user logged in without "Remember Me", the token is in `sessionStorage`, but `getToken()` only reads `localStorage` → returns `null` → `401`. Rather than fighting token storage, all journal/quest data now flows through the already-authenticated WebSocket.

**Ownership check bug (characters.js):** DB returns `user_id` as integer, JWT decodes `userId` as string → `!==` fails even when values match. Fixed all three new routes with `Number(char.user_id) !== Number(req.user.id)`. Left in place even though REST isn't used from the game, since admin tools or future features may call these.

---

## Character Window — Journal & Quests Tabs (2026-04-15 to 2026-04-17)

### New Tab Structure
Full-width tab bar between title bar and body: **Inventory | Journal | Quests**

Switching tabs swaps the entire `#cw-body` content — paperdoll and stats hide when on Journal or Quests.

```
#char-window
  #cw-header     (drag handle)
  #cw-tab-bar    (full width, .cw-tab buttons)
  #cw-body
    #cw-pane-inventory  (3-column: inv list | paperdoll | stats)
    #cw-pane-journal    (full-width, hidden by default)
    #cw-pane-quests     (full-width, hidden by default)
```

### Callbacks (injected via CharacterWindow.init(opts))
- `opts.loadAchievements()` — returns Promise resolving to achievements array (now WS-based)
- `opts.loadQuests()` — returns Promise resolving to quests array (now WS-based)
- `opts.trackAchievement(charId, achId, tracked)` — sends `achievement_track` WS message
- `opts.trackQuest(questId, tracked)` — sends `quest_track` WS message
- `opts.charId` — set on init and on open

### Journal Tab Rendering
- **Available achievements:** progress bar (blue), "Kill 2/5 Field Mouse" label, ☆ Track / ★ Tracked button
- **Completed achievements:** green ✓, grayed, no track button
- Filtered by `char.level >= min_level` server-side

### Track Button Styling
- Untracked: `background:#334155; border:#64748b; color:#cbd5e1` — clearly visible
- Tracked: `background:#1e3a5f; border:#3b82f6; color:#93c5fd` — blue highlight

### Tracker Sidebar Panel (game.html)
- Renamed "Tracked Quests" → "Tracker"
- Achievement items: amber/gold styling (🏆 icon, amber border), above quests
- Quest items: blue styling (unchanged)
- Empty state: "Nothing tracked"
- `addAchievementToTracker(ach)` / `removeAchievementFromTracker(achId)`
- `updateAchievementTrackerProgress(achId, current, required)` — updates `[data-ach-desc]` element and progress bar in-place
- **Key bug fixed:** was using `item.querySelector('div')` which grabbed the header div, overwriting the name with the counter. Fixed with `item.querySelector('[data-ach-desc="' + achId + '"]')`

### Quest Objective Label Format Fix
`buildObjLabel` now prefixes the type: "Kill 2/5 Field Mouse" instead of "2/5 Field Mouse".

### On Connect Flow
1. First `location_update` received → `_loadTrackedAchievements()` → sends `request_journal`
2. `journal_data` response → resolves journal promise AND populates tracker with `tracked && !unlocked` entries

---

## Patterns & Gotchas

- **Always use WS for game data** — REST auth from the game page is unreliable because token may be in sessionStorage vs localStorage depending on "Remember Me" at login
- **SW cache busting** — after any `public/js/` change: run `node build.js` + bump `STATIC_CACHE_NAME` in `sw.js`. HTML is always network-first, JS bundles are cache-first
- **Admin response format** — `res.success({ data })` wraps in `{ status: 'success', data: { ... } }`. Access as `response.data.achievements`, not `response.achievements`
- **DB integer vs JWT string** — always use `Number()` or `parseInt()` when comparing DB IDs to `req.user.id`
- **achievementGameService cache** — 60-second TTL, invalidated by admin mutations. Call `achievementGame.invalidateCache()` after any admin create/update/delete
