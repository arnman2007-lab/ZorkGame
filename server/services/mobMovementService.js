/**
 * Mob Movement Service
 * Ticks every 500ms and moves wandering mobs within their assigned wander area.
 * Emits MOB_MOVED events consumed by websocket.js to notify affected players.
 *
 * Movement rules:
 *  - Mob picks a random n/s/e/w direction each tick (when its delay has elapsed)
 *  - New position must be within wander_w x wander_h bounds centered on home coords
 *  - New position must have an existing location row in the DB (can't move into void)
 *  - Diagonal moves are not allowed
 */

const db          = require('../database');
const EventEmitter = require('events');
const mobCombat   = require('./mobCombatService');

const emitter = new EventEmitter();
const EVENTS = { MOB_MOVED: 'MOB_MOVED' };

const DIRS = [
  { dir: 'n', dx:  0, dy:  1 },
  { dir: 's', dx:  0, dy: -1 },
  { dir: 'e', dx:  1, dy:  0 },
  { dir: 'w', dx: -1, dy:  0 },
];

// In-memory state per mob: { nextMoveAt, homeX, homeY, mapId, currentLocId }
const _state = new Map();
// pausedUntil: mobId → timestamp (or Infinity = held by player interaction)
const _pausedUntil = new Map();
const PLAYER_PAUSE_MS = 30_000;
let _ticker = null;
let _loaded = false;

// ── Public API ────────────────────────────────────────────────────────────────

/** Start the movement ticker. Call once from websocket init. */
async function start() {
  if (_ticker) return;
  await _loadMobs();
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

/** Reload a single mob's state (call after admin saves changes to a mob or after respawn). */
async function reloadMob(mobId) {
  const oldState = _state.get(mobId);
  const oldLocId = oldState ? oldState.curLocId : null;
  const oldMapId = oldState ? oldState.mapId : null;

  const row = await db.queryOne(
    `SELECT m.id, m.wander_w, m.wander_h, m.move_delay_ms,
            m.current_location_id,
            hl.x_coord AS home_x, hl.y_coord AS home_y, hl.map_id AS map_id,
            cl.x_coord AS cur_x,  cl.y_coord AS cur_y
     FROM mobs m
     LEFT JOIN locations hl ON hl.id = m.home_location_id
     LEFT JOIN locations cl ON cl.id = m.current_location_id
     WHERE m.id = ?`,
    [mobId]
  );
  if (!row) { _state.delete(mobId); return; }
  _initMobState(row);

  // Emit MOB_MOVED so websocket.js notifies players and updates their minimaps
  const newState = _state.get(mobId);
  const newLocId = newState ? newState.curLocId : null;
  const mapId    = (newState && newState.mapId) || oldMapId;
  if (mapId && oldLocId !== newLocId) {
    emitter.emit(EVENTS.MOB_MOVED, {
      mobId,
      fromLocationId: oldLocId,
      toLocationId:   newLocId,
      mapId
    });
  }
}

/**
 * Pause a mob for PLAYER_PAUSE_MS (30s). No-op if already held indefinitely.
 * Call when a player enters the mob's location or the mob enters a player's location.
 */
function pauseMob(mobId) {
  if (_pausedUntil.get(mobId) === Infinity) return;
  _pausedUntil.set(mobId, Date.now() + PLAYER_PAUSE_MS);
}

/**
 * Hold a mob indefinitely — call when a player opens an interaction with the mob
 * (e.g. inspect panel, dialogue). Mob won't move until releaseMob() is called.
 */
function holdMob(mobId) {
  _pausedUntil.set(mobId, Infinity);
}

/**
 * Release a mob back to a 30-second grace period, then normal movement.
 * Call when a player closes the interaction dialog.
 */
function releaseMob(mobId) {
  _pausedUntil.set(mobId, Date.now() + PLAYER_PAUSE_MS);
}

/**
 * Pause all wandering mobs currently at the given location.
 * Call from websocket.js when a player moves into a location.
 */
function pauseMobsAtLocation(locationId) {
  for (const [mobId, st] of _state) {
    if (st.curLocId === locationId) pauseMob(mobId);
  }
}

/** Notify the service that a mob was deleted or killed. Emits MOB_MOVED so minimaps update. */
function removeMob(mobId) {
  const st = _state.get(mobId);
  _state.delete(mobId);
  _pausedUntil.delete(mobId);
  // Broadcast disappearance to nearby players
  if (st && st.mapId && st.curLocId) {
    emitter.emit(EVENTS.MOB_MOVED, {
      mobId,
      fromLocationId: st.curLocId,
      toLocationId:   null,
      mapId:          st.mapId
    });
  }
}

function on(event, listener)  { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

// ── Internal ──────────────────────────────────────────────────────────────────

async function _loadMobs() {
  const rows = await db.query(
    `SELECT m.id, m.wander_w, m.wander_h, m.move_delay_ms,
            m.current_location_id,
            hl.x_coord AS home_x, hl.y_coord AS home_y, hl.map_id AS map_id,
            cl.x_coord AS cur_x,  cl.y_coord AS cur_y
     FROM mobs m
     LEFT JOIN locations hl ON hl.id = m.home_location_id
     LEFT JOIN locations cl ON cl.id = m.current_location_id
     WHERE m.home_location_id IS NOT NULL`
  );
  _state.clear();
  for (const row of rows) _initMobState(row);
}

function _initMobState(row) {
  const wandering = (row.wander_w > 0 || row.wander_h > 0) && row.home_x != null;
  if (!wandering) { _state.delete(row.id); return; }

  // Jitter the first move so not all mobs move at once
  const jitter = Math.floor(Math.random() * (row.move_delay_ms || 2500));
  _state.set(row.id, {
    homeX:      row.home_x,
    homeY:      row.home_y,
    mapId:      row.map_id,
    wanderW:    row.wander_w  || 0,
    wanderH:    row.wander_h  || 0,
    delayMs:    Math.max(500, row.move_delay_ms || 2500),
    curLocId:   row.current_location_id,
    curX:       row.cur_x != null ? row.cur_x : row.home_x,
    curY:       row.cur_y != null ? row.cur_y : row.home_y,
    nextMoveAt: Date.now() + jitter
  });
}

async function _tick() {
  const now = Date.now();
  for (const [mobId, st] of _state) {
    if (now < st.nextMoveAt) continue;
    if (mobCombat.isMobInCombat(mobId)) continue; // freeze while in combat
    const pausedUntil = _pausedUntil.get(mobId);
    if (pausedUntil && now < pausedUntil) continue; // paused for player interaction

    // Pick a random direction, try up to 4 times to find a valid move
    const dirs = _shuffle([...DIRS]);
    let moved = false;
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

      // Move
      const fromLocId = st.curLocId;
      await db.query('UPDATE mobs SET current_location_id = ? WHERE id = ?', [loc.id, mobId]);
      st.curX     = nx;
      st.curY     = ny;
      st.curLocId = loc.id;
      moved = true;

      emitter.emit(EVENTS.MOB_MOVED, {
        mobId,
        fromLocationId: fromLocId,
        toLocationId:   loc.id,
        mapId:          st.mapId
      });
      break;
    }

    // Schedule next move (2–3s range with ±20% random variance)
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

module.exports = { start, stop, reloadMob, removeMob, pauseMob, holdMob, releaseMob, pauseMobsAtLocation, on, off, EVENTS };
