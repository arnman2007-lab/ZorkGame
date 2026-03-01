/**
 * Forest Area Seed
 * Defines specific named locations within the Western Forest area.
 *
 * The Western Forest spans x: 0-199, y: 0-699 in the Main Island map.
 * All forest locations are NOT safe zones and have encounter tables listing
 * the basic enemies that can be found at each location.
 *
 * Locations range from the forest edge (x ~150-199) through mid-forest
 * (x ~80-149) to the deep forest (x ~0-79).
 */

/**
 * Forest area boundary definition (matches mainIslandMap Western Forest zone)
 */
const FOREST_BOUNDS = {
  x1: 0,
  y1: 0,
  x2: 199,
  y2: 699
};

/**
 * Basic encounter definitions available in the forest
 */
const FOREST_ENCOUNTERS = {
  FOREST_WOLF:   { name: 'Forest Wolf',   level: 2, difficulty: 'easy'   },
  GIANT_SPIDER:  { name: 'Giant Spider',  level: 3, difficulty: 'easy'   },
  FOREST_GOBLIN: { name: 'Forest Goblin', level: 2, difficulty: 'easy'   },
  WILD_BOAR:     { name: 'Wild Boar',     level: 4, difficulty: 'medium' },
  THORN_BEETLE:  { name: 'Thorn Beetle',  level: 2, difficulty: 'easy'   },
  TIMBER_BAT:    { name: 'Timber Bat',    level: 1, difficulty: 'easy'   },
  SNAPPING_VINE: { name: 'Snapping Vine', level: 5, difficulty: 'medium' },
  BLACK_BEAR:    { name: 'Black Bear',    level: 6, difficulty: 'hard'   },
  GOBLIN_SCOUT:  { name: 'Goblin Scout',  level: 3, difficulty: 'easy'   },
  FOREST_SPRITE: { name: 'Forest Sprite', level: 4, difficulty: 'medium' }
};

/**
 * Named forest locations with encounter tables.
 * encounterTable: array of enemy names that can appear at this location.
 * isSafeZone: always false for forest locations (active combat zone).
 * locationType: sub-classification of the forest tile.
 */
const FOREST_LOCATIONS = [
  {
    x: 190,
    y: 500,
    title: 'Forest Edge Trail',
    description: 'A narrow path where the open plains give way to shadowed woodland. Thin trees and shrubs line the trail. Small creatures rustle in the undergrowth — this is a gentle introduction to the dangers of the western forest.',
    isSafeZone: false,
    locationType: 'trail',
    encounterTable: ['Timber Bat', 'Thorn Beetle']
  },
  {
    x: 185,
    y: 350,
    title: 'Forest Entry Clearing',
    description: 'A small clearing just inside the treeline where sunlight still breaks through. Goblin tracks cross the muddy ground here. Travelers often stop to check their weapons before pressing deeper into the forest.',
    isSafeZone: false,
    locationType: 'clearing',
    encounterTable: ['Forest Goblin', 'Timber Bat']
  },
  {
    x: 170,
    y: 600,
    title: 'Mossy Hollow',
    description: 'A low depression in the forest floor carpeted with thick green moss and fallen logs. Beetles and small creatures thrive in the damp earth. The hollow\'s soft ground muffles sound — ideal for an ambush.',
    isSafeZone: false,
    locationType: 'hollow',
    encounterTable: ['Thorn Beetle', 'Forest Wolf']
  },
  {
    x: 155,
    y: 250,
    title: 'Old Fallen Tree',
    description: 'A massive ancient tree has toppled across the forest floor, its roots tearing up a mound of earth. The rotting trunk provides shelter for bats and beetles. The area feels alive with hidden movement.',
    isSafeZone: false,
    locationType: 'landmark',
    encounterTable: ['Timber Bat', 'Thorn Beetle', 'Giant Spider']
  },
  {
    x: 130,
    y: 480,
    title: 'Wolf Den',
    description: 'Bones and scattered fur mark the clearing around a rocky outcrop where wolves have made their den. A strong musk hangs in the air. The pack uses this area as a base and will defend it aggressively.',
    isSafeZone: false,
    locationType: 'den',
    encounterTable: ['Forest Wolf', 'Forest Wolf']
  },
  {
    x: 120,
    y: 200,
    title: 'Spider\'s Web Clearing',
    description: 'Thick silver webs stretch between the trees in every direction, some spanning entire branches overhead. Wrapped bundles hang from the threads — remnants of previous prey. Giant spiders lurk at the edges of the clearing.',
    isSafeZone: false,
    locationType: 'clearing',
    encounterTable: ['Giant Spider', 'Giant Spider']
  },
  {
    x: 110,
    y: 620,
    title: 'Bramble Passage',
    description: 'Dense thornbushes press close on both sides of a barely passable trail. Your clothing catches on barbs as you squeeze through. Goblins often use the brambles as cover for quick ambushes on passing travelers.',
    isSafeZone: false,
    locationType: 'trail',
    encounterTable: ['Forest Goblin', 'Goblin Scout']
  },
  {
    x: 100,
    y: 380,
    title: 'Abandoned Woodcutter\'s Camp',
    description: 'A collapsed lean-to and rusted axe are all that remain of what was once a logging camp. The forest has begun to reclaim the site with creeping vines and young saplings. Wild boars root through the debris.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Wild Boar', 'Forest Wolf']
  },
  {
    x: 90,
    y: 100,
    title: 'Ancient Oak Grove',
    description: 'Enormous oaks with trunks wider than three men stretch toward the sky, their canopy blocking most of the light. The air is still and heavy with age. This ancient grove hides more than ordinary woodland dangers.',
    isSafeZone: false,
    locationType: 'grove',
    encounterTable: ['Forest Wolf', 'Giant Spider', 'Wild Boar']
  },
  {
    x: 80,
    y: 550,
    title: 'Goblin Ambush Point',
    description: 'Scattered sharpened stakes and crude pit traps reveal a goblin defensive position. Lookout posts built from lashed branches overlook the approach paths. Goblin scouts patrol this area constantly, alert for easy prey.',
    isSafeZone: false,
    locationType: 'goblin_camp',
    encounterTable: ['Goblin Scout', 'Forest Goblin', 'Forest Goblin']
  },
  {
    x: 70,
    y: 300,
    title: 'Whispering Willows',
    description: 'Long willow branches hang like curtains in this eerily quiet section of the forest. Strange whispers seem to drift between the branches when the wind picks up. Forest sprites are said to inhabit these woods, luring travelers astray.',
    isSafeZone: false,
    locationType: 'grove',
    encounterTable: ['Forest Sprite', 'Snapping Vine']
  },
  {
    x: 60,
    y: 650,
    title: 'Dark Thicket',
    description: 'Vegetation grows so densely here that almost no light reaches the forest floor. The constant rustling from all sides is deeply unsettling. Only experienced adventurers should venture into this shadow-drenched area.',
    isSafeZone: false,
    locationType: 'thicket',
    encounterTable: ['Black Bear', 'Snapping Vine']
  },
  {
    x: 50,
    y: 450,
    title: 'Forest Shrine',
    description: 'A crumbling stone altar overgrown with vines stands in a small clearing. Ancient runes are carved into its mossy surface, their meaning lost to time. Despite an air of quiet reverence here, the surrounding forest remains dangerous.',
    isSafeZone: false,
    locationType: 'shrine',
    encounterTable: ['Forest Sprite', 'Giant Spider']
  },
  {
    x: 40,
    y: 150,
    title: 'Hidden Glade',
    description: 'A peaceful-looking glade hidden deep in the forest, accessible through a narrow gap in the undergrowth. A sparkling stream runs through the center. Bears come here to drink from the stream — and to defend their territory fiercely.',
    isSafeZone: false,
    locationType: 'glade',
    encounterTable: ['Black Bear', 'Wild Boar']
  },
  {
    x: 20,
    y: 400,
    title: 'Forest Watcher\'s Perch',
    description: 'The ruins of a ranger outpost cling to the side of a large boulder deep in the forest. From this elevated position, a ranger once watched over the western woods. Now only wolves and bears patrol below the crumbling tower.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Forest Wolf', 'Black Bear']
  }
];

/**
 * Check whether a coordinate is within the western forest bounds
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if within forest bounds
 */
function isInForestBounds(x, y) {
  return x >= FOREST_BOUNDS.x1 && x <= FOREST_BOUNDS.x2 &&
         y >= FOREST_BOUNDS.y1 && y <= FOREST_BOUNDS.y2;
}

/**
 * Get the named forest location at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Location definition or null if no named location at that coord
 */
function getForestLocationAt(x, y) {
  return FOREST_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all forest locations of a specific type
 * @param {string} locationType - Type such as 'trail', 'clearing', 'grove', etc.
 * @returns {Array} Array of matching location definitions
 */
function getForestLocationsByType(locationType) {
  return FOREST_LOCATIONS.filter(loc => loc.locationType === locationType);
}

/**
 * Get all forest locations that include a specific enemy in their encounter table
 * @param {string} enemyName - Name of the enemy to search for
 * @returns {Array} Array of locations where this enemy can be encountered
 */
function getForestLocationsByEncounter(enemyName) {
  return FOREST_LOCATIONS.filter(loc => loc.encounterTable.includes(enemyName));
}

/**
 * Seed the forest area named locations into the database.
 * Inserts (or updates) each named location by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and updated locations
 */
async function seedForestArea(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of FOREST_LOCATIONS) {
    const result = await db.query(
      `INSERT INTO locations (map_id, x_coord, y_coord, title, description, is_safe_zone)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         description = VALUES(description),
         is_safe_zone = VALUES(is_safe_zone)`,
      [mapId, loc.x, loc.y, loc.title, loc.description, loc.isSafeZone]
    );

    if (result.affectedRows === 1) {
      inserted++;
    } else if (result.affectedRows === 2) {
      // ON DUPLICATE KEY UPDATE affects 2 rows when updating
      updated++;
    }
  }

  return {
    total: FOREST_LOCATIONS.length,
    inserted,
    updated
  };
}

module.exports = {
  FOREST_BOUNDS,
  FOREST_ENCOUNTERS,
  FOREST_LOCATIONS,
  isInForestBounds,
  getForestLocationAt,
  getForestLocationsByType,
  getForestLocationsByEncounter,
  seedForestArea
};
