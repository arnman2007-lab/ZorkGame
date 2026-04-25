/**
 * NPC Movement Service
 * Ticks every 500ms and moves wandering NPCs within their assigned wander area.
 * NPCs with wander_w > 0 or wander_h > 0 will roam around their home (location_id).
 * current_location_id tracks where they currently are; NULL means they're at home.
 *
 * Emits NPC_MOVED events consumed by websocket.js to notify affected players.
 */

const db           = require('../database');
const EventEmitter = require('events');

const emitter = new EventEmitter();
const EVENTS = { NPC_MOVED: 'NPC_MOVED' };

const DIRS = [
  { dir: 'n', dx:  0, dy:  1 },
  { dir: 's', dx:  0, dy: -1 },
  { dir: 'e', dx:  1, dy:  0 },
  { dir: 'w', dx: -1, dy:  0 },
];

// In-memory state per NPC: { nextMoveAt, homeX, homeY, homeLocId, mapId, curLocId, curX, curY, ... }
const _state = new Map();
// pausedUntil: npcId → timestamp (or Infinity = held by player interaction)
const _pausedUntil = new Map();
const PLAYER_PAUSE_MS = 30_000;
let _ticker = null;
let _loaded = false;

// ── Public API ────────────────────────────────────────────────────────────────

/** Start the movement ticker. Call once from websocket init. */
async function start() {
  if (_ticker) return;
  await _loadNpcs();
  _loaded = true;
  _ticker = setInterval(_tick, 500);
}

/** Stop the ticker (e.g. for clean shutdown). */
function stop() {
  if (_ticker) { clearInterval(_ticker); _ticker = null; }
  _state.clear();
  _pausedUntil.clear();
  _loaded = false;
}

/** Reload a single NPC's state (call after admin saves changes to an NPC). */
async function reloadNpc(npcId) {
  const oldState = _state.get(npcId);
  const oldLocId = oldState ? oldState.curLocId : null;
  const oldMapId = oldState ? oldState.mapId : null;

  const row = await db.queryOne(
    `SELECT n.id, n.wander_w, n.wander_h, n.move_delay_ms,
            n.current_location_id,
            hl.id AS home_loc_id, hl.x_coord AS home_x, hl.y_coord AS home_y, hl.map_id AS map_id,
            cl.x_coord AS cur_x, cl.y_coord AS cur_y
     FROM npcs n
     LEFT JOIN locations hl ON hl.id = n.location_id
     LEFT JOIN locations cl ON cl.id = n.current_location_id
     WHERE n.id = ?`,
    [npcId]
  );
  if (!row) { _state.delete(npcId); _pausedUntil.delete(npcId); return; }
  _initNpcState(row);

  const newState = _state.get(npcId);
  const newLocId = newState ? newState.curLocId : null;
  const mapId    = (newState && newState.mapId) || oldMapId;
  if (mapId && oldLocId !== newLocId) {
    emitter.emit(EVENTS.NPC_MOVED, {
      npcId,
      fromLocationId: oldLocId,
      toLocationId:   newLocId,
      mapId
    });
  }
}

/** Notify the service that an NPC was deleted. */
function removeNpc(npcId) {
  const st = _state.get(npcId);
  _state.delete(npcId);
  _pausedUntil.delete(npcId);
  if (st && st.mapId && st.curLocId) {
    emitter.emit(EVENTS.NPC_MOVED, {
      npcId,
      fromLocationId: st.curLocId,
      toLocationId:   null,
      mapId:          st.mapId
    });
  }
}

/**
 * Pause an NPC for PLAYER_PAUSE_MS (30s). No-op if already held indefinitely.
 * Call when a player enters the NPC's location or the NPC enters a player's location.
 */
function pauseNpc(npcId) {
  if (_pausedUntil.get(npcId) === Infinity) return;
  _pausedUntil.set(npcId, Date.now() + PLAYER_PAUSE_MS);
}

/**
 * Hold an NPC indefinitely — call when a player opens a dialogue or interaction.
 * NPC won't move until releaseNpc() is called.
 */
function holdNpc(npcId) {
  _pausedUntil.set(npcId, Infinity);
}

/**
 * Release an NPC back to a 30-second grace period, then normal movement.
 * Call when a player closes the interaction dialog.
 */
function releaseNpc(npcId) {
  _pausedUntil.set(npcId, Date.now() + PLAYER_PAUSE_MS);
}

/**
 * Pause all wandering NPCs currently at the given location.
 * Call from websocket.js when a player moves into a location.
 */
function pauseNpcsAtLocation(locationId) {
  for (const [npcId, st] of _state) {
    if (st.curLocId === locationId) pauseNpc(npcId);
  }
}

function on(event, listener)  { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

// ── Internal ──────────────────────────────────────────────────────────────────

async function _loadNpcs() {
  const rows = await db.query(
    `SELECT n.id, n.wander_w, n.wander_h, n.move_delay_ms,
            n.current_location_id,
            hl.id AS home_loc_id, hl.x_coord AS home_x, hl.y_coord AS home_y, hl.map_id AS map_id,
            cl.x_coord AS cur_x, cl.y_coord AS cur_y
     FROM npcs n
     LEFT JOIN locations hl ON hl.id = n.location_id
     LEFT JOIN locations cl ON cl.id = n.current_location_id
     WHERE n.location_id IS NOT NULL
       AND (n.wander_w > 0 OR n.wander_h > 0)`
  );
  _state.clear();
  for (const row of rows) _initNpcState(row);
}

function _initNpcState(row) {
  const wandering = (row.wander_w > 0 || row.wander_h > 0) && row.home_x != null;
  if (!wandering) { _state.delete(row.id); return; }

  // Jitter the first move so not all NPCs step in sync
  const jitter = Math.floor(Math.random() * (row.move_delay_ms || 5000));
  _state.set(row.id, {
    homeX:      row.home_x,
    homeY:      row.home_y,
    homeLocId:  row.home_loc_id,
    mapId:      row.map_id,
    wanderW:    row.wander_w  || 0,
    wanderH:    row.wander_h  || 0,
    delayMs:    Math.max(500, row.move_delay_ms || 5000),
    // If current_location_id is null the NPC is at home
    curLocId:   row.current_location_id || row.home_loc_id,
    curX:       row.cur_x != null ? row.cur_x : row.home_x,
    curY:       row.cur_y != null ? row.cur_y : row.home_y,
    nextMoveAt: Date.now() + jitter
  });
}

async function _tick() {
  const now = Date.now();
  for (const [npcId, st] of _state) {
    if (now < st.nextMoveAt) continue;
    const pausedUntil = _pausedUntil.get(npcId);
    if (pausedUntil && now < pausedUntil) continue; // paused for player interaction

    // Pick a random direction, try up to 4 times to find a valid move
    const dirs = _shuffle([...DIRS]);
    for (const { dx, dy } of dirs) {
      const nx = st.curX + dx;
      const ny = st.curY + dy;

      // Check wander bounds (rectangle centered on home)
      const halfW = Math.floor(st.wanderW / 2);
      const halfH = Math.floor(st.wanderH / 2);
      if (nx < st.homeX - halfW || nx > st.homeX + halfW) continue;
      if (ny < st.homeY - halfH || ny > st.homeY + halfH) continue;

      // Check a location exists there
      const loc = await db.queryOne(
        'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
        [st.mapId, nx, ny]
      );
      if (!loc) continue;

      const fromLocId = st.curLocId;
      await db.query('UPDATE npcs SET current_location_id = ? WHERE id = ?', [loc.id, npcId]);
      st.curX     = nx;
      st.curY     = ny;
      st.curLocId = loc.id;

      emitter.emit(EVENTS.NPC_MOVED, {
        npcId,
        fromLocationId: fromLocId,
        toLocationId:   loc.id,
        mapId:          st.mapId
      });
      break;
    }

    // Schedule next move with ±20% random variance
    const variance = st.delayMs * 0.2;
    st.nextMoveAt = now + st.delayMs + Math.floor((Math.random() * 2 - 1) * variance);
  }
}

function _shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = {
  start, stop, reloadNpc, removeNpc,
  pauseNpc, holdNpc, releaseNpc, pauseNpcsAtLocation,
  on, off, EVENTS
};
