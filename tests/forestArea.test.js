/**
 * Forest Area Seed Tests
 * Validates the forest location definitions and helper functions without a DB connection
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
  FOREST_BOUNDS,
  FOREST_ENCOUNTERS,
  FOREST_LOCATIONS,
  isInForestBounds,
  getForestLocationAt,
  getForestLocationsByType,
  getForestLocationsByEncounter,
  seedForestArea
} = require('../database/seeds/forestArea');

async function runTests() {
  console.log('\n=== Forest Area Seed Tests ===\n');

  // --- Module exports ---
  console.log('Testing module exports...');

  test('FOREST_BOUNDS is exported as an object', () => {
    assertTrue(typeof FOREST_BOUNDS === 'object' && FOREST_BOUNDS !== null, 'FOREST_BOUNDS should be an object');
  });

  test('FOREST_ENCOUNTERS is exported as an object', () => {
    assertTrue(typeof FOREST_ENCOUNTERS === 'object' && FOREST_ENCOUNTERS !== null, 'FOREST_ENCOUNTERS should be an object');
  });

  test('FOREST_LOCATIONS is exported as an array', () => {
    assertTrue(Array.isArray(FOREST_LOCATIONS), 'FOREST_LOCATIONS should be an array');
  });

  test('isInForestBounds is exported as a function', () => {
    assertEqual(typeof isInForestBounds, 'function', 'isInForestBounds should be a function');
  });

  test('getForestLocationAt is exported as a function', () => {
    assertEqual(typeof getForestLocationAt, 'function', 'getForestLocationAt should be a function');
  });

  test('getForestLocationsByType is exported as a function', () => {
    assertEqual(typeof getForestLocationsByType, 'function', 'getForestLocationsByType should be a function');
  });

  test('getForestLocationsByEncounter is exported as a function', () => {
    assertEqual(typeof getForestLocationsByEncounter, 'function', 'getForestLocationsByEncounter should be a function');
  });

  test('seedForestArea is exported as a function', () => {
    assertEqual(typeof seedForestArea, 'function', 'seedForestArea should be a function');
  });

  // --- FOREST_BOUNDS ---
  console.log('\nTesting FOREST_BOUNDS...');

  test('FOREST_BOUNDS has x1, y1, x2, y2 properties', () => {
    assertTrue('x1' in FOREST_BOUNDS, 'should have x1');
    assertTrue('y1' in FOREST_BOUNDS, 'should have y1');
    assertTrue('x2' in FOREST_BOUNDS, 'should have x2');
    assertTrue('y2' in FOREST_BOUNDS, 'should have y2');
  });

  test('FOREST_BOUNDS x2 is 199 (matching Western Forest zone)', () => {
    assertEqual(FOREST_BOUNDS.x2, 199, 'x2 should be 199 to match mainIslandMap Western Forest zone');
  });

  test('FOREST_BOUNDS y2 is 699', () => {
    assertEqual(FOREST_BOUNDS.y2, 699, 'y2 should be 699 to match Western Forest extent');
  });

  test('FOREST_BOUNDS x1 and y1 are 0', () => {
    assertEqual(FOREST_BOUNDS.x1, 0, 'x1 should be 0');
    assertEqual(FOREST_BOUNDS.y1, 0, 'y1 should be 0');
  });

  // --- FOREST_ENCOUNTERS ---
  console.log('\nTesting FOREST_ENCOUNTERS...');

  test('FOREST_ENCOUNTERS has at least 5 enemy types', () => {
    assertTrue(Object.keys(FOREST_ENCOUNTERS).length >= 5,
      `should have at least 5 enemy types, got ${Object.keys(FOREST_ENCOUNTERS).length}`);
  });

  test('each encounter has a non-empty name property', () => {
    for (const [key, encounter] of Object.entries(FOREST_ENCOUNTERS)) {
      assertTrue(typeof encounter.name === 'string' && encounter.name.length > 0,
        `encounter ${key} should have a non-empty name`);
    }
  });

  test('each encounter has a level >= 1', () => {
    for (const [key, encounter] of Object.entries(FOREST_ENCOUNTERS)) {
      assertTrue(typeof encounter.level === 'number' && encounter.level >= 1,
        `encounter ${key} should have level >= 1`);
    }
  });

  test('each encounter has a valid difficulty', () => {
    for (const [key, encounter] of Object.entries(FOREST_ENCOUNTERS)) {
      assertTrue(['easy', 'medium', 'hard'].includes(encounter.difficulty),
        `encounter ${key} difficulty should be easy, medium, or hard`);
    }
  });

  // --- FOREST_LOCATIONS content ---
  console.log('\nTesting FOREST_LOCATIONS content...');

  test('FOREST_LOCATIONS has at least 10 locations', () => {
    assertTrue(FOREST_LOCATIONS.length >= 10,
      `should have at least 10 forest locations, got ${FOREST_LOCATIONS.length}`);
  });

  test('every location has required fields', () => {
    for (const loc of FOREST_LOCATIONS) {
      assertTrue(typeof loc.x === 'number', `location "${loc.title}" x should be a number`);
      assertTrue(typeof loc.y === 'number', `location "${loc.title}" y should be a number`);
      assertTrue(typeof loc.title === 'string' && loc.title.length > 0,
        `location should have a non-empty title`);
      assertTrue(typeof loc.description === 'string' && loc.description.length > 0,
        `location "${loc.title}" should have a non-empty description`);
      assertEqual(loc.isSafeZone, false,
        `location "${loc.title}" isSafeZone should be false (forest is a combat zone)`);
      assertTrue(typeof loc.locationType === 'string' && loc.locationType.length > 0,
        `location "${loc.title}" should have a locationType`);
      assertTrue(Array.isArray(loc.encounterTable),
        `location "${loc.title}" should have an encounterTable array`);
      assertTrue(loc.encounterTable.length > 0,
        `location "${loc.title}" encounterTable should not be empty`);
    }
  });

  test('all locations are within western forest bounds', () => {
    for (const loc of FOREST_LOCATIONS) {
      assertTrue(isInForestBounds(loc.x, loc.y),
        `location "${loc.title}" at (${loc.x},${loc.y}) is outside forest bounds`);
    }
  });

  test('no location is marked as a safe zone', () => {
    const safe = FOREST_LOCATIONS.filter(loc => loc.isSafeZone);
    assertEqual(safe.length, 0, `all forest locations should be dangerous (isSafeZone=false), found ${safe.length} safe`);
  });

  test('all location coordinates are unique', () => {
    const coords = FOREST_LOCATIONS.map(loc => `${loc.x},${loc.y}`);
    const unique = new Set(coords);
    assertEqual(unique.size, coords.length, 'every location should have unique coordinates');
  });

  test('all location titles are unique', () => {
    const titles = FOREST_LOCATIONS.map(loc => loc.title);
    const unique = new Set(titles);
    assertEqual(unique.size, titles.length, 'every location should have a unique title');
  });

  test('encounter tables contain only non-empty strings', () => {
    for (const loc of FOREST_LOCATIONS) {
      for (const enemy of loc.encounterTable) {
        assertTrue(typeof enemy === 'string' && enemy.length > 0,
          `encounter entry in "${loc.title}" should be a non-empty string`);
      }
    }
  });

  // --- Location type variety ---
  console.log('\nTesting location type variety...');

  test('has at least one trail location', () => {
    const trails = FOREST_LOCATIONS.filter(loc => loc.locationType === 'trail');
    assertTrue(trails.length >= 1, 'should have at least one trail location');
  });

  test('has at least one clearing location', () => {
    const clearings = FOREST_LOCATIONS.filter(loc => loc.locationType === 'clearing');
    assertTrue(clearings.length >= 1, 'should have at least one clearing location');
  });

  test('has locations near the forest edge (x >= 150)', () => {
    const edge = FOREST_LOCATIONS.filter(loc => loc.x >= 150);
    assertTrue(edge.length >= 1, 'should have at least one location near the forest edge (x >= 150)');
  });

  test('has locations in the deep forest (x < 100)', () => {
    const deep = FOREST_LOCATIONS.filter(loc => loc.x < 100);
    assertTrue(deep.length >= 1, 'should have at least one location in the deep forest (x < 100)');
  });

  // --- isInForestBounds ---
  console.log('\nTesting isInForestBounds...');

  test('(0,0) is in forest bounds', () => {
    assertTrue(isInForestBounds(0, 0), '(0,0) should be in the forest');
  });

  test('(199,699) is in forest bounds (boundary edge)', () => {
    assertTrue(isInForestBounds(199, 699), '(199,699) is at the forest boundary and should be in bounds');
  });

  test('(200,0) is NOT in forest bounds', () => {
    assertFalse(isInForestBounds(200, 0), '(200,0) is outside the forest (x=200 is plains terrain)');
  });

  test('(0,700) is NOT in forest bounds', () => {
    assertFalse(isInForestBounds(0, 700), '(0,700) is outside the forest (y=700 is mountain terrain)');
  });

  test('(500,500) is NOT in forest bounds', () => {
    assertFalse(isInForestBounds(500, 500), '(500,500) is the starting town, not the forest');
  });

  test('(100,350) is in forest bounds', () => {
    assertTrue(isInForestBounds(100, 350), '(100,350) should be inside the forest');
  });

  // --- getForestLocationAt ---
  console.log('\nTesting getForestLocationAt...');

  test('returns null for a coordinate with no named location', () => {
    const loc = getForestLocationAt(1, 1);
    assertNull(loc, 'should return null for an unnamed coordinate inside forest');
  });

  test('returns null for coordinates outside the forest', () => {
    const loc = getForestLocationAt(500, 500);
    assertNull(loc, 'should return null for town center (outside forest)');
  });

  test('finds each defined location by its exact coordinates', () => {
    for (const expected of FOREST_LOCATIONS) {
      const found = getForestLocationAt(expected.x, expected.y);
      assertTrue(found !== null,
        `should find location "${expected.title}" at (${expected.x},${expected.y})`);
      assertEqual(found.title, expected.title, 'found location title should match expected');
    }
  });

  // --- getForestLocationsByType ---
  console.log('\nTesting getForestLocationsByType...');

  test('returns array for a valid type', () => {
    const trails = getForestLocationsByType('trail');
    assertTrue(Array.isArray(trails), 'should return an array');
    assertTrue(trails.length > 0, 'should find at least one trail');
  });

  test('returns empty array for non-existent type', () => {
    const result = getForestLocationsByType('dungeon');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });

  test('all results from getForestLocationsByType have the requested type', () => {
    const clearings = getForestLocationsByType('clearing');
    for (const c of clearings) {
      assertEqual(c.locationType, 'clearing', `returned location should have locationType "clearing"`);
    }
  });

  // --- getForestLocationsByEncounter ---
  console.log('\nTesting getForestLocationsByEncounter...');

  test('returns array of locations containing specified enemy', () => {
    const wolfLocations = getForestLocationsByEncounter('Forest Wolf');
    assertTrue(Array.isArray(wolfLocations), 'should return an array');
    assertTrue(wolfLocations.length >= 1, 'should find at least one Forest Wolf location');
  });

  test('all returned locations actually contain the specified enemy', () => {
    const spiderLocations = getForestLocationsByEncounter('Giant Spider');
    for (const loc of spiderLocations) {
      assertTrue(loc.encounterTable.includes('Giant Spider'),
        `location "${loc.title}" should have Giant Spider in encounter table`);
    }
  });

  test('returns empty array for enemy not in any encounter table', () => {
    const result = getForestLocationsByEncounter('Dragon');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for unknown enemy');
  });

  test('Forest Wolf can be found in at least one location', () => {
    const wolfLocations = getForestLocationsByEncounter('Forest Wolf');
    assertTrue(wolfLocations.length >= 1, 'Forest Wolf should appear in at least one location');
  });

  test('Giant Spider can be found in at least one location', () => {
    const spiderLocations = getForestLocationsByEncounter('Giant Spider');
    assertTrue(spiderLocations.length >= 1, 'Giant Spider should appear in at least one location');
  });

  // --- seedForestArea input validation ---
  console.log('\nTesting seedForestArea input validation...');

  test('throws when db is null', async () => {
    let threw = false;
    try {
      await seedForestArea(null, 1);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('db'), `error should mention 'db' but got: "${err.message}"`);
    }
    assertTrue(threw, 'should throw when db is null');
  });

  test('throws when db has no query method', async () => {
    let threw = false;
    try {
      await seedForestArea({}, 1);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('db'), `error should mention 'db'`);
    }
    assertTrue(threw, 'should throw when db lacks query()');
  });

  test('throws when mapId is null', async () => {
    let threw = false;
    const fakeDb = { query: async () => ({}) };
    try {
      await seedForestArea(fakeDb, null);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('mapId'), `error should mention 'mapId' but got: "${err.message}"`);
    }
    assertTrue(threw, 'should throw when mapId is null');
  });

  test('throws when mapId is 0', async () => {
    let threw = false;
    const fakeDb = { query: async () => ({}) };
    try {
      await seedForestArea(fakeDb, 0);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('mapId'), `error should mention 'mapId'`);
    }
    assertTrue(threw, 'should throw when mapId is 0');
  });

  test('calls db.query once per location', async () => {
    let callCount = 0;
    const fakeDb = {
      query: async () => {
        callCount++;
        return { affectedRows: 1 };
      }
    };
    await seedForestArea(fakeDb, 1);
    assertEqual(callCount, FOREST_LOCATIONS.length,
      `should call db.query ${FOREST_LOCATIONS.length} times, once per location`);
  });

  test('returns object with total, inserted, updated counts', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 1 })
    };
    const result = await seedForestArea(fakeDb, 1);
    assertTrue(typeof result === 'object', 'should return an object');
    assertTrue('total' in result, 'result should have total');
    assertTrue('inserted' in result, 'result should have inserted');
    assertTrue('updated' in result, 'result should have updated');
    assertEqual(result.total, FOREST_LOCATIONS.length, 'total should equal FOREST_LOCATIONS.length');
  });

  test('counts inserted when affectedRows is 1', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 1 })
    };
    const result = await seedForestArea(fakeDb, 1);
    assertEqual(result.inserted, FOREST_LOCATIONS.length, 'all rows should be counted as inserted');
    assertEqual(result.updated, 0, 'no rows should be counted as updated');
  });

  test('counts updated when affectedRows is 2 (ON DUPLICATE KEY)', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedForestArea(fakeDb, 1);
    assertEqual(result.updated, FOREST_LOCATIONS.length, 'all rows should be counted as updated');
    assertEqual(result.inserted, 0, 'no rows should be counted as inserted');
  });

  test('passes correct mapId to every db.query call', async () => {
    const usedMapIds = [];
    const fakeDb = {
      query: async (sql, params) => {
        usedMapIds.push(params[0]);
        return { affectedRows: 1 };
      }
    };
    await seedForestArea(fakeDb, 42);
    for (const id of usedMapIds) {
      assertEqual(id, 42, 'every query should use the provided mapId (42)');
    }
  });

  // --- Print summary ---
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total:  ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults.filter(t => !t.passed).forEach(t => {
      console.log(`  - ${t.name}: ${t.error}`);
    });
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
