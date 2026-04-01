/**
 * Admin Map Service
 * Reads/writes maps and locations directly from the database.
 */

const db = require('../database');
const EventEmitter = require('events');
const pathfinding = require('./pathfindingService');

const MAP_ERRORS = {
  NOT_FOUND: 'map_not_found',
  MISSING_NAME: 'name_required',
  INVALID_DIMENSIONS: 'invalid_dimensions',
  DUPLICATE_NAME: 'duplicate_map_name',
  LOCATION_NOT_FOUND: 'location_not_found',
  DUPLICATE_LOCATION: 'duplicate_location',
  INVALID_COORDS: 'invalid_coordinates'
};

const EVENTS = {
  MAP_CREATED: 'MAP_CREATED',
  MAP_UPDATED: 'MAP_UPDATED',
  MAP_DELETED: 'MAP_DELETED',
  LOCATION_CREATED: 'LOCATION_CREATED',
  LOCATION_UPDATED: 'LOCATION_UPDATED',
  LOCATION_DELETED: 'LOCATION_DELETED'
};

const emitter = new EventEmitter();

// ─── Map CRUD ────────────────────────────────────────────────────────────────

function createMap(actorAdminId, data) {
  if (!data.name || !String(data.name).trim()) return { success: false, error: MAP_ERRORS.MISSING_NAME };
  const width  = data.width  !== undefined ? Math.floor(Number(data.width))  : 100;
  const height = data.height !== undefined ? Math.floor(Number(data.height)) : 100;
  if (!Number.isInteger(width)  || width  < 1 || width  > 10000) return { success: false, error: MAP_ERRORS.INVALID_DIMENSIONS };
  if (!Number.isInteger(height) || height < 1 || height > 10000) return { success: false, error: MAP_ERRORS.INVALID_DIMENSIONS };

  return db.query(
    'INSERT INTO maps (name, description, width, height, is_instance) VALUES (?, ?, ?, ?, ?)',
    [data.name.trim(), data.description || '', width, height, data.is_instance === true ? 1 : 0]
  ).then(result => {
    const map = { id: result.insertId, name: data.name.trim(), description: data.description || '', width, height, is_instance: data.is_instance === true };
    emitter.emit(EVENTS.MAP_CREATED, { id: result.insertId, actorAdminId: String(actorAdminId) });
    return { success: true, map };
  }).catch(err => {
    if (err.code === 'ER_DUP_ENTRY') return { success: false, error: MAP_ERRORS.DUPLICATE_NAME };
    return { success: false, error: err.message };
  });
}

function updateMap(actorAdminId, mapId, changes) {
  const allowed = ['name', 'description', 'width', 'height', 'is_instance'];
  const sets = [];
  const vals = [];
  for (const key of allowed) {
    if (!(key in changes)) continue;
    if (key === 'name') { sets.push('name = ?'); vals.push(String(changes.name).trim()); }
    else if (key === 'width' || key === 'height') { sets.push(`${key} = ?`); vals.push(Math.floor(Number(changes[key]))); }
    else if (key === 'is_instance') { sets.push('is_instance = ?'); vals.push(changes.is_instance === true ? 1 : 0); }
    else { sets.push(`${key} = ?`); vals.push(changes[key]); }
  }
  if (!sets.length) return Promise.resolve({ success: false, error: 'no changes' });
  vals.push(mapId);
  return db.query(`UPDATE maps SET ${sets.join(', ')} WHERE id = ?`, vals)
    .then(r => {
      if (r.affectedRows === 0) return { success: false, error: MAP_ERRORS.NOT_FOUND };
      emitter.emit(EVENTS.MAP_UPDATED, { id: mapId, actorAdminId: String(actorAdminId) });
      return { success: true };
    }).catch(err => ({ success: false, error: err.message }));
}

function deleteMap(actorAdminId, mapId) {
  return db.query('DELETE FROM maps WHERE id = ?', [mapId])
    .then(r => {
      if (r.affectedRows === 0) return { success: false, error: MAP_ERRORS.NOT_FOUND };
      emitter.emit(EVENTS.MAP_DELETED, { id: mapId, actorAdminId: String(actorAdminId) });
      return { success: true };
    }).catch(err => ({ success: false, error: err.message }));
}

function getMap(mapId) {
  return Promise.all([
    db.query('SELECT * FROM maps WHERE id = ?', [mapId]),
    db.query('SELECT COUNT(*) as cnt FROM locations WHERE map_id = ?', [mapId])
  ]).then(([rows, cnt]) => {
    if (!rows.length) return null;
    const m = rows[0];
    return {
      id: m.id, name: m.name, description: m.description,
      width: m.width, height: m.height, is_instance: !!m.is_instance,
      locationCount: cnt[0].cnt,
      locations: []  // don't load all 1M locations — use pagination in grid view
    };
  });
}

function listMaps({ search = '', limit = 50, offset = 0 } = {}) {
  // LIMIT/OFFSET are interpolated directly (not params) — mysql2 execute() rejects
  // parameterized LIMIT/OFFSET in GROUP BY queries. Values are always validated integers.
  const lim = Math.max(1, Math.floor(Number(limit)));
  const off = Math.max(0, Math.floor(Number(offset)));
  const base = `SELECT m.*, COUNT(l.id) AS location_count FROM maps m LEFT JOIN locations l ON l.map_id = m.id`;
  const sql = search
    ? `${base} WHERE m.name LIKE ? OR m.description LIKE ? GROUP BY m.id ORDER BY m.id LIMIT ${lim} OFFSET ${off}`
    : `${base} GROUP BY m.id ORDER BY m.id LIMIT ${lim} OFFSET ${off}`;
  const params = search ? [`%${search}%`, `%${search}%`] : [];
  return db.query(sql, params).then(rows =>
    rows.map(m => ({ id: m.id, name: m.name, description: m.description, width: m.width, height: m.height, is_instance: !!m.is_instance, location_count: m.location_count }))
  );
}

function countMaps(search = '') {
  const sql = search
    ? 'SELECT COUNT(*) as cnt FROM maps WHERE name LIKE ? OR description LIKE ?'
    : 'SELECT COUNT(*) as cnt FROM maps';
  const params = search ? [`%${search}%`, `%${search}%`] : [];
  return db.query(sql, params).then(r => r[0].cnt);
}

// ─── Location CRUD ────────────────────────────────────────────────────────────

function createLocation(actorAdminId, mapId, data) {
  if (data.x === undefined || data.y === undefined) return Promise.resolve({ success: false, error: MAP_ERRORS.INVALID_COORDS });
  const x = Number(data.x), y = Number(data.y);
  if (!Number.isInteger(x) || x < 0) return Promise.resolve({ success: false, error: MAP_ERRORS.INVALID_COORDS });
  if (!Number.isInteger(y) || y < 0) return Promise.resolve({ success: false, error: MAP_ERRORS.INVALID_COORDS });

  return db.query(
    'INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone, color, label) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [mapId, x, y, data.title || `Location (${x},${y})`, data.description || '', data.is_safe_zone === true ? 1 : 0, data.color || null, data.label || null]
  ).then(result => {
    const location = { id: result.insertId, map_id: mapId, x, y, title: data.title || `Location (${x},${y})`, description: data.description || '', is_safe_zone: data.is_safe_zone === true, color: data.color || null, label: data.label || null };
    emitter.emit(EVENTS.LOCATION_CREATED, { id: result.insertId, mapId, x, y });
    return { success: true, location };
  }).catch(err => {
    if (err.code === 'ER_DUP_ENTRY') return { success: false, error: MAP_ERRORS.DUPLICATE_LOCATION };
    return { success: false, error: err.message };
  });
}

function updateLocation(actorAdminId, mapId, locId, changes) {
  const allowed = ['title', 'description', 'is_safe_zone', 'color', 'label', 'icon', 'is_impassable', 'sprite_id'];
  const sets = [], vals = [];
  for (const key of allowed) {
    if (!(key in changes)) continue;
    if (key === 'is_safe_zone') { sets.push('is_safe_zone = ?'); vals.push(changes.is_safe_zone === true ? 1 : 0); }
    else if (key === 'is_impassable') { sets.push('is_impassable = ?'); vals.push(changes.is_impassable === true ? 1 : 0); }
    else if (key === 'color') { sets.push('color = ?'); vals.push(changes.color || null); }
    else if (key === 'label') { sets.push('label = ?'); vals.push(changes.label || null); }
    else if (key === 'icon') { sets.push('icon = ?'); vals.push(changes.icon || null); }
    else if (key === 'sprite_id') { sets.push('sprite_id = ?'); vals.push(changes.sprite_id ? Number(changes.sprite_id) : null); }
    else { sets.push(`${key} = ?`); vals.push(changes[key]); }
  }
  if (!sets.length) return Promise.resolve({ success: false, error: 'no changes' });
  vals.push(locId, mapId);
  return db.query(`UPDATE locations SET ${sets.join(', ')} WHERE id = ? AND map_id = ?`, vals)
    .then(r => {
      if (r.affectedRows === 0) return { success: false, error: MAP_ERRORS.LOCATION_NOT_FOUND };
      emitter.emit(EVENTS.LOCATION_UPDATED, { id: locId, mapId });
      return { success: true };
    }).catch(err => ({ success: false, error: err.message }));
}

function deleteLocation(actorAdminId, mapId, locId) {
  return db.query('DELETE FROM locations WHERE id = ? AND map_id = ?', [locId, mapId])
    .then(r => {
      if (r.affectedRows === 0) return { success: false, error: MAP_ERRORS.LOCATION_NOT_FOUND };
      emitter.emit(EVENTS.LOCATION_DELETED, { id: locId, mapId });
      return { success: true };
    }).catch(err => ({ success: false, error: err.message }));
}

function _mapLoc(l) {
  return {
    id: l.id, map_id: l.map_id, x: l.x_coord, y: l.y_coord,
    title: l.title, description: l.description, is_safe_zone: !!l.is_safe_zone,
    color: l.color || null, label: l.label || null,
    icon: l.icon || null, is_impassable: !!l.is_impassable,
    sprite_id: l.sprite_id || null,
    sprite_url: l.sprite_filename ? `/img/tiles/${l.sprite_filename}` : null
  };
}

function getLocationsForMap(mapId) {
  return db.query(
    `SELECT l.*, ts.filename AS sprite_filename
     FROM locations l
     LEFT JOIN tile_sprites ts ON ts.id = l.sprite_id
     WHERE l.map_id = ? LIMIT 2000`,
    [mapId]
  ).then(rows => rows.map(_mapLoc));
}

function getLocationsInViewport(mapId, xMin, yMin, xMax, yMax) {
  return db.query(
    `SELECT l.*, ts.filename AS sprite_filename,
            GROUP_CONCAT(CASE WHEN (le.is_door=0 OR le.is_door IS NULL) THEN le.direction END) AS exit_dirs,
            GROUP_CONCAT(CASE WHEN le.is_door=1 THEN le.direction END) AS door_dirs
     FROM locations l
     LEFT JOIN tile_sprites ts ON ts.id = l.sprite_id
     LEFT JOIN location_exits le ON le.location_id = l.id
     WHERE l.map_id = ? AND l.x_coord >= ? AND l.x_coord <= ? AND l.y_coord >= ? AND l.y_coord <= ?
     GROUP BY l.id`,
    [mapId, xMin, xMax, yMin, yMax]
  ).then(rows => rows.map(l => ({
    ..._mapLoc(l),
    exits: l.exit_dirs ? l.exit_dirs.split(',') : [],
    doors: l.door_dirs ? l.door_dirs.split(',') : []
  })));
}

const OPPOSITE_DIR = { n: 's', s: 'n', e: 'w', w: 'e' };
const DIR_DELTA    = { n: [0,1], s: [0,-1], e: [1,0], w: [-1,0] };

/**
 * Set exits for a location.
 * exits: array of exit descriptors:
 *   { dir: 'n' }                                             — normal exit, auto-connect to adjacent tile
 *   { dir: 's', isDoor: true, doorName: '...', targetLocId } — door exit, explicit target, no auto-connect
 */
async function setLocationExits(mapId, locId, x, y, exits) {
  const current = await db.query(
    'SELECT direction, target_location_id, is_door FROM location_exits WHERE location_id = ?', [locId]
  );
  const currentDirs = new Set(current.map(e => e.direction));
  const newDirs = new Set(exits.map(e => e.dir));

  // Remove exits no longer wanted
  for (const e of current) {
    if (!newDirs.has(e.direction)) {
      await db.query('DELETE FROM location_exits WHERE location_id = ? AND direction = ?', [locId, e.direction]);
      // Only remove reverse for normal (non-door) exits — doors are one-directional
      if (!e.is_door) {
        await db.query('DELETE FROM location_exits WHERE location_id = ? AND direction = ?', [e.target_location_id, OPPOSITE_DIR[e.direction]]);
      }
    }
  }

  // Add new exits
  for (const exit of exits) {
    const { dir, isDoor = false, doorName = null, targetLocId = null } = exit;

    if (isDoor) {
      // Door exit: use explicit target, no auto-connect reverse
      if (!targetLocId) continue;
      if (currentDirs.has(dir)) {
        // Update existing door exit
        await db.query(
          'UPDATE location_exits SET is_door=1, door_name=?, target_location_id=? WHERE location_id=? AND direction=?',
          [doorName, targetLocId, locId, dir]
        );
      } else {
        await db.query(
          'INSERT IGNORE INTO location_exits (location_id, direction, target_location_id, is_door, door_name) VALUES (?,?,?,1,?)',
          [locId, dir, targetLocId, doorName]
        );
      }
    } else {
      // Normal exit: auto-connect to adjacent tile on same map
      if (currentDirs.has(dir)) continue;
      const [dx, dy] = DIR_DELTA[dir];
      const neighbor = await db.queryOne(
        'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
        [mapId, x + dx, y + dy]
      );
      if (neighbor) {
        await db.query('INSERT IGNORE INTO location_exits (location_id, direction, target_location_id) VALUES (?,?,?)', [locId, dir, neighbor.id]);
        await db.query('INSERT IGNORE INTO location_exits (location_id, direction, target_location_id) VALUES (?,?,?)', [neighbor.id, OPPOSITE_DIR[dir], locId]);
      }
    }
  }
  pathfinding.invalidateGraphCache();
  return { success: true };
}

function getLocationExits(locId) {
  return db.query(
    `SELECT le.id, le.direction, le.is_door, le.door_name, le.target_location_id,
            l.map_id AS target_map_id, l.x_coord AS target_x, l.y_coord AS target_y
     FROM location_exits le
     JOIN locations l ON l.id = le.target_location_id
     WHERE le.location_id = ?`,
    [locId]
  ).then(rows => rows.map(r => ({
    id: r.id, direction: r.direction,
    isDoor: !!r.is_door, doorName: r.door_name || null,
    targetLocId: r.target_location_id,
    targetMapId: r.target_map_id, targetX: r.target_x, targetY: r.target_y
  })));
}

function getLocationAt(mapId, x, y) {
  return db.query('SELECT * FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ? LIMIT 1', [mapId, x, y])
    .then(rows => {
      if (!rows.length) return null;
      const l = rows[0];
      return _mapLoc(l);
    });
}

/**
 * Auto-connect all adjacent locations on a map with bidirectional exits.
 * Only adds missing exits — does not remove existing ones (walls/doors stay intact).
 * Returns counts of exits created and locations processed.
 */
async function autoConnectExits(mapId) {
  const locations = await db.query('SELECT id, x_coord, y_coord FROM locations WHERE map_id = ?', [mapId]);
  if (!locations.length) return { created: 0, processed: 0 };

  // Build a fast coordinate lookup: "x,y" → id
  const coordMap = {};
  for (const loc of locations) {
    coordMap[`${loc.x_coord},${loc.y_coord}`] = loc.id;
  }

  // Load all existing exits so we don't duplicate
  const existing = await db.query(
    'SELECT location_id, direction FROM location_exits WHERE location_id IN (?)',
    [locations.map(l => l.id)]
  );
  const existingSet = new Set(existing.map(e => `${e.location_id}:${e.direction}`));

  let created = 0;
  const inserts = [];

  for (const loc of locations) {
    for (const [dir, [dx, dy]] of Object.entries(DIR_DELTA)) {
      const neighborKey = `${loc.x_coord + dx},${loc.y_coord + dy}`;
      const neighborId = coordMap[neighborKey];
      if (!neighborId) continue;
      if (existingSet.has(`${loc.id}:${dir}`)) continue;
      inserts.push([loc.id, dir, neighborId]);
      inserts.push([neighborId, OPPOSITE_DIR[dir], loc.id]);
      existingSet.add(`${loc.id}:${dir}`);
      existingSet.add(`${neighborId}:${OPPOSITE_DIR[dir]}`);
      created++;
    }
  }

  // Batch insert all new exits
  if (inserts.length) {
    for (const row of inserts) {
      await db.query('INSERT IGNORE INTO location_exits (location_id, direction, target_location_id) VALUES (?,?,?)', row);
    }
    pathfinding.invalidateGraphCache();
  }

  return { created, processed: locations.length };
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  MAP_ERRORS, EVENTS,
  createMap, updateMap, deleteMap, getMap, listMaps, countMaps,
  createLocation, updateLocation, deleteLocation, getLocationsForMap, getLocationsInViewport, getLocationAt, setLocationExits, getLocationExits, autoConnectExits,
  on, off
};
