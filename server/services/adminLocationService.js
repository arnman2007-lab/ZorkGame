/**
 * Admin Location Service
 * Create, edit, and delete location templates for admin use.
 *
 * Locations follow the locations table schema:
 *   id, map_id, x_coord, y_coord, title, description, is_safe_zone, exits
 *
 * exits is an array of { direction, target_location_id, requires_key }
 */

const EventEmitter = require('events');

const LOCATION_ERRORS = {
  NOT_FOUND: 'location_not_found',
  MISSING_TITLE: 'title_required',
  INVALID_MAP_ID: 'invalid_map_id',
  INVALID_COORDS: 'invalid_coords',
  INVALID_EXITS: 'invalid_exits',
  INVALID_DIRECTION: 'invalid_direction',
  DUPLICATE_DIRECTION: 'duplicate_direction'
};

const EVENTS = {
  LOCATION_CREATED: 'LOCATION_CREATED',
  LOCATION_UPDATED: 'LOCATION_UPDATED',
  LOCATION_DELETED: 'LOCATION_DELETED'
};

const VALID_DIRECTIONS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'up', 'down'];

// Map: locationId → location object
const locationCatalog = new Map();
let nextId = 1;

const emitter = new EventEmitter();

/**
 * Validate exit objects.
 * @param {any} exits
 * @returns {string|null} Error code or null if valid
 */
function validateExits(exits) {
  if (!Array.isArray(exits)) return LOCATION_ERRORS.INVALID_EXITS;
  const seen = new Set();
  for (const exit of exits) {
    if (!exit || typeof exit !== 'object') return LOCATION_ERRORS.INVALID_EXITS;
    if (typeof exit.direction !== 'string' || !VALID_DIRECTIONS.includes(exit.direction)) {
      return LOCATION_ERRORS.INVALID_DIRECTION;
    }
    if (seen.has(exit.direction)) return LOCATION_ERRORS.DUPLICATE_DIRECTION;
    seen.add(exit.direction);
    if (exit.target_location_id !== undefined && exit.target_location_id !== null) {
      if (typeof exit.target_location_id !== 'number' || !Number.isInteger(exit.target_location_id) || exit.target_location_id < 1) {
        return LOCATION_ERRORS.INVALID_EXITS;
      }
    }
  }
  return null;
}

/**
 * Validate location fields.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
function validateLocation(data) {
  if (!data.title || typeof data.title !== 'string' || !data.title.trim()) {
    return LOCATION_ERRORS.MISSING_TITLE;
  }
  if (data.map_id !== undefined && data.map_id !== null) {
    if (typeof data.map_id !== 'number' || !Number.isInteger(data.map_id) || data.map_id < 1) {
      return LOCATION_ERRORS.INVALID_MAP_ID;
    }
  }
  if (data.x_coord !== undefined && data.x_coord !== null) {
    if (typeof data.x_coord !== 'number' || !Number.isInteger(data.x_coord)) {
      return LOCATION_ERRORS.INVALID_COORDS;
    }
  }
  if (data.y_coord !== undefined && data.y_coord !== null) {
    if (typeof data.y_coord !== 'number' || !Number.isInteger(data.y_coord)) {
      return LOCATION_ERRORS.INVALID_COORDS;
    }
  }
  if (data.exits !== undefined) {
    const exitErr = validateExits(data.exits);
    if (exitErr) return exitErr;
  }
  return null;
}

/**
 * Create a new location.
 * @param {string|number} actorAdminId
 * @param {Object} data - Location fields
 * @returns {{success: boolean, location?: Object, error?: string}}
 */
function createLocation(actorAdminId, data) {
  const err = validateLocation(data);
  if (err) return { success: false, error: err };

  const id = nextId++;
  const location = {
    id,
    title: data.title.trim(),
    description: data.description || '',
    is_safe_zone: data.is_safe_zone === true,
    map_id: data.map_id !== undefined && data.map_id !== null ? data.map_id : null,
    x_coord: data.x_coord !== undefined && data.x_coord !== null ? data.x_coord : null,
    y_coord: data.y_coord !== undefined && data.y_coord !== null ? data.y_coord : null,
    exits: data.exits ? data.exits.map(e => ({
      direction: e.direction,
      target_location_id: e.target_location_id !== undefined ? e.target_location_id : null,
      requires_key: e.requires_key === true
    })) : [],
    createdBy: String(actorAdminId),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  locationCatalog.set(id, location);
  emitter.emit(EVENTS.LOCATION_CREATED, { id, title: location.title, actorAdminId: String(actorAdminId) });
  return { success: true, location };
}

/**
 * Update a location.
 * @param {string|number} actorAdminId
 * @param {number} locationId
 * @param {Object} changes
 * @returns {{success: boolean, location?: Object, error?: string}}
 */
function updateLocation(actorAdminId, locationId, changes) {
  const location = locationCatalog.get(locationId);
  if (!location) return { success: false, error: LOCATION_ERRORS.NOT_FOUND };

  const merged = { ...location, ...changes };
  const err = validateLocation(merged);
  if (err) return { success: false, error: err };

  const ALLOWED = ['title', 'description', 'is_safe_zone', 'map_id', 'x_coord', 'y_coord', 'exits'];
  for (const key of ALLOWED) {
    if (key in changes) {
      if (key === 'title') {
        location[key] = changes[key].trim();
      } else if (key === 'exits') {
        location[key] = changes[key].map(e => ({
          direction: e.direction,
          target_location_id: e.target_location_id !== undefined ? e.target_location_id : null,
          requires_key: e.requires_key === true
        }));
      } else {
        location[key] = changes[key];
      }
    }
  }
  location.updatedAt = new Date().toISOString();
  location.lastEditedBy = String(actorAdminId);

  emitter.emit(EVENTS.LOCATION_UPDATED, { id: locationId, actorAdminId: String(actorAdminId) });
  return { success: true, location };
}

/**
 * Delete a location.
 * @param {string|number} actorAdminId
 * @param {number} locationId
 * @returns {{success: boolean, error?: string}}
 */
function deleteLocation(actorAdminId, locationId) {
  if (!locationCatalog.has(locationId)) return { success: false, error: LOCATION_ERRORS.NOT_FOUND };
  locationCatalog.delete(locationId);
  emitter.emit(EVENTS.LOCATION_DELETED, { id: locationId, actorAdminId: String(actorAdminId) });
  return { success: true };
}

/**
 * Get a location by ID.
 * @param {number} locationId
 * @returns {Object|null}
 */
function getLocation(locationId) {
  return locationCatalog.get(locationId) || null;
}

/**
 * List locations with optional filtering.
 * @param {Object} [opts]
 * @param {string} [opts.search]
 * @param {number} [opts.map_id]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @returns {Object[]}
 */
function listLocations({ search = '', map_id = null, limit = 50, offset = 0 } = {}) {
  let locations = Array.from(locationCatalog.values());
  if (search) {
    const q = search.toLowerCase();
    locations = locations.filter(l => l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q));
  }
  if (map_id !== null && map_id !== undefined) {
    locations = locations.filter(l => l.map_id === map_id);
  }
  return locations.slice(offset, offset + limit);
}

/**
 * Count locations matching filter.
 * @param {string} [search]
 * @param {number|null} [map_id]
 * @returns {number}
 */
function countLocations(search = '', map_id = null) {
  return listLocations({ search, map_id, limit: Infinity }).length;
}

function reset() {
  locationCatalog.clear();
  nextId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  LOCATION_ERRORS,
  EVENTS,
  VALID_DIRECTIONS,
  createLocation,
  updateLocation,
  deleteLocation,
  getLocation,
  listLocations,
  countLocations,
  reset,
  on,
  off
};
