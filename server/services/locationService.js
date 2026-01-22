/**
 * Location Service
 * Handles location lookup by map_id and coordinates
 */

const db = require('../database');

// ==========================================
// Map Boundary Validation Functions
// ==========================================

/**
 * Get map boundaries (dimensions) by map ID
 * @param {number} mapId - ID of the map
 * @returns {Promise<Object|null>} Map boundaries object or null if map not found
 */
async function getMapBoundaries(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  const map = await db.queryOne(
    `SELECT id, name, width, height FROM maps WHERE id = ?`,
    [mapId]
  );

  if (!map) {
    return null;
  }

  return {
    mapId: map.id,
    name: map.name,
    width: map.width,
    height: map.height,
    minX: 0,
    maxX: map.width - 1,
    minY: 0,
    maxY: map.height - 1
  };
}

/**
 * Check if coordinates are within map bounds
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<boolean>} True if coordinates are within bounds
 */
async function isWithinMapBounds(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return false;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return false;
  }

  const bounds = await getMapBoundaries(mapId);

  if (!bounds) {
    return false;
  }

  return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
}

/**
 * Validate if a movement to new coordinates is within map bounds
 * @param {number} mapId - ID of the map
 * @param {number} currentX - Current X coordinate
 * @param {number} currentY - Current Y coordinate
 * @param {string} direction - Direction of movement (n, s, e, w, ne, nw, se, sw)
 * @returns {Promise<Object>} Validation result with isValid, newX, newY, and optional error message
 */
async function validateMovement(mapId, currentX, currentY, direction) {
  if (!mapId || typeof mapId !== 'number') {
    return { isValid: false, error: 'Invalid map ID' };
  }

  if (typeof currentX !== 'number' || typeof currentY !== 'number') {
    return { isValid: false, error: 'Invalid current coordinates' };
  }

  if (!direction || typeof direction !== 'string') {
    return { isValid: false, error: 'Invalid direction' };
  }

  const normalizedDirection = direction.toLowerCase().trim();

  // Calculate new coordinates based on direction
  const directionOffsets = {
    n: { dx: 0, dy: -1 },
    s: { dx: 0, dy: 1 },
    e: { dx: 1, dy: 0 },
    w: { dx: -1, dy: 0 },
    ne: { dx: 1, dy: -1 },
    nw: { dx: -1, dy: -1 },
    se: { dx: 1, dy: 1 },
    sw: { dx: -1, dy: 1 },
    up: { dx: 0, dy: 0 },   // up/down don't change x/y coordinates
    down: { dx: 0, dy: 0 }
  };

  const offset = directionOffsets[normalizedDirection];

  if (!offset) {
    return { isValid: false, error: `Unknown direction: ${direction}` };
  }

  const newX = currentX + offset.dx;
  const newY = currentY + offset.dy;

  // Check if new coordinates are within bounds
  const withinBounds = await isWithinMapBounds(mapId, newX, newY);

  if (!withinBounds) {
    return {
      isValid: false,
      newX,
      newY,
      error: 'Movement would go outside map boundaries'
    };
  }

  return {
    isValid: true,
    newX,
    newY,
    direction: normalizedDirection
  };
}

/**
 * Check if map exists
 * @param {number} mapId - ID of the map
 * @returns {Promise<boolean>} True if map exists
 */
async function mapExists(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM maps WHERE id = ?`,
    [mapId]
  );

  return result !== null;
}

/**
 * Get detailed boundary validation result for coordinates
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<Object>} Detailed validation result
 */
async function validateCoordinates(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return {
      isValid: false,
      error: 'Invalid map ID',
      mapExists: false
    };
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return {
      isValid: false,
      error: 'Coordinates must be numbers',
      mapExists: null
    };
  }

  const bounds = await getMapBoundaries(mapId);

  if (!bounds) {
    return {
      isValid: false,
      error: 'Map not found',
      mapExists: false
    };
  }

  const errors = [];

  if (x < bounds.minX) {
    errors.push(`X coordinate ${x} is below minimum (${bounds.minX})`);
  } else if (x > bounds.maxX) {
    errors.push(`X coordinate ${x} exceeds maximum (${bounds.maxX})`);
  }

  if (y < bounds.minY) {
    errors.push(`Y coordinate ${y} is below minimum (${bounds.minY})`);
  } else if (y > bounds.maxY) {
    errors.push(`Y coordinate ${y} exceeds maximum (${bounds.maxY})`);
  }

  return {
    isValid: errors.length === 0,
    mapExists: true,
    x,
    y,
    bounds: {
      minX: bounds.minX,
      maxX: bounds.maxX,
      minY: bounds.minY,
      maxY: bounds.maxY,
      width: bounds.width,
      height: bounds.height
    },
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * Get the coordinate at the edge of the map for a given direction
 * (useful for finding the closest valid position when out of bounds)
 * @param {number} mapId - ID of the map
 * @param {number} x - X coordinate (may be out of bounds)
 * @param {number} y - Y coordinate (may be out of bounds)
 * @returns {Promise<Object|null>} Clamped coordinates or null if map not found
 */
async function clampToMapBounds(mapId, x, y) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    return null;
  }

  const bounds = await getMapBoundaries(mapId);

  if (!bounds) {
    return null;
  }

  const clampedX = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  const clampedY = Math.max(bounds.minY, Math.min(bounds.maxY, y));

  return {
    x: clampedX,
    y: clampedY,
    wasClamped: clampedX !== x || clampedY !== y,
    originalX: x,
    originalY: y
  };
}

// ==========================================
// Location Lookup Functions
// ==========================================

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

// ==========================================
// Location Exit Functions
// ==========================================

/**
 * Valid directions for movement
 */
const VALID_DIRECTIONS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'up', 'down'];

/**
 * Direction display names
 */
const DIRECTION_NAMES = {
  n: 'North',
  s: 'South',
  e: 'East',
  w: 'West',
  ne: 'Northeast',
  nw: 'Northwest',
  se: 'Southeast',
  sw: 'Southwest',
  up: 'Up',
  down: 'Down'
};

/**
 * Opposite directions for bidirectional exit creation
 */
const OPPOSITE_DIRECTIONS = {
  n: 's',
  s: 'n',
  e: 'w',
  w: 'e',
  ne: 'sw',
  nw: 'se',
  se: 'nw',
  sw: 'ne',
  up: 'down',
  down: 'up'
};

/**
 * Parse exit data from database format to application format
 * @param {Object} exit - Raw exit data from database
 * @returns {Object} Parsed exit object
 */
function parseExitData(exit) {
  return {
    id: exit.id,
    locationId: exit.location_id,
    direction: exit.direction,
    targetLocationId: exit.target_location_id,
    requiresKey: exit.requires_key,
    createdAt: exit.created_at
  };
}

/**
 * Get all available exits from a location
 * @param {number} locationId - ID of the location
 * @returns {Promise<Array>} Array of exit objects with direction and target info
 */
async function getExitsFromLocation(locationId) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const exits = await db.query(
    `SELECT le.id, le.location_id, le.direction, le.target_location_id, le.requires_key, le.created_at,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y,
            l.is_safe_zone as target_is_safe_zone
     FROM location_exits le
     JOIN locations l ON le.target_location_id = l.id
     WHERE le.location_id = ?
     ORDER BY FIELD(le.direction, 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', 'up', 'down')`,
    [locationId]
  );

  return exits.map(exit => ({
    ...parseExitData(exit),
    directionName: DIRECTION_NAMES[exit.direction] || exit.direction,
    target: {
      id: exit.target_location_id,
      title: exit.target_title,
      mapId: exit.target_map_id,
      x: exit.target_x,
      y: exit.target_y,
      isSafeZone: Boolean(exit.target_is_safe_zone)
    }
  }));
}

/**
 * Get available directions from a location (simplified list)
 * @param {number} locationId - ID of the location
 * @returns {Promise<Array>} Array of direction strings
 */
async function getAvailableDirections(locationId) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const exits = await db.query(
    `SELECT direction FROM location_exits WHERE location_id = ?
     ORDER BY FIELD(direction, 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', 'up', 'down')`,
    [locationId]
  );

  return exits.map(exit => exit.direction);
}

/**
 * Get exit in a specific direction from a location
 * @param {number} locationId - ID of the location
 * @param {string} direction - Direction to check (n, s, e, w, ne, nw, se, sw, up, down)
 * @returns {Promise<Object|null>} Exit object or null if no exit in that direction
 */
async function getExitInDirection(locationId, direction) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  if (!direction || typeof direction !== 'string') {
    return null;
  }

  const normalizedDirection = direction.toLowerCase().trim();

  if (!VALID_DIRECTIONS.includes(normalizedDirection)) {
    return null;
  }

  const exit = await db.queryOne(
    `SELECT le.id, le.location_id, le.direction, le.target_location_id, le.requires_key, le.created_at,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y,
            l.is_safe_zone as target_is_safe_zone
     FROM location_exits le
     JOIN locations l ON le.target_location_id = l.id
     WHERE le.location_id = ? AND le.direction = ?`,
    [locationId, normalizedDirection]
  );

  if (!exit) {
    return null;
  }

  return {
    ...parseExitData(exit),
    directionName: DIRECTION_NAMES[exit.direction] || exit.direction,
    target: {
      id: exit.target_location_id,
      title: exit.target_title,
      mapId: exit.target_map_id,
      x: exit.target_x,
      y: exit.target_y,
      isSafeZone: Boolean(exit.target_is_safe_zone)
    }
  };
}

/**
 * Check if an exit exists in a specific direction
 * @param {number} locationId - ID of the location
 * @param {string} direction - Direction to check
 * @returns {Promise<boolean>} True if exit exists
 */
async function exitExists(locationId, direction) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!direction || typeof direction !== 'string') {
    return false;
  }

  const normalizedDirection = direction.toLowerCase().trim();

  if (!VALID_DIRECTIONS.includes(normalizedDirection)) {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM location_exits WHERE location_id = ? AND direction = ?`,
    [locationId, normalizedDirection]
  );

  return result !== null;
}

/**
 * Create an exit from one location to another
 * @param {number} locationId - Source location ID
 * @param {string} direction - Direction of exit
 * @param {number} targetLocationId - Target location ID
 * @param {Object} [options] - Additional options
 * @param {number} [options.requiresKey] - Item ID required to use this exit
 * @returns {Promise<Object|null>} Created exit or null on failure
 */
async function createExit(locationId, direction, targetLocationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  if (!direction || typeof direction !== 'string') {
    return null;
  }

  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return null;
  }

  const normalizedDirection = direction.toLowerCase().trim();

  if (!VALID_DIRECTIONS.includes(normalizedDirection)) {
    return null;
  }

  const result = await db.query(
    `INSERT INTO location_exits (location_id, direction, target_location_id, requires_key)
     VALUES (?, ?, ?, ?)`,
    [locationId, normalizedDirection, targetLocationId, options.requiresKey || null]
  );

  if (!result.insertId) {
    return null;
  }

  return getExitById(result.insertId);
}

/**
 * Create a bidirectional exit between two locations
 * @param {number} locationId1 - First location ID
 * @param {string} direction - Direction from first to second location
 * @param {number} locationId2 - Second location ID
 * @param {Object} [options] - Additional options
 * @param {number} [options.requiresKey] - Item ID required to use exit (applies to both directions)
 * @returns {Promise<Object|null>} Object with both exits or null on failure
 */
async function createBidirectionalExit(locationId1, direction, locationId2, options = {}) {
  const normalizedDirection = direction.toLowerCase().trim();

  if (!VALID_DIRECTIONS.includes(normalizedDirection)) {
    return null;
  }

  const oppositeDirection = OPPOSITE_DIRECTIONS[normalizedDirection];

  if (!oppositeDirection) {
    return null;
  }

  const exit1 = await createExit(locationId1, normalizedDirection, locationId2, options);
  const exit2 = await createExit(locationId2, oppositeDirection, locationId1, options);

  if (!exit1 || !exit2) {
    return null;
  }

  return {
    exit1,
    exit2
  };
}

/**
 * Get an exit by its ID
 * @param {number} exitId - ID of the exit
 * @returns {Promise<Object|null>} Exit object or null if not found
 */
async function getExitById(exitId) {
  if (!exitId || typeof exitId !== 'number') {
    return null;
  }

  const exit = await db.queryOne(
    `SELECT le.id, le.location_id, le.direction, le.target_location_id, le.requires_key, le.created_at,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y,
            l.is_safe_zone as target_is_safe_zone
     FROM location_exits le
     JOIN locations l ON le.target_location_id = l.id
     WHERE le.id = ?`,
    [exitId]
  );

  if (!exit) {
    return null;
  }

  return {
    ...parseExitData(exit),
    directionName: DIRECTION_NAMES[exit.direction] || exit.direction,
    target: {
      id: exit.target_location_id,
      title: exit.target_title,
      mapId: exit.target_map_id,
      x: exit.target_x,
      y: exit.target_y,
      isSafeZone: Boolean(exit.target_is_safe_zone)
    }
  };
}

/**
 * Delete an exit
 * @param {number} exitId - ID of the exit to delete
 * @returns {Promise<boolean>} True if exit was deleted
 */
async function deleteExit(exitId) {
  if (!exitId || typeof exitId !== 'number') {
    return false;
  }

  const result = await db.query(
    `DELETE FROM location_exits WHERE id = ?`,
    [exitId]
  );

  return result.affectedRows > 0;
}

/**
 * Delete exit in a specific direction from a location
 * @param {number} locationId - Source location ID
 * @param {string} direction - Direction of exit to delete
 * @returns {Promise<boolean>} True if exit was deleted
 */
async function deleteExitInDirection(locationId, direction) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!direction || typeof direction !== 'string') {
    return false;
  }

  const normalizedDirection = direction.toLowerCase().trim();

  if (!VALID_DIRECTIONS.includes(normalizedDirection)) {
    return false;
  }

  const result = await db.query(
    `DELETE FROM location_exits WHERE location_id = ? AND direction = ?`,
    [locationId, normalizedDirection]
  );

  return result.affectedRows > 0;
}

/**
 * Get exits that lead TO a specific location
 * @param {number} targetLocationId - ID of the target location
 * @returns {Promise<Array>} Array of exits that lead to this location
 */
async function getExitsToLocation(targetLocationId) {
  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return [];
  }

  const exits = await db.query(
    `SELECT le.id, le.location_id, le.direction, le.target_location_id, le.requires_key, le.created_at,
            l.title as source_title, l.map_id as source_map_id, l.x_coord as source_x, l.y_coord as source_y
     FROM location_exits le
     JOIN locations l ON le.location_id = l.id
     WHERE le.target_location_id = ?`,
    [targetLocationId]
  );

  return exits.map(exit => ({
    ...parseExitData(exit),
    directionName: DIRECTION_NAMES[exit.direction] || exit.direction,
    source: {
      id: exit.location_id,
      title: exit.source_title,
      mapId: exit.source_map_id,
      x: exit.source_x,
      y: exit.source_y
    }
  }));
}

/**
 * Check if a direction is valid
 * @param {string} direction - Direction to validate
 * @returns {boolean} True if valid direction
 */
function isValidDirection(direction) {
  if (!direction || typeof direction !== 'string') {
    return false;
  }
  return VALID_DIRECTIONS.includes(direction.toLowerCase().trim());
}

/**
 * Get the opposite direction
 * @param {string} direction - Direction to get opposite of
 * @returns {string|null} Opposite direction or null if invalid
 */
function getOppositeDirection(direction) {
  if (!direction || typeof direction !== 'string') {
    return null;
  }
  const normalized = direction.toLowerCase().trim();
  return OPPOSITE_DIRECTIONS[normalized] || null;
}

/**
 * Get direction display name
 * @param {string} direction - Direction code
 * @returns {string} Display name or original direction if not found
 */
function getDirectionName(direction) {
  if (!direction || typeof direction !== 'string') {
    return '';
  }
  const normalized = direction.toLowerCase().trim();
  return DIRECTION_NAMES[normalized] || direction;
}

// ==========================================
// Location Update Functions
// ==========================================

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

// ==========================================
// Portal Functions
// ==========================================

/**
 * Parse portal data from database format to application format
 * @param {Object} portal - Raw portal data from database
 * @returns {Object} Parsed portal object
 */
function parsePortalData(portal) {
  return {
    id: portal.id,
    name: portal.name,
    description: portal.description,
    location1Id: portal.location1_id,
    location2Id: portal.location2_id,
    isActive: Boolean(portal.is_active),
    requiresItemId: portal.requires_item_id,
    requiresLevel: portal.requires_level,
    requiresQuestId: portal.requires_quest_id,
    createdAt: portal.created_at
  };
}

/**
 * Create a portal linking two locations
 * @param {Object} portalData - Portal creation data
 * @param {string} portalData.name - Portal name
 * @param {string} [portalData.description] - Portal description
 * @param {number} portalData.location1Id - First location ID
 * @param {number} portalData.location2Id - Second location ID
 * @param {Object} [options] - Additional options
 * @param {boolean} [options.isActive=true] - Whether portal is active
 * @param {number} [options.requiresItemId] - Item required to use portal
 * @param {number} [options.requiresLevel] - Level required to use portal
 * @param {number} [options.requiresQuestId] - Quest required to use portal
 * @returns {Promise<Object|null>} Created portal or null on failure
 */
async function createPortal(portalData, options = {}) {
  if (!portalData || typeof portalData !== 'object') {
    return null;
  }

  const { name, description, location1Id, location2Id } = portalData;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return null;
  }

  if (!location1Id || typeof location1Id !== 'number') {
    return null;
  }

  if (!location2Id || typeof location2Id !== 'number') {
    return null;
  }

  if (location1Id === location2Id) {
    return null; // Cannot create portal to same location
  }

  const isActive = options.isActive !== undefined ? options.isActive : true;

  const result = await db.query(
    `INSERT INTO portals (name, description, location1_id, location2_id, is_active, requires_item_id, requires_level, requires_quest_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name.trim(),
      description || null,
      location1Id,
      location2Id,
      isActive,
      options.requiresItemId || null,
      options.requiresLevel || null,
      options.requiresQuestId || null
    ]
  );

  if (!result.insertId) {
    return null;
  }

  return getPortalById(result.insertId);
}

/**
 * Get a portal by its ID
 * @param {number} portalId - ID of the portal
 * @returns {Promise<Object|null>} Portal object with location info or null if not found
 */
async function getPortalById(portalId) {
  if (!portalId || typeof portalId !== 'number') {
    return null;
  }

  const portal = await db.queryOne(
    `SELECT p.id, p.name, p.description, p.location1_id, p.location2_id,
            p.is_active, p.requires_item_id, p.requires_level, p.requires_quest_id, p.created_at,
            l1.title as location1_title, l1.map_id as location1_map_id, l1.x_coord as location1_x, l1.y_coord as location1_y,
            l2.title as location2_title, l2.map_id as location2_map_id, l2.x_coord as location2_x, l2.y_coord as location2_y
     FROM portals p
     JOIN locations l1 ON p.location1_id = l1.id
     JOIN locations l2 ON p.location2_id = l2.id
     WHERE p.id = ?`,
    [portalId]
  );

  if (!portal) {
    return null;
  }

  return {
    ...parsePortalData(portal),
    location1: {
      id: portal.location1_id,
      title: portal.location1_title,
      mapId: portal.location1_map_id,
      x: portal.location1_x,
      y: portal.location1_y
    },
    location2: {
      id: portal.location2_id,
      title: portal.location2_title,
      mapId: portal.location2_map_id,
      x: portal.location2_x,
      y: portal.location2_y
    }
  };
}

/**
 * Get all portals at a specific location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.activeOnly=true] - Only return active portals
 * @returns {Promise<Array>} Array of portal objects
 */
async function getPortalsAtLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const activeOnly = options.activeOnly !== undefined ? options.activeOnly : true;

  let whereClause = '(p.location1_id = ? OR p.location2_id = ?)';
  const params = [locationId, locationId];

  if (activeOnly) {
    whereClause += ' AND p.is_active = TRUE';
  }

  const portals = await db.query(
    `SELECT p.id, p.name, p.description, p.location1_id, p.location2_id,
            p.is_active, p.requires_item_id, p.requires_level, p.requires_quest_id, p.created_at,
            l1.title as location1_title, l1.map_id as location1_map_id, l1.x_coord as location1_x, l1.y_coord as location1_y,
            l2.title as location2_title, l2.map_id as location2_map_id, l2.x_coord as location2_x, l2.y_coord as location2_y
     FROM portals p
     JOIN locations l1 ON p.location1_id = l1.id
     JOIN locations l2 ON p.location2_id = l2.id
     WHERE ${whereClause}
     ORDER BY p.name`,
    params
  );

  return portals.map(portal => {
    const parsed = parsePortalData(portal);
    // Determine the destination based on current location
    const isAtLocation1 = portal.location1_id === locationId;
    return {
      ...parsed,
      location1: {
        id: portal.location1_id,
        title: portal.location1_title,
        mapId: portal.location1_map_id,
        x: portal.location1_x,
        y: portal.location1_y
      },
      location2: {
        id: portal.location2_id,
        title: portal.location2_title,
        mapId: portal.location2_map_id,
        x: portal.location2_x,
        y: portal.location2_y
      },
      destination: isAtLocation1 ? {
        id: portal.location2_id,
        title: portal.location2_title,
        mapId: portal.location2_map_id,
        x: portal.location2_x,
        y: portal.location2_y
      } : {
        id: portal.location1_id,
        title: portal.location1_title,
        mapId: portal.location1_map_id,
        x: portal.location1_x,
        y: portal.location1_y
      }
    };
  });
}

/**
 * Get portal destination from a location
 * @param {number} portalId - ID of the portal
 * @param {number} currentLocationId - Current location ID
 * @returns {Promise<Object|null>} Destination location or null
 */
async function getPortalDestination(portalId, currentLocationId) {
  if (!portalId || typeof portalId !== 'number') {
    return null;
  }

  if (!currentLocationId || typeof currentLocationId !== 'number') {
    return null;
  }

  const portal = await getPortalById(portalId);

  if (!portal) {
    return null;
  }

  if (!portal.isActive) {
    return null;
  }

  // Determine destination based on current location
  if (portal.location1Id === currentLocationId) {
    return portal.location2;
  } else if (portal.location2Id === currentLocationId) {
    return portal.location1;
  }

  // Portal is not connected to current location
  return null;
}

/**
 * Check if a portal exists between two locations
 * @param {number} location1Id - First location ID
 * @param {number} location2Id - Second location ID
 * @returns {Promise<boolean>} True if portal exists
 */
async function portalExistsBetween(location1Id, location2Id) {
  if (!location1Id || typeof location1Id !== 'number') {
    return false;
  }

  if (!location2Id || typeof location2Id !== 'number') {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM portals
     WHERE (location1_id = ? AND location2_id = ?) OR (location1_id = ? AND location2_id = ?)`,
    [location1Id, location2Id, location2Id, location1Id]
  );

  return result !== null;
}

/**
 * Get all portals (optionally filtered)
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.activeOnly=false] - Only return active portals
 * @param {number} [options.mapId] - Only return portals connected to locations on this map
 * @returns {Promise<Array>} Array of portal objects
 */
async function getAllPortals(options = {}) {
  let whereClause = '1=1';
  const params = [];

  if (options.activeOnly) {
    whereClause += ' AND p.is_active = TRUE';
  }

  if (options.mapId && typeof options.mapId === 'number') {
    whereClause += ' AND (l1.map_id = ? OR l2.map_id = ?)';
    params.push(options.mapId, options.mapId);
  }

  const portals = await db.query(
    `SELECT p.id, p.name, p.description, p.location1_id, p.location2_id,
            p.is_active, p.requires_item_id, p.requires_level, p.requires_quest_id, p.created_at,
            l1.title as location1_title, l1.map_id as location1_map_id, l1.x_coord as location1_x, l1.y_coord as location1_y,
            l2.title as location2_title, l2.map_id as location2_map_id, l2.x_coord as location2_x, l2.y_coord as location2_y
     FROM portals p
     JOIN locations l1 ON p.location1_id = l1.id
     JOIN locations l2 ON p.location2_id = l2.id
     WHERE ${whereClause}
     ORDER BY p.name`,
    params
  );

  return portals.map(portal => ({
    ...parsePortalData(portal),
    location1: {
      id: portal.location1_id,
      title: portal.location1_title,
      mapId: portal.location1_map_id,
      x: portal.location1_x,
      y: portal.location1_y
    },
    location2: {
      id: portal.location2_id,
      title: portal.location2_title,
      mapId: portal.location2_map_id,
      x: portal.location2_x,
      y: portal.location2_y
    }
  }));
}

/**
 * Update a portal
 * @param {number} portalId - ID of the portal
 * @param {Object} updates - Fields to update
 * @param {string} [updates.name] - New name
 * @param {string} [updates.description] - New description
 * @param {boolean} [updates.isActive] - New active status
 * @param {number|null} [updates.requiresItemId] - New item requirement
 * @param {number|null} [updates.requiresLevel] - New level requirement
 * @param {number|null} [updates.requiresQuestId] - New quest requirement
 * @returns {Promise<Object|null>} Updated portal or null
 */
async function updatePortal(portalId, updates) {
  if (!portalId || typeof portalId !== 'number') {
    return null;
  }

  if (!updates || typeof updates !== 'object') {
    return null;
  }

  const fields = [];
  const values = [];

  if (updates.name !== undefined) {
    fields.push('name = ?');
    values.push(updates.name);
  }

  if (updates.description !== undefined) {
    fields.push('description = ?');
    values.push(updates.description);
  }

  if (updates.isActive !== undefined) {
    fields.push('is_active = ?');
    values.push(updates.isActive);
  }

  if (updates.requiresItemId !== undefined) {
    fields.push('requires_item_id = ?');
    values.push(updates.requiresItemId);
  }

  if (updates.requiresLevel !== undefined) {
    fields.push('requires_level = ?');
    values.push(updates.requiresLevel);
  }

  if (updates.requiresQuestId !== undefined) {
    fields.push('requires_quest_id = ?');
    values.push(updates.requiresQuestId);
  }

  if (fields.length === 0) {
    return getPortalById(portalId);
  }

  values.push(portalId);

  await db.query(
    `UPDATE portals SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  return getPortalById(portalId);
}

/**
 * Delete a portal
 * @param {number} portalId - ID of the portal to delete
 * @returns {Promise<boolean>} True if portal was deleted
 */
async function deletePortal(portalId) {
  if (!portalId || typeof portalId !== 'number') {
    return false;
  }

  const result = await db.query(
    `DELETE FROM portals WHERE id = ?`,
    [portalId]
  );

  return result.affectedRows > 0;
}

/**
 * Activate a portal
 * @param {number} portalId - ID of the portal
 * @returns {Promise<Object|null>} Updated portal or null
 */
async function activatePortal(portalId) {
  return updatePortal(portalId, { isActive: true });
}

/**
 * Deactivate a portal
 * @param {number} portalId - ID of the portal
 * @returns {Promise<Object|null>} Updated portal or null
 */
async function deactivatePortal(portalId) {
  return updatePortal(portalId, { isActive: false });
}

/**
 * Check if a character can use a portal
 * @param {Object} portal - Portal object
 * @param {Object} character - Character object with level, inventory, completedQuests
 * @returns {Object} Result with canUse boolean and reasons array
 */
function canUsePortal(portal, character) {
  if (!portal || !character) {
    return { canUse: false, reasons: ['Invalid portal or character'] };
  }

  if (!portal.isActive) {
    return { canUse: false, reasons: ['Portal is not active'] };
  }

  const reasons = [];

  if (portal.requiresLevel && character.level < portal.requiresLevel) {
    reasons.push(`Requires level ${portal.requiresLevel}`);
  }

  if (portal.requiresItemId) {
    const hasItem = character.inventory &&
      character.inventory.some(item => item.itemId === portal.requiresItemId);
    if (!hasItem) {
      reasons.push('Missing required item');
    }
  }

  if (portal.requiresQuestId) {
    const hasCompletedQuest = character.completedQuests &&
      character.completedQuests.includes(portal.requiresQuestId);
    if (!hasCompletedQuest) {
      reasons.push('Required quest not completed');
    }
  }

  return {
    canUse: reasons.length === 0,
    reasons
  };
}

// ==========================================
// Special Connection Functions
// ==========================================

/**
 * Valid commands for special connections
 */
const VALID_COMMANDS = [
  'enter', 'exit', 'climb', 'descend', 'crawl', 'jump', 'swim',
  'open', 'push', 'pull', 'turn', 'use', 'go', 'walk', 'pass'
];

/**
 * Parse special connection data from database format to application format
 * @param {Object} connection - Raw connection data from database
 * @returns {Object} Parsed connection object
 */
function parseSpecialConnectionData(connection) {
  return {
    id: connection.id,
    locationId: connection.location_id,
    targetLocationId: connection.target_location_id,
    command: connection.command,
    keyword: connection.keyword,
    displayName: connection.display_name,
    description: connection.description,
    isHidden: Boolean(connection.is_hidden),
    isOneWay: Boolean(connection.is_one_way),
    requiresItemId: connection.requires_item_id,
    requiresSkill: connection.requires_skill,
    requiresSkillLevel: connection.requires_skill_level,
    requiresQuestId: connection.requires_quest_id,
    successMessage: connection.success_message,
    failureMessage: connection.failure_message,
    createdAt: connection.created_at
  };
}

/**
 * Create a special connection between two locations
 * @param {Object} connectionData - Connection creation data
 * @param {number} connectionData.locationId - Source location ID
 * @param {number} connectionData.targetLocationId - Target location ID
 * @param {string} connectionData.command - Command trigger (e.g., "enter", "climb")
 * @param {string} connectionData.keyword - Keyword/object (e.g., "cave", "ladder")
 * @param {string} connectionData.displayName - How exit is shown to player
 * @param {Object} [options] - Additional options
 * @param {string} [options.description] - Description when using the connection
 * @param {boolean} [options.isHidden=false] - Hidden connections require discovery
 * @param {boolean} [options.isOneWay=true] - One-way connection (default)
 * @param {number} [options.requiresItemId] - Item required to use
 * @param {string} [options.requiresSkill] - Skill required
 * @param {number} [options.requiresSkillLevel] - Minimum skill level
 * @param {number} [options.requiresQuestId] - Quest that must be completed
 * @param {string} [options.successMessage] - Message on successful use
 * @param {string} [options.failureMessage] - Message when requirements not met
 * @returns {Promise<Object|null>} Created connection or null on failure
 */
async function createSpecialConnection(connectionData, options = {}) {
  if (!connectionData || typeof connectionData !== 'object') {
    return null;
  }

  const { locationId, targetLocationId, command, keyword, displayName } = connectionData;

  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return null;
  }

  if (locationId === targetLocationId) {
    return null; // Cannot create connection to same location
  }

  if (!command || typeof command !== 'string' || command.trim().length === 0) {
    return null;
  }

  if (!keyword || typeof keyword !== 'string' || keyword.trim().length === 0) {
    return null;
  }

  if (!displayName || typeof displayName !== 'string' || displayName.trim().length === 0) {
    return null;
  }

  const normalizedCommand = command.toLowerCase().trim();
  const normalizedKeyword = keyword.toLowerCase().trim();

  const isHidden = options.isHidden !== undefined ? options.isHidden : false;
  const isOneWay = options.isOneWay !== undefined ? options.isOneWay : true;

  const result = await db.query(
    `INSERT INTO special_connections
     (location_id, target_location_id, command, keyword, display_name, description,
      is_hidden, is_one_way, requires_item_id, requires_skill, requires_skill_level,
      requires_quest_id, success_message, failure_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      locationId,
      targetLocationId,
      normalizedCommand,
      normalizedKeyword,
      displayName.trim(),
      options.description || null,
      isHidden,
      isOneWay,
      options.requiresItemId || null,
      options.requiresSkill || null,
      options.requiresSkillLevel || null,
      options.requiresQuestId || null,
      options.successMessage || null,
      options.failureMessage || null
    ]
  );

  if (!result.insertId) {
    return null;
  }

  return getSpecialConnectionById(result.insertId);
}

/**
 * Create a bidirectional special connection between two locations
 * @param {Object} connectionData - Connection data for forward direction
 * @param {Object} [reverseOptions] - Options for reverse connection
 * @param {string} [reverseOptions.command] - Command for reverse (defaults to "exit")
 * @param {string} [reverseOptions.keyword] - Keyword for reverse (defaults to same keyword)
 * @param {string} [reverseOptions.displayName] - Display name for reverse
 * @returns {Promise<Object|null>} Object with both connections or null on failure
 */
async function createBidirectionalSpecialConnection(connectionData, reverseOptions = {}) {
  // Create forward connection (with isOneWay = false for reference)
  const forwardConnection = await createSpecialConnection(connectionData, {
    ...connectionData,
    isOneWay: false
  });

  if (!forwardConnection) {
    return null;
  }

  // Create reverse connection
  const reverseCommand = reverseOptions.command || 'exit';
  const reverseKeyword = reverseOptions.keyword || connectionData.keyword;
  const reverseDisplayName = reverseOptions.displayName || `Exit ${connectionData.keyword}`;

  const reverseConnectionData = {
    locationId: connectionData.targetLocationId,
    targetLocationId: connectionData.locationId,
    command: reverseCommand,
    keyword: reverseKeyword,
    displayName: reverseDisplayName
  };

  const reverseConnection = await createSpecialConnection(reverseConnectionData, {
    description: reverseOptions.description,
    isHidden: reverseOptions.isHidden !== undefined ? reverseOptions.isHidden : false,
    isOneWay: false,
    requiresItemId: reverseOptions.requiresItemId,
    requiresSkill: reverseOptions.requiresSkill,
    requiresSkillLevel: reverseOptions.requiresSkillLevel,
    requiresQuestId: reverseOptions.requiresQuestId,
    successMessage: reverseOptions.successMessage,
    failureMessage: reverseOptions.failureMessage
  });

  if (!reverseConnection) {
    // Clean up forward connection if reverse fails
    await deleteSpecialConnection(forwardConnection.id);
    return null;
  }

  return {
    forward: forwardConnection,
    reverse: reverseConnection
  };
}

/**
 * Get a special connection by its ID
 * @param {number} connectionId - ID of the connection
 * @returns {Promise<Object|null>} Connection object with location info or null
 */
async function getSpecialConnectionById(connectionId) {
  if (!connectionId || typeof connectionId !== 'number') {
    return null;
  }

  const connection = await db.queryOne(
    `SELECT sc.*,
            l1.title as source_title, l1.map_id as source_map_id, l1.x_coord as source_x, l1.y_coord as source_y,
            l2.title as target_title, l2.map_id as target_map_id, l2.x_coord as target_x, l2.y_coord as target_y
     FROM special_connections sc
     JOIN locations l1 ON sc.location_id = l1.id
     JOIN locations l2 ON sc.target_location_id = l2.id
     WHERE sc.id = ?`,
    [connectionId]
  );

  if (!connection) {
    return null;
  }

  return {
    ...parseSpecialConnectionData(connection),
    source: {
      id: connection.location_id,
      title: connection.source_title,
      mapId: connection.source_map_id,
      x: connection.source_x,
      y: connection.source_y
    },
    target: {
      id: connection.target_location_id,
      title: connection.target_title,
      mapId: connection.target_map_id,
      x: connection.target_x,
      y: connection.target_y
    }
  };
}

/**
 * Get all special connections from a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.includeHidden=false] - Include hidden connections
 * @returns {Promise<Array>} Array of connection objects
 */
async function getSpecialConnectionsFromLocation(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const includeHidden = options.includeHidden || false;

  let whereClause = 'sc.location_id = ?';
  const params = [locationId];

  if (!includeHidden) {
    whereClause += ' AND sc.is_hidden = FALSE';
  }

  const connections = await db.query(
    `SELECT sc.*,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y
     FROM special_connections sc
     JOIN locations l ON sc.target_location_id = l.id
     WHERE ${whereClause}
     ORDER BY sc.command, sc.keyword`,
    params
  );

  return connections.map(connection => ({
    ...parseSpecialConnectionData(connection),
    target: {
      id: connection.target_location_id,
      title: connection.target_title,
      mapId: connection.target_map_id,
      x: connection.target_x,
      y: connection.target_y
    }
  }));
}

/**
 * Get a special connection by command and keyword at a location
 * @param {number} locationId - ID of the location
 * @param {string} command - Command (e.g., "enter")
 * @param {string} keyword - Keyword (e.g., "cave")
 * @returns {Promise<Object|null>} Connection object or null if not found
 */
async function getSpecialConnectionByCommand(locationId, command, keyword) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  if (!command || typeof command !== 'string') {
    return null;
  }

  if (!keyword || typeof keyword !== 'string') {
    return null;
  }

  const normalizedCommand = command.toLowerCase().trim();
  const normalizedKeyword = keyword.toLowerCase().trim();

  const connection = await db.queryOne(
    `SELECT sc.*,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y
     FROM special_connections sc
     JOIN locations l ON sc.target_location_id = l.id
     WHERE sc.location_id = ? AND sc.command = ? AND sc.keyword = ?`,
    [locationId, normalizedCommand, normalizedKeyword]
  );

  if (!connection) {
    return null;
  }

  return {
    ...parseSpecialConnectionData(connection),
    target: {
      id: connection.target_location_id,
      title: connection.target_title,
      mapId: connection.target_map_id,
      x: connection.target_x,
      y: connection.target_y
    }
  };
}

/**
 * Find special connections matching a partial command input
 * @param {number} locationId - ID of the location
 * @param {string} input - Player input (e.g., "enter cave", "climb")
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.includeHidden=false] - Include hidden connections
 * @returns {Promise<Array>} Array of matching connection objects
 */
async function findSpecialConnectionsByInput(locationId, input, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  if (!input || typeof input !== 'string') {
    return [];
  }

  const includeHidden = options.includeHidden || false;
  const normalizedInput = input.toLowerCase().trim();
  const parts = normalizedInput.split(/\s+/);

  if (parts.length === 0) {
    return [];
  }

  const command = parts[0];
  const keyword = parts.slice(1).join(' ') || null;

  let whereClause = 'sc.location_id = ? AND sc.command = ?';
  const params = [locationId, command];

  if (keyword) {
    // If keyword provided, match exactly or as prefix
    whereClause += ' AND (sc.keyword = ? OR sc.keyword LIKE ?)';
    params.push(keyword, `${keyword}%`);
  }

  if (!includeHidden) {
    whereClause += ' AND sc.is_hidden = FALSE';
  }

  const connections = await db.query(
    `SELECT sc.*,
            l.title as target_title, l.map_id as target_map_id, l.x_coord as target_x, l.y_coord as target_y
     FROM special_connections sc
     JOIN locations l ON sc.target_location_id = l.id
     WHERE ${whereClause}
     ORDER BY sc.keyword`,
    params
  );

  return connections.map(connection => ({
    ...parseSpecialConnectionData(connection),
    target: {
      id: connection.target_location_id,
      title: connection.target_title,
      mapId: connection.target_map_id,
      x: connection.target_x,
      y: connection.target_y
    }
  }));
}

/**
 * Check if a special connection exists at a location
 * @param {number} locationId - ID of the location
 * @param {string} command - Command
 * @param {string} keyword - Keyword
 * @returns {Promise<boolean>} True if connection exists
 */
async function specialConnectionExists(locationId, command, keyword) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!command || typeof command !== 'string') {
    return false;
  }

  if (!keyword || typeof keyword !== 'string') {
    return false;
  }

  const normalizedCommand = command.toLowerCase().trim();
  const normalizedKeyword = keyword.toLowerCase().trim();

  const result = await db.queryOne(
    `SELECT 1 FROM special_connections
     WHERE location_id = ? AND command = ? AND keyword = ?`,
    [locationId, normalizedCommand, normalizedKeyword]
  );

  return result !== null;
}

/**
 * Update a special connection
 * @param {number} connectionId - ID of the connection
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object|null>} Updated connection or null
 */
async function updateSpecialConnection(connectionId, updates) {
  if (!connectionId || typeof connectionId !== 'number') {
    return null;
  }

  if (!updates || typeof updates !== 'object') {
    return null;
  }

  const fields = [];
  const values = [];

  if (updates.displayName !== undefined) {
    fields.push('display_name = ?');
    values.push(updates.displayName);
  }

  if (updates.description !== undefined) {
    fields.push('description = ?');
    values.push(updates.description);
  }

  if (updates.isHidden !== undefined) {
    fields.push('is_hidden = ?');
    values.push(updates.isHidden);
  }

  if (updates.requiresItemId !== undefined) {
    fields.push('requires_item_id = ?');
    values.push(updates.requiresItemId);
  }

  if (updates.requiresSkill !== undefined) {
    fields.push('requires_skill = ?');
    values.push(updates.requiresSkill);
  }

  if (updates.requiresSkillLevel !== undefined) {
    fields.push('requires_skill_level = ?');
    values.push(updates.requiresSkillLevel);
  }

  if (updates.requiresQuestId !== undefined) {
    fields.push('requires_quest_id = ?');
    values.push(updates.requiresQuestId);
  }

  if (updates.successMessage !== undefined) {
    fields.push('success_message = ?');
    values.push(updates.successMessage);
  }

  if (updates.failureMessage !== undefined) {
    fields.push('failure_message = ?');
    values.push(updates.failureMessage);
  }

  if (fields.length === 0) {
    return getSpecialConnectionById(connectionId);
  }

  values.push(connectionId);

  await db.query(
    `UPDATE special_connections SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  return getSpecialConnectionById(connectionId);
}

/**
 * Delete a special connection
 * @param {number} connectionId - ID of the connection to delete
 * @returns {Promise<boolean>} True if connection was deleted
 */
async function deleteSpecialConnection(connectionId) {
  if (!connectionId || typeof connectionId !== 'number') {
    return false;
  }

  const result = await db.query(
    `DELETE FROM special_connections WHERE id = ?`,
    [connectionId]
  );

  return result.affectedRows > 0;
}

/**
 * Get special connections leading TO a location
 * @param {number} targetLocationId - ID of the target location
 * @returns {Promise<Array>} Array of connections leading to this location
 */
async function getSpecialConnectionsToLocation(targetLocationId) {
  if (!targetLocationId || typeof targetLocationId !== 'number') {
    return [];
  }

  const connections = await db.query(
    `SELECT sc.*,
            l.title as source_title, l.map_id as source_map_id, l.x_coord as source_x, l.y_coord as source_y
     FROM special_connections sc
     JOIN locations l ON sc.location_id = l.id
     WHERE sc.target_location_id = ?
     ORDER BY sc.command, sc.keyword`,
    [targetLocationId]
  );

  return connections.map(connection => ({
    ...parseSpecialConnectionData(connection),
    source: {
      id: connection.location_id,
      title: connection.source_title,
      mapId: connection.source_map_id,
      x: connection.source_x,
      y: connection.source_y
    }
  }));
}

/**
 * Reveal a hidden special connection (mark as not hidden)
 * @param {number} connectionId - ID of the connection
 * @returns {Promise<Object|null>} Updated connection or null
 */
async function revealSpecialConnection(connectionId) {
  return updateSpecialConnection(connectionId, { isHidden: false });
}

/**
 * Hide a special connection
 * @param {number} connectionId - ID of the connection
 * @returns {Promise<Object|null>} Updated connection or null
 */
async function hideSpecialConnection(connectionId) {
  return updateSpecialConnection(connectionId, { isHidden: true });
}

/**
 * Check if a character can use a special connection
 * @param {Object} connection - Connection object
 * @param {Object} character - Character object with skills, inventory, completedQuests
 * @returns {Object} Result with canUse boolean, reasons array, and optional failureMessage
 */
function canUseSpecialConnection(connection, character) {
  if (!connection || !character) {
    return { canUse: false, reasons: ['Invalid connection or character'] };
  }

  const reasons = [];

  // Check item requirement
  if (connection.requiresItemId) {
    const hasItem = character.inventory &&
      character.inventory.some(item => item.itemId === connection.requiresItemId);
    if (!hasItem) {
      reasons.push('Missing required item');
    }
  }

  // Check skill requirement
  if (connection.requiresSkill) {
    const skill = character.skills &&
      character.skills.find(s => s.name.toLowerCase() === connection.requiresSkill.toLowerCase());

    if (!skill) {
      reasons.push(`Requires ${connection.requiresSkill} skill`);
    } else if (connection.requiresSkillLevel && skill.level < connection.requiresSkillLevel) {
      reasons.push(`Requires ${connection.requiresSkill} level ${connection.requiresSkillLevel}`);
    }
  }

  // Check quest requirement
  if (connection.requiresQuestId) {
    const hasCompletedQuest = character.completedQuests &&
      character.completedQuests.includes(connection.requiresQuestId);
    if (!hasCompletedQuest) {
      reasons.push('Required quest not completed');
    }
  }

  return {
    canUse: reasons.length === 0,
    reasons,
    failureMessage: reasons.length > 0 ? connection.failureMessage : null
  };
}

/**
 * Check if a command is a valid special connection command
 * @param {string} command - Command to validate
 * @returns {boolean} True if valid command
 */
function isValidSpecialCommand(command) {
  if (!command || typeof command !== 'string') {
    return false;
  }
  return VALID_COMMANDS.includes(command.toLowerCase().trim());
}

/**
 * Get all valid special connection commands
 * @returns {Array} Array of valid command strings
 */
function getValidSpecialCommands() {
  return [...VALID_COMMANDS];
}

module.exports = {
  // Map boundary validation functions
  getMapBoundaries,
  isWithinMapBounds,
  validateMovement,
  mapExists,
  validateCoordinates,
  clampToMapBounds,

  // Location functions
  getLocationByCoords,
  getLocationById,
  getLocationsByMapId,
  getLocationsInArea,
  locationExists,
  isSafeZone,
  getLocationCount,
  findNearestSafeZone,
  parseLocationData,
  updateLocation,

  // Exit functions
  getExitsFromLocation,
  getAvailableDirections,
  getExitInDirection,
  exitExists,
  createExit,
  createBidirectionalExit,
  getExitById,
  deleteExit,
  deleteExitInDirection,
  getExitsToLocation,

  // Direction utilities
  isValidDirection,
  getOppositeDirection,
  getDirectionName,
  parseExitData,

  // Portal functions
  createPortal,
  getPortalById,
  getPortalsAtLocation,
  getPortalDestination,
  portalExistsBetween,
  getAllPortals,
  updatePortal,
  deletePortal,
  activatePortal,
  deactivatePortal,
  canUsePortal,
  parsePortalData,

  // Special connection functions
  createSpecialConnection,
  createBidirectionalSpecialConnection,
  getSpecialConnectionById,
  getSpecialConnectionsFromLocation,
  getSpecialConnectionByCommand,
  findSpecialConnectionsByInput,
  specialConnectionExists,
  updateSpecialConnection,
  deleteSpecialConnection,
  getSpecialConnectionsToLocation,
  revealSpecialConnection,
  hideSpecialConnection,
  canUseSpecialConnection,
  isValidSpecialCommand,
  getValidSpecialCommands,
  parseSpecialConnectionData,

  // Constants
  VALID_DIRECTIONS,
  DIRECTION_NAMES,
  OPPOSITE_DIRECTIONS,
  VALID_COMMANDS
};
