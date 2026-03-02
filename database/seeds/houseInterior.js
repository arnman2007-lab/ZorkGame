/**
 * House Interior Template - Instanced Map Seed
 * Creates a 10x10 grid instanced map representing the interior of a generic house.
 *
 * Room layout (x 0-9, y 0-9):
 *   Entry Hall:     x 3-6, y 0-1   (front door at x 4, y 0)
 *   Dining Room:    x 7-9, y 0-2
 *   Living Room:    x 0-5, y 2-5
 *   Kitchen:        x 6-9, y 3-5
 *   Hallway:        x 3-6, y 6
 *   Master Bedroom: x 0-3, y 6-9
 *   Second Bedroom: x 4-6, y 7-9
 *   Bathroom:       x 7-9, y 6-9
 *   Walls/Corners:  everything else (x 0-2, y 0-1 and x 0-2, y 0)
 *
 * All interior locations are safe zones (houses are non-combat areas).
 * is_instance: true — each player/group gets their own copy.
 */

const MAP_CONFIG = {
  name: 'House Interior',
  description: 'The interior of a modest dwelling. Wooden floorboards creak underfoot, and the smell of hearth smoke hangs in the warm air. Practical furnishings fill each room.',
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
    name: 'Entry Hall',
    type: 'rect',
    x1: 3, y1: 0, x2: 6, y2: 1,
    isSafeZone: true
  },
  {
    name: 'Dining Room',
    type: 'rect',
    x1: 7, y1: 0, x2: 9, y2: 2,
    isSafeZone: true
  },
  {
    name: 'Living Room',
    type: 'rect',
    x1: 0, y1: 2, x2: 5, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Kitchen',
    type: 'rect',
    x1: 6, y1: 3, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Hallway',
    type: 'rect',
    x1: 3, y1: 6, x2: 6, y2: 6,
    isSafeZone: true
  },
  {
    name: 'Master Bedroom',
    type: 'rect',
    x1: 0, y1: 6, x2: 3, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Second Bedroom',
    type: 'rect',
    x1: 4, y1: 7, x2: 6, y2: 9,
    isSafeZone: true
  },
  {
    name: 'Bathroom',
    type: 'rect',
    x1: 7, y1: 6, x2: 9, y2: 9,
    isSafeZone: true
  }
];

/**
 * Named special locations within the house.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 4,
    y: 0,
    title: 'Front Door',
    description: 'The heavy oak front door stands here, fitted with a brass knocker shaped like a lion. A worn doormat reads "Welcome" in faded letters. Cool air seeps in around the frame from outside.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 0,
    title: 'Entry Porch',
    description: 'A small covered porch connects the front door to the entry hall. A row of iron hooks on the wall holds coats and cloaks. Muddy boot prints track across the stone floor.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 3,
    title: 'Fireplace',
    description: 'A broad stone fireplace dominates this corner of the living room. Orange flames crackle in the hearth, casting dancing shadows across the walls. A cast-iron poker and tongs lean against the mantle, which holds a candle and a small clay pipe.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 4,
    title: 'Sitting Area',
    description: 'A pair of well-worn armchairs face the fireplace, separated by a small side table. A half-read book lies open on one armrest and a cold cup of tea sits forgotten on the table.',
    isSafeZone: true
  },
  {
    x: 3,
    y: 3,
    title: 'Bookshelf',
    description: 'A tall oak bookshelf stretches from floor to ceiling, crammed with books of every size. The spines show titles on history, herbalism, astronomy, and a handful of adventure novels. A small folding ladder leans against one end.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 1,
    title: 'Dining Table',
    description: 'A long rectangular dining table of dark oak fills the centre of the dining room. Six chairs surround it, and the table is set for a meal that has yet to be served. The centrepiece is a clay vase of wilting wildflowers.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 0,
    title: 'Sideboard',
    description: 'A heavy wooden sideboard lines the wall near the dining table. Its surface holds a decanter of deep-red wine, several polished pewter cups, and a loaf of bread under a cloth. The drawers below contain cutlery and linens.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 4,
    title: 'Cooking Hearth',
    description: 'A wide cooking hearth takes up most of the kitchen wall. A cast-iron pot hangs over the low flames, and the smell of simmering broth fills the room. A row of copper pots and iron pans hang from hooks above the hearth.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 3,
    title: 'Kitchen Counter',
    description: 'A broad wooden counter runs along the kitchen wall, scarred with years of chopping and kneading. A knife block, a clay mixing bowl, and a bunch of dried herbs tied with twine sit atop it. Crumbs suggest recent bread-making.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 4,
    title: 'Larder',
    description: 'A cool alcove at the back of the kitchen serves as the larder. Shelves hold wheels of hard cheese, sealed crocks of pickled vegetables, salted fish wrapped in cloth, and a string of dried sausages hanging from a hook above.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 7,
    title: 'Master Bed',
    description: 'A large four-poster bed dominates this corner of the master bedroom. Heavy curtains can be drawn around it for privacy and warmth. The mattress is stuffed with goose down, and a quilted blanket lies neatly folded at the foot.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 8,
    title: 'Wardrobe',
    description: 'A tall oak wardrobe stands against the bedroom wall, its doors carved with simple floral patterns. Inside hang several sets of clothes — rough work garments and one finer outfit for market days. The bottom holds a pair of boots and a small locked chest.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 9,
    title: 'Vanity Table',
    description: "A small vanity table and mirror occupy the far corner of the master bedroom. The mirror's silver backing has darkened with age. The table surface holds a hairbrush, a pot of face powder, and a tiny glass bottle of lavender oil.",
    isSafeZone: true
  },
  {
    x: 5,
    y: 8,
    title: 'Guest Bed',
    description: 'A single bed with a simple iron frame fills this corner of the second bedroom. The mattress is thinner than the master bed\'s, but the blankets are clean and neatly tucked. A candle stub and a small prayer book sit on the bedside table.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 7,
    title: 'Toy Chest',
    description: "A painted wooden chest sits against the wall, its lid decorated with faded stars and moons. Inside are wooden carved animals, a cloth doll with button eyes, a spinning top, and a collection of smooth river pebbles. The room's previous occupant was a child.",
    isSafeZone: true
  },
  {
    x: 8,
    y: 7,
    title: 'Bathtub',
    description: 'A copper bathtub on short legs stands in the centre of the bathroom. It is large enough to sit in comfortably. A wooden shelf nearby holds a bar of tallow soap, a rough bathing cloth, and a small mirror on a stand.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 8,
    title: 'Water Barrel',
    description: "A large oak barrel in the corner of the bathroom stores household water, filled by hand from the well outside. A wooden ladle hangs on a hook beside it. The barrel's staves are dark with moisture, and the water within is cool and clear.",
    isSafeZone: true
  },
  {
    x: 4,
    y: 6,
    title: 'Upstairs Landing',
    description: 'The central hallway branches here, connecting the living areas to the bedrooms and bathroom. A simple oil lamp on a wall bracket casts a warm glow over the wooden floor. A rag rug softens the boards underfoot.',
    isSafeZone: true
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Entry Hall': {
    titles: ['Entry Hall', 'Inner Porch'],
    descriptions: [
      'The entry hall connects the front door to the main house. Wooden floorboards are worn smooth from years of foot traffic. A coat rack and umbrella stand sit near the wall.',
      'A modest vestibule between the outdoors and the main living area. Dried flower arrangements in small clay pots add colour to the plain walls.'
    ]
  },
  'Dining Room': {
    titles: ['Dining Room', 'Eating Corner'],
    descriptions: [
      'The dining room smells faintly of beeswax candles and old meals. The wooden floor is swept clean, and a modest painting of a harbour hangs on the wall.',
      'A comfortable corner of the house reserved for mealtimes. Afternoon light falls across the floor from a small window set high in the wall.'
    ]
  },
  'Living Room': {
    titles: ['Living Room', 'Common Room', 'Sitting Room'],
    descriptions: [
      'The living room is the heart of the house — warm, comfortable, and faintly cluttered with the evidence of daily life. Rugs cover the floor and low shelves line the walls.',
      'A relaxed, lived-in space. The furniture is old but well cared for. The smell of pipe smoke and tallow candles mingles pleasantly with the warmth from the nearby fireplace.',
      'Comfortable chairs and small tables are arranged informally around the room. The floorboards creak softly underfoot.'
    ]
  },
  'Kitchen': {
    titles: ['Kitchen', 'Scullery Corner'],
    descriptions: [
      'The kitchen is warm and fragrant with the smell of cooking. Bundles of dried herbs hang from the low ceiling. The floor is stone, easy to clean after a day of food preparation.',
      'A functional working space filled with the tools and stores of domestic life. Worn stone worksurfaces and practical shelving line the walls.'
    ]
  },
  'Hallway': {
    titles: ['Hallway', 'Interior Passage'],
    descriptions: [
      'A short corridor connects the main living areas to the private rooms at the back of the house. A strip of woven rug runs down the middle of the wooden floor.',
      'The hallway is narrow and simply furnished. A small table against the wall holds a candle holder with a burned-down stub and a spare key on a wooden peg.'
    ]
  },
  'Master Bedroom': {
    titles: ['Master Bedroom', 'Bedroom'],
    descriptions: [
      'The master bedroom is quiet and private, separated from the noise of the rest of the house. The ceiling is low and the walls thick, keeping the room cool in summer and warm in winter.',
      'A personal space, tidily kept. The smell of lavender sachets tucked into the bedding lingers in the air. Morning light would filter in through a small shuttered window.'
    ]
  },
  'Second Bedroom': {
    titles: ['Second Bedroom', 'Small Bedroom'],
    descriptions: [
      'A smaller bedroom, simply furnished for a guest or a younger member of the household. The room has a cosy, tucked-away feeling.',
      'The second bedroom is modest but comfortable. The walls have been whitewashed and a small window lets in air during warm months.'
    ]
  },
  'Bathroom': {
    titles: ['Bathroom', 'Washroom'],
    descriptions: [
      'The household bathroom is clean and functional. Hooks on the wall hold drying cloths and the stone floor is slightly damp from recent use.',
      'A private room for washing. The small window is frosted with a piece of thin oiled cloth to allow light without sacrificing privacy.'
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
 * Coordinates outside all defined rooms get a generic "Wall" description.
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
    title: 'House Interior',
    description: 'The interior walls of the house frame this area. Plaster covers rough stone, and the wooden floor meets the wall with a simple skirting board.',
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
 * Seed the house interior instanced map into the database.
 * Creates the map record, then inserts (or updates) all 100 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedHouseInterior(db) {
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
  seedHouseInterior
};
