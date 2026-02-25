/**
 * Admin Map Service
 * Create, edit, and delete maps and their locations for admin use.
 *
 * Maps follow the maps table schema:
 *   id, name, description, width, height, is_instance
 *
 * Locations follow the locations table schema:
 *   id, map_id, x, y, title, description, is_safe_zone
 */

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

const mapCatalog = new Map();       // id -> map object
const locationCatalog = new Map();  // id -> location object
let nextMapId = 1;
let nextLocId = 1;

const emitter = new EventEmitter();

// ─── Map Validation ──────────────────────────────────────────────────────────

function validateMap(data) {
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    return MAP_ERRORS.MISSING_NAME;
  }
  const width = data.width !== undefined ? Number(data.width) : 100;
  const height = data.height !== undefined ? Number(data.height) : 100;
  if (!Number.isInteger(width) || width < 1 || width > 10000) {
    return MAP_ERRORS.INVALID_DIMENSIONS;
  }
  if (!Number.isInteger(height) || height < 1 || height > 10000) {
    return MAP_ERRORS.INVALID_DIMENSIONS;
  }
  return null;
}

// ─── Map CRUD ────────────────────────────────────────────────────────────────

/**
 * Create a new map.
 * @param {string|number} actorAdminId
 * @param {Object} data
 * @returns {{success: boolean, map?: Object, error?: string}}
 */
function createMap(actorAdminId, data) {
  const err = validateMap(data);
  if (err) return { success: false, error: err };

  for (const m of mapCatalog.values()) {
    if (m.name.toLowerCase() === data.name.trim().toLowerCase()) {
      return { success: false, error: MAP_ERRORS.DUPLICATE_NAME };
    }
  }

  const id = nextMapId++;
  const map = {
    id,
    name: data.name.trim(),
    description: data.description || '',
    width: Math.floor(Number(data.width !== undefined ? data.width : 100)),
    height: Math.floor(Number(data.height !== undefined ? data.height : 100)),
    is_instance: data.is_instance === true,
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  mapCatalog.set(id, map);
  emitter.emit(EVENTS.MAP_CREATED, { id, name: map.name, actorAdminId: String(actorAdminId) });
  return { success: true, map };
}

/**
 * Update an existing map.
 * @param {string|number} actorAdminId
 * @param {number} mapId
 * @param {Object} changes
 * @returns {{success: boolean, map?: Object, error?: string}}
 */
function updateMap(actorAdminId, mapId, changes) {
  const map = mapCatalog.get(mapId);
  if (!map) return { success: false, error: MAP_ERRORS.NOT_FOUND };

  const merged = { ...map, ...changes };
  const err = validateMap(merged);
  if (err) return { success: false, error: err };

  if (changes.name && changes.name.trim().toLowerCase() !== map.name.toLowerCase()) {
    for (const [id, existing] of mapCatalog) {
      if (id !== mapId && existing.name.toLowerCase() === changes.name.trim().toLowerCase()) {
        return { success: false, error: MAP_ERRORS.DUPLICATE_NAME };
      }
    }
  }

  const ALLOWED = ['name', 'description', 'width', 'height', 'is_instance'];
  for (const key of ALLOWED) {
    if (key in changes) {
      if (key === 'name') map[key] = changes[key].trim();
      else if (key === 'width' || key === 'height') map[key] = Math.floor(Number(changes[key]));
      else if (key === 'is_instance') map[key] = changes[key] === true;
      else map[key] = changes[key];
    }
  }
  map.updatedAt = new Date().toISOString();
  map.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.MAP_UPDATED, { id: mapId, actorAdminId: String(actorAdminId) });
  return { success: true, map };
}

/**
 * Delete a map and all its locations.
 * @param {string|number} actorAdminId
 * @param {number} mapId
 * @returns {{success: boolean, error?: string}}
 */
function deleteMap(actorAdminId, mapId) {
  if (!mapCatalog.has(mapId)) return { success: false, error: MAP_ERRORS.NOT_FOUND };

  for (const [locId, loc] of locationCatalog) {
    if (loc.map_id === mapId) locationCatalog.delete(locId);
  }

  mapCatalog.delete(mapId);
  emitter.emit(EVENTS.MAP_DELETED, { id: mapId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a map by ID, including all its locations.
 * @param {number} mapId
 * @returns {Object|null}
 */
function getMap(mapId) {
  const map = mapCatalog.get(mapId);
  if (!map) return null;
  const locations = getLocationsForMap(mapId);
  return { ...map, locations };
}

/**
 * List maps with optional search filter and pagination.
 * @param {Object} [opts]
 * @returns {Object[]}
 */
function listMaps({ search = '', limit = 50, offset = 0 } = {}) {
  let maps = Array.from(mapCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    maps = maps.filter(m =>
      m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)
    );
  }
  return maps.slice(offset, offset + limit);
}

/**
 * Count maps matching search.
 * @param {string} [search]
 * @returns {number}
 */
function countMaps(search = '') {
  return listMaps({ search, limit: Infinity }).length;
}

// ─── Location CRUD ────────────────────────────────────────────────────────────

function validateLocation(data) {
  if (data.x === undefined || data.y === undefined) return MAP_ERRORS.INVALID_COORDS;
  const x = Number(data.x);
  const y = Number(data.y);
  if (!Number.isInteger(x) || x < 0) return MAP_ERRORS.INVALID_COORDS;
  if (!Number.isInteger(y) || y < 0) return MAP_ERRORS.INVALID_COORDS;
  return null;
}

/**
 * Create a location within a map.
 * @param {string|number} actorAdminId
 * @param {number} mapId
 * @param {Object} data  { x, y, title?, description?, is_safe_zone? }
 * @returns {{success: boolean, location?: Object, error?: string}}
 */
function createLocation(actorAdminId, mapId, data) {
  if (!mapCatalog.has(mapId)) return { success: false, error: MAP_ERRORS.NOT_FOUND };

  const err = validateLocation(data);
  if (err) return { success: false, error: err };

  const x = Number(data.x);
  const y = Number(data.y);

  for (const loc of locationCatalog.values()) {
    if (loc.map_id === mapId && loc.x === x && loc.y === y) {
      return { success: false, error: MAP_ERRORS.DUPLICATE_LOCATION };
    }
  }

  const id = nextLocId++;
  const location = {
    id,
    map_id: mapId,
    x,
    y,
    title: data.title || `Location (${x},${y})`,
    description: data.description || '',
    is_safe_zone: data.is_safe_zone === true,
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  locationCatalog.set(id, location);
  emitter.emit(EVENTS.LOCATION_CREATED, { id, mapId, x, y });
  return { success: true, location };
}

/**
 * Update a location within a map.
 * @param {string|number} actorAdminId
 * @param {number} mapId
 * @param {number} locId
 * @param {Object} changes  { title?, description?, is_safe_zone? }
 * @returns {{success: boolean, location?: Object, error?: string}}
 */
function updateLocation(actorAdminId, mapId, locId, changes) {
  const loc = locationCatalog.get(locId);
  if (!loc || loc.map_id !== mapId) return { success: false, error: MAP_ERRORS.LOCATION_NOT_FOUND };

  const ALLOWED = ['title', 'description', 'is_safe_zone'];
  for (const key of ALLOWED) {
    if (key in changes) {
      if (key === 'is_safe_zone') loc[key] = changes[key] === true;
      else loc[key] = changes[key];
    }
  }
  loc.updatedAt = new Date().toISOString();
  loc.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.LOCATION_UPDATED, { id: locId, mapId });
  return { success: true, location: loc };
}

/**
 * Delete a location from a map.
 * @param {string|number} actorAdminId
 * @param {number} mapId
 * @param {number} locId
 * @returns {{success: boolean, error?: string}}
 */
function deleteLocation(actorAdminId, mapId, locId) {
  const loc = locationCatalog.get(locId);
  if (!loc || loc.map_id !== mapId) return { success: false, error: MAP_ERRORS.LOCATION_NOT_FOUND };

  locationCatalog.delete(locId);
  emitter.emit(EVENTS.LOCATION_DELETED, { id: locId, mapId });
  return { success: true };
}

/**
 * Get all locations for a map.
 * @param {number} mapId
 * @returns {Object[]}
 */
function getLocationsForMap(mapId) {
  return Array.from(locationCatalog.values()).filter(l => l.map_id === mapId);
}

/**
 * Get the location at specific coordinates on a map.
 * @param {number} mapId
 * @param {number} x
 * @param {number} y
 * @returns {Object|null}
 */
function getLocationAt(mapId, x, y) {
  for (const loc of locationCatalog.values()) {
    if (loc.map_id === mapId && loc.x === x && loc.y === y) return loc;
  }
  return null;
}

function reset() {
  mapCatalog.clear();
  locationCatalog.clear();
  nextMapId = 1;
  nextLocId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  MAP_ERRORS,
  EVENTS,
  createMap,
  updateMap,
  deleteMap,
  getMap,
  listMaps,
  countMaps,
  createLocation,
  updateLocation,
  deleteLocation,
  getLocationsForMap,
  getLocationAt,
  reset,
  on,
  off
};
