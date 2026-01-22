/**
 * Location Service
 * Handles location lookup by map_id and coordinates
 */

const db = require('../database');

/**
 * Get a location by map_id and coordinates
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<Object|null>} Location object or null if not found
 */
async function getLocationByCoords(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return null;
  }

  const location = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone, created_at
     FROM locations
     WHERE map_id = ? AND x_coord = ? AND y_coord = ?`,
    [mapId, x, y]
  );

  if (!location) {
    return null;
  }

  return parseLocationData(location);
}

/**
 * Get a location by its ID
 * @param {number} locationId - ID of the location
 * @returns {Promise<Object|null>} Location object or null if not found
 */
async function getLocationById(locationId) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  const location = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone, created_at
     FROM locations
     WHERE id = ?`,
    [locationId]
  );

  if (!location) {
    return null;
  }

  return parseLocationData(location);
}

/**
 * Get all locations for a specific map
 * @param {number} mapId - ID of the map
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.safeZonesOnly] - Only return safe zones
 * @param {number} [options.limit] - Maximum number of locations to return
 * @param {number} [options.offset] - Offset for pagination
 * @returns {Promise<Array>} Array of location objects
 */
async function getLocationsByMapId(mapId, options = {}) {
  if (!mapId || typeof mapId !== 'number') {
    return [];
  }

  let whereClause = 'WHERE map_id = ?';
  const params = [mapId];

  if (options.safeZonesOnly) {
    whereClause += ' AND is_safe_zone = TRUE';
  }

  let limitClause = '';
  if (options.limit && typeof options.limit === 'number' && options.limit > 0) {
    limitClause = ` LIMIT ${options.limit}`;
    if (options.offset && typeof options.offset === 'number' && options.offset > 0) {
      limitClause += ` OFFSET ${options.offset}`;
    }
  }

  const locations = await db.query(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone, created_at
     FROM locations
     ${whereClause}
     ORDER BY y_coord ASC, x_coord ASC
     ${limitClause}`,
    params
  );

  return locations.map(loc => parseLocationData(loc));
}

/**
 * Get locations within a bounding box
 * @param {number} mapId - ID of the map
 * @param {Object} bounds - Bounding box coordinates
 * @param {number} bounds.minX - Minimum X coordinate
 * @param {number} bounds.maxX - Maximum X coordinate
 * @param {number} bounds.minY - Minimum Y coordinate
 * @param {number} bounds.maxY - Maximum Y coordinate
 * @returns {Promise<Array>} Array of location objects within bounds
 */
async function getLocationsInArea(mapId, bounds) {
  if (!mapId || typeof mapId !== 'number') {
    return [];
  }

  if (!bounds || typeof bounds !== 'object') {
    return [];
  }

  const { minX, maxX, minY, maxY } = bounds;

  if (typeof minX !== 'number' || typeof maxX !== 'number' ||
      typeof minY !== 'number' || typeof maxY !== 'number') {
    return [];
  }

  const locations = await db.query(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone, created_at
     FROM locations
     WHERE map_id = ? AND x_coord >= ? AND x_coord <= ? AND y_coord >= ? AND y_coord <= ?
     ORDER BY y_coord ASC, x_coord ASC`,
    [mapId, minX, maxX, minY, maxY]
  );

  return locations.map(loc => parseLocationData(loc));
}

/**
 * Check if a location exists at the given coordinates
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<boolean>} True if location exists
 */
async function locationExists(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return false;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?`,
    [mapId, x, y]
  );

  return result !== null;
}

/**
 * Check if a location is a safe zone
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<boolean|null>} True if safe zone, false if not, null if location not found
 */
async function isSafeZone(mapId, x, y) {
  const location = await getLocationByCoords(mapId, x, y);

  if (!location) {
    return null;
  }

  return location.isSafeZone;
}

/**
 * Get the count of locations for a map
 * @param {number} mapId - ID of the map
 * @returns {Promise<number>} Count of locations
 */
async function getLocationCount(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return 0;
  }

  const result = await db.queryOne(
    `SELECT COUNT(*) as count FROM locations WHERE map_id = ?`,
    [mapId]
  );

  return result ? result.count : 0;
}

/**
 * Find the nearest safe zone to a given location
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<Object|null>} Nearest safe zone location or null if none found
 */
async function findNearestSafeZone(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return null;
  }

  // Using Manhattan distance for simplicity (can be changed to Euclidean if needed)
  const location = await db.queryOne(
    `SELECT id, map_id, x_coord, y_coord, title, description, is_safe_zone, created_at,
            (ABS(x_coord - ?) + ABS(y_coord - ?)) as distance
     FROM locations
     WHERE map_id = ? AND is_safe_zone = TRUE
     ORDER BY distance ASC
     LIMIT 1`,
    [x, y, mapId]
  );

  if (!location) {
    return null;
  }

  const parsed = parseLocationData(location);
  parsed.distance = location.distance;
  return parsed;
}

/**
 * Parse location data from database format to application format
 * @param {Object} location - Raw location data from database
 * @returns {Object} Parsed location object
 */
function parseLocationData(location) {
  return {
    id: location.id,
    mapId: location.map_id,
    x: location.x_coord,
    y: location.y_coord,
    title: location.title,
    description: location.description,
    isSafeZone: Boolean(location.is_safe_zone),
    createdAt: location.created_at
  };
}

/**
 * Update a location's title and description
 * @param {number} locationId - ID of the location
 * @param {Object} updates - Fields to update
 * @param {string} [updates.title] - New title
 * @param {string} [updates.description] - New description
 * @param {boolean} [updates.isSafeZone] - New safe zone status
 * @returns {Promise<Object|null>} Updated location or null if not found
 */
async function updateLocation(locationId, updates) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  if (!updates || typeof updates !== 'object') {
    return null;
  }

  const fields = [];
  const values = [];

  if (updates.title !== undefined) {
    fields.push('title = ?');
    values.push(updates.title);
  }

  if (updates.description !== undefined) {
    fields.push('description = ?');
    values.push(updates.description);
  }

  if (updates.isSafeZone !== undefined) {
    fields.push('is_safe_zone = ?');
    values.push(updates.isSafeZone);
  }

  if (fields.length === 0) {
    // No updates to make, return current location
    return getLocationById(locationId);
  }

  values.push(locationId);

  await db.query(
    `UPDATE locations SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  return getLocationById(locationId);
}

module.exports = {
  getLocationByCoords,
  getLocationById,
  getLocationsByMapId,
  getLocationsInArea,
  locationExists,
  isSafeZone,
  getLocationCount,
  findNearestSafeZone,
  parseLocationData,
  updateLocation
};
