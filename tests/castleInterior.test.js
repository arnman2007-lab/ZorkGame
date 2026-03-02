/**
 * Castle Interior Seed Tests
 * Validates the 10x10 instanced castle interior map data and helper functions
 * without requiring a database connection.
 */

let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy value but got "${value}"`);
  }
}

function assertNull(value, message) {
  if (value !== null) {
    throw new Error(`${message}: expected null but got "${JSON.stringify(value)}"`);
  }
}

// Load the seed module
const {
  MAP_CONFIG,
  ROOM_ZONES,
  SPECIAL_LOCATIONS,
  ROOM_DESCRIPTIONS,
  getRoomAt,
  isSafeAt,
  getSpecialLocationAt,
  getLocationDataAt,
  generateAllLocations,
  seedCastleInterior
} = require('../database/seeds/castleInterior');

async function runTests() {
  console.log('\nCastle Interior Seed Tests');
  console.log('==========================');

  // --- MAP_CONFIG ---
  console.log('\nMAP_CONFIG');
  test('MAP_CONFIG has required fields', () => {
    if (!MAP_CONFIG.name) throw new Error('MAP_CONFIG missing name');
    if (!MAP_CONFIG.description) throw new Error('MAP_CONFIG missing description');
    if (typeof MAP_CONFIG.width !== 'number') throw new Error('MAP_CONFIG missing width');
    if (typeof MAP_CONFIG.height !== 'number') throw new Error('MAP_CONFIG missing height');
    if (typeof MAP_CONFIG.isInstance !== 'boolean') throw new Error('MAP_CONFIG missing isInstance');
  });
  test('MAP_CONFIG name is "Castle Interior"', () => {
    assertEqual(MAP_CONFIG.name, 'Castle Interior', 'map name');
  });
  test('MAP_CONFIG width is 10', () => {
    assertEqual(MAP_CONFIG.width, 10, 'map width');
  });
  test('MAP_CONFIG height is 10', () => {
    assertEqual(MAP_CONFIG.height, 10, 'map height');
  });
  test('MAP_CONFIG isInstance is true', () => {
    assertTrue(MAP_CONFIG.isInstance, 'map should be an instance');
  });

  // --- ROOM_ZONES ---
  console.log('\nROOM_ZONES');
  test('ROOM_ZONES has 9 zones', () => {
    assertEqual(ROOM_ZONES.length, 9, 'zone count');
  });
  test('All zones have required fields', () => {
    for (const zone of ROOM_ZONES) {
      if (!zone.name) throw new Error('A zone is missing a name');
      if (zone.type !== 'rect') throw new Error(`Zone "${zone.name}" has wrong type`);
      if (typeof zone.x1 !== 'number') throw new Error(`Zone "${zone.name}" missing x1`);
      if (typeof zone.y1 !== 'number') throw new Error(`Zone "${zone.name}" missing y1`);
      if (typeof zone.x2 !== 'number') throw new Error(`Zone "${zone.name}" missing x2`);
      if (typeof zone.y2 !== 'number') throw new Error(`Zone "${zone.name}" missing y2`);
      if (typeof zone.isSafeZone !== 'boolean') throw new Error(`Zone "${zone.name}" missing isSafeZone`);
    }
  });
  test('All zone coordinates are within 0-9', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.x1 < 0 || zone.x2 > 9 || zone.y1 < 0 || zone.y2 > 9) {
        throw new Error(`Zone "${zone.name}" coordinates out of 10x10 bounds`);
      }
    }
  });
  test('All zones are safe zones', () => {
    for (const zone of ROOM_ZONES) {
      if (!zone.isSafeZone) {
        throw new Error(`Zone "${zone.name}" is not a safe zone — castle rooms should all be safe`);
      }
    }
  });
  test('ROOM_ZONES contains expected room names', () => {
    const names = ROOM_ZONES.map(z => z.name);
    const expected = ['Gatehouse', 'West Tower', 'East Tower', 'Throne Room', 'Great Hall', 'Corridor', "Lord's Chamber", 'Chapel', 'Barracks'];
    for (const exp of expected) {
      if (!names.includes(exp)) throw new Error(`ROOM_ZONES missing zone "${exp}"`);
    }
  });
  test('West Tower appears before Great Hall in ROOM_ZONES (priority)', () => {
    const westIdx = ROOM_ZONES.findIndex(z => z.name === 'West Tower');
    const hallIdx = ROOM_ZONES.findIndex(z => z.name === 'Great Hall');
    if (westIdx > hallIdx) throw new Error('West Tower must appear before Great Hall for correct priority');
  });
  test('East Tower appears before Great Hall in ROOM_ZONES (priority)', () => {
    const eastIdx = ROOM_ZONES.findIndex(z => z.name === 'East Tower');
    const hallIdx = ROOM_ZONES.findIndex(z => z.name === 'Great Hall');
    if (eastIdx > hallIdx) throw new Error('East Tower must appear before Great Hall for correct priority');
  });
  test('Throne Room appears before Great Hall in ROOM_ZONES (priority)', () => {
    const throneIdx = ROOM_ZONES.findIndex(z => z.name === 'Throne Room');
    const hallIdx = ROOM_ZONES.findIndex(z => z.name === 'Great Hall');
    if (throneIdx > hallIdx) throw new Error('Throne Room must appear before Great Hall for correct priority');
  });

  // --- SPECIAL_LOCATIONS ---
  console.log('\nSPECIAL_LOCATIONS');
  test('SPECIAL_LOCATIONS is a non-empty array', () => {
    if (!Array.isArray(SPECIAL_LOCATIONS) || SPECIAL_LOCATIONS.length === 0) {
      throw new Error('SPECIAL_LOCATIONS must be a non-empty array');
    }
  });
  test('All special locations have required fields', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (typeof loc.x !== 'number') throw new Error(`Special location "${loc.title}" missing x`);
      if (typeof loc.y !== 'number') throw new Error(`Special location "${loc.title}" missing y`);
      if (!loc.title) throw new Error(`Special location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Special location "${loc.title}" missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Special location "${loc.title}" missing isSafeZone`);
    }
  });
  test('All special locations are within 0-9 bounds', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.x < 0 || loc.x > 9 || loc.y < 0 || loc.y > 9) {
        throw new Error(`Special location "${loc.title}" at (${loc.x},${loc.y}) is out of 10x10 bounds`);
      }
    }
  });
  test('No duplicate coordinates in SPECIAL_LOCATIONS', () => {
    const seen = new Set();
    for (const loc of SPECIAL_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) throw new Error(`Duplicate special location at (${loc.x},${loc.y})`);
      seen.add(key);
    }
  });
  test('All special locations are safe zones', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (!loc.isSafeZone) {
        throw new Error(`Special location "${loc.title}" has isSafeZone=false — castle interiors should be safe`);
      }
    }
  });
  test('Castle Gate special location exists at (4, 0)', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.x === 4 && l.y === 0);
    if (!loc) throw new Error('No special location at (4, 0)');
    assertEqual(loc.title, 'Castle Gate', 'Castle Gate title');
  });
  test('Royal Throne special location exists', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Royal Throne');
    if (!loc) throw new Error('No "Royal Throne" special location found');
    assertEqual(getRoomAt(loc.x, loc.y), 'Throne Room', 'Royal Throne should be in Throne Room zone');
  });
  test('Great Hall Fireplace special location exists in Great Hall', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Great Hall Fireplace');
    if (!loc) throw new Error('No "Great Hall Fireplace" special location found');
    assertEqual(getRoomAt(loc.x, loc.y), 'Great Hall', 'Fireplace should be in Great Hall zone');
  });
  test('Chapel Altar special location exists in Chapel', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Chapel Altar');
    if (!loc) throw new Error('No "Chapel Altar" special location found');
    assertEqual(getRoomAt(loc.x, loc.y), 'Chapel', 'Chapel Altar should be in Chapel zone');
  });
  test('Barracks Bunks special location exists in Barracks', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Barracks Bunks');
    if (!loc) throw new Error('No "Barracks Bunks" special location found');
    assertEqual(getRoomAt(loc.x, loc.y), 'Barracks', 'Barracks Bunks should be in Barracks zone');
  });
  test("Lord's Desk special location exists in Lord's Chamber", () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === "Lord's Desk");
    if (!loc) throw new Error("No \"Lord's Desk\" special location found");
    assertEqual(getRoomAt(loc.x, loc.y), "Lord's Chamber", "Lord's Desk should be in Lord's Chamber zone");
  });
  test('At least one tower base special location exists', () => {
    const towerBases = SPECIAL_LOCATIONS.filter(l => l.title.includes('Tower Base'));
    if (towerBases.length < 1) throw new Error('Expected at least one tower base special location');
  });

  // --- ROOM_DESCRIPTIONS ---
  console.log('\nROOM_DESCRIPTIONS');
  test('ROOM_DESCRIPTIONS has entry for each room zone', () => {
    const zoneNames = ROOM_ZONES.map(z => z.name);
    for (const name of zoneNames) {
      if (!ROOM_DESCRIPTIONS[name]) {
        throw new Error(`ROOM_DESCRIPTIONS missing entry for "${name}"`);
      }
    }
  });
  test('Each ROOM_DESCRIPTIONS entry has titles and descriptions arrays', () => {
    for (const [name, def] of Object.entries(ROOM_DESCRIPTIONS)) {
      if (!Array.isArray(def.titles) || def.titles.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty titles array`);
      }
      if (!Array.isArray(def.descriptions) || def.descriptions.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty descriptions array`);
      }
    }
  });

  // --- getRoomAt ---
  console.log('\ngetRoomAt');
  test('Returns "Gatehouse" for (4, 0)', () => {
    assertEqual(getRoomAt(4, 0), 'Gatehouse', 'room at (4,0)');
  });
  test('Returns "Gatehouse" for (3, 0)', () => {
    assertEqual(getRoomAt(3, 0), 'Gatehouse', 'room at (3,0)');
  });
  test('Returns "Gatehouse" for (6, 0)', () => {
    assertEqual(getRoomAt(6, 0), 'Gatehouse', 'room at (6,0)');
  });
  test('Returns "Great Hall" for (4, 1)', () => {
    assertEqual(getRoomAt(4, 1), 'Great Hall', 'room at (4,1)');
  });
  test('Returns "Great Hall" for (4, 2)', () => {
    assertEqual(getRoomAt(4, 2), 'Great Hall', 'room at (4,2)');
  });
  test('Returns "West Tower" for (0, 2) — priority over Great Hall', () => {
    assertEqual(getRoomAt(0, 2), 'West Tower', 'room at (0,2)');
  });
  test('Returns "West Tower" for (1, 5)', () => {
    assertEqual(getRoomAt(1, 5), 'West Tower', 'room at (1,5)');
  });
  test('Returns "East Tower" for (9, 3) — priority over Great Hall', () => {
    assertEqual(getRoomAt(9, 3), 'East Tower', 'room at (9,3)');
  });
  test('Returns "East Tower" for (8, 1)', () => {
    assertEqual(getRoomAt(8, 1), 'East Tower', 'room at (8,1)');
  });
  test('Returns "Throne Room" for (5, 4) — priority over Great Hall', () => {
    assertEqual(getRoomAt(5, 4), 'Throne Room', 'room at (5,4)');
  });
  test('Returns "Throne Room" for (3, 3)', () => {
    assertEqual(getRoomAt(3, 3), 'Throne Room', 'room at (3,3)');
  });
  test('Returns "Corridor" for (4, 6)', () => {
    assertEqual(getRoomAt(4, 6), 'Corridor', 'room at (4,6)');
  });
  test('Returns "Corridor" for (1, 6)', () => {
    assertEqual(getRoomAt(1, 6), 'Corridor', 'room at (1,6)');
  });
  test("Returns \"Lord's Chamber\" for (1, 8)", () => {
    assertEqual(getRoomAt(1, 8), "Lord's Chamber", 'room at (1,8)');
  });
  test("Returns \"Lord's Chamber\" for (0, 7)", () => {
    assertEqual(getRoomAt(0, 7), "Lord's Chamber", 'room at (0,7)');
  });
  test('Returns "Chapel" for (4, 8)', () => {
    assertEqual(getRoomAt(4, 8), 'Chapel', 'room at (4,8)');
  });
  test('Returns "Barracks" for (7, 9)', () => {
    assertEqual(getRoomAt(7, 9), 'Barracks', 'room at (7,9)');
  });
  test('Returns "Barracks" for (9, 7)', () => {
    assertEqual(getRoomAt(9, 7), 'Barracks', 'room at (9,7)');
  });
  test('Returns null for wall coordinate (0, 0)', () => {
    assertNull(getRoomAt(0, 0), 'coordinate (0,0) is not in any defined room');
  });
  test('Returns null for wall coordinate (9, 0)', () => {
    assertNull(getRoomAt(9, 0), 'coordinate (9,0) is outside all defined zones');
  });
  test('Returns null for wall coordinate (0, 6)', () => {
    assertNull(getRoomAt(0, 6), 'coordinate (0,6) is outside all defined zones');
  });
  test('Returns null for wall coordinate (9, 6)', () => {
    assertNull(getRoomAt(9, 6), 'coordinate (9,6) is outside all defined zones');
  });

  // --- isSafeAt ---
  console.log('\nisSafeAt');
  test('Returns true for coordinate in Gatehouse', () => {
    assertTrue(isSafeAt(4, 0), '(4,0) in Gatehouse should be safe');
  });
  test('Returns true for coordinate in Great Hall', () => {
    assertTrue(isSafeAt(4, 2), '(4,2) in Great Hall should be safe');
  });
  test('Returns true for coordinate in Throne Room', () => {
    assertTrue(isSafeAt(5, 4), '(5,4) in Throne Room should be safe');
  });
  test('Returns true for coordinate in West Tower', () => {
    assertTrue(isSafeAt(0, 2), '(0,2) in West Tower should be safe');
  });
  test('Returns true for coordinate in Barracks', () => {
    assertTrue(isSafeAt(8, 8), '(8,8) in Barracks should be safe');
  });
  test('Returns true for wall coordinate (defaults to safe)', () => {
    assertTrue(isSafeAt(0, 0), '(0,0) outside rooms defaults to safe');
  });

  // --- getSpecialLocationAt ---
  console.log('\ngetSpecialLocationAt');
  test('Returns Castle Gate at (4, 0)', () => {
    const loc = getSpecialLocationAt(4, 0);
    if (!loc) throw new Error('Expected special location at (4, 0)');
    assertEqual(loc.title, 'Castle Gate', 'title at (4,0)');
  });
  test('Returns Royal Throne at its coordinate', () => {
    const throne = SPECIAL_LOCATIONS.find(l => l.title === 'Royal Throne');
    if (!throne) throw new Error('Royal Throne not in SPECIAL_LOCATIONS');
    const loc = getSpecialLocationAt(throne.x, throne.y);
    if (!loc) throw new Error(`Expected special location at (${throne.x},${throne.y})`);
    assertEqual(loc.title, 'Royal Throne', 'Royal Throne title');
  });
  test('Returns Chapel Altar at its coordinate', () => {
    const altar = SPECIAL_LOCATIONS.find(l => l.title === 'Chapel Altar');
    if (!altar) throw new Error('Chapel Altar not in SPECIAL_LOCATIONS');
    const loc = getSpecialLocationAt(altar.x, altar.y);
    if (!loc) throw new Error(`Expected special location at (${altar.x},${altar.y})`);
    assertEqual(loc.title, 'Chapel Altar', 'Chapel Altar title');
  });
  test('Returns null for coordinate with no special location', () => {
    const loc = getSpecialLocationAt(2, 1);
    assertNull(loc, 'no special location at (2,1)');
  });
  test('Returns Corridor Alcove at (4, 6)', () => {
    const loc = getSpecialLocationAt(4, 6);
    if (!loc) throw new Error('Expected special location at (4, 6)');
    assertEqual(loc.title, 'Corridor Alcove', 'title at (4,6)');
  });

  // --- getLocationDataAt ---
  console.log('\ngetLocationDataAt');
  test('Returns object with title, description, isSafeZone', () => {
    const data = getLocationDataAt(4, 0);
    if (!data.title) throw new Error('Missing title');
    if (!data.description) throw new Error('Missing description');
    if (typeof data.isSafeZone !== 'boolean') throw new Error('Missing isSafeZone');
  });
  test('Special location takes priority at Castle Gate (4, 0)', () => {
    const data = getLocationDataAt(4, 0);
    assertEqual(data.title, 'Castle Gate', 'special location title should override room');
  });
  test('Returns Throne Room description for non-special throne room cell', () => {
    const data = getLocationDataAt(6, 5);
    if (!data.title) throw new Error('Missing title for Throne Room cell');
    if (!data.description) throw new Error('Missing description for Throne Room cell');
  });
  test('Returns Great Hall description for non-special great hall cell', () => {
    const data = getLocationDataAt(3, 1);
    if (!data.title) throw new Error('Missing title for Great Hall cell');
    if (!data.description) throw new Error('Missing description for Great Hall cell');
  });
  test('Returns West Tower description for non-special tower cell', () => {
    const data = getLocationDataAt(0, 1);
    if (!data.title) throw new Error('Missing title for West Tower cell');
    if (!data.description) throw new Error('Missing description for West Tower cell');
  });
  test('Returns wall/fallback for coordinate outside all rooms (0, 0)', () => {
    const data = getLocationDataAt(0, 0);
    if (!data.title) throw new Error('Missing title for wall cell');
    if (!data.description) throw new Error('Missing description for wall cell');
    assertTrue(data.isSafeZone, 'wall cells should be safe');
  });
  test('isSafeZone is true for all cells tested', () => {
    const coords = [[0,0],[4,0],[4,2],[5,4],[4,6],[1,8],[4,8],[8,8]];
    for (const [x, y] of coords) {
      const data = getLocationDataAt(x, y);
      if (!data.isSafeZone) {
        throw new Error(`(${x},${y}) should be a safe zone but isSafeZone is false`);
      }
    }
  });

  // --- generateAllLocations ---
  console.log('\ngenerateAllLocations');
  test('Returns exactly 100 locations', () => {
    const locs = generateAllLocations();
    assertEqual(locs.length, 100, 'location count');
  });
  test('Each location has x, y, title, description, isSafeZone', () => {
    const locs = generateAllLocations();
    for (const loc of locs) {
      if (typeof loc.x !== 'number') throw new Error('Location missing x');
      if (typeof loc.y !== 'number') throw new Error('Location missing y');
      if (!loc.title) throw new Error(`Location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Location at (${loc.x},${loc.y}) missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Location at (${loc.x},${loc.y}) missing isSafeZone`);
    }
  });
  test('All coordinates are within 0-9', () => {
    const locs = generateAllLocations();
    for (const loc of locs) {
      if (loc.x < 0 || loc.x > 9 || loc.y < 0 || loc.y > 9) {
        throw new Error(`Location at (${loc.x},${loc.y}) is outside 0-9 bounds`);
      }
    }
  });
  test('No duplicate coordinates', () => {
    const locs = generateAllLocations();
    const seen = new Set();
    for (const loc of locs) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) throw new Error(`Duplicate coordinate ${key} in generateAllLocations`);
      seen.add(key);
    }
  });
  test('Covers all 100 coordinate pairs in a 10x10 grid', () => {
    const locs = generateAllLocations();
    const found = new Set(locs.map(l => `${l.x},${l.y}`));
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        if (!found.has(`${x},${y}`)) {
          throw new Error(`Missing coordinate (${x},${y}) in generateAllLocations`);
        }
      }
    }
  });
  test('All locations are safe zones', () => {
    const locs = generateAllLocations();
    for (const loc of locs) {
      if (!loc.isSafeZone) {
        throw new Error(`Location at (${loc.x},${loc.y}) is not a safe zone — castle should be fully safe`);
      }
    }
  });
  test('Castle Gate location is in the generated set', () => {
    const locs = generateAllLocations();
    const gate = locs.find(l => l.x === 4 && l.y === 0);
    if (!gate) throw new Error('No location at (4,0) in generateAllLocations');
    assertEqual(gate.title, 'Castle Gate', 'Castle Gate title in generated set');
  });
  test('Throne Room cells exist in generated set', () => {
    const locs = generateAllLocations();
    const throneArea = locs.filter(l => l.x >= 3 && l.x <= 6 && l.y >= 3 && l.y <= 5);
    if (throneArea.length === 0) throw new Error('No Throne Room locations in generated set');
  });
  test('Barracks cells exist in generated set', () => {
    const locs = generateAllLocations();
    const barracks = locs.filter(l => l.x >= 6 && l.x <= 9 && l.y >= 7 && l.y <= 9);
    if (barracks.length === 0) throw new Error('No Barracks locations in generated set');
  });

  // --- seedCastleInterior ---
  console.log('\nseedCastleInterior');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedCastleInterior(null);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedCastleInterior({});
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1) for map already existing', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 0 };
        if (sql.includes('SELECT id FROM maps')) return [[{ id: 5 }]];
        return { affectedRows: 1 };
      }
    };
    const result = await seedCastleInterior(fakeDb);
    assertEqual(result.total, 100, 'total locations');
    assertEqual(result.inserted, 100, 'all inserted');
    assertEqual(result.updated, 0, 'none updated');
    assertEqual(result.mapId, 5, 'mapId from SELECT fallback');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 7 };
        return { affectedRows: 2 };
      }
    };
    const result = await seedCastleInterior(fakeDb);
    assertEqual(result.total, 100, 'total');
    assertEqual(result.inserted, 0, 'none inserted');
    assertEqual(result.updated, 100, 'all updated');
    assertEqual(result.mapId, 7, 'mapId from insertId');
  });
  test('Uses map insertId when newly created', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 3 };
        return { affectedRows: 1 };
      }
    };
    const result = await seedCastleInterior(fakeDb);
    assertEqual(result.mapId, 3, 'mapId should be 3 from insertId');
  });
  test('Passes correct SQL parameters to location inserts', async () => {
    const locationCalls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        if (sql.includes('SELECT id')) return [[{ id: 1 }]];
        locationCalls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedCastleInterior(fakeDb);
    assertEqual(locationCalls.length, 100, 'should have 100 location INSERT calls');
    const [sql, params] = [locationCalls[0].sql, locationCalls[0].params];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 1, 'mapId param');
    assertEqual(typeof params[1], 'number', 'x_coord is a number');
    assertEqual(typeof params[2], 'number', 'y_coord is a number');
    assertEqual(typeof params[3], 'string', 'title is a string');
    assertEqual(typeof params[4], 'string', 'description is a string');
    assertEqual(params[5], true, 'isSafeZone is true for castle interior');
  });
  test('Passes correct MAP_CONFIG values to maps insert', async () => {
    const mapCalls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          mapCalls.push({ sql, params });
          return { insertId: 1 };
        }
        return { affectedRows: 1 };
      }
    };
    await seedCastleInterior(fakeDb);
    assertEqual(mapCalls.length, 1, 'one map INSERT call');
    const params = mapCalls[0].params;
    assertEqual(params[0], MAP_CONFIG.name, 'map name');
    assertEqual(params[2], MAP_CONFIG.width, 'map width');
    assertEqual(params[3], MAP_CONFIG.height, 'map height');
    assertEqual(params[4], MAP_CONFIG.isInstance, 'map isInstance');
  });

  // --- Summary ---
  console.log(`\n${testsPassed + testsFailed} tests: ${testsPassed} passed, ${testsFailed} failed`);
  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults.filter(r => !r.passed).forEach(r => {
      console.log(`  ✗ ${r.name}: ${r.error}`);
    });
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
