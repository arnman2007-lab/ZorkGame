/**
 * Shop Interior Seed Tests
 * Validates the 10x10 instanced shop interior map data and helper functions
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
  seedShopInterior
} = require('../database/seeds/shopInterior');

async function runTests() {
  console.log('\nShop Interior Seed Tests');
  console.log('========================');

  // --- MAP_CONFIG ---
  console.log('\nMAP_CONFIG');
  test('MAP_CONFIG has required fields', () => {
    if (!MAP_CONFIG.name) throw new Error('MAP_CONFIG missing name');
    if (!MAP_CONFIG.description) throw new Error('MAP_CONFIG missing description');
    if (typeof MAP_CONFIG.width !== 'number') throw new Error('MAP_CONFIG missing width');
    if (typeof MAP_CONFIG.height !== 'number') throw new Error('MAP_CONFIG missing height');
    if (typeof MAP_CONFIG.isInstance !== 'boolean') throw new Error('MAP_CONFIG missing isInstance');
  });
  test('MAP_CONFIG name is "Shop Interior"', () => {
    assertEqual(MAP_CONFIG.name, 'Shop Interior', 'map name');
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
  test('ROOM_ZONES has 5 zones', () => {
    assertEqual(ROOM_ZONES.length, 5, 'zone count');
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
        throw new Error(`Zone "${zone.name}" is not a safe zone — shop rooms should all be safe`);
      }
    }
  });
  test('ROOM_ZONES contains expected room names', () => {
    const names = ROOM_ZONES.map(z => z.name);
    const expected = ['Shopfront', 'Main Floor', 'Service Counter', 'Storage Room', "Owner's Office"];
    for (const exp of expected) {
      if (!names.includes(exp)) throw new Error(`ROOM_ZONES missing zone "${exp}"`);
    }
  });
  test('ROOM_ZONES cover all 100 cells in the 10x10 grid', () => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const room = getRoomAt(x, y);
        if (!room) {
          throw new Error(`Cell (${x},${y}) is not covered by any ROOM_ZONE`);
        }
      }
    }
  });

  // --- SPECIAL_LOCATIONS ---
  console.log('\nSPECIAL_LOCATIONS');
  test('SPECIAL_LOCATIONS is a non-empty array', () => {
    if (!Array.isArray(SPECIAL_LOCATIONS) || SPECIAL_LOCATIONS.length === 0) {
      throw new Error('SPECIAL_LOCATIONS must be a non-empty array');
    }
  });
  test('Has at least 15 special locations', () => {
    if (SPECIAL_LOCATIONS.length < 15) {
      throw new Error(`Expected at least 15 special locations but got ${SPECIAL_LOCATIONS.length}`);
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
        throw new Error(`Special location "${loc.title}" has isSafeZone=false — shop interiors should be safe`);
      }
    }
  });
  test('Shop Entrance special location exists at (4, 0)', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.x === 4 && l.y === 0);
    if (!loc) throw new Error('No special location at (4, 0)');
    assertEqual(loc.title, 'Shop Entrance', 'Shop Entrance title');
  });
  test('Display Window special location exists at (5, 0)', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.x === 5 && l.y === 0);
    if (!loc) throw new Error('No special location at (5, 0)');
    assertEqual(loc.title, 'Display Window', 'Display Window title');
  });
  test('Customer Counter special location exists', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Customer Counter');
    if (!loc) throw new Error('No "Customer Counter" special location found');
  });
  test('Display Case special location exists', () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === 'Display Case');
    if (!loc) throw new Error('No "Display Case" special location found');
  });
  test("Shopkeeper's Desk special location exists", () => {
    const loc = SPECIAL_LOCATIONS.find(l => l.title === "Shopkeeper's Desk");
    if (!loc) throw new Error("No \"Shopkeeper's Desk\" special location found");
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
  test('Returns "Shopfront" for (0, 0)', () => {
    assertEqual(getRoomAt(0, 0), 'Shopfront', 'room at (0,0)');
  });
  test('Returns "Shopfront" for (9, 1)', () => {
    assertEqual(getRoomAt(9, 1), 'Shopfront', 'room at (9,1)');
  });
  test('Returns "Main Floor" for (0, 2)', () => {
    assertEqual(getRoomAt(0, 2), 'Main Floor', 'room at (0,2)');
  });
  test('Returns "Main Floor" for (5, 4)', () => {
    assertEqual(getRoomAt(5, 4), 'Main Floor', 'room at (5,4)');
  });
  test('Returns "Main Floor" for (9, 5)', () => {
    assertEqual(getRoomAt(9, 5), 'Main Floor', 'room at (9,5)');
  });
  test('Returns "Service Counter" for (0, 6)', () => {
    assertEqual(getRoomAt(0, 6), 'Service Counter', 'room at (0,6)');
  });
  test('Returns "Service Counter" for (9, 6)', () => {
    assertEqual(getRoomAt(9, 6), 'Service Counter', 'room at (9,6)');
  });
  test('Returns "Storage Room" for (0, 7)', () => {
    assertEqual(getRoomAt(0, 7), 'Storage Room', 'room at (0,7)');
  });
  test('Returns "Storage Room" for (4, 9)', () => {
    assertEqual(getRoomAt(4, 9), 'Storage Room', 'room at (4,9)');
  });
  test("Returns \"Owner's Office\" for (5, 7)", () => {
    assertEqual(getRoomAt(5, 7), "Owner's Office", "room at (5,7)");
  });
  test("Returns \"Owner's Office\" for (9, 9)", () => {
    assertEqual(getRoomAt(9, 9), "Owner's Office", "room at (9,9)");
  });

  // --- isSafeAt ---
  console.log('\nisSafeAt');
  test('Returns true for Shopfront coordinate', () => {
    assertTrue(isSafeAt(4, 0), '(4,0) in Shopfront should be safe');
  });
  test('Returns true for Main Floor coordinate', () => {
    assertTrue(isSafeAt(5, 3), '(5,3) in Main Floor should be safe');
  });
  test('Returns true for Service Counter coordinate', () => {
    assertTrue(isSafeAt(5, 6), '(5,6) in Service Counter should be safe');
  });
  test('Returns true for Storage Room coordinate', () => {
    assertTrue(isSafeAt(2, 8), '(2,8) in Storage Room should be safe');
  });
  test("Returns true for Owner's Office coordinate", () => {
    assertTrue(isSafeAt(7, 8), "(7,8) in Owner's Office should be safe");
  });
  test('Returns true for every cell in the grid', () => {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        if (!isSafeAt(x, y)) {
          throw new Error(`(${x},${y}) should be a safe zone`);
        }
      }
    }
  });

  // --- getSpecialLocationAt ---
  console.log('\ngetSpecialLocationAt');
  test('Returns Shop Entrance at (4, 0)', () => {
    const loc = getSpecialLocationAt(4, 0);
    if (!loc) throw new Error('Expected special location at (4, 0)');
    assertEqual(loc.title, 'Shop Entrance', 'title at (4,0)');
  });
  test('Returns Display Window at (5, 0)', () => {
    const loc = getSpecialLocationAt(5, 0);
    if (!loc) throw new Error('Expected special location at (5, 0)');
    assertEqual(loc.title, 'Display Window', 'title at (5,0)');
  });
  test('Returns Customer Counter at (2, 6)', () => {
    const loc = getSpecialLocationAt(2, 6);
    if (!loc) throw new Error('Expected special location at (2, 6)');
    assertEqual(loc.title, 'Customer Counter', 'title at (2,6)');
  });
  test('Returns null for coordinate with no special location', () => {
    const loc = getSpecialLocationAt(0, 4);
    assertNull(loc, 'no special location at (0,4)');
  });
  test('Returns null for generic main floor cell', () => {
    const loc = getSpecialLocationAt(6, 2);
    assertNull(loc, 'no special location at (6,2)');
  });

  // --- getLocationDataAt ---
  console.log('\ngetLocationDataAt');
  test('Returns object with title, description, isSafeZone', () => {
    const data = getLocationDataAt(4, 0);
    if (!data.title) throw new Error('Missing title');
    if (!data.description) throw new Error('Missing description');
    if (typeof data.isSafeZone !== 'boolean') throw new Error('Missing isSafeZone');
  });
  test('Special location takes priority over room description at (4, 0)', () => {
    const data = getLocationDataAt(4, 0);
    assertEqual(data.title, 'Shop Entrance', 'special location title should override room');
  });
  test('Display Window is returned at (5, 0)', () => {
    const data = getLocationDataAt(5, 0);
    assertEqual(data.title, 'Display Window', 'Display Window at (5,0)');
  });
  test('Returns generic room description for non-special Shopfront cell', () => {
    const data = getLocationDataAt(7, 0);
    if (!data.title) throw new Error('Missing title for generic shopfront cell');
    if (!data.description) throw new Error('Missing description for generic shopfront cell');
    assertTrue(data.isSafeZone, 'should be safe zone');
  });
  test('Returns generic room description for non-special Main Floor cell', () => {
    const data = getLocationDataAt(6, 2);
    if (!data.title) throw new Error('Missing title for generic main floor cell');
    if (!data.description) throw new Error('Missing description for generic main floor cell');
    assertTrue(data.isSafeZone, 'should be safe zone');
  });
  test('Returns generic room description for non-special Storage Room cell', () => {
    const data = getLocationDataAt(0, 9);
    if (!data.title) throw new Error('Missing title for generic storage room cell');
    if (!data.description) throw new Error('Missing description for generic storage room cell');
  });
  test('isSafeZone is true for all cells tested', () => {
    const coords = [[0,0],[4,0],[5,3],[0,6],[2,8],[9,9]];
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
        throw new Error(`Location at (${loc.x},${loc.y}) is not a safe zone — shop should be fully safe`);
      }
    }
  });
  test('Shop Entrance location is in the generated set', () => {
    const locs = generateAllLocations();
    const entrance = locs.find(l => l.x === 4 && l.y === 0);
    if (!entrance) throw new Error('No location at (4,0) in generateAllLocations');
    assertEqual(entrance.title, 'Shop Entrance', 'Shop Entrance title in generated set');
  });
  test('Service Counter row (y=6) has 10 locations', () => {
    const locs = generateAllLocations();
    const counterRow = locs.filter(l => l.y === 6);
    assertEqual(counterRow.length, 10, 'Service Counter row should have 10 cells');
  });

  // --- seedShopInterior ---
  console.log('\nseedShopInterior');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedShopInterior(null);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedShopInterior({});
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1) for new locations', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        return { affectedRows: 1 };
      }
    };
    const result = await seedShopInterior(fakeDb);
    assertEqual(result.total, 100, 'total locations');
    assertEqual(result.inserted, 100, 'all inserted');
    assertEqual(result.updated, 0, 'none updated');
    assertEqual(result.mapId, 1, 'mapId from insertId');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 4 };
        return { affectedRows: 2 };
      }
    };
    const result = await seedShopInterior(fakeDb);
    assertEqual(result.total, 100, 'total');
    assertEqual(result.inserted, 0, 'none inserted');
    assertEqual(result.updated, 100, 'all updated');
    assertEqual(result.mapId, 4, 'mapId from insertId');
  });
  test('Falls back to SELECT when map already exists (insertId=0)', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 0 };
        if (sql.includes('SELECT id FROM maps')) return [[{ id: 9 }]];
        return { affectedRows: 1 };
      }
    };
    const result = await seedShopInterior(fakeDb);
    assertEqual(result.mapId, 9, 'mapId from SELECT fallback');
  });
  test('Uses map insertId when newly created', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 12 };
        return { affectedRows: 1 };
      }
    };
    const result = await seedShopInterior(fakeDb);
    assertEqual(result.mapId, 12, 'mapId should be 12 from insertId');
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
    await seedShopInterior(fakeDb);
    assertEqual(locationCalls.length, 100, 'should have 100 location INSERT calls');
    const { sql, params } = locationCalls[0];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 1, 'mapId param');
    assertEqual(typeof params[1], 'number', 'x_coord is a number');
    assertEqual(typeof params[2], 'number', 'y_coord is a number');
    assertEqual(typeof params[3], 'string', 'title is a string');
    assertEqual(typeof params[4], 'string', 'description is a string');
    assertEqual(params[5], true, 'isSafeZone is true for shop interior');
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
    await seedShopInterior(fakeDb);
    assertEqual(mapCalls.length, 1, 'one map INSERT call');
    const params = mapCalls[0].params;
    assertEqual(params[0], MAP_CONFIG.name, 'map name');
    assertEqual(params[2], MAP_CONFIG.width, 'map width');
    assertEqual(params[3], MAP_CONFIG.height, 'map height');
    assertEqual(params[4], MAP_CONFIG.isInstance, 'map isInstance');
  });
  test('Returns object with mapId, total, inserted, updated', async () => {
    const fakeDb = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 2 };
        return { affectedRows: 1 };
      }
    };
    const result = await seedShopInterior(fakeDb);
    if (typeof result.mapId === 'undefined') throw new Error('Missing mapId in result');
    if (typeof result.total === 'undefined') throw new Error('Missing total in result');
    if (typeof result.inserted === 'undefined') throw new Error('Missing inserted in result');
    if (typeof result.updated === 'undefined') throw new Error('Missing updated in result');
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
