/**
 * Mountain Region Seed
 * Defines specific named locations within the Northern Mountains area.
 *
 * The Northern Mountains span x: 0-999, y: 700-999 in the Main Island map.
 * All mountain locations are NOT safe zones and have encounter tables listing
 * the enemies that can be found at each location.
 *
 * Locations range from the foothills (y ~700-749) through mid-mountain
 * (y ~750-849) to the high peaks (y ~850-999).
 */

/**
 * Mountain region boundary definition (matches mainIslandMap Northern Mountains zone)
 */
const MOUNTAIN_BOUNDS = {
  x1: 0,
  y1: 700,
  x2: 999,
  y2: 999
};

/**
 * Basic encounter definitions available in the mountains
 */
const MOUNTAIN_ENCOUNTERS = {
  MOUNTAIN_TROLL:   { name: 'Mountain Troll',   level: 8,  difficulty: 'hard'   },
  STONE_GIANT:      { name: 'Stone Giant',       level: 12, difficulty: 'hard'   },
  HARPY:            { name: 'Harpy',             level: 6,  difficulty: 'medium' },
  CAVE_BEAR:        { name: 'Cave Bear',         level: 7,  difficulty: 'hard'   },
  MOUNTAIN_GOAT:    { name: 'Mountain Goat',     level: 3,  difficulty: 'easy'   },
  FROST_WOLF:       { name: 'Frost Wolf',        level: 5,  difficulty: 'medium' },
  ROCK_ELEMENTAL:   { name: 'Rock Elemental',    level: 10, difficulty: 'hard'   },
  BANDIT_RAIDER:    { name: 'Bandit Raider',     level: 5,  difficulty: 'medium' },
  EAGLE:            { name: 'Giant Eagle',       level: 4,  difficulty: 'medium' },
  ICE_WRAITH:       { name: 'Ice Wraith',        level: 9,  difficulty: 'hard'   }
};

/**
 * Named mountain locations with encounter tables.
 * encounterTable: array of enemy names that can appear at this location.
 * isSafeZone: always false for mountain locations (active combat zone).
 * locationType: sub-classification of the mountain tile.
 */
const MOUNTAIN_LOCATIONS = [
  {
    x: 200,
    y: 710,
    title: 'Mountain Foothills',
    description: 'The terrain rises sharply here as the open plains give way to rocky slopes. Loose stones and patchy scrub cover the ground. Goat trails wind upward between boulders, and the distant peaks are shrouded in cloud.',
    isSafeZone: false,
    locationType: 'foothills',
    encounterTable: ['Mountain Goat', 'Bandit Raider']
  },
  {
    x: 500,
    y: 715,
    title: 'Bandit Lookout',
    description: 'A crumbling stone watchtower perches on a rocky bluff overlooking the plains below. Bandit raiders use this vantage point to spot caravans passing through. Rope ladders and crude rope bridges connect the tower to nearby rocks.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Bandit Raider', 'Bandit Raider']
  },
  {
    x: 800,
    y: 720,
    title: 'Eastern Foothills Pass',
    description: 'A narrow pass between two rocky ridges forms a natural chokepoint at the eastern base of the mountains. Wind funnels through with a low howl. Frost wolves have claimed this pass and attack travelers without warning.',
    isSafeZone: false,
    locationType: 'pass',
    encounterTable: ['Frost Wolf', 'Mountain Goat']
  },
  {
    x: 100,
    y: 740,
    title: 'Rockslide Scar',
    description: 'A massive rockslide has left a wide swath of tumbled boulders and shattered stone across the mountainside. The unstable terrain shifts underfoot. Trolls lurk beneath the larger boulders, ambushing anything that crosses their territory.',
    isSafeZone: false,
    locationType: 'scar',
    encounterTable: ['Mountain Troll', 'Mountain Goat']
  },
  {
    x: 400,
    y: 750,
    title: 'Harpy Nesting Cliffs',
    description: 'Jagged cliff faces pocked with shallow caves mark the nesting grounds of a harpy flock. Bones and shiny trinkets litter the ledges below. The harpies dive and screech at anything that ventures too close to their nests.',
    isSafeZone: false,
    locationType: 'cliffs',
    encounterTable: ['Harpy', 'Harpy']
  },
  {
    x: 650,
    y: 760,
    title: 'Frozen Lake Shore',
    description: 'A small alpine lake lies frozen solid year-round at this elevation. The ice is thick enough to walk on, but pale shapes drift beneath the surface. Ice wraiths haunt the lake\'s edge, drawn by the lingering cold.',
    isSafeZone: false,
    locationType: 'lake',
    encounterTable: ['Ice Wraith', 'Frost Wolf']
  },
  {
    x: 300,
    y: 790,
    title: 'Troll Bridge',
    description: 'An ancient stone bridge spans a deep mountain gorge, its original builders long forgotten. The troll that now calls it home has reinforced the parapet with bones and crude stonework. It demands tribute from all who wish to cross.',
    isSafeZone: false,
    locationType: 'bridge',
    encounterTable: ['Mountain Troll', 'Mountain Troll']
  },
  {
    x: 750,
    y: 800,
    title: 'Eagle Aerie',
    description: 'A broad rocky ledge high on the mountainside serves as the roosting ground for a pair of enormous eagles. Talons have gouged deep marks into the stone. The eagles are fiercely territorial and will attack any intruder without hesitation.',
    isSafeZone: false,
    locationType: 'aerie',
    encounterTable: ['Giant Eagle', 'Giant Eagle']
  },
  {
    x: 150,
    y: 820,
    title: 'Stone Giant\'s Throne',
    description: 'A ring of massive boulders arranged around a flat stone slab forms a crude throne for the stone giant that rules this stretch of the mountain. Crushed remains of previous challengers lie scattered around the clearing.',
    isSafeZone: false,
    locationType: 'landmark',
    encounterTable: ['Stone Giant', 'Rock Elemental']
  },
  {
    x: 500,
    y: 830,
    title: 'The Howling Pass',
    description: 'Wind screams through this narrow mountain pass with near-constant intensity. Snow swirls in the air even in warmer seasons. A pack of frost wolves has made the pass their hunting ground, using the howling wind to mask their approach.',
    isSafeZone: false,
    locationType: 'pass',
    encounterTable: ['Frost Wolf', 'Frost Wolf', 'Frost Wolf']
  },
  {
    x: 850,
    y: 850,
    title: 'Cave Bear Den',
    description: 'A series of natural caves carved into the mountainside by ancient glaciers. The entrance reeks of bear musk, and deep claw marks scar the stone walls. The cave bear within sleeps lightly and wakes to defend its territory with terrifying ferocity.',
    isSafeZone: false,
    locationType: 'cave',
    encounterTable: ['Cave Bear', 'Cave Bear']
  },
  {
    x: 250,
    y: 870,
    title: 'Rock Elemental Field',
    description: 'Strange animate boulders move slowly but purposefully across this high plateau. Their surface is indistinguishable from ordinary rock until they attack. The ground here vibrates with a deep subsonic rumble from below.',
    isSafeZone: false,
    locationType: 'plateau',
    encounterTable: ['Rock Elemental', 'Rock Elemental']
  },
  {
    x: 600,
    y: 900,
    title: 'Summit Approach',
    description: 'The final stretch before the highest peaks is a punishing climb over exposed rock and ice. The air is thin and bitterly cold. Stone giants patrol this area, treating the summit as their sacred territory and attacking all who attempt to ascend.',
    isSafeZone: false,
    locationType: 'slope',
    encounterTable: ['Stone Giant', 'Ice Wraith']
  },
  {
    x: 100,
    y: 940,
    title: 'Glacial Ruins',
    description: 'The remnants of an ancient structure protrude from a glacier near the mountain\'s crest. Ice-encased pillars and half-buried walls hint at a civilization that predates the current age. Ice wraiths drift through the ruins like frozen ghosts.',
    isSafeZone: false,
    locationType: 'ruins',
    encounterTable: ['Ice Wraith', 'Rock Elemental']
  },
  {
    x: 800,
    y: 970,
    title: 'The Frozen Peak',
    description: 'The highest point of the Northern Mountains rises in a jagged spire of ice-sheeted rock. The view from here spans the entire island, but the cold is lethal and the winds ferocious. A stone giant stands sentinel at the peak, ancient and immovable.',
    isSafeZone: false,
    locationType: 'peak',
    encounterTable: ['Stone Giant', 'Ice Wraith', 'Giant Eagle']
  }
];

/**
 * Check whether a coordinate is within the northern mountains bounds
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean} True if within mountain bounds
 */
function isInMountainBounds(x, y) {
  return x >= MOUNTAIN_BOUNDS.x1 && x <= MOUNTAIN_BOUNDS.x2 &&
         y >= MOUNTAIN_BOUNDS.y1 && y <= MOUNTAIN_BOUNDS.y2;
}

/**
 * Get the named mountain location at a specific coordinate, if any
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Location definition or null if no named location at that coord
 */
function getMountainLocationAt(x, y) {
  return MOUNTAIN_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Get all mountain locations of a specific type
 * @param {string} locationType - Type such as 'foothills', 'pass', 'cave', etc.
 * @returns {Array} Array of matching location definitions
 */
function getMountainLocationsByType(locationType) {
  return MOUNTAIN_LOCATIONS.filter(loc => loc.locationType === locationType);
}

/**
 * Get all mountain locations that include a specific enemy in their encounter table
 * @param {string} enemyName - Name of the enemy to search for
 * @returns {Array} Array of locations where this enemy can be encountered
 */
function getMountainLocationsByEncounter(enemyName) {
  return MOUNTAIN_LOCATIONS.filter(loc => loc.encounterTable.includes(enemyName));
}

/**
 * Seed the mountain region named locations into the database.
 * Inserts (or updates) each named location by map_id and coordinates.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @param {number} mapId - The map_id of the Main Island map
 * @returns {Promise<Object>} Result with counts of inserted and updated locations
 */
async function seedMountainRegion(db, mapId) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }
  if (!mapId || typeof mapId !== 'number' || mapId < 1) {
    throw new Error('mapId must be a positive integer');
  }

  let inserted = 0;
  let updated = 0;

  for (const loc of MOUNTAIN_LOCATIONS) {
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
    total: MOUNTAIN_LOCATIONS.length,
    inserted,
    updated
  };
}

module.exports = {
  MOUNTAIN_BOUNDS,
  MOUNTAIN_ENCOUNTERS,
  MOUNTAIN_LOCATIONS,
  isInMountainBounds,
  getMountainLocationAt,
  getMountainLocationsByType,
  getMountainLocationsByEncounter,
  seedMountainRegion
};
