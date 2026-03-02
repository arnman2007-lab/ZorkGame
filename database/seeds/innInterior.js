/**
 * Inn/Tavern Interior - Instanced Map Seed
 * Creates a 10x10 grid instanced map representing the interior of a medieval inn and tavern.
 *
 * Room layout (x 0-9, y 0-9):
 *   Entrance:         x 3-6, y 0       (front door at x 4, y 0)
 *   Bar Counter Area: x 7-9, y 2-5     (bar, taps, spirits shelf — checked before Common Room)
 *   Kitchen:          x 0-1, y 3-5     (inn kitchen — checked before Common Room)
 *   Common Room:      x 0-9, y 1-5     (main tavern floor — catch-all for ground floor)
 *   Upper Hallway:    x 1-8, y 6       (corridor connecting guest rooms)
 *   Guest Room 1:     x 0-3, y 7-9     (western guest room)
 *   Guest Room 2:     x 4-6, y 7-9     (central guest room)
 *   Guest Room 3:     x 7-9, y 7-9     (eastern guest room)
 *   Walls/Corners:    everything else
 *
 * All interior locations are safe zones (inns are non-combat areas).
 * is_instance: true — each inn instance is separate from others.
 */

const MAP_CONFIG = {
  name: 'Inn Interior',
  description: 'The interior of a busy inn. Rushes cover the stone floor, tallow candles flicker in iron sconces, and the smell of roasting meat and spilled ale fills the warm air. Weary travellers rest at rough-hewn tables while the barkeeper wipes down the counter.',
  width: 10,
  height: 10,
  isInstance: true
};

/**
 * Room zone definitions evaluated in priority order (first match wins).
 * type: 'rect' — checks x1 <= x <= x2 and y1 <= y <= y2.
 */
const ROOM_ZONES = [
  {
    name: 'Entrance',
    type: 'rect',
    x1: 3, y1: 0, x2: 6, y2: 0,
    isSafeZone: true
  },
  {
    name: 'Bar Counter Area',
    type: 'rect',
    x1: 7, y1: 2, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Kitchen',
    type: 'rect',
    x1: 0, y1: 3, x2: 1, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Common Room',
    type: 'rect',
    x1: 0, y1: 1, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Upper Hallway',
    type: 'rect',
    x1: 1, y1: 6, x2: 8, y2: 6,
    isSafeZone: true
  },
  {
    name: 'Guest Room 1',
    type: 'rect',
    x1: 0, y1: 7, x2: 3, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Guest Room 2',
    type: 'rect',
    x1: 4, y1: 7, x2: 6, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Guest Room 3',
    type: 'rect',
    x1: 7, y1: 7, x2: 9, y2: 9,
    isSafeZone: true
  }
];

/**
 * Named special locations within the inn.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 4,
    y: 0,
    title: 'Tavern Entrance',
    description: 'The heavy door to the inn stands ajar, letting in a thin draught of night air. A carved wooden sign above reads "The Sleeping Dragon Inn" in faded paint. Boot-worn stone marks the threshold where countless travellers have passed.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 0,
    title: 'Entrance Step',
    description: 'A low stone step leads up into the common room. A bucket of fresh rushes sits beside the door — the innkeeper replaces the floor coverings every few days. The mingled smells of the inn drift out into the night air.',
    isSafeZone: true
  },
  {
    x: 3,
    y: 2,
    title: 'Common Hearth',
    description: 'A wide stone fireplace dominates the centre of the common room wall. A large log burns steadily in the grate, casting a golden glow across the surrounding tables and benches. Iron fire tools hang beside it on a rack. A travelling bard once scorched his cloak sitting too close.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 2,
    title: 'Notice Board',
    description: 'A rough wooden board mounted on the wall is covered with notices, flyers, and scraps of parchment pinned with iron tacks. Bounty posters, lost-property notices, requests for hired help, and the innkeeper\'s own rules for good conduct jostle for space.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 4,
    title: 'Travellers\' Tables',
    description: 'A cluster of long trestle tables and benches fills this corner of the common room. Rings from countless tankards stain the wood, and initials have been carved into the surface by bored patrons over the years. Crumbs and candle wax litter the boards.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 3,
    title: 'Staircase',
    description: 'A wooden staircase leads up to the guest rooms on the upper floor. The treads creak under any weight — the innkeeper claims this is intentional, to hear guests coming and going at night. A rope banister is nailed to the wall for support.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 2,
    title: 'Bar Counter',
    description: 'A long bar counter of dark, scarred oak runs across the width of the serving area. The surface is worn smooth from years of sliding tankards. A row of polished pewter mugs hangs above it on hooks, and a small brass bell sits at one end for calling the barkeeper\'s attention.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 3,
    title: 'Barkeeper\'s Station',
    description: 'The barkeeper\'s position behind the counter, marked by a worn patch of floorboard and a low wooden stool. From here the whole common room is visible. A short-handled club hangs within easy reach under the counter — for troublemakers, the barkeeper says without smiling.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 4,
    title: 'Tap Handles',
    description: 'A row of wooden tap handles protrudes from a large barrel rack fixed to the wall, each connected by leather tubing to a cask behind. Labels scratched into the wood name the ales: Dark Moor Stout, River Wheat Pale, and Old Pilgrim\'s Bitter. The floor beneath is sticky with old spillage.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 5,
    title: 'Spirits Shelf',
    description: 'A set of sturdy shelves holds an assortment of bottles, flagons, and sealed crocks — the inn\'s selection of spirits and wines. Labels vary from neat copperplate to barely legible scrawl. A locked iron box at the bottom shelf holds the barkeeper\'s personal reserve.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 3,
    title: 'Cooking Hearth',
    description: 'A large cooking hearth fills the kitchen wall, with a heavy iron spit over the flames holding a joint of salted pork. Fat drips into a catch-tray below with a rhythmic sizzle. The cook moves with practised efficiency between the fire and the work surfaces.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 4,
    title: 'Kitchen Worktop',
    description: 'A broad wooden worktop runs along the kitchen wall, its surface scarred with countless hours of chopping, kneading, and scrubbing. A row of cleavers and filleting knives is racked above it. Bundles of dried herbs hang from the low ceiling beams overhead.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 5,
    title: 'Pantry Corner',
    description: 'The kitchen pantry occupies a cool alcove, its shelves loaded with sacks of grain, rounds of hard cheese wrapped in cloth, crocks of preserved vegetables, and strings of dried mushrooms. A locked cupboard at eye level holds the inn\'s supply of spices, each one precious.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 6,
    title: 'Upper Landing',
    description: 'The top of the creaking staircase opens onto a narrow corridor connecting the guest rooms. A single oil lamp on a wall bracket gives a dim, warm light. The floorboards here are bare and uneven; guests have learned to step to the sides to avoid the loudest creaks.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 8,
    title: 'Guest Bed (Room 1)',
    description: 'A sturdy bed with a rope-strung frame and a straw mattress takes up most of Room 1. A coarse wool blanket is folded at the foot. The pillow is stuffed with dried lavender to discourage insects. A small candle stub and a hook for hanging a sword belt complete the furnishings.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 8,
    title: 'Guest Bed (Room 2)',
    description: 'Room 2\'s bed is slightly wider than the others, with a frame of seasoned oak and a proper feather mattress — the innkeeper\'s "best room." A small shuttered window overlooks the rear yard. A wash basin and a jug of water sit on a low shelf beside a tallow candle.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 8,
    title: 'Guest Bed (Room 3)',
    description: 'Room 3 is the simplest of the guest rooms: a narrow bed, a hook for belongings, and a small candle stub for light. The ceiling is low and the room close, but the door has a solid bolt. Travellers on a budget call it the "coffin room" without much affection.',
    isSafeZone: true
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Entrance': {
    titles: ['Inn Entrance', 'Tavern Doorway'],
    descriptions: [
      'The entrance to the inn is flanked by a pair of iron torch sconces that cast wavering light across the worn threshold stone. The warmth and noise of the common room beckons from within.',
      'A narrow passageway between the outside world and the tavern proper. Mud and hay tracked in from the road have been swept into a corner. A handwritten list of house rules is tacked to the wall.'
    ]
  },
  'Bar Counter Area': {
    titles: ['Bar Area', 'Behind the Bar'],
    descriptions: [
      'The serving side of the bar is a controlled chaos of barrels, bottles, and pewter mugs. The barkeeper moves between them with practised efficiency, rarely pausing.',
      'The narrow space behind the bar counter smells of spilled ale and wood smoke. Barrels are stacked in tiers against the back wall, each labelled with chalk marks indicating contents and vintage.'
    ]
  },
  'Kitchen': {
    titles: ['Kitchen', 'Inn Kitchen'],
    descriptions: [
      'The inn kitchen is cramped and perpetually hot, filled with the smell of cooking fat, boiling broth, and fresh bread. Every surface has a purpose, and the cook tolerates no idlers underfoot.',
      'A functional space devoted entirely to feeding the inn\'s guests. Clanking iron pots, the rhythmic thud of the cleaver, and the hiss of the fire create a constant backdrop of sound and heat.'
    ]
  },
  'Common Room': {
    titles: ['Common Room', 'Taproom', 'Tavern Floor'],
    descriptions: [
      'The common room hums with conversation, the clink of tankards, and the occasional burst of laughter. Rushes cover the stone floor, and low beams cross the ceiling. Candles in iron holders provide uneven light.',
      'Long wooden tables and benches fill the taproom. The air is thick with pipe smoke, the smell of tallow candles, and the yeasty aroma of ale. A card game is in progress at one corner table.',
      'The heart of the inn, where travellers and locals alike come to eat, drink, and exchange news. The fire crackles in the hearth and the noise of many conversations blurs into a comfortable murmur.'
    ]
  },
  'Upper Hallway': {
    titles: ['Upper Corridor', 'Guest Corridor'],
    descriptions: [
      'A low-ceilinged corridor connects the guest rooms along the upper floor. The floorboards are bare and creak under foot. Numbered wooden plaques mark the guest room doors.',
      'The upper hallway is quiet compared to the taproom below. Muffled snoring from behind one of the doors confirms that some guests have already retired for the night.'
    ]
  },
  'Guest Room 1': {
    titles: ['Guest Room', 'Traveller\'s Room'],
    descriptions: [
      'A small but clean guest room. The walls are whitewashed plaster, slightly yellowed with age. A thin rug covers part of the bare floorboards. A bolt on the inside of the door provides security.',
      'One of the inn\'s letting rooms, simply furnished for overnight travellers. The low ceiling and thick walls make it warmer than expected, and quieter than the common room below.'
    ]
  },
  'Guest Room 2': {
    titles: ['Guest Room', 'Inn Room'],
    descriptions: [
      'A modest guest room with a wooden-framed bed, a small table and stool, and a hook on the wall for hanging gear. A shuttered window lets in a thin strip of outside air.',
      'The room is clean and sparse. The innkeeper changes the bedding weekly and replaces the floor rushes monthly — better than many travellers are used to.'
    ]
  },
  'Guest Room 3': {
    titles: ['Small Guest Room', 'Traveller\'s Bunk'],
    descriptions: [
      'The smallest of the guest rooms, lit by a single candle stub in a clay holder. The bed fits the room with little space to spare. A peg on the wall serves as wardrobe, luggage rack, and weapon hanger.',
      'A tight but serviceable room for a lone traveller. The walls are thin enough to hear the guests next door, but the door bolts firmly and the mattress is clean enough.'
    ]
  }
};

/**
 * Determine which room a coordinate falls in.
 * @param {number} x - X coordinate (0-9)
 * @param {number} y - Y coordinate (0-9)
 * @returns {string|null} Room name or null if outside defined rooms
 */
function getRoomAt(x, y) {
  for (const zone of ROOM_ZONES) {
    if (x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
      return zone.name;
    }
  }
  return null;
}

/**
 * Determine whether a coordinate is a safe zone.
 * All interior locations are safe; coordinates outside defined rooms default to safe.
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {boolean}
 */
function isSafeAt(x, y) {
  for (const zone of ROOM_ZONES) {
    if (x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
      return zone.isSafeZone;
    }
  }
  return true;
}

/**
 * Get the special location definition at a coordinate, if any.
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {Object|null} Special location or null
 */
function getSpecialLocationAt(x, y) {
  return SPECIAL_LOCATIONS.find(loc => loc.x === x && loc.y === y) || null;
}

/**
 * Build the title and description for any coordinate in the 10x10 grid.
 * Special locations take precedence over generic room descriptions.
 * Coordinates outside all defined rooms get a generic "Inn Wall" description.
 * @param {number} x - X coordinate (0-9)
 * @param {number} y - Y coordinate (0-9)
 * @returns {{ title: string, description: string, isSafeZone: boolean }}
 */
function getLocationDataAt(x, y) {
  const special = getSpecialLocationAt(x, y);
  if (special) {
    return { title: special.title, description: special.description, isSafeZone: special.isSafeZone };
  }

  const room = getRoomAt(x, y);
  if (room && ROOM_DESCRIPTIONS[room]) {
    const roomDef = ROOM_DESCRIPTIONS[room];
    const idx = (x + y * 3) % roomDef.descriptions.length;
    const titleIdx = (x + y) % roomDef.titles.length;
    return {
      title: roomDef.titles[titleIdx],
      description: roomDef.descriptions[idx],
      isSafeZone: isSafeAt(x, y)
    };
  }

  // Wall or undefined corner space
  return {
    title: 'Inn Wall',
    description: 'The thick stone walls of the inn frame this area. Plaster covers the rough stonework, darkened with years of smoke from the hearth below. The smell of old ale has soaked into the very mortar.',
    isSafeZone: true
  };
}

/**
 * Generate all 100 location entries for the 10x10 grid.
 * @returns {Array<{ x: number, y: number, title: string, description: string, isSafeZone: boolean }>}
 */
function generateAllLocations() {
  const locations = [];
  for (let y = 0; y < MAP_CONFIG.height; y++) {
    for (let x = 0; x < MAP_CONFIG.width; x++) {
      const data = getLocationDataAt(x, y);
      locations.push({ x, y, ...data });
    }
  }
  return locations;
}

/**
 * Seed the inn/tavern interior instanced map into the database.
 * Creates the map record, then inserts (or updates) all 100 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedInnInterior(db) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('db must be a database pool with a query() method');
  }

  // Insert (or update) the map record
  const mapResult = await db.query(
    `INSERT INTO maps (name, description, width, height, is_instance)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       description = VALUES(description),
       width = VALUES(width),
       height = VALUES(height),
       is_instance = VALUES(is_instance)`,
    [MAP_CONFIG.name, MAP_CONFIG.description, MAP_CONFIG.width, MAP_CONFIG.height, MAP_CONFIG.isInstance]
  );

  let mapId;
  if (mapResult.insertId) {
    mapId = mapResult.insertId;
  } else {
    // Map already existed — retrieve its id
    const [rows] = await db.query('SELECT id FROM maps WHERE name = ?', [MAP_CONFIG.name]);
    mapId = rows[0].id;
  }

  // Insert all 100 grid locations
  const locations = generateAllLocations();
  let inserted = 0;
  let updated = 0;

  for (const loc of locations) {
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
      updated++;
    }
  }

  return {
    mapId,
    total: locations.length,
    inserted,
    updated
  };
}

module.exports = {
  MAP_CONFIG,
  ROOM_ZONES,
  SPECIAL_LOCATIONS,
  ROOM_DESCRIPTIONS,
  getRoomAt,
  isSafeAt,
  getSpecialLocationAt,
  getLocationDataAt,
  generateAllLocations,
  seedInnInterior
};
