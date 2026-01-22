/**
 * Location Service Tests
 */

// Test utilities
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

function asyncTest(name, fn) {
  return new Promise(async (resolve) => {
    try {
      await fn();
      testsPassed++;
      testResults.push({ name, passed: true });
      console.log(`  ✓ ${name}`);
      resolve();
    } catch (err) {
      testsFailed++;
      testResults.push({ name, passed: false, error: err.message });
      console.log(`  ✗ ${name}`);
      console.log(`    ${err.message}`);
      resolve();
    }
  });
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

function assertDeepEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(`${message}: expected ${expectedStr} but got ${actualStr}`);
  }
}

// Run tests
async function runTests() {
  console.log('\n=== Location Service Tests ===\n');

  // Test module structure
  console.log('Testing locationService module structure...');

  const locationService = require('../server/services/locationService');

  test('locationService exports getLocationByCoords function', () => {
    assertEqual(typeof locationService.getLocationByCoords, 'function', 'getLocationByCoords should be a function');
  });

  test('locationService exports getLocationById function', () => {
    assertEqual(typeof locationService.getLocationById, 'function', 'getLocationById should be a function');
  });

  test('locationService exports getLocationsByMapId function', () => {
    assertEqual(typeof locationService.getLocationsByMapId, 'function', 'getLocationsByMapId should be a function');
  });

  test('locationService exports getLocationsInArea function', () => {
    assertEqual(typeof locationService.getLocationsInArea, 'function', 'getLocationsInArea should be a function');
  });

  test('locationService exports locationExists function', () => {
    assertEqual(typeof locationService.locationExists, 'function', 'locationExists should be a function');
  });

  test('locationService exports isSafeZone function', () => {
    assertEqual(typeof locationService.isSafeZone, 'function', 'isSafeZone should be a function');
  });

  test('locationService exports getLocationCount function', () => {
    assertEqual(typeof locationService.getLocationCount, 'function', 'getLocationCount should be a function');
  });

  test('locationService exports findNearestSafeZone function', () => {
    assertEqual(typeof locationService.findNearestSafeZone, 'function', 'findNearestSafeZone should be a function');
  });

  test('locationService exports parseLocationData function', () => {
    assertEqual(typeof locationService.parseLocationData, 'function', 'parseLocationData should be a function');
  });

  test('locationService exports updateLocation function', () => {
    assertEqual(typeof locationService.updateLocation, 'function', 'updateLocation should be a function');
  });

  // Test parseLocationData function
  console.log('\nTesting parseLocationData function...');

  test('parseLocationData converts database format to application format', () => {
    const dbData = {
      id: 1,
      map_id: 5,
      x_coord: 10,
      y_coord: 20,
      title: 'Test Location',
      description: 'A test description',
      is_safe_zone: 1,
      created_at: '2024-01-01T00:00:00Z'
    };

    const result = locationService.parseLocationData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.mapId, 5, 'mapId should be parsed from map_id');
    assertEqual(result.x, 10, 'x should be parsed from x_coord');
    assertEqual(result.y, 20, 'y should be parsed from y_coord');
    assertEqual(result.title, 'Test Location', 'title should be parsed');
    assertEqual(result.description, 'A test description', 'description should be parsed');
    assertEqual(result.isSafeZone, true, 'isSafeZone should be parsed as boolean');
    assertEqual(result.createdAt, '2024-01-01T00:00:00Z', 'createdAt should be parsed');
  });

  test('parseLocationData handles false safe zone', () => {
    const dbData = {
      id: 2,
      map_id: 1,
      x_coord: 0,
      y_coord: 0,
      title: 'Test',
      description: '',
      is_safe_zone: 0,
      created_at: null
    };

    const result = locationService.parseLocationData(dbData);
    assertEqual(result.isSafeZone, false, 'isSafeZone should be false for 0');
  });

  test('parseLocationData handles null safe zone', () => {
    const dbData = {
      id: 3,
      map_id: 1,
      x_coord: 0,
      y_coord: 0,
      title: 'Test',
      description: '',
      is_safe_zone: null,
      created_at: null
    };

    const result = locationService.parseLocationData(dbData);
    assertEqual(result.isSafeZone, false, 'isSafeZone should be false for null');
  });

  // Test getLocationByCoords validation (without DB)
  console.log('\nTesting getLocationByCoords validation...');

  await asyncTest('getLocationByCoords returns null for null mapId', async () => {
    const result = await locationService.getLocationByCoords(null, 0, 0);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('getLocationByCoords returns null for non-number mapId', async () => {
    const result = await locationService.getLocationByCoords('abc', 0, 0);
    assertEqual(result, null, 'should return null for string mapId');
  });

  await asyncTest('getLocationByCoords returns null for non-number x', async () => {
    const result = await locationService.getLocationByCoords(1, 'a', 0);
    assertEqual(result, null, 'should return null for string x');
  });

  await asyncTest('getLocationByCoords returns null for non-number y', async () => {
    const result = await locationService.getLocationByCoords(1, 0, 'b');
    assertEqual(result, null, 'should return null for string y');
  });

  await asyncTest('getLocationByCoords returns null for undefined coordinates', async () => {
    const result = await locationService.getLocationByCoords(1, undefined, undefined);
    assertEqual(result, null, 'should return null for undefined coordinates');
  });

  // Test getLocationById validation (without DB)
  console.log('\nTesting getLocationById validation...');

  await asyncTest('getLocationById returns null for null locationId', async () => {
    const result = await locationService.getLocationById(null);
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('getLocationById returns null for non-number locationId', async () => {
    const result = await locationService.getLocationById('abc');
    assertEqual(result, null, 'should return null for string locationId');
  });

  await asyncTest('getLocationById returns null for zero locationId', async () => {
    const result = await locationService.getLocationById(0);
    assertEqual(result, null, 'should return null for zero locationId');
  });

  // Test getLocationsByMapId validation (without DB)
  console.log('\nTesting getLocationsByMapId validation...');

  await asyncTest('getLocationsByMapId returns empty array for null mapId', async () => {
    const result = await locationService.getLocationsByMapId(null);
    assertDeepEqual(result, [], 'should return empty array for null mapId');
  });

  await asyncTest('getLocationsByMapId returns empty array for non-number mapId', async () => {
    const result = await locationService.getLocationsByMapId('abc');
    assertDeepEqual(result, [], 'should return empty array for string mapId');
  });

  // Test getLocationsInArea validation (without DB)
  console.log('\nTesting getLocationsInArea validation...');

  await asyncTest('getLocationsInArea returns empty array for null mapId', async () => {
    const result = await locationService.getLocationsInArea(null, { minX: 0, maxX: 10, minY: 0, maxY: 10 });
    assertDeepEqual(result, [], 'should return empty array for null mapId');
  });

  await asyncTest('getLocationsInArea returns empty array for null bounds', async () => {
    const result = await locationService.getLocationsInArea(1, null);
    assertDeepEqual(result, [], 'should return empty array for null bounds');
  });

  await asyncTest('getLocationsInArea returns empty array for invalid bounds', async () => {
    const result = await locationService.getLocationsInArea(1, { minX: 'a', maxX: 10, minY: 0, maxY: 10 });
    assertDeepEqual(result, [], 'should return empty array for invalid bounds');
  });

  await asyncTest('getLocationsInArea returns empty array for missing bounds properties', async () => {
    const result = await locationService.getLocationsInArea(1, { minX: 0, maxX: 10 });
    assertDeepEqual(result, [], 'should return empty array for missing bounds');
  });

  // Test locationExists validation (without DB)
  console.log('\nTesting locationExists validation...');

  await asyncTest('locationExists returns false for null mapId', async () => {
    const result = await locationService.locationExists(null, 0, 0);
    assertFalse(result, 'should return false for null mapId');
  });

  await asyncTest('locationExists returns false for non-number mapId', async () => {
    const result = await locationService.locationExists('abc', 0, 0);
    assertFalse(result, 'should return false for string mapId');
  });

  await asyncTest('locationExists returns false for non-number coordinates', async () => {
    const result = await locationService.locationExists(1, 'a', 'b');
    assertFalse(result, 'should return false for non-number coordinates');
  });

  // Test isSafeZone validation (without DB)
  console.log('\nTesting isSafeZone validation...');

  await asyncTest('isSafeZone returns null for invalid mapId', async () => {
    const result = await locationService.isSafeZone(null, 0, 0);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('isSafeZone returns null for non-number coordinates', async () => {
    const result = await locationService.isSafeZone(1, 'a', 'b');
    assertEqual(result, null, 'should return null for non-number coordinates');
  });

  // Test getLocationCount validation (without DB)
  console.log('\nTesting getLocationCount validation...');

  await asyncTest('getLocationCount returns 0 for null mapId', async () => {
    const result = await locationService.getLocationCount(null);
    assertEqual(result, 0, 'should return 0 for null mapId');
  });

  await asyncTest('getLocationCount returns 0 for non-number mapId', async () => {
    const result = await locationService.getLocationCount('abc');
    assertEqual(result, 0, 'should return 0 for string mapId');
  });

  // Test findNearestSafeZone validation (without DB)
  console.log('\nTesting findNearestSafeZone validation...');

  await asyncTest('findNearestSafeZone returns null for null mapId', async () => {
    const result = await locationService.findNearestSafeZone(null, 0, 0);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('findNearestSafeZone returns null for non-number mapId', async () => {
    const result = await locationService.findNearestSafeZone('abc', 0, 0);
    assertEqual(result, null, 'should return null for string mapId');
  });

  await asyncTest('findNearestSafeZone returns null for non-number coordinates', async () => {
    const result = await locationService.findNearestSafeZone(1, 'a', 'b');
    assertEqual(result, null, 'should return null for non-number coordinates');
  });

  // Test updateLocation validation (without DB)
  console.log('\nTesting updateLocation validation...');

  await asyncTest('updateLocation returns null for null locationId', async () => {
    const result = await locationService.updateLocation(null, { title: 'Test' });
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('updateLocation returns null for non-number locationId', async () => {
    const result = await locationService.updateLocation('abc', { title: 'Test' });
    assertEqual(result, null, 'should return null for string locationId');
  });

  await asyncTest('updateLocation returns null for null updates', async () => {
    const result = await locationService.updateLocation(1, null);
    assertEqual(result, null, 'should return null for null updates');
  });

  await asyncTest('updateLocation returns null for non-object updates', async () => {
    const result = await locationService.updateLocation(1, 'test');
    assertEqual(result, null, 'should return null for non-object updates');
  });

  // Print summary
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
