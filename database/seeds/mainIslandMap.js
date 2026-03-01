/**
 * Main Island Map Seed
 * Defines and creates the main world map: a 1000x1000 grid island
 *
 * Terrain layout:
 *   - Starting Town (center): ~(470-530, 470-530), safe zone
 *   - Northern Mountains: y >= 700
 *   - Eastern Coast: x >= 750 and y < 700
 *   - Western Forest: x < 200 and y < 700
 *   - River (horizontal): y 498-502, x 150-470 and x 530-750
 *   - Roads: connecting town to map edges
 *   - Plains: everything else
 */

const MAP_CONFIG = {
  name: 'Main Island',
  description: 'A vast island containing the known world. Rolling plains stretch across the heartland, dense forests cover the western reaches, rugged mountains dominate the north, and coastal waters lap at the eastern shores. The Starting Town sits at the center of it all.',
  width: 1000,
  height: 1000,
  isInstance: false
};

/**
 * Starting coordinates for new characters
 */
const STARTING_COORDS = {
  x: 500,
  y: 500
};

/**
 * Terrain zone definitions (evaluated in priority order)
 * Zones checked from first to last; first match wins.
 */
const TERRAIN_ZONES = [
  // Starting Town - safe zone centered at (500, 500), radius 30
  {
    name: 'Starting Town',
    type: 'circle',
    centerX: 500,
    centerY: 500,
    radius: 30,
    terrain: 'town',
    isSafeZone: true
  },
  // Roads radiating from town
  {
    name: 'North Road',
    type: 'rect',
    x1: 498, y1: 530, x2: 502, y2: 700,
    terrain: 'road',
    isSafeZone: false
  },
  {
    name: 'South Road',
    type: 'rect',
    x1: 498, y1: 0, x2: 502, y2: 470,
    terrain: 'road',
    isSafeZone: false
  },
  {
    name: 'East Road',
    type: 'rect',
    x1: 530, y1: 498, x2: 750, y2: 502,
    terrain: 'road',
    isSafeZone: false
  },
  {
    name: 'West Road',
    type: 'rect',
    x1: 200, y1: 498, x2: 470, y2: 502,
    terrain: 'road',
    isSafeZone: false
  },
  // River - horizontal band
  {
    name: 'Western River',
    type: 'rect',
    x1: 150, y1: 498, x2: 470, y2: 503,
    terrain: 'water',
    isSafeZone: false
  },
  {
    name: 'Eastern River',
    type: 'rect',
    x1: 530, y1: 498, x2: 750, y2: 503,
    terrain: 'water',
    isSafeZone: false
  },
  // Northern Mountains
  {
    name: 'Northern Mountains',
    type: 'rect',
    x1: 0, y1: 700, x2: 999, y2: 999,
    terrain: 'mountain',
    isSafeZone: false
  },
  // Eastern Coast
  {
    name: 'Eastern Coast',
    type: 'rect',
    x1: 750, y1: 0, x2: 999, y2: 699,
    terrain: 'water',
    isSafeZone: false
  },
  // Western Forest
  {
    name: 'Western Forest',
    type: 'rect',
    x1: 0, y1: 0, x2: 199, y2: 699,
    terrain: 'forest',
    isSafeZone: false
  }
  // Default terrain (plains) for anything not matched above
];

/**
 * Determine terrain type for a given coordinate
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {{ terrain: string, isSafeZone: boolean }}
 */
function getTerrainAt(x, y) {
  for (const zone of TERRAIN_ZONES) {
    if (zone.type === 'circle') {
      const dist = Math.sqrt(Math.pow(x - zone.centerX, 2) + Math.pow(y - zone.centerY, 2));
      if (dist <= zone.radius) {
        return { terrain: zone.terrain, isSafeZone: zone.isSafeZone };
      }
    } else if (zone.type === 'rect') {
      if (x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
        return { terrain: zone.terrain, isSafeZone: zone.isSafeZone };
      }
    }
  }
  // Default: plains
  return { terrain: 'plains', isSafeZone: false };
}

/**
 * Terrain generator function compatible with mapGenerator.generateGridLocations
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {string} Terrain type name
 */
function terrainGenerator(x, y) {
  return getTerrainAt(x, y).terrain;
}

/**
 * Seed the main island map into the database
 * Uses mapGenerator to create the 1000x1000 grid in batches
 * @param {Object} mapGenerator - The mapGenerator utility module
 * @returns {Promise<Object>} Result with map info and location count
 */
async function seedMainIslandMap(mapGenerator) {
  const result = await mapGenerator.generateMap({
    name: MAP_CONFIG.name,
    description: MAP_CONFIG.description,
    width: MAP_CONFIG.width,
    height: MAP_CONFIG.height,
    isInstance: MAP_CONFIG.isInstance,
    generateLocations: true,
    terrainGenerator
  });

  return {
    mapId: result.map.id,
    mapName: result.map.name,
    width: result.map.width,
    height: result.map.height,
    locationsCreated: result.locations ? result.locations.created : 0,
    startingCoords: STARTING_COORDS
  };
}

module.exports = {
  MAP_CONFIG,
  STARTING_COORDS,
  TERRAIN_ZONES,
  getTerrainAt,
  terrainGenerator,
  seedMainIslandMap
};
