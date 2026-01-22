/**
 * Map Generator Utility
 * Creates grid-based maps with locations for the game world
 */

const db = require('../database');

/**
 * Default terrain types for procedural generation
 */
const TERRAIN_TYPES = {
  PLAINS: {
    name: 'plains',
    titlePrefix: 'Open Plains',
    descriptions: [
      'A vast expanse of rolling grasslands stretches before you.',
      'Tall grass sways gently in the breeze.',
      'The open plains offer a clear view in all directions.',
      'Wildflowers dot the grassy landscape.'
    ]
  },
  FOREST: {
    name: 'forest',
    titlePrefix: 'Dense Forest',
    descriptions: [
      'Towering trees form a canopy overhead, filtering the light.',
      'The forest is thick with undergrowth and fallen leaves.',
      'Ancient oaks and maples surround you on all sides.',
      'Birdsong echoes through the wooded area.'
    ]
  },
  MOUNTAIN: {
    name: 'mountain',
    titlePrefix: 'Mountain Path',
    descriptions: [
      'Rocky terrain makes travel difficult here.',
      'The mountain path winds between large boulders.',
      'A steep incline challenges your footing.',
      'The air grows thin as the elevation increases.'
    ]
  },
  WATER: {
    name: 'water',
    titlePrefix: 'Riverside',
    descriptions: [
      'A river flows gently past this location.',
      'Crystal clear water reflects the sky above.',
      'The sound of running water fills the air.',
      'Smooth stones line the riverbank.'
    ]
  },
  TOWN: {
    name: 'town',
    titlePrefix: 'Town Square',
    descriptions: [
      'The bustling center of town life surrounds you.',
      'Cobblestone streets lead in various directions.',
      'Merchants hawk their wares from nearby stalls.',
      'Townsfolk go about their daily business.'
    ]
  },
  ROAD: {
    name: 'road',
    titlePrefix: 'Dirt Road',
    descriptions: [
      'A well-worn path leads through the area.',
      'Wagon tracks mark this frequently traveled route.',
      'The road continues on into the distance.',
      'Signs of previous travelers are evident here.'
    ]
  }
};

/**
 * Get a random element from an array
 * @param {Array} arr - Array to pick from
 * @returns {*} Random element
 */
function randomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate a location title based on coordinates and terrain
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @param {string} terrainType - Type of terrain
 * @param {Object} options - Additional options
 * @returns {string} Generated title
 */
function generateLocationTitle(x, y, terrainType, options = {}) {
  const terrain = TERRAIN_TYPES[terrainType.toUpperCase()] || TERRAIN_TYPES.PLAINS;

  if (options.customTitle) {
    return options.customTitle;
  }

  return `${terrain.titlePrefix} [${x}, ${y}]`;
}

/**
 * Generate a location description based on terrain type
 * @param {string} terrainType - Type of terrain
 * @param {Object} options - Additional options
 * @returns {string} Generated description
 */
function generateLocationDescription(terrainType, options = {}) {
  if (options.customDescription) {
    return options.customDescription;
  }

  const terrain = TERRAIN_TYPES[terrainType.toUpperCase()] || TERRAIN_TYPES.PLAINS;
  return randomElement(terrain.descriptions);
}

/**
 * Create a new map in the database
 * @param {Object} mapData - Map configuration
 * @param {string} mapData.name - Unique name for the map
 * @param {string} [mapData.description] - Map description
 * @param {number} [mapData.width=100] - Map width
 * @param {number} [mapData.height=100] - Map height
 * @param {boolean} [mapData.isInstance=false] - Whether this is an instanced map
 * @returns {Promise<Object>} Created map object with id
 */
async function createMap(mapData) {
  const {
    name,
    description = '',
    width = 100,
    height = 100,
    isInstance = false
  } = mapData;

  if (!name || typeof name !== 'string') {
    throw new Error('Map name is required');
  }

  if (width < 1 || height < 1) {
    throw new Error('Map dimensions must be at least 1x1');
  }

  if (width > 10000 || height > 10000) {
    throw new Error('Map dimensions cannot exceed 10000x10000');
  }

  const result = await db.query(
    `INSERT INTO maps (name, description, width, height, is_instance)
     VALUES (?, ?, ?, ?, ?)`,
    [name.trim(), description, width, height, isInstance]
  );

  return {
    id: result.insertId,
    name: name.trim(),
    description,
    width,
    height,
    isInstance
  };
}

/**
 * Create a single location within a map
 * @param {Object} locationData - Location configuration
 * @param {number} locationData.mapId - ID of the map this location belongs to
 * @param {number} locationData.x - X coordinate
 * @param {number} locationData.y - Y coordinate
 * @param {string} locationData.title - Location title
 * @param {string} [locationData.description] - Location description
 * @param {boolean} [locationData.isSafeZone=false] - Whether this is a safe zone
 * @returns {Promise<Object>} Created location object with id
 */
async function createLocation(locationData) {
  const {
    mapId,
    x,
    y,
    title,
    description = '',
    isSafeZone = false
  } = locationData;

  if (!mapId || typeof mapId !== 'number') {
    throw new Error('Map ID is required');
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    throw new Error('Coordinates must be numbers');
  }

  if (!title || typeof title !== 'string') {
    throw new Error('Location title is required');
  }

  const result = await db.query(
    `INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [mapId, x, y, title.trim(), description, isSafeZone]
  );

  return {
    id: result.insertId,
    mapId,
    x,
    y,
    title: title.trim(),
    description,
    isSafeZone
  };
}

/**
 * Create multiple locations in batch for efficiency
 * @param {number} mapId - ID of the map
 * @param {Array<Object>} locations - Array of location data objects
 * @returns {Promise<Object>} Result with count of created locations
 */
async function createLocationsBatch(mapId, locations) {
  if (!mapId || typeof mapId !== 'number') {
    throw new Error('Map ID is required');
  }

  if (!Array.isArray(locations) || locations.length === 0) {
    return { created: 0 };
  }

  // Build batch insert query
  const values = [];
  const placeholders = [];

  for (const loc of locations) {
    const title = loc.title || generateLocationTitle(loc.x, loc.y, loc.terrain || 'plains');
    const description = loc.description || generateLocationDescription(loc.terrain || 'plains');
    const isSafeZone = loc.isSafeZone || false;

    values.push(mapId, loc.x, loc.y, title, description, isSafeZone);
    placeholders.push('(?, ?, ?, ?, ?, ?)');
  }

  const sql = `
    INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone)
    VALUES ${placeholders.join(', ')}
  `;

  const result = await db.query(sql, values);

  return {
    created: result.affectedRows || locations.length,
    firstId: result.insertId
  };
}

/**
 * Generate a rectangular grid of locations for a map
 * @param {number} mapId - ID of the map
 * @param {Object} options - Generation options
 * @param {number} [options.startX=0] - Starting X coordinate
 * @param {number} [options.startY=0] - Starting Y coordinate
 * @param {number} options.width - Width of the grid
 * @param {number} options.height - Height of the grid
 * @param {string} [options.defaultTerrain='plains'] - Default terrain type
 * @param {boolean} [options.isSafeZone=false] - Whether all locations are safe zones
 * @param {Function} [options.terrainGenerator] - Custom function to determine terrain at each coordinate
 * @returns {Promise<Object>} Result with count of created locations
 */
async function generateGridLocations(mapId, options) {
  const {
    startX = 0,
    startY = 0,
    width,
    height,
    defaultTerrain = 'plains',
    isSafeZone = false,
    terrainGenerator = null
  } = options;

  if (!width || !height || width < 1 || height < 1) {
    throw new Error('Width and height must be positive numbers');
  }

  // Build location data
  const locations = [];

  for (let y = startY; y < startY + height; y++) {
    for (let x = startX; x < startX + width; x++) {
      const terrain = terrainGenerator
        ? terrainGenerator(x, y)
        : defaultTerrain;

      locations.push({
        x,
        y,
        terrain,
        isSafeZone
      });
    }
  }

  // Insert in batches of 500 for large grids
  const BATCH_SIZE = 500;
  let totalCreated = 0;
  let firstId = null;

  for (let i = 0; i < locations.length; i += BATCH_SIZE) {
    const batch = locations.slice(i, i + BATCH_SIZE);
    const result = await createLocationsBatch(mapId, batch);
    totalCreated += result.created;

    if (firstId === null) {
      firstId = result.firstId;
    }
  }

  return {
    created: totalCreated,
    firstId,
    width,
    height,
    totalCells: width * height
  };
}

/**
 * Generate a complete map with locations
 * @param {Object} config - Map and location configuration
 * @param {string} config.name - Map name
 * @param {string} [config.description] - Map description
 * @param {number} config.width - Map width
 * @param {number} config.height - Map height
 * @param {boolean} [config.isInstance=false] - Whether this is an instanced map
 * @param {boolean} [config.generateLocations=true] - Whether to generate location grid
 * @param {string} [config.defaultTerrain='plains'] - Default terrain type
 * @param {boolean} [config.isSafeZone=false] - Whether all locations are safe zones
 * @param {Function} [config.terrainGenerator] - Custom terrain generator function
 * @returns {Promise<Object>} Created map with location generation result
 */
async function generateMap(config) {
  const {
    name,
    description = '',
    width,
    height,
    isInstance = false,
    generateLocations = true,
    defaultTerrain = 'plains',
    isSafeZone = false,
    terrainGenerator = null
  } = config;

  // Create the map first
  const map = await createMap({
    name,
    description,
    width,
    height,
    isInstance
  });

  let locationsResult = null;

  // Generate locations if requested
  if (generateLocations) {
    locationsResult = await generateGridLocations(map.id, {
      startX: 0,
      startY: 0,
      width,
      height,
      defaultTerrain,
      isSafeZone,
      terrainGenerator
    });
  }

  return {
    map,
    locations: locationsResult
  };
}

/**
 * Generate an instanced map (smaller, typically for buildings/dungeons)
 * @param {Object} config - Instance configuration
 * @param {string} config.name - Instance name
 * @param {string} [config.description] - Instance description
 * @param {number} [config.width=10] - Instance width (default 10 for interiors)
 * @param {number} [config.height=10] - Instance height
 * @param {string} [config.defaultTerrain='town'] - Default terrain type
 * @param {boolean} [config.isSafeZone=true] - Whether all locations are safe zones (default true for instances)
 * @returns {Promise<Object>} Created instance with location generation result
 */
async function generateInstance(config) {
  return generateMap({
    ...config,
    width: config.width || 10,
    height: config.height || 10,
    isInstance: true,
    defaultTerrain: config.defaultTerrain || 'town',
    isSafeZone: config.isSafeZone !== undefined ? config.isSafeZone : true
  });
}

/**
 * Get a map by ID with optional location count
 * @param {number} mapId - Map ID
 * @returns {Promise<Object|null>} Map object or null if not found
 */
async function getMapById(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return null;
  }

  const map = await db.queryOne(
    `SELECT m.*, COUNT(l.id) as location_count
     FROM maps m
     LEFT JOIN locations l ON l.map_id = m.id
     WHERE m.id = ?
     GROUP BY m.id`,
    [mapId]
  );

  if (!map) {
    return null;
  }

  return {
    id: map.id,
    name: map.name,
    description: map.description,
    width: map.width,
    height: map.height,
    isInstance: Boolean(map.is_instance),
    locationCount: map.location_count,
    createdAt: map.created_at
  };
}

/**
 * Get a map by name
 * @param {string} mapName - Map name
 * @returns {Promise<Object|null>} Map object or null if not found
 */
async function getMapByName(mapName) {
  if (!mapName || typeof mapName !== 'string') {
    return null;
  }

  const map = await db.queryOne(
    `SELECT m.*, COUNT(l.id) as location_count
     FROM maps m
     LEFT JOIN locations l ON l.map_id = m.id
     WHERE m.name = ?
     GROUP BY m.id`,
    [mapName.trim()]
  );

  if (!map) {
    return null;
  }

  return {
    id: map.id,
    name: map.name,
    description: map.description,
    width: map.width,
    height: map.height,
    isInstance: Boolean(map.is_instance),
    locationCount: map.location_count,
    createdAt: map.created_at
  };
}

/**
 * Get all maps with optional filtering
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.instancesOnly] - Only return instanced maps
 * @param {boolean} [options.worldMapsOnly] - Only return world maps (not instances)
 * @returns {Promise<Array>} Array of map objects
 */
async function getAllMaps(options = {}) {
  let whereClause = '';
  const params = [];

  if (options.instancesOnly) {
    whereClause = 'WHERE m.is_instance = TRUE';
  } else if (options.worldMapsOnly) {
    whereClause = 'WHERE m.is_instance = FALSE';
  }

  const maps = await db.query(
    `SELECT m.*, COUNT(l.id) as location_count
     FROM maps m
     LEFT JOIN locations l ON l.map_id = m.id
     ${whereClause}
     GROUP BY m.id
     ORDER BY m.name ASC`,
    params
  );

  return maps.map(map => ({
    id: map.id,
    name: map.name,
    description: map.description,
    width: map.width,
    height: map.height,
    isInstance: Boolean(map.is_instance),
    locationCount: map.location_count,
    createdAt: map.created_at
  }));
}

/**
 * Delete a map and all its locations (cascade)
 * @param {number} mapId - Map ID to delete
 * @returns {Promise<boolean>} True if map was deleted
 */
async function deleteMap(mapId) {
  if (!mapId || typeof mapId !== 'number') {
    return false;
  }

  const result = await db.query(
    'DELETE FROM maps WHERE id = ?',
    [mapId]
  );

  return result.affectedRows > 0;
}

/**
 * Check if coordinates are within map bounds
 * @param {number} mapId - Map ID
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Promise<boolean>} True if coordinates are within bounds
 */
async function isWithinMapBounds(mapId, x, y) {
  const map = await getMapById(mapId);

  if (!map) {
    return false;
  }

  return x >= 0 && x < map.width && y >= 0 && y < map.height;
}

module.exports = {
  // Constants
  TERRAIN_TYPES,

  // Utility functions
  randomElement,
  generateLocationTitle,
  generateLocationDescription,

  // Map CRUD operations
  createMap,
  getMapById,
  getMapByName,
  getAllMaps,
  deleteMap,

  // Location operations
  createLocation,
  createLocationsBatch,
  generateGridLocations,

  // High-level generators
  generateMap,
  generateInstance,

  // Validation
  isWithinMapBounds
};
