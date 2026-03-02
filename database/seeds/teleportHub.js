/**
 * Teleport Hub - Instanced Map Seed
 * Creates a 20x15 grid instanced map representing a magical transit nexus.
 *
 * Room layout (x 0-19, y 0-14):
 *   Arrival Gate:        x 8-11,  y 0       (narrow entry from the world)
 *   Welcome Hall:        x 5-14,  y 1-4     (main reception area, safe)
 *   West Portal Wing:    x 0-4,   y 2-12    (portals to western regions, safe)
 *   East Portal Wing:    x 15-19, y 2-12    (portals to eastern regions, safe)
 *   Central Nexus:       x 5-14,  y 5-9     (the main teleport ring, safe)
 *   South Hall:          x 5-14,  y 10-13   (departure area and southern portals, safe)
 *   Exit Gate:           x 8-11,  y 14      (exit back to the world, safe)
 *   Arcane Void:         everything else    (impassable ethereal barrier)
 *
 * The entire hub is a safe zone — no combat is possible within the Teleport Hub.
 * is_instance: true — the hub is a permanent shared instanced space.
 */

const MAP_CONFIG = {
  name: 'Teleport Hub',
  description: 'A permanent nexus of arcane energy suspended between the material plane and the void — a structure of crystallised magic and shaped stone that exists slightly outside normal geography. The hub serves as the primary transit point for travellers moving between distant regions, maintained by a small order of mages who have devoted their lives to keeping the portal network operational. The air hums with barely contained magical force, and stepping through any portal produces a brief sensation of weightlessness and cold.',
  width: 20,
  height: 15,
  isInstance: true
};

/**
 * Room zone definitions evaluated in priority order (first match wins).
 * type: 'rect' — checks x1 <= x <= x2 and y1 <= y <= y2.
 * All zones are safe zones — the entire teleport hub is combat-free.
 */
const ROOM_ZONES = [
  {
    name: 'Arrival Gate',
    type: 'rect',
    x1: 8, y1: 0, x2: 11, y2: 0,
    isSafeZone: true
  },
  {
    name: 'Welcome Hall',
    type: 'rect',
    x1: 5, y1: 1, x2: 14, y2: 4,
    isSafeZone: true
  },
  {
    name: 'West Portal Wing',
    type: 'rect',
    x1: 0, y1: 2, x2: 4, y2: 12,
    isSafeZone: true
  },
  {
    name: 'East Portal Wing',
    type: 'rect',
    x1: 15, y1: 2, x2: 19, y2: 12,
    isSafeZone: true
  },
  {
    name: 'Central Nexus',
    type: 'rect',
    x1: 5, y1: 5, x2: 14, y2: 9,
    isSafeZone: true
  },
  {
    name: 'South Hall',
    type: 'rect',
    x1: 5, y1: 10, x2: 14, y2: 13,
    isSafeZone: true
  },
  {
    name: 'Exit Gate',
    type: 'rect',
    x1: 8, y1: 14, x2: 11, y2: 14,
    isSafeZone: true
  }
];

/**
 * Named special locations within the teleport hub.
 * These override the generic room description at their specific coordinate.
 */
const SPECIAL_LOCATIONS = [
  {
    x: 9,
    y: 0,
    title: 'World Gate',
    description: 'The primary arrival point of the teleport hub — a tall archway of worked stone carved with transit runes that pulse faintly as travellers pass through. The gate always faces the world beyond, and those who step through it materialise here from their point of origin with a soft flash of light. The stone of the arch is warm to the touch regardless of temperature, a residue of the constant magical transit it facilitates.',
    isSafeZone: true
  },
  {
    x: 10,
    y: 0,
    title: 'Gate Threshold East',
    description: 'The eastern pillar of the world gate frames a view of the arrival platform within. The runes carved into this pillar are arrival formulae — anchoring sigils that ensure incoming travellers manifest at the correct location rather than scattered across the hub. A small bronze plaque mounted at eye height reads: "Weapons sheathed. No hostile acts within the Nexus. By order of the Transit Mages."',
    isSafeZone: true
  },
  {
    x: 8,
    y: 0,
    title: 'Gate Threshold West',
    description: 'The western pillar of the world gate. Scratched into the stone at waist height, beneath the official rune carvings, are dozens of traveller marks — the informal record-keeping of adventurers who note their arrivals and departures with small personal symbols. Some are elaborate crests; others are crude tallies. The habit is old enough that the oldest marks have been worn nearly smooth.',
    isSafeZone: true
  },
  {
    x: 11,
    y: 0,
    title: 'Gate Monitor Post',
    description: 'A small stone alcove beside the eastern gate pillar contains a slanted writing surface and a tall stool for the gate monitor — a junior Transit Mage whose job is to record arrivals, assist confused new arrivals, and occasionally turn away those whose transit tokens are invalid. The post is currently unmanned, though a logbook lies open on the surface, its most recent entry written in neat but hurried hand.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 2,
    title: "Registrar's Desk",
    description: "The hub's registrar occupies a broad stone desk positioned where all arrivals must pass. The registrar is an older mage of indeterminate age whose role combines customs officer, information desk, and complaint department. Behind the desk, a wall of small wooden cubbies holds uncollected messages, transit tokens, and personal effects left by travellers who have not returned to claim them. The registrar notes your arrival with a practised nod.",
    isSafeZone: true
  },
  {
    x: 12,
    y: 3,
    title: 'Notice Board',
    description: 'A large cork board mounted to the wall bears a dense layering of notices, announcements, and handwritten messages left by travellers. Current notices include: portal schedules for the eastern routes, a warning about unstable conditions in the dungeon portal (underlined twice), a missing persons notice with a sketch that may or may not resemble anyone known, and a recruitment broadsheet for a mercenary company seeking members for a coastal expedition. Most notices are at least slightly outdated.',
    isSafeZone: true
  },
  {
    x: 7,
    y: 3,
    title: 'Restoration Shrine',
    description: 'A small shrine to the deity of travellers occupies a recessed alcove in the welcome hall wall. The shrine is simple: a waist-high stone plinth bearing a perpetually burning flame in a glass vessel, before which offerings of small coins and travel tokens have accumulated over the years. Those who kneel before the shrine and focus their intent report a gradual easing of the disorientation that portal transit sometimes causes. Whether this is divine intervention or simple placebo, the shrine remains popular.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 2,
    title: 'Token Exchange',
    description: 'A narrow counter staffed by a brisk clerk handles the exchange of transit tokens — the small inscribed discs that serve as payment for portal use within the hub. Different portals require different denominations, and the clerk converts coin of the realm to tokens and back at a rate that is technically fair but includes a service fee that regulars quietly resent. A handwritten rate board on the wall behind the clerk is updated daily.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 7,
    title: 'Nexus Stone',
    description: 'The central feature of the hub is a monolith of dark polished stone rising to twice human height, inscribed on all four faces with the complete transit formulae of the portal network. The Nexus Stone is the anchor point for the entire system — the magical focal node from which all portals draw their connecting force. The air immediately around it hums with power that sets teeth slightly on edge. It is warm to the touch, and pressing both hands flat against its surface produces a brief, disorienting vision of all the destinations in the network simultaneously.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 5,
    title: 'Forest Portal',
    description: 'A standing portal arch of intertwined living wood — impossible wood, since nothing grows here, yet the branches remain fresh and leafed — connects the hub to the forest region of the island. The portal shimmers with a green-gold light and carries the smell of rain on leaves. A carved wooden sign above the arch reads: "Forest Region — Thornwood, Deepwood, Ancient Grove." The portal requires a standard transit token and activates on contact with the arch.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 7,
    title: 'Mountain Portal',
    description: 'A portal arch of rough-cut granite connects the hub to the mountain region. The shimmer within the arch has a grey-blue quality, and a cold draught flows continuously from the portal opening, carrying the smell of altitude and rock. A carved stone plaque reads: "Mountain Region — High Pass, Summit Camp, Stone Giant Territory." Mountain portals have a slightly higher failure rate in bad weather, a handwritten note warns.',
    isSafeZone: true
  },
  {
    x: 5,
    y: 9,
    title: 'Dungeon Portal',
    description: 'A portal arch of dark iron, its surface etched with warning sigils in three languages, connects the hub to the dungeon entrance. The shimmer within has an unsettling red tinge, and the air flowing from it smells of torch smoke and old stone. A sign beside the arch reads: "Dungeon Entrance — DANGER BEYOND — Experienced Parties Only." A second, smaller sign below it: "Current status: UNSTABLE — use at own risk." The arch is functional but the shimmer flickers occasionally.',
    isSafeZone: true
  },
  {
    x: 14,
    y: 5,
    title: 'Coastal Portal',
    description: 'A portal arch constructed from sea-weathered timber and salt-encrusted bronze connects the hub to the coastal region. The shimmer within has a blue-green quality and carries the definite smell of salt water and seaweed. A painted wooden sign reads: "Coastal Region — Harbour Town, Fisher\'s Point, Lighthouse." The portal operates on tidal schedules and may be temporarily unavailable at low tide, a notice board beside it explains.',
    isSafeZone: true
  },
  {
    x: 14,
    y: 7,
    title: 'Town Portal',
    description: 'The most-used portal in the hub — a well-worn arch of smooth white stone connects to the starting town. The shimmer is clear and steady, and the portal handles the highest volume of traffic of any connection in the network. The stone around the base is polished smooth by decades of travellers\' hands steadying themselves through. A sign reads: "Starting Town — Market, Inn, Training Grounds." No token required for first-time use.',
    isSafeZone: true
  },
  {
    x: 14,
    y: 9,
    title: 'Castle Portal',
    description: 'A portal arch of dressed stone with heraldic carvings connects the hub to the castle. The shimmer has a formal quality — slightly richer and steadier than the other portals — and carries no smell, as if the air on the other side is deliberately controlled. A sign reads: "Castle — Great Hall, Throne Room Antechamber, Barracks." A smaller notice beneath it: "Travellers must present credentials or letter of invitation. Transit Mages not responsible for consequences of unauthorised entry."',
    isSafeZone: true
  },
  {
    x: 2,
    y: 4,
    title: 'West Obelisk',
    description: 'A four-sided obelisk of pale marble stands in the west wing, inscribed with the founding charter of the transit network in the formal script of the original Transit Mage order. The text is dense and legal in character but includes, buried in the third section, a remarkable account of the hub\'s construction: a cooperative undertaking between five mage schools that had been rivals for generations. The obelisk has been here since the hub was built, and shows no sign of age.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 7,
    title: 'West Portal Arch',
    description: 'A portal arch of pale sandstone carved with western-script runes connects the hub to the western territories. The shimmer within has a warm amber quality, and faint wind carries through it from the western plains. A sign reads: "Western Territories — Plains, River Crossing, Western Keep." The west portals are among the oldest in the network and have a distinctive amber tinge to their shimmer that newer portals lack.',
    isSafeZone: true
  },
  {
    x: 2,
    y: 10,
    title: 'West Offering Altar',
    description: 'A flat stone altar at the far end of the west wing has accumulated offerings from western travellers over the decades: small figurines in the western style, copper coins of western mint, dried herbs bundled in western fashion. The altar was not placed here by the Transit Mages — it appeared gradually as western travellers began leaving tokens of gratitude and supplication. The Mages have quietly incorporated it into the wing\'s maintenance, cleaning it respectfully and replacing the candles when they burn out.',
    isSafeZone: true
  },
  {
    x: 17,
    y: 4,
    title: 'East Obelisk',
    description: 'A counterpart to the West Obelisk, this east-wing marker is carved in the angular script of the eastern tradition. Its text records the expansion of the portal network to the eastern territories — a later addition to the original hub — and the diplomatic negotiations required to permit it. The eastern obelisk is newer and slightly taller than its western counterpart, a detail that was apparently deliberate and the subject of ongoing mild friction.',
    isSafeZone: true
  },
  {
    x: 17,
    y: 7,
    title: 'East Portal Arch',
    description: 'A portal arch of black basalt carved with eastern geometric patterns connects the hub to the eastern territories. The shimmer within has a cool silver quality, and the air flowing from it is dry and slightly sharp. A sign reads: "Eastern Territories — Eastern City, Sand Wastes, Scholar\'s Tower." The east portals require a slightly higher token denomination than most, reflecting the greater distance and energy required for the connection.',
    isSafeZone: true
  },
  {
    x: 17,
    y: 10,
    title: 'East Offering Altar',
    description: 'The eastern counterpart to the west wing\'s altar, this offering point reflects the different aesthetic tradition of eastern travellers: geometric arrangements of small stones, precisely folded paper figures, and sealed vials of aromatic resin. A Transit Mage apprentice is currently studying the arrangements with a notebook, recording the patterns for a research project on traveller folk practice across different regional cultures.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 12,
    title: 'Departure Stone',
    description: 'The departure stone is a smaller counterpart to the Nexus Stone, positioned in the south hall for travellers preparing to leave the hub. Pressing both hands against its surface activates the personal return function — if a traveller has registered a home location with the hub registry, this stone will generate a transit token good for one direct return to that location. The stone has a subtly different texture than the Nexus Stone: slightly warmer, and the hum it produces has a lower, more comforting quality.',
    isSafeZone: true
  },
  {
    x: 6,
    y: 11,
    title: 'Token Merchant',
    description: "The hub's token merchant occupies a permanent stall in the south hall, selling transit tokens, portal maps, and assorted travel supplies. The merchant is a retired Transit Mage of considerable experience who runs the stall as a semi-retirement activity. Unlike the token exchange counter near the entrance, the merchant sells premium tokens that allow priority access to busy portals and multi-destination routes. She is also an informal source of information about current conditions at various destinations.",
    isSafeZone: true
  },
  {
    x: 13,
    y: 11,
    title: 'Map Vendor',
    description: 'A broad map table staffed by a cartographer sells updated regional maps, portal network diagrams, and destination guides. The maps are hand-drawn but meticulously accurate — the cartographer maintains contacts at each destination who provide regular corrections and updates. A large display map of the entire portal network covers most of one wall, with active connections shown in one colour and currently inactive connections marked differently. Several destinations are marked with small flags indicating current hazard conditions.',
    isSafeZone: true
  },
  {
    x: 9,
    y: 14,
    title: 'World Exit',
    description: 'The exit gate leads back to the world at the traveller\'s last registered departure point — or, for those without a registered location, to the default arrival zone outside the starting town. The arch here is simpler than the world gate on the far side of the hub: functional rather than ceremonial, designed for smooth departure rather than impressive arrival. A small plaque reads: "Safe travels. Return when you have need." The shimmer is steady and clear.',
    isSafeZone: true
  },
  {
    x: 10,
    y: 14,
    title: 'Exit Threshold East',
    description: 'The eastern pillar of the world exit gate bears the departure formulae — the mirror image of the arrival runes at the entrance. A painted sign on this pillar lists the conditions under which the hub registry will be notified of a traveller\'s departure: long absence, flagged accounts, and voluntary notification requests. Most travellers pass through without reading it.',
    isSafeZone: true
  },
  {
    x: 8,
    y: 14,
    title: 'Exit Threshold West',
    description: 'The western pillar of the exit gate. A Transit Mage apprentice is stationed here during peak hours to assist travellers who are unsure of their destination registration or who have difficulty activating the exit portal. At quieter times the post is empty, and a small bell on the pillar can be rung to summon assistance from the mages\' common room two corridors away.',
    isSafeZone: true
  }
];

/**
 * Generic room descriptions for cells not covered by SPECIAL_LOCATIONS.
 * Keyed by room name returned from getRoomAt().
 */
const ROOM_DESCRIPTIONS = {
  'Arrival Gate': {
    titles: ['Arrival Gate', 'Entry Arch', 'World Gate Passage'],
    descriptions: [
      'The narrow passage of the arrival gate hums with transit energy. Travellers arrive here in brief flashes of light, occasionally overlapping with one another during busy periods in a way that the Transit Mages have never fully resolved. The stone floor bears a faint permanent iridescence from years of portal materialisation.',
      'The entry passage between the world gate arch and the welcome hall. The air here changes quality noticeably between the two spaces — the slight unreality of the arrival moment fading as one passes further into the hub.'
    ]
  },
  'Welcome Hall': {
    titles: ['Welcome Hall', 'Reception Hall', 'Entry Hall'],
    descriptions: [
      'The welcome hall is the first full space travellers enter after arrival. High-ceilinged and lit by steady magical light from fixtures that require no fuel, it serves as reception area, information point, and the first indication that the hub is a professionally managed facility. The stone floor is kept clean and the walls are hung with directional signs pointing toward the various portal wings.',
      'A broad hall of dressed stone where arriving travellers orient themselves before proceeding to their portal of choice. Benches along the walls provide seating for those waiting for companions or recovering from difficult transits. The air here is calm and temperature-controlled to a comfortable level that varies neither with season nor weather.',
      'The reception area of the teleport hub where staff at various desks and counters handle the administrative aspects of portal travel: token exchange, destination registration, lost property, and the occasional dispute over transit charges. The hum of the Nexus Stone is audible as a low background note throughout the hall.'
    ]
  },
  'West Portal Wing': {
    titles: ['West Wing', 'West Portal Corridor', 'Western Gallery'],
    descriptions: [
      'The west portal wing is a long corridor lined with portal arches in various states of activity. Some shimmer steadily with active connections; others are dark and inactive, their arches cold. Direction plaques above each arch identify destinations; token slots beside each accept payment. The western aesthetic — warm stone, amber light, the faint smell of plains grass — is subtly present throughout the wing.',
      'A gallery of portal arches running along the western side of the hub. The lighting here has an amber quality from the active western portals, and the temperature is slightly warmer than the central hub. A few travellers wait on benches between the arches, either waiting for companions or steeling themselves for the journey ahead.',
      'The western transit corridor. The floor here shows more wear than other parts of the hub — the western routes are popular and the stone has been polished smooth by heavy traffic over many years. The portal arches themselves are well-maintained, their runes crisp and their shimmer steady.'
    ]
  },
  'East Portal Wing': {
    titles: ['East Wing', 'East Portal Corridor', 'Eastern Gallery'],
    descriptions: [
      'The east portal wing mirrors the western gallery in function but differs in aesthetic: the stone is darker, the light cooler, and the portal arches display the geometric precision of eastern architectural tradition. The eastern routes serve more distant and less-travelled destinations, and the wing is typically quieter than its western counterpart.',
      'A gallery of portal arches on the eastern side of the hub. The cool, dry air of the eastern territories bleeds through the active portals, giving the wing a distinct atmosphere compared to the warmer west side. The arches here are built to higher specifications — the eastern destinations require more precise calibration for the greater transit distances involved.',
      'The eastern transit corridor. Traffic here is lighter than the western side and the floor shows less wear. A few portal arches are marked with maintenance notices, their shimmer temporarily suspended for recalibration. The ones that are active shimmer with that characteristic eastern silver-blue quality.'
    ]
  },
  'Central Nexus': {
    titles: ['Central Nexus', 'Nexus Chamber', 'The Nexus'],
    descriptions: [
      'The heart of the teleport hub is a broad circular chamber dominated by the Nexus Stone at its centre. The stone pulses with contained magical energy that is faintly visible as a shimmer in the air around it. The chamber is where the most powerful transit operations are conducted — emergency evacuations, rare long-distance portals, and the periodic recalibration of the entire network. On normal days it serves as a through-passage between the portal wings.',
      'The central chamber of the hub where transit energies converge. Even those insensitive to magic report a distinct physical sensation here: a slight pressure change, a barely-heard harmonic tone, and a periodic shimmer at the edge of vision when the Nexus Stone pulses. For those attuned to magic, the experience is considerably more intense.',
      'The main routing chamber of the teleport network. Portal connections from all wings pass through the magical infrastructure beneath this chamber, channelled through the Nexus Stone. The floor here is inlaid with transit diagrams in contrasting stone — a functional map of the network connections rendered in materials that hold magical charge. Standing on the inlaid lines when the network is active produces a faint tingling.'
    ]
  },
  'South Hall': {
    titles: ['South Hall', 'Departure Hall', 'South Transit Hall'],
    descriptions: [
      'The south hall serves primarily as a departure area: the side of the hub where travellers finalise their arrangements before exiting back to the world. Token merchants, map vendors, and information services are concentrated here for last-minute purchases. The departure stone in the centre provides the home-return function for registered travellers.',
      'The departure wing of the hub, quieter in atmosphere than the arrivals side at the north end. Travellers here are generally purposeful — they know where they are going and are making final preparations. The ambient mood is of resolved intention rather than the slight confusion of the arrivals area.',
      'The south section of the hub where outgoing travellers gather before using the exit gate. Seating is provided for those who need to rest or wait, and the service stalls offer practical travel supplies in addition to portal services. The departure stone nearby hums at a frequency slightly lower than the Nexus Stone, a calmer note in the overall harmonics of the hub.'
    ]
  },
  'Exit Gate': {
    titles: ['Exit Gate', 'World Exit', 'Departure Gate'],
    descriptions: [
      'The exit passage leads from the south hall to the world gate on the far side. The transition is the reverse of arrival: a brief flash of transit and then the physical sensations of the destination environment replacing the controlled atmosphere of the hub. Experienced travellers barely notice the transition; first-timers frequently stumble.',
      'The narrow passage of the exit gate connecting the hub\'s south hall to the world beyond. The portal shimmer here is oriented outward — where the world gate at the north end draws travellers in, this passage pushes them out. The transit runes on the walls are departure formulae, and their activation produces a gentle directional pressure toward the gate.'
    ]
  }
};

/**
 * Determine which room a coordinate falls in.
 * @param {number} x - X coordinate (0-19)
 * @param {number} y - Y coordinate (0-14)
 * @returns {string|null} Room name or null if outside defined rooms (arcane void)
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
 * All defined areas within the hub are safe zones.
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
  return false; // Arcane void / undefined areas are impassable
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
 * Build the title and description for any coordinate in the 20x15 grid.
 * Special locations take precedence over generic room descriptions.
 * Coordinates outside all defined rooms get an "Arcane Void" description.
 * @param {number} x - X coordinate (0-19)
 * @param {number} y - Y coordinate (0-14)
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

  // Arcane void — impassable ethereal barrier
  return {
    title: 'Arcane Void',
    description: 'An impassable wall of compressed magical force forms the boundary of the hub here. The void has no texture or colour exactly — it simply refuses further progress, deflecting any attempt to pass with a firm but painless magical resistance. The Transit Mages describe it as the structural boundary membrane of the hub: the magical equivalent of an outer wall, necessary to maintain the integrity of the transit space.',
    isSafeZone: false
  };
}

/**
 * Generate all 300 location entries for the 20x15 grid.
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
 * Seed the teleport hub instanced map into the database.
 * Creates the map record, then inserts (or updates) all 300 grid locations.
 *
 * @param {Object} db - Database connection pool with a query(sql, params) method
 * @returns {Promise<Object>} Result with mapId, total, inserted, and updated counts
 */
async function seedTeleportHub(db) {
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

  // Insert all 300 grid locations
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
  seedTeleportHub
};
