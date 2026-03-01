/**
 * Starting Town Locations Seed Tests
 * Validates the town location definitions and helper functions without a DB connection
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
  TOWN_LOCATIONS,
  TOWN_CENTER,
  TOWN_RADIUS,
  isInTownSafeZone,
  getTownLocationAt,
  getTownLocationsByType,
  seedStartingTownLocations
} = require('../database/seeds/startingTownLocations');

async function runTests() {
  console.log('\n=== Starting Town Locations Seed Tests ===\n');

  // --- Module exports ---
  console.log('Testing module exports...');

  test('TOWN_LOCATIONS is exported as an array', () => {
    assertTrue(Array.isArray(TOWN_LOCATIONS), 'TOWN_LOCATIONS should be an array');
  });

  test('TOWN_CENTER is exported as an object', () => {
    assertTrue(typeof TOWN_CENTER === 'object' && TOWN_CENTER !== null, 'TOWN_CENTER should be an object');
  });

  test('TOWN_RADIUS is exported as a positive number', () => {
    assertTrue(typeof TOWN_RADIUS === 'number' && TOWN_RADIUS > 0, 'TOWN_RADIUS should be a positive number');
  });

  test('isInTownSafeZone is exported as a function', () => {
    assertEqual(typeof isInTownSafeZone, 'function', 'isInTownSafeZone should be a function');
  });

  test('getTownLocationAt is exported as a function', () => {
    assertEqual(typeof getTownLocationAt, 'function', 'getTownLocationAt should be a function');
  });

  test('getTownLocationsByType is exported as a function', () => {
    assertEqual(typeof getTownLocationsByType, 'function', 'getTownLocationsByType should be a function');
  });

  test('seedStartingTownLocations is exported as a function', () => {
    assertEqual(typeof seedStartingTownLocations, 'function', 'seedStartingTownLocations should be a function');
  });

  // --- TOWN_CENTER ---
  console.log('\nTesting TOWN_CENTER...');

  test('TOWN_CENTER.x is 500', () => {
    assertEqual(TOWN_CENTER.x, 500, 'TOWN_CENTER.x should be 500');
  });

  test('TOWN_CENTER.y is 500', () => {
    assertEqual(TOWN_CENTER.y, 500, 'TOWN_CENTER.y should be 500');
  });

  // --- TOWN_RADIUS ---
  console.log('\nTesting TOWN_RADIUS...');

  test('TOWN_RADIUS is 30', () => {
    assertEqual(TOWN_RADIUS, 30, 'TOWN_RADIUS should be 30 to match mainIslandMap town zone');
  });

  // --- TOWN_LOCATIONS array content ---
  console.log('\nTesting TOWN_LOCATIONS array content...');

  test('TOWN_LOCATIONS has at least 10 locations', () => {
    assertTrue(TOWN_LOCATIONS.length >= 10, `should have at least 10 locations, got ${TOWN_LOCATIONS.length}`);
  });

  test('every location has required fields', () => {
    for (const loc of TOWN_LOCATIONS) {
      assertTrue(typeof loc.x === 'number', `location "${loc.title}" x should be a number`);
      assertTrue(typeof loc.y === 'number', `location "${loc.title}" y should be a number`);
      assertTrue(typeof loc.title === 'string' && loc.title.length > 0, `location should have a non-empty title`);
      assertTrue(typeof loc.description === 'string' && loc.description.length > 0, `location "${loc.title}" should have a non-empty description`);
      assertTrue(loc.isSafeZone === true, `location "${loc.title}" isSafeZone should be true`);
      assertTrue(typeof loc.locationType === 'string' && loc.locationType.length > 0, `location "${loc.title}" should have a locationType`);
    }
  });

  test('all locations are within town safe zone radius', () => {
    for (const loc of TOWN_LOCATIONS) {
      const dist = Math.sqrt(
        Math.pow(loc.x - TOWN_CENTER.x, 2) + Math.pow(loc.y - TOWN_CENTER.y, 2)
      );
      assertTrue(dist <= TOWN_RADIUS,
        `location "${loc.title}" at (${loc.x},${loc.y}) is outside radius ${TOWN_RADIUS} (dist=${dist.toFixed(2)})`);
    }
  });

  test('all locations are marked as safe zones', () => {
    const unsafe = TOWN_LOCATIONS.filter(loc => !loc.isSafeZone);
    assertEqual(unsafe.length, 0, `all town locations should be safe zones but found ${unsafe.length} unsafe`);
  });

  test('all location coordinates are unique', () => {
    const coords = TOWN_LOCATIONS.map(loc => `${loc.x},${loc.y}`);
    const unique = new Set(coords);
    assertEqual(unique.size, coords.length, 'every location should have a unique coordinate');
  });

  test('all location titles are unique', () => {
    const titles = TOWN_LOCATIONS.map(loc => loc.title);
    const unique = new Set(titles);
    assertEqual(unique.size, titles.length, 'every location should have a unique title');
  });

  // --- Required location types ---
  console.log('\nTesting required location types...');

  test('has at least one inn', () => {
    const inns = TOWN_LOCATIONS.filter(loc => loc.locationType === 'inn');
    assertTrue(inns.length >= 1, 'should have at least one inn');
  });

  test('has at least one shop', () => {
    const shops = TOWN_LOCATIONS.filter(loc => loc.locationType === 'shop');
    assertTrue(shops.length >= 1, 'should have at least one shop');
  });

  test('has at least one gate', () => {
    const gates = TOWN_LOCATIONS.filter(loc => loc.locationType === 'gate');
    assertTrue(gates.length >= 1, 'should have at least one gate');
  });

  test('has a plaza (Town Square)', () => {
    const plazas = TOWN_LOCATIONS.filter(loc => loc.locationType === 'plaza');
    assertTrue(plazas.length >= 1, 'should have at least one plaza');
  });

  test('has gates facing all four cardinal directions', () => {
    const gates = TOWN_LOCATIONS.filter(loc => loc.locationType === 'gate');
    const hasNorth = gates.some(g => g.y > TOWN_CENTER.y);
    const hasSouth = gates.some(g => g.y < TOWN_CENTER.y);
    const hasEast = gates.some(g => g.x > TOWN_CENTER.x);
    const hasWest = gates.some(g => g.x < TOWN_CENTER.x);
    assertTrue(hasNorth, 'should have a north gate (y > 500)');
    assertTrue(hasSouth, 'should have a south gate (y < 500)');
    assertTrue(hasEast, 'should have an east gate (x > 500)');
    assertTrue(hasWest, 'should have a west gate (x < 500)');
  });

  // --- isInTownSafeZone ---
  console.log('\nTesting isInTownSafeZone...');

  test('center (500,500) is in safe zone', () => {
    assertTrue(isInTownSafeZone(500, 500), 'center should be in safe zone');
  });

  test('point at radius boundary (500,530) is in safe zone', () => {
    assertTrue(isInTownSafeZone(500, 530), '(500,530) is at radius 30 and should be in safe zone');
  });

  test('point just outside radius (500,531) is not in safe zone', () => {
    assertFalse(isInTownSafeZone(500, 531), '(500,531) is beyond radius and should not be in safe zone');
  });

  test('point far away (200,200) is not in safe zone', () => {
    assertFalse(isInTownSafeZone(200, 200), '(200,200) should not be in safe zone');
  });

  test('diagonal point within radius is in safe zone', () => {
    // (500+21, 500+21): dist = sqrt(441+441) = sqrt(882) ≈ 29.7 <= 30
    assertTrue(isInTownSafeZone(521, 521), '(521,521) is within diagonal radius and should be in safe zone');
  });

  test('diagonal point just outside radius is not in safe zone', () => {
    // (500+22, 500+22): dist = sqrt(484+484) = sqrt(968) ≈ 31.1 > 30
    assertFalse(isInTownSafeZone(522, 522), '(522,522) is outside diagonal radius and should not be in safe zone');
  });

  // --- getTownLocationAt ---
  console.log('\nTesting getTownLocationAt...');

  test('returns location for Town Square at (500,500)', () => {
    const loc = getTownLocationAt(500, 500);
    assertTrue(loc !== null, 'should find a location at (500,500)');
    assertEqual(loc.locationType, 'plaza', 'town square should be a plaza');
  });

  test('returns null for a coordinate with no named location', () => {
    const loc = getTownLocationAt(499, 499);
    assertNull(loc, 'should return null for unnamed coordinates');
  });

  test('returns null for coordinates outside the town', () => {
    const loc = getTownLocationAt(0, 0);
    assertNull(loc, 'should return null for coordinates far outside town');
  });

  test('finds each defined location by its exact coordinates', () => {
    for (const expected of TOWN_LOCATIONS) {
      const found = getTownLocationAt(expected.x, expected.y);
      assertTrue(found !== null, `should find location "${expected.title}" at (${expected.x},${expected.y})`);
      assertEqual(found.title, expected.title, `found location title should match`);
    }
  });

  // --- getTownLocationsByType ---
  console.log('\nTesting getTownLocationsByType...');

  test('returns array for a valid type', () => {
    const gates = getTownLocationsByType('gate');
    assertTrue(Array.isArray(gates), 'should return an array');
    assertTrue(gates.length > 0, 'should return at least one gate');
  });

  test('returns empty array for non-existent type', () => {
    const result = getTownLocationsByType('dungeon');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for unknown type');
  });

  test('all results from getTownLocationsByType have the requested type', () => {
    const shops = getTownLocationsByType('shop');
    for (const shop of shops) {
      assertEqual(shop.locationType, 'shop', `returned location should be a shop`);
    }
  });

  test('inn locations are all safe zones', () => {
    const inns = getTownLocationsByType('inn');
    for (const inn of inns) {
      assertTrue(inn.isSafeZone, `inn "${inn.title}" should be a safe zone`);
    }
  });

  // --- seedStartingTownLocations validation ---
  console.log('\nTesting seedStartingTownLocations input validation...');

  test('throws when db is missing', async () => {
    let threw = false;
    try {
      await seedStartingTownLocations(null, 1);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('db'), `error should mention 'db' but got: "${err.message}"`);
    }
    assertTrue(threw, 'should throw when db is null');
  });

  test('throws when db has no query method', async () => {
    let threw = false;
    try {
      await seedStartingTownLocations({}, 1);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('db'), `error should mention 'db' but got: "${err.message}"`);
    }
    assertTrue(threw, 'should throw when db lacks query()');
  });

  test('throws when mapId is missing', async () => {
    let threw = false;
    const fakeDb = { query: async () => ({}) };
    try {
      await seedStartingTownLocations(fakeDb, null);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('mapId'), `error should mention 'mapId' but got: "${err.message}"`);
    }
    assertTrue(threw, 'should throw when mapId is null');
  });

  test('throws when mapId is not a positive integer', async () => {
    let threw = false;
    const fakeDb = { query: async () => ({}) };
    try {
      await seedStartingTownLocations(fakeDb, 0);
    } catch (err) {
      threw = true;
      assertTrue(err.message.includes('mapId'), `error should mention 'mapId'`);
    }
    assertTrue(threw, 'should throw when mapId is 0');
  });

  test('calls db.query once per location', async () => {
    let callCount = 0;
    const fakeDb = {
      query: async (sql, params) => {
        callCount++;
        return { affectedRows: 1 };
      }
    };
    await seedStartingTownLocations(fakeDb, 1);
    assertEqual(callCount, TOWN_LOCATIONS.length,
      `should call db.query ${TOWN_LOCATIONS.length} times, once per location`);
  });

  test('returns object with total, inserted, updated counts', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 1 })
    };
    const result = await seedStartingTownLocations(fakeDb, 1);
    assertTrue(typeof result === 'object', 'should return an object');
    assertTrue('total' in result, 'result should have total');
    assertTrue('inserted' in result, 'result should have inserted');
    assertTrue('updated' in result, 'result should have updated');
    assertEqual(result.total, TOWN_LOCATIONS.length, 'total should equal TOWN_LOCATIONS.length');
  });

  test('counts inserted when affectedRows is 1', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 1 })
    };
    const result = await seedStartingTownLocations(fakeDb, 1);
    assertEqual(result.inserted, TOWN_LOCATIONS.length, 'all rows should be counted as inserted');
    assertEqual(result.updated, 0, 'no rows should be counted as updated');
  });

  test('counts updated when affectedRows is 2 (ON DUPLICATE KEY)', async () => {
    const fakeDb = {
      query: async () => ({ affectedRows: 2 })
    };
    const result = await seedStartingTownLocations(fakeDb, 1);
    assertEqual(result.updated, TOWN_LOCATIONS.length, 'all rows should be counted as updated');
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
    await seedStartingTownLocations(fakeDb, 42);
    for (const id of usedMapIds) {
      assertEqual(id, 42, 'every query should use the provided mapId');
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
