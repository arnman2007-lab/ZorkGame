/**
 * Admin Map Service
 * Reads/writes maps and locations directly from the database.
 */

const db = require('../database');
const EventEmitter = require('events');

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
    'INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone) VALUES (?, ?, ?, ?, ?, ?)',
    [mapId, x, y, data.title || `Location (${x},${y})`, data.description || '', data.is_safe_zone === true ? 1 : 0]
  ).then(result => {
    const location = { id: result.insertId, map_id: mapId, x, y, title: data.title || `Location (${x},${y})`, description: data.description || '', is_safe_zone: data.is_safe_zone === true };
    emitter.emit(EVENTS.LOCATION_CREATED, { id: result.insertId, mapId, x, y });
    return { success: true, location };
  }).catch(err => {
    if (err.code === 'ER_DUP_ENTRY') return { success: false, error: MAP_ERRORS.DUPLICATE_LOCATION };
    return { success: false, error: err.message };
  });
}

function updateLocation(actorAdminId, mapId, locId, changes) {
  const allowed = ['title', 'description', 'is_safe_zone'];
  const sets = [], vals = [];
  for (const key of allowed) {
    if (!(key in changes)) continue;
    if (key === 'is_safe_zone') { sets.push('is_safe_zone = ?'); vals.push(changes.is_safe_zone === true ? 1 : 0); }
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

function getLocationsForMap(mapId) {
  return db.query('SELECT * FROM locations WHERE map_id = ? LIMIT 2000', [mapId])
    .then(rows => rows.map(l => ({ id: l.id, map_id: l.map_id, x: l.x_coord, y: l.y_coord, title: l.title, description: l.description, is_safe_zone: !!l.is_safe_zone })));
}

function getLocationsInViewport(mapId, xMin, yMin, xMax, yMax) {
  return db.query(
    `SELECT l.*, GROUP_CONCAT(le.direction) AS exit_dirs
     FROM locations l
     LEFT JOIN location_exits le ON le.location_id = l.id
     WHERE l.map_id = ? AND l.x_coord >= ? AND l.x_coord <= ? AND l.y_coord >= ? AND l.y_coord <= ?
     GROUP BY l.id`,
    [mapId, xMin, xMax, yMin, yMax]
  ).then(rows => rows.map(l => ({
    id: l.id, map_id: l.map_id, x: l.x_coord, y: l.y_coord,
    title: l.title, description: l.description, is_safe_zone: !!l.is_safe_zone,
    exits: l.exit_dirs ? l.exit_dirs.split(',') : []
  })));
}

const OPPOSITE_DIR = { n: 's', s: 'n', e: 'w', w: 'e' };
const DIR_DELTA    = { n: [0,1], s: [0,-1], e: [1,0], w: [-1,0] };

async function setLocationExits(mapId, locId, x, y, directions) {
  const current = await db.query(
    'SELECT direction, target_location_id FROM location_exits WHERE location_id = ?', [locId]
  );
  const currentDirs = new Set(current.map(e => e.direction));
  const newDirs = new Set(directions);

  // Remove exits no longer wanted
  for (const e of current) {
    if (!newDirs.has(e.direction)) {
      await db.query('DELETE FROM location_exits WHERE location_id = ? AND direction = ?', [locId, e.direction]);
      await db.query('DELETE FROM location_exits WHERE location_id = ? AND direction = ?', [e.target_location_id, OPPOSITE_DIR[e.direction]]);
    }
  }

  // Add new exits
  for (const dir of directions) {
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
  return { success: true };
}

function getLocationAt(mapId, x, y) {
  return db.query('SELECT * FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ? LIMIT 1', [mapId, x, y])
    .then(rows => {
      if (!rows.length) return null;
      const l = rows[0];
      return { id: l.id, map_id: l.map_id, x: l.x_coord, y: l.y_coord, title: l.title, description: l.description, is_safe_zone: !!l.is_safe_zone };
    });
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  MAP_ERRORS, EVENTS,
  createMap, updateMap, deleteMap, getMap, listMaps, countMaps,
  createLocation, updateLocation, deleteLocation, getLocationsForMap, getLocationsInViewport, getLocationAt, setLocationExits,
  on, off
};
