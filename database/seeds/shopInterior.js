/**
 * Shop Interior - Instanced Map Seed
 * Creates a 10x10 grid instanced map representing the interior of a generic merchant shop.
 *
 * Room layout (x 0-9, y 0-9):
 *   Shopfront:      x 0-9,  y 0-1   (entrance and window display area)
 *   Main Floor:     x 0-9,  y 2-5   (main shopping/display area)
 *   Service Counter:x 0-9,  y 6     (transaction counter — full-width row)
 *   Storage Room:   x 0-4,  y 7-9   (back stockroom)
 *   Owner's Office: x 5-9,  y 7-9   (shopkeeper's private workspace)
 *
 * All interior locations are safe zones (shops are non-combat areas).
 * is_instance: true — each shop instance is separate from others.
 */

const MAP_CONFIG = {
  name: 'Shop Interior',
  description: 'A well-kept merchant shop. Wooden shelves line the walls, display cases show the wares, and the smell of wood polish and leather mingles with a faint hint of pipe smoke from the back room.',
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
    name: 'Shopfront',
    type: 'rect',
    x1: 0, y1: 0, x2: 9, y2: 1,
    isSafeZone: true
  },
  {
    name: 'Main Floor',
    type: 'rect',
    x1: 0, y1: 2, x2: 9, y2: 5,
    isSafeZone: true
  },
  {
    name: 'Service Counter',
    type: 'rect',
    x1: 0, y1: 6, x2: 9, y2: 6,
    isSafeZone: true
  },
  {
    name: 'Storage Room',
    type: 'rect',
    x1: 0, y1: 7, x2: 4, y2: 9,
    isSafeZone: true
  },
  {
    name: "Owner's Office",
    type: 'rect',
    x1: 5, y1: 7, x2: 9, y2: 9,
    isSafeZone: true
  }
];

/**
 * Named special locations within the shop.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 4,
    y: 0,
    title: 'Shop Entrance',
    description: "The shop's front door stands here, its upper half fitted with small panes of wavy glass. A brass bell above the door jangles whenever someone enters or leaves. A painted sign on the glass reads 'OPEN' in neat block letters.",
    isSafeZone: true
  },
  {
    x: 5,
    y: 0,
    title: 'Display Window',
    description: 'A wide front window faces the street, its broad sill dressed with selected wares to catch the eye of passing customers. A painted price card leans against each item. Afternoon light streams in and catches the dust motes drifting through the air.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 0,
    title: 'Shop Sign Post',
    description: "Just inside the entrance, a painted wooden board lists the shop's name and specialities in gilded lettering. Below it hangs a smaller chalk-board showing today's special offers, updated each morning in a careful hand.",
    isSafeZone: true
  },
  {
    x: 2,
    y: 1,
    title: 'Notice Board',
    description: 'A cork notice board mounted on the wall near the entrance carries a patchwork of pinned announcements — buy-back prices, upcoming stock arrivals, guild discount notices, and a handwritten card offering reward for information on stolen goods.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 1,
    title: 'Bargain Bin',
    description: 'A wide wooden barrel near the entrance overflows with mismatched goods — chipped mugs, frayed rope, half-used candles, and assorted odds and ends. A hand-lettered sign above reads "BARGAIN BIN — Everything 1 copper." A surprising find occasionally turns up here.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 2,
    title: 'Weapon Rack',
    description: 'A long rack of iron brackets holds an assortment of bladed weapons — short swords, hand axes, a brace of hunting knives, and a pair of spears with leather-wrapped hafts. Each weapon is oiled and sheathed. A small tag on each states its price and any special properties.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 2,
    title: 'Armour Stand',
    description: "A dressed wooden mannequin stands in the corner wearing a complete set of the shop's finest armour — polished iron plates over quilted padding, with a visored helmet perched on top. Surrounding shelves display individual pieces: bracers, pauldrons, greaves, and shields of various sizes.",
    isSafeZone: true
  },
  {
    x: 4,
    y: 3,
    title: 'Display Case',
    description: 'A glass-topped display case occupies the centre of the shop floor. Inside, secured behind locked glass, lie the most valuable items: enchanted rings, finely crafted amulets, a silver-hilted dagger, and a small vial of something that glows faintly blue. The shopkeeper keeps the key.',
    isSafeZone: true
  },
  {
    x: 0,
    y: 3,
    title: 'Potion Shelf',
    description: 'A dedicated shelf unit holds row upon row of stoppered glass vials and clay bottles. Each is labelled in a precise hand: healing draughts in red, mana potions in blue, antidotes in green, and a few amber-coloured bottles marked simply "Stamina." The shelf smells faintly of herbs and alchemical reagents.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 3,
    title: 'Scroll Rack',
    description: 'A tall wooden rack holds a collection of rolled parchments in labelled pigeonholes. Spell scrolls, maps, recipe sheets, and identification writs are sorted by category. A small wax seal authenticates each scroll. A ladder on wheels allows access to the higher pigeonholes.',
    isSafeZone: true
  },
  {
    x: 3,
    y: 5,
    title: 'General Goods Shelf',
    description: 'A broad shelf unit stocks the everyday necessities of adventuring life: coils of rope, iron rations, blank parchment, torches, flint-and-steel pouches, canteens, and small sacks of trail mix. Prices are chalked directly onto the edge of each shelf.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 5,
    title: 'Tool Rack',
    description: 'A pegboard wall displays an assortment of practical tools: lockpicks in a leather roll, coils of wire, crowbars, hand saws, hammers, and a set of glass-cutting tools. A small card notes "Thieves\' tools sold for legitimate purposes only." The shopkeeper winks when asked.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 6,
    title: 'Customer Counter',
    description: 'A long wooden counter stretches across the shop, separating the sales floor from the working area behind. The counter surface is smooth from years of transactions. A brass scale for weighing coins sits at one end, and a ledger lies open nearby. This is where you approach to make purchases or sell your own goods.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 6,
    title: 'Back Counter',
    description: 'The staff side of the counter is a busier workspace — ink-stained ledgers, a stack of pricing tags, a pot of glue, a key ring on a hook, and several parcels waiting to be wrapped. A small oil lamp illuminates the work area during dim hours. The shopkeeper moves efficiently behind this counter.',
    isSafeZone: true
  },
  {
    x: 1,
    y: 8,
    title: 'Crate Stack',
    description: "A stack of heavy wooden crates fills this corner of the stockroom. Each crate is stencilled with its contents: 'IRON INGOTS,' 'LEATHER HIDES,' 'GRAIN SACKS.' The crates are secured with rope and waiting to be unpacked onto the shop shelves. The smell of sawdust and raw goods is strong here.",
    isSafeZone: true
  },
  {
    x: 3,
    y: 7,
    title: 'Supply Shelves',
    description: 'Floor-to-ceiling wooden shelves line the stockroom wall, packed with organised reserve stock — duplicate weapons, extra armour pieces, bulk quantities of consumables, and a section for returned or damaged goods awaiting repair. Labels and tallies keep track of inventory levels.',
    isSafeZone: true
  },
  {
    x: 4,
    y: 7,
    title: 'Back Door',
    description: 'A heavy rear door provides a delivery entrance from the alley behind the shop. Iron bolts secure it from the inside. Scuff marks on the floor show where deliveries are regularly dragged through. A small peephole at eye level allows the shopkeeper to check who is knocking before opening.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 8,
    title: "Shopkeeper's Desk",
    description: "A sturdy oak desk occupies the corner of the owner's office, its surface covered in the organised chaos of commerce: receipts, order forms, a quill and ink, and a well-thumbed copy of 'The Merchant's Companion.' A portrait of a family hangs on the wall above. The shopkeeper spends early mornings and late evenings here tallying the day's trade.",
    isSafeZone: true
  },
  {
    x: 9,
    y: 9,
    title: 'Strongbox Vault',
    description: "A heavy iron strongbox is bolted to the floor in the corner of the owner's office. Its surface is cold and smooth, with a triple-lock mechanism and no keyhole visible to the casual observer. The day's takings and the most valuable stock certificates are secured inside. Only the shopkeeper knows the combination.",
    isSafeZone: true
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Shopfront': {
    titles: ['Shopfront', 'Entrance Area', 'Shop Foyer'],
    descriptions: [
      'The front of the shop faces the street through wide windows. The floor here is swept clean to make a good impression on entering customers. A doormat bears the shop crest.',
      'Near the entrance, the air carries the fresh smell of the street mixed with the warm scent of the shop interior. Display stands near the windows show off eye-catching merchandise.',
      'The shopfront area catches the most light from the street-facing windows. Racks near the door hold pamphlets listing current stock and upcoming sales.'
    ]
  },
  'Main Floor': {
    titles: ['Shop Floor', 'Sales Floor', 'Display Area'],
    descriptions: [
      'The main sales floor is well organised, with shelves, racks, and cases arranged to give customers easy access to browse. The wooden floor is polished to a dull gleam.',
      'Goods of all kinds are displayed on neat shelves and stands. Price tags are attached to each item in a consistent hand. The lighting is warm from oil lamps set at intervals along the walls.',
      'The heart of the shop, where customers browse and compare goods before approaching the counter. Aisles between the shelving units are wide enough for comfortable movement.'
    ]
  },
  'Service Counter': {
    titles: ['Service Counter', 'Counter'],
    descriptions: [
      'The counter runs the width of the shop, forming a clear boundary between the customer area and the staff working space. A small bell on the counter reads "Ring for service."',
      'The transaction counter is smooth and worn from countless exchanges. Coin trays and scales are within easy reach on the staff side. The counter is the heart of commerce in this shop.'
    ]
  },
  'Storage Room': {
    titles: ['Storage Room', 'Stockroom', 'Back Room'],
    descriptions: [
      'The stockroom is utilitarian and packed — shelves of reserve inventory, crates of incoming goods, and the organised clutter of a busy merchant operation. The smell of wood, leather, and iron is strong.',
      'The back room serves as the working engine of the shop. Goods are unpacked, checked, priced, and prepared for the shelves here. Everything has its place, even if that place is a precarious stack.'
    ]
  },
  "Owner's Office": {
    titles: ["Owner's Office", 'Back Office', 'Private Office'],
    descriptions: [
      "The owner's private office is separated from the stockroom by a locked door. It is tidier than the stockroom, furnished with a desk and shelves of ledgers, receipts, and correspondence.",
      'A modest but functional private workspace. The walls carry framed trade licences and a map of local trade routes. The smell of ink and pipe smoke is faint but persistent.'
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
 * Coordinates outside all defined rooms get a generic "Shop Interior" description.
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

  // Fallback — should not occur given ROOM_ZONES covers full 10x10 grid
  return {
    title: 'Shop Interior',
    description: 'The interior of the shop. Shelves and fittings surround you on all sides.',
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
 * Seed the shop interior instanced map into the database.
 * Creates the map record, then inserts (or updates) all 100 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedShopInterior(db) {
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
  seedShopInterior
};
