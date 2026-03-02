/**
 * Cave System Seed Tests
 * Validates the cave system map definition and helper functions without a DB connection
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

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy value but got "${value}"`);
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
  seedCaveSystem
} = require('../database/seeds/caveSystem');

async function runTests() {
  console.log('\nCave System Seed Tests');
  console.log('======================');

  // --- MAP_CONFIG ---
  console.log('\nMAP_CONFIG');
  test('MAP_CONFIG has name "Cave System"', () => {
    assertEqual(MAP_CONFIG.name, 'Cave System', 'map name');
  });
  test('MAP_CONFIG width is 20', () => {
    assertEqual(MAP_CONFIG.width, 20, 'map width');
  });
  test('MAP_CONFIG height is 15', () => {
    assertEqual(MAP_CONFIG.height, 15, 'map height');
  });
  test('MAP_CONFIG isInstance is true', () => {
    assertTrue(MAP_CONFIG.isInstance, 'isInstance should be true');
  });
  test('MAP_CONFIG has a non-empty description', () => {
    assertTrue(MAP_CONFIG.description && MAP_CONFIG.description.length > 0, 'description should be non-empty');
  });

  // --- ROOM_ZONES ---
  console.log('\nROOM_ZONES');
  test('ROOM_ZONES has 8 zones', () => {
    assertEqual(ROOM_ZONES.length, 8, 'zone count');
  });
  test('All zones have required fields', () => {
    for (const zone of ROOM_ZONES) {
      if (!zone.name) throw new Error('Zone missing name');
      if (typeof zone.x1 !== 'number') throw new Error(`Zone "${zone.name}" missing x1`);
      if (typeof zone.y1 !== 'number') throw new Error(`Zone "${zone.name}" missing y1`);
      if (typeof zone.x2 !== 'number') throw new Error(`Zone "${zone.name}" missing x2`);
      if (typeof zone.y2 !== 'number') throw new Error(`Zone "${zone.name}" missing y2`);
      if (typeof zone.isSafeZone !== 'boolean') throw new Error(`Zone "${zone.name}" missing isSafeZone`);
    }
  });
  test('All zone coordinates are within 20x15 bounds', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.x1 < 0 || zone.x2 > 19 || zone.y1 < 0 || zone.y2 > 14) {
        throw new Error(`Zone "${zone.name}" has coordinates outside 0-19/0-14 bounds`);
      }
    }
  });
  test('Entry Grotto zone is a safe zone', () => {
    const grotto = ROOM_ZONES.find(z => z.name === 'Entry Grotto');
    if (!grotto) throw new Error('Entry Grotto zone not found');
    assertTrue(grotto.isSafeZone, 'Entry Grotto should be a safe zone');
  });
  test('Cave Entrance zone exists at y=0', () => {
    const entrance = ROOM_ZONES.find(z => z.name === 'Cave Entrance');
    if (!entrance) throw new Error('Cave Entrance zone not found');
    assertEqual(entrance.y1, 0, 'Cave Entrance y1');
    assertEqual(entrance.y2, 0, 'Cave Entrance y2');
  });
  test('Non-Grotto zones are all combat zones', () => {
    for (const zone of ROOM_ZONES) {
      if (zone.name !== 'Entry Grotto' && zone.isSafeZone !== false) {
        throw new Error(`Zone "${zone.name}" should not be a safe zone`);
      }
    }
  });
  test('Deep Fissures zone exists in lower half of map', () => {
    const fissures = ROOM_ZONES.find(z => z.name === 'Deep Fissures');
    if (!fissures) throw new Error('Deep Fissures zone not found');
    assertTrue(fissures.y1 >= 9, 'Deep Fissures should be in lower portion (y >= 9)');
  });
  test('Subterranean Lake zone exists', () => {
    const lake = ROOM_ZONES.find(z => z.name === 'Subterranean Lake');
    if (!lake) throw new Error('Subterranean Lake zone not found');
  });
  test('Crystal Cavern zone exists', () => {
    const crystal = ROOM_ZONES.find(z => z.name === 'Crystal Cavern');
    if (!crystal) throw new Error('Crystal Cavern zone not found');
  });

  // --- SPECIAL_LOCATIONS ---
  console.log('\nSPECIAL_LOCATIONS');
  test('SPECIAL_LOCATIONS has at least 20 entries', () => {
    assertTrue(SPECIAL_LOCATIONS.length >= 20, `expected >= 20 special locations, got ${SPECIAL_LOCATIONS.length}`);
  });
  test('All special locations have required fields', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (typeof loc.x !== 'number') throw new Error('Special location missing x');
      if (typeof loc.y !== 'number') throw new Error(`Special location at (${loc.x},${loc.y}) missing y`);
      if (!loc.title) throw new Error(`Special location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Special location "${loc.title}" missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Special location "${loc.title}" missing isSafeZone`);
    }
  });
  test('No duplicate special location coordinates', () => {
    const seen = new Set();
    for (const loc of SPECIAL_LOCATIONS) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate special location coordinate ${key}`);
      }
      seen.add(key);
    }
  });
  test('All special locations are within 20x15 bounds', () => {
    for (const loc of SPECIAL_LOCATIONS) {
      if (loc.x < 0 || loc.x > 19 || loc.y < 0 || loc.y > 14) {
        throw new Error(`Special location "${loc.title}" at (${loc.x},${loc.y}) is outside bounds`);
      }
    }
  });
  test('Cave Mouth special location exists at (9, 0)', () => {
    const mouth = SPECIAL_LOCATIONS.find(loc => loc.x === 9 && loc.y === 0);
    if (!mouth) throw new Error('No special location at (9, 0)');
    assertEqual(mouth.title, 'Cave Mouth', 'cave mouth title');
  });
  test('Cave System Exit special location exists', () => {
    const exit = SPECIAL_LOCATIONS.find(loc => loc.title === 'Cave System Exit');
    if (!exit) throw new Error('Cave System Exit special location not found');
    assertTrue(exit.y >= 10, 'Cave System Exit should be deep in the cave (y >= 10)');
  });
  test('Grotto special locations have isSafeZone true', () => {
    const grottoLocs = SPECIAL_LOCATIONS.filter(loc => loc.isSafeZone === true);
    assertTrue(grottoLocs.length > 0, 'At least one special location should be a safe zone (grotto area)');
    for (const loc of grottoLocs) {
      assertTrue(loc.y <= 3, `Safe zone special location "${loc.title}" should be in the grotto (y <= 3)`);
    }
  });

  // --- ROOM_DESCRIPTIONS ---
  console.log('\nROOM_DESCRIPTIONS');
  test('ROOM_DESCRIPTIONS has entries for all 8 room zone names', () => {
    for (const zone of ROOM_ZONES) {
      if (!ROOM_DESCRIPTIONS[zone.name]) {
        throw new Error(`ROOM_DESCRIPTIONS missing entry for zone "${zone.name}"`);
      }
    }
  });
  test('All room descriptions have titles array', () => {
    for (const [name, def] of Object.entries(ROOM_DESCRIPTIONS)) {
      if (!Array.isArray(def.titles) || def.titles.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty titles array`);
      }
    }
  });
  test('All room descriptions have descriptions array', () => {
    for (const [name, def] of Object.entries(ROOM_DESCRIPTIONS)) {
      if (!Array.isArray(def.descriptions) || def.descriptions.length === 0) {
        throw new Error(`ROOM_DESCRIPTIONS["${name}"] missing non-empty descriptions array`);
      }
    }
  });

  // --- getRoomAt ---
  console.log('\ngetRoomAt');
  test('Returns "Cave Entrance" for (9, 0)', () => {
    assertEqual(getRoomAt(9, 0), 'Cave Entrance', 'room at (9,0)');
  });
  test('Returns "Entry Grotto" for (9, 2)', () => {
    assertEqual(getRoomAt(9, 2), 'Entry Grotto', 'room at (9,2)');
  });
  test('Returns "West Tunnels" for (2, 5)', () => {
    assertEqual(getRoomAt(2, 5), 'West Tunnels', 'room at (2,5)');
  });
  test('Returns "East Tunnels" for (17, 5)', () => {
    assertEqual(getRoomAt(17, 5), 'East Tunnels', 'room at (17,5)');
  });
  test('Returns "Crystal Cavern" for (10, 7)', () => {
    assertEqual(getRoomAt(10, 7), 'Crystal Cavern', 'room at (10,7)');
  });
  test('Returns "Mushroom Grove" for (3, 11)', () => {
    assertEqual(getRoomAt(3, 11), 'Mushroom Grove', 'room at (3,11)');
  });
  test('Returns "Subterranean Lake" for (9, 12)', () => {
    assertEqual(getRoomAt(9, 12), 'Subterranean Lake', 'room at (9,12)');
  });
  test('Returns "Deep Fissures" for (16, 11)', () => {
    assertEqual(getRoomAt(16, 11), 'Deep Fissures', 'room at (16,11)');
  });
  test('Returns null for solid rock coordinate (0, 0)', () => {
    assertNull(getRoomAt(0, 0), 'room at (0,0) should be null (solid rock)');
  });
  test('Returns null for solid rock coordinate (19, 0)', () => {
    assertNull(getRoomAt(19, 0), 'room at (19,0) should be null (solid rock)');
  });

  // --- isSafeAt ---
  console.log('\nisSafeAt');
  test('isSafeAt returns false for cave entrance (9, 0)', () => {
    assertFalse(isSafeAt(9, 0), 'cave entrance should not be safe');
  });
  test('isSafeAt returns true for entry grotto (9, 2)', () => {
    assertTrue(isSafeAt(9, 2), 'entry grotto should be safe');
  });
  test('isSafeAt returns true for all entry grotto coordinates', () => {
    for (let x = 5; x <= 14; x++) {
      for (let y = 1; y <= 3; y++) {
        if (!isSafeAt(x, y)) {
          throw new Error(`Entry grotto coordinate (${x},${y}) should be safe`);
        }
      }
    }
  });
  test('isSafeAt returns false for crystal cavern (10, 7)', () => {
    assertFalse(isSafeAt(10, 7), 'crystal cavern should not be safe');
  });
  test('isSafeAt returns false for subterranean lake (9, 12)', () => {
    assertFalse(isSafeAt(9, 12), 'subterranean lake should not be safe');
  });
  test('isSafeAt returns false for deep fissures (16, 11)', () => {
    assertFalse(isSafeAt(16, 11), 'deep fissures should not be safe');
  });
  test('isSafeAt returns false for solid rock (0, 0)', () => {
    assertFalse(isSafeAt(0, 0), 'solid rock should not be safe');
  });

  // --- getSpecialLocationAt ---
  console.log('\ngetSpecialLocationAt');
  test('Returns special location at (9, 0)', () => {
    const loc = getSpecialLocationAt(9, 0);
    if (!loc) throw new Error('Expected special location at (9, 0)');
    assertEqual(loc.title, 'Cave Mouth', 'cave mouth title');
  });
  test('Returns null for coordinate with no special location', () => {
    assertNull(getSpecialLocationAt(6, 2), 'no special location at (6,2)');
  });
  test('Returns null for solid rock coordinate', () => {
    assertNull(getSpecialLocationAt(0, 0), 'no special location at (0,0)');
  });

  // --- getLocationDataAt ---
  console.log('\ngetLocationDataAt');
  test('Returns special location data at (9, 0)', () => {
    const data = getLocationDataAt(9, 0);
    assertEqual(data.title, 'Cave Mouth', 'title');
    assertFalse(data.isSafeZone, 'cave mouth isSafeZone should be false');
  });
  test('Returns grotto data with isSafeZone=true at (9, 2)', () => {
    const data = getLocationDataAt(9, 2);
    assertTrue(data.title.length > 0, 'title should be non-empty');
    assertTrue(data.description.length > 0, 'description should be non-empty');
    assertTrue(data.isSafeZone, 'entry grotto isSafeZone should be true');
  });
  test('Returns cave wall data for solid rock coordinate (0, 0)', () => {
    const data = getLocationDataAt(0, 0);
    assertEqual(data.title, 'Cave Wall', 'title for solid rock');
    assertFalse(data.isSafeZone, 'solid rock isSafeZone should be false');
  });
  test('Returns non-empty title for all 20x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.title || data.title.length === 0) {
          throw new Error(`Empty title at (${x},${y})`);
        }
      }
    }
  });
  test('Returns non-empty description for all 20x15 coordinates', () => {
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const data = getLocationDataAt(x, y);
        if (!data.description || data.description.length === 0) {
          throw new Error(`Empty description at (${x},${y})`);
        }
      }
    }
  });
  test('Entry grotto coordinates all have isSafeZone=true', () => {
    for (let x = 5; x <= 14; x++) {
      for (let y = 1; y <= 3; y++) {
        const data = getLocationDataAt(x, y);
        if (data.isSafeZone !== true) {
          throw new Error(`Entry grotto (${x},${y}) should have isSafeZone=true`);
        }
      }
    }
  });
  test('Non-grotto room coordinates all have isSafeZone=false', () => {
    const safeZoneCoords = new Set();
    for (let x = 5; x <= 14; x++) {
      for (let y = 1; y <= 3; y++) {
        safeZoneCoords.add(`${x},${y}`);
      }
    }
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        if (!safeZoneCoords.has(`${x},${y}`)) {
          const data = getLocationDataAt(x, y);
          if (data.isSafeZone !== false) {
            throw new Error(`Non-grotto coordinate (${x},${y}) should have isSafeZone=false`);
          }
        }
      }
    }
  });

  // --- generateAllLocations ---
  console.log('\ngenerateAllLocations');
  test('generateAllLocations returns 300 entries (20x15)', () => {
    const locations = generateAllLocations();
    assertEqual(locations.length, 300, 'location count');
  });
  test('All generated locations have x, y, title, description, isSafeZone', () => {
    const locations = generateAllLocations();
    for (const loc of locations) {
      if (typeof loc.x !== 'number') throw new Error('Location missing x');
      if (typeof loc.y !== 'number') throw new Error(`Location at (${loc.x},?) missing y`);
      if (!loc.title) throw new Error(`Location at (${loc.x},${loc.y}) missing title`);
      if (!loc.description) throw new Error(`Location at (${loc.x},${loc.y}) missing description`);
      if (typeof loc.isSafeZone !== 'boolean') throw new Error(`Location at (${loc.x},${loc.y}) missing isSafeZone`);
    }
  });
  test('All generated locations have unique coordinates', () => {
    const locations = generateAllLocations();
    const seen = new Set();
    for (const loc of locations) {
      const key = `${loc.x},${loc.y}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate coordinate ${key} in generateAllLocations`);
      }
      seen.add(key);
    }
  });
  test('Generated locations cover all x=0-19, y=0-14 coordinates', () => {
    const locations = generateAllLocations();
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 20; x++) {
        const found = locations.find(loc => loc.x === x && loc.y === y);
        if (!found) throw new Error(`No location generated at (${x},${y})`);
      }
    }
  });
  test('Entry grotto generated locations have isSafeZone=true', () => {
    const locations = generateAllLocations();
    for (let x = 5; x <= 14; x++) {
      for (let y = 1; y <= 3; y++) {
        const loc = locations.find(l => l.x === x && l.y === y);
        if (!loc) throw new Error(`No location at (${x},${y})`);
        if (loc.isSafeZone !== true) {
          throw new Error(`Entry grotto location at (${x},${y}) should have isSafeZone=true`);
        }
      }
    }
  });

  // --- seedCaveSystem ---
  console.log('\nseedCaveSystem');
  test('Rejects invalid db argument (null)', async () => {
    try {
      await seedCaveSystem(null);
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Rejects db without query method', async () => {
    try {
      await seedCaveSystem({});
      throw new Error('Should have thrown');
    } catch (err) {
      if (!err.message.includes('db must be')) throw err;
    }
  });
  test('Counts inserts correctly (affectedRows=1)', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          return { insertId: 5 };
        }
        return { affectedRows: 1 };
      }
    };
    const result = await seedCaveSystem(fakeDb);
    assertEqual(result.total, 300, 'total locations');
    assertEqual(result.inserted, 300, 'inserted count');
    assertEqual(result.updated, 0, 'updated count');
    assertEqual(result.mapId, 5, 'mapId');
  });
  test('Counts updates correctly (affectedRows=2)', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) {
          return { insertId: 7 };
        }
        return { affectedRows: 2 };
      }
    };
    const result = await seedCaveSystem(fakeDb);
    assertEqual(result.total, 300, 'total locations');
    assertEqual(result.inserted, 0, 'inserted count');
    assertEqual(result.updated, 300, 'updated count');
  });
  test('Fetches existing mapId when insertId is 0', async () => {
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 0 };
        if (sql.includes('SELECT id FROM maps')) return [[{ id: 42 }]];
        return { affectedRows: 1 };
      }
    };
    const result = await seedCaveSystem(fakeDb);
    assertEqual(result.mapId, 42, 'mapId from SELECT');
  });
  test('Passes correct SQL parameters for location insert', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedCaveSystem(fakeDb);
    assertEqual(calls.length, 300, 'location query call count');
    const { sql, params } = calls[0];
    assertTrue(sql.includes('INSERT INTO locations'), 'SQL has INSERT INTO locations');
    assertTrue(sql.includes('ON DUPLICATE KEY UPDATE'), 'SQL has ON DUPLICATE KEY UPDATE');
    assertEqual(params[0], 1, 'mapId param');
    assertEqual(params[1], 0, 'first location x=0');
    assertEqual(params[2], 0, 'first location y=0');
    assertEqual(params[5], false, 'isSafeZone param is false for wall');
  });
  test('Entry grotto locations are seeded with isSafeZone=true', async () => {
    const calls = [];
    const fakeDb = {
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO maps')) return { insertId: 1 };
        calls.push({ sql, params });
        return { affectedRows: 1 };
      }
    };
    await seedCaveSystem(fakeDb);
    // Find the grotto center (x=9, y=2) — it's the (y*20 + x + 1) = 49th location call
    const grottoCall = calls.find(c => c.params[1] === 9 && c.params[2] === 2);
    if (!grottoCall) throw new Error('No location call found for grotto center (9,2)');
    assertEqual(grottoCall.params[5], true, 'Entry grotto isSafeZone param should be true');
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
