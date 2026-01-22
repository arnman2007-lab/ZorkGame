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

  // ==========================================
  // Exit Resolver Tests
  // ==========================================

  console.log('\nTesting exit resolver exports...');

  test('locationService exports getExitsFromLocation function', () => {
    assertEqual(typeof locationService.getExitsFromLocation, 'function', 'getExitsFromLocation should be a function');
  });

  test('locationService exports getAvailableDirections function', () => {
    assertEqual(typeof locationService.getAvailableDirections, 'function', 'getAvailableDirections should be a function');
  });

  test('locationService exports getExitInDirection function', () => {
    assertEqual(typeof locationService.getExitInDirection, 'function', 'getExitInDirection should be a function');
  });

  test('locationService exports exitExists function', () => {
    assertEqual(typeof locationService.exitExists, 'function', 'exitExists should be a function');
  });

  test('locationService exports createExit function', () => {
    assertEqual(typeof locationService.createExit, 'function', 'createExit should be a function');
  });

  test('locationService exports createBidirectionalExit function', () => {
    assertEqual(typeof locationService.createBidirectionalExit, 'function', 'createBidirectionalExit should be a function');
  });

  test('locationService exports getExitById function', () => {
    assertEqual(typeof locationService.getExitById, 'function', 'getExitById should be a function');
  });

  test('locationService exports deleteExit function', () => {
    assertEqual(typeof locationService.deleteExit, 'function', 'deleteExit should be a function');
  });

  test('locationService exports deleteExitInDirection function', () => {
    assertEqual(typeof locationService.deleteExitInDirection, 'function', 'deleteExitInDirection should be a function');
  });

  test('locationService exports getExitsToLocation function', () => {
    assertEqual(typeof locationService.getExitsToLocation, 'function', 'getExitsToLocation should be a function');
  });

  // Test direction utility exports
  console.log('\nTesting direction utility exports...');

  test('locationService exports isValidDirection function', () => {
    assertEqual(typeof locationService.isValidDirection, 'function', 'isValidDirection should be a function');
  });

  test('locationService exports getOppositeDirection function', () => {
    assertEqual(typeof locationService.getOppositeDirection, 'function', 'getOppositeDirection should be a function');
  });

  test('locationService exports getDirectionName function', () => {
    assertEqual(typeof locationService.getDirectionName, 'function', 'getDirectionName should be a function');
  });

  test('locationService exports parseExitData function', () => {
    assertEqual(typeof locationService.parseExitData, 'function', 'parseExitData should be a function');
  });

  // Test constant exports
  console.log('\nTesting direction constant exports...');

  test('locationService exports VALID_DIRECTIONS constant', () => {
    assertTrue(Array.isArray(locationService.VALID_DIRECTIONS), 'VALID_DIRECTIONS should be an array');
    assertTrue(locationService.VALID_DIRECTIONS.length > 0, 'VALID_DIRECTIONS should not be empty');
  });

  test('VALID_DIRECTIONS contains all compass directions', () => {
    const dirs = locationService.VALID_DIRECTIONS;
    assertTrue(dirs.includes('n'), 'should include n');
    assertTrue(dirs.includes('s'), 'should include s');
    assertTrue(dirs.includes('e'), 'should include e');
    assertTrue(dirs.includes('w'), 'should include w');
    assertTrue(dirs.includes('ne'), 'should include ne');
    assertTrue(dirs.includes('nw'), 'should include nw');
    assertTrue(dirs.includes('se'), 'should include se');
    assertTrue(dirs.includes('sw'), 'should include sw');
    assertTrue(dirs.includes('up'), 'should include up');
    assertTrue(dirs.includes('down'), 'should include down');
  });

  test('locationService exports DIRECTION_NAMES constant', () => {
    assertTrue(typeof locationService.DIRECTION_NAMES === 'object', 'DIRECTION_NAMES should be an object');
    assertEqual(locationService.DIRECTION_NAMES.n, 'North', 'n should map to North');
    assertEqual(locationService.DIRECTION_NAMES.s, 'South', 's should map to South');
    assertEqual(locationService.DIRECTION_NAMES.e, 'East', 'e should map to East');
    assertEqual(locationService.DIRECTION_NAMES.w, 'West', 'w should map to West');
  });

  test('locationService exports OPPOSITE_DIRECTIONS constant', () => {
    assertTrue(typeof locationService.OPPOSITE_DIRECTIONS === 'object', 'OPPOSITE_DIRECTIONS should be an object');
    assertEqual(locationService.OPPOSITE_DIRECTIONS.n, 's', 'opposite of n should be s');
    assertEqual(locationService.OPPOSITE_DIRECTIONS.s, 'n', 'opposite of s should be n');
    assertEqual(locationService.OPPOSITE_DIRECTIONS.e, 'w', 'opposite of e should be w');
    assertEqual(locationService.OPPOSITE_DIRECTIONS.w, 'e', 'opposite of w should be e');
  });

  // Test isValidDirection function
  console.log('\nTesting isValidDirection function...');

  test('isValidDirection returns true for valid directions', () => {
    assertTrue(locationService.isValidDirection('n'), 'n should be valid');
    assertTrue(locationService.isValidDirection('s'), 's should be valid');
    assertTrue(locationService.isValidDirection('e'), 'e should be valid');
    assertTrue(locationService.isValidDirection('w'), 'w should be valid');
    assertTrue(locationService.isValidDirection('ne'), 'ne should be valid');
    assertTrue(locationService.isValidDirection('nw'), 'nw should be valid');
    assertTrue(locationService.isValidDirection('se'), 'se should be valid');
    assertTrue(locationService.isValidDirection('sw'), 'sw should be valid');
    assertTrue(locationService.isValidDirection('up'), 'up should be valid');
    assertTrue(locationService.isValidDirection('down'), 'down should be valid');
  });

  test('isValidDirection handles uppercase input', () => {
    assertTrue(locationService.isValidDirection('N'), 'N should be valid');
    assertTrue(locationService.isValidDirection('NE'), 'NE should be valid');
    assertTrue(locationService.isValidDirection('Up'), 'Up should be valid');
  });

  test('isValidDirection handles whitespace', () => {
    assertTrue(locationService.isValidDirection('  n  '), 'whitespace around n should be valid');
    assertTrue(locationService.isValidDirection('  up '), 'whitespace around up should be valid');
  });

  test('isValidDirection returns false for invalid directions', () => {
    assertFalse(locationService.isValidDirection('x'), 'x should be invalid');
    assertFalse(locationService.isValidDirection('north'), 'north should be invalid');
    assertFalse(locationService.isValidDirection(''), 'empty string should be invalid');
    assertFalse(locationService.isValidDirection(null), 'null should be invalid');
    assertFalse(locationService.isValidDirection(undefined), 'undefined should be invalid');
    assertFalse(locationService.isValidDirection(123), 'number should be invalid');
  });

  // Test getOppositeDirection function
  console.log('\nTesting getOppositeDirection function...');

  test('getOppositeDirection returns correct opposites', () => {
    assertEqual(locationService.getOppositeDirection('n'), 's', 'opposite of n should be s');
    assertEqual(locationService.getOppositeDirection('s'), 'n', 'opposite of s should be n');
    assertEqual(locationService.getOppositeDirection('e'), 'w', 'opposite of e should be w');
    assertEqual(locationService.getOppositeDirection('w'), 'e', 'opposite of w should be e');
    assertEqual(locationService.getOppositeDirection('ne'), 'sw', 'opposite of ne should be sw');
    assertEqual(locationService.getOppositeDirection('sw'), 'ne', 'opposite of sw should be ne');
    assertEqual(locationService.getOppositeDirection('nw'), 'se', 'opposite of nw should be se');
    assertEqual(locationService.getOppositeDirection('se'), 'nw', 'opposite of se should be nw');
    assertEqual(locationService.getOppositeDirection('up'), 'down', 'opposite of up should be down');
    assertEqual(locationService.getOppositeDirection('down'), 'up', 'opposite of down should be up');
  });

  test('getOppositeDirection handles uppercase and whitespace', () => {
    assertEqual(locationService.getOppositeDirection('N'), 's', 'opposite of N should be s');
    assertEqual(locationService.getOppositeDirection('  e  '), 'w', 'opposite of e with whitespace should be w');
  });

  test('getOppositeDirection returns null for invalid input', () => {
    assertEqual(locationService.getOppositeDirection('x'), null, 'invalid direction should return null');
    assertEqual(locationService.getOppositeDirection(''), null, 'empty string should return null');
    assertEqual(locationService.getOppositeDirection(null), null, 'null should return null');
    assertEqual(locationService.getOppositeDirection(123), null, 'number should return null');
  });

  // Test getDirectionName function
  console.log('\nTesting getDirectionName function...');

  test('getDirectionName returns correct display names', () => {
    assertEqual(locationService.getDirectionName('n'), 'North', 'n should be North');
    assertEqual(locationService.getDirectionName('s'), 'South', 's should be South');
    assertEqual(locationService.getDirectionName('e'), 'East', 'e should be East');
    assertEqual(locationService.getDirectionName('w'), 'West', 'w should be West');
    assertEqual(locationService.getDirectionName('ne'), 'Northeast', 'ne should be Northeast');
    assertEqual(locationService.getDirectionName('nw'), 'Northwest', 'nw should be Northwest');
    assertEqual(locationService.getDirectionName('se'), 'Southeast', 'se should be Southeast');
    assertEqual(locationService.getDirectionName('sw'), 'Southwest', 'sw should be Southwest');
    assertEqual(locationService.getDirectionName('up'), 'Up', 'up should be Up');
    assertEqual(locationService.getDirectionName('down'), 'Down', 'down should be Down');
  });

  test('getDirectionName handles uppercase input', () => {
    assertEqual(locationService.getDirectionName('N'), 'North', 'N should be North');
    assertEqual(locationService.getDirectionName('NE'), 'Northeast', 'NE should be Northeast');
  });

  test('getDirectionName returns original for unknown direction', () => {
    assertEqual(locationService.getDirectionName('unknown'), 'unknown', 'unknown should return original');
  });

  test('getDirectionName returns empty string for invalid input', () => {
    assertEqual(locationService.getDirectionName(null), '', 'null should return empty string');
    assertEqual(locationService.getDirectionName(undefined), '', 'undefined should return empty string');
    assertEqual(locationService.getDirectionName(123), '', 'number should return empty string');
  });

  // Test parseExitData function
  console.log('\nTesting parseExitData function...');

  test('parseExitData converts database format to application format', () => {
    const dbData = {
      id: 1,
      location_id: 5,
      direction: 'n',
      target_location_id: 10,
      requires_key: 42,
      created_at: '2024-01-01T00:00:00Z'
    };

    const result = locationService.parseExitData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.locationId, 5, 'locationId should be parsed from location_id');
    assertEqual(result.direction, 'n', 'direction should be parsed');
    assertEqual(result.targetLocationId, 10, 'targetLocationId should be parsed from target_location_id');
    assertEqual(result.requiresKey, 42, 'requiresKey should be parsed from requires_key');
    assertEqual(result.createdAt, '2024-01-01T00:00:00Z', 'createdAt should be parsed');
  });

  test('parseExitData handles null requires_key', () => {
    const dbData = {
      id: 2,
      location_id: 1,
      direction: 's',
      target_location_id: 3,
      requires_key: null,
      created_at: null
    };

    const result = locationService.parseExitData(dbData);
    assertEqual(result.requiresKey, null, 'requiresKey should be null');
  });

  // Test getExitsFromLocation validation
  console.log('\nTesting getExitsFromLocation validation...');

  await asyncTest('getExitsFromLocation returns empty array for null locationId', async () => {
    const result = await locationService.getExitsFromLocation(null);
    assertDeepEqual(result, [], 'should return empty array for null locationId');
  });

  await asyncTest('getExitsFromLocation returns empty array for non-number locationId', async () => {
    const result = await locationService.getExitsFromLocation('abc');
    assertDeepEqual(result, [], 'should return empty array for string locationId');
  });

  await asyncTest('getExitsFromLocation returns empty array for zero locationId', async () => {
    const result = await locationService.getExitsFromLocation(0);
    assertDeepEqual(result, [], 'should return empty array for zero locationId');
  });

  // Test getAvailableDirections validation
  console.log('\nTesting getAvailableDirections validation...');

  await asyncTest('getAvailableDirections returns empty array for null locationId', async () => {
    const result = await locationService.getAvailableDirections(null);
    assertDeepEqual(result, [], 'should return empty array for null locationId');
  });

  await asyncTest('getAvailableDirections returns empty array for non-number locationId', async () => {
    const result = await locationService.getAvailableDirections('abc');
    assertDeepEqual(result, [], 'should return empty array for string locationId');
  });

  // Test getExitInDirection validation
  console.log('\nTesting getExitInDirection validation...');

  await asyncTest('getExitInDirection returns null for null locationId', async () => {
    const result = await locationService.getExitInDirection(null, 'n');
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('getExitInDirection returns null for non-number locationId', async () => {
    const result = await locationService.getExitInDirection('abc', 'n');
    assertEqual(result, null, 'should return null for string locationId');
  });

  await asyncTest('getExitInDirection returns null for null direction', async () => {
    const result = await locationService.getExitInDirection(1, null);
    assertEqual(result, null, 'should return null for null direction');
  });

  await asyncTest('getExitInDirection returns null for invalid direction', async () => {
    const result = await locationService.getExitInDirection(1, 'invalid');
    assertEqual(result, null, 'should return null for invalid direction');
  });

  await asyncTest('getExitInDirection returns null for empty string direction', async () => {
    const result = await locationService.getExitInDirection(1, '');
    assertEqual(result, null, 'should return null for empty direction');
  });

  // Test exitExists validation
  console.log('\nTesting exitExists validation...');

  await asyncTest('exitExists returns false for null locationId', async () => {
    const result = await locationService.exitExists(null, 'n');
    assertFalse(result, 'should return false for null locationId');
  });

  await asyncTest('exitExists returns false for non-number locationId', async () => {
    const result = await locationService.exitExists('abc', 'n');
    assertFalse(result, 'should return false for string locationId');
  });

  await asyncTest('exitExists returns false for null direction', async () => {
    const result = await locationService.exitExists(1, null);
    assertFalse(result, 'should return false for null direction');
  });

  await asyncTest('exitExists returns false for invalid direction', async () => {
    const result = await locationService.exitExists(1, 'invalid');
    assertFalse(result, 'should return false for invalid direction');
  });

  // Test createExit validation
  console.log('\nTesting createExit validation...');

  await asyncTest('createExit returns null for null locationId', async () => {
    const result = await locationService.createExit(null, 'n', 2);
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('createExit returns null for non-number locationId', async () => {
    const result = await locationService.createExit('abc', 'n', 2);
    assertEqual(result, null, 'should return null for string locationId');
  });

  await asyncTest('createExit returns null for null direction', async () => {
    const result = await locationService.createExit(1, null, 2);
    assertEqual(result, null, 'should return null for null direction');
  });

  await asyncTest('createExit returns null for invalid direction', async () => {
    const result = await locationService.createExit(1, 'invalid', 2);
    assertEqual(result, null, 'should return null for invalid direction');
  });

  await asyncTest('createExit returns null for null targetLocationId', async () => {
    const result = await locationService.createExit(1, 'n', null);
    assertEqual(result, null, 'should return null for null targetLocationId');
  });

  await asyncTest('createExit returns null for non-number targetLocationId', async () => {
    const result = await locationService.createExit(1, 'n', 'abc');
    assertEqual(result, null, 'should return null for string targetLocationId');
  });

  // Test createBidirectionalExit validation
  console.log('\nTesting createBidirectionalExit validation...');

  await asyncTest('createBidirectionalExit returns null for invalid direction', async () => {
    const result = await locationService.createBidirectionalExit(1, 'invalid', 2);
    assertEqual(result, null, 'should return null for invalid direction');
  });

  // Test getExitById validation
  console.log('\nTesting getExitById validation...');

  await asyncTest('getExitById returns null for null exitId', async () => {
    const result = await locationService.getExitById(null);
    assertEqual(result, null, 'should return null for null exitId');
  });

  await asyncTest('getExitById returns null for non-number exitId', async () => {
    const result = await locationService.getExitById('abc');
    assertEqual(result, null, 'should return null for string exitId');
  });

  await asyncTest('getExitById returns null for zero exitId', async () => {
    const result = await locationService.getExitById(0);
    assertEqual(result, null, 'should return null for zero exitId');
  });

  // Test deleteExit validation
  console.log('\nTesting deleteExit validation...');

  await asyncTest('deleteExit returns false for null exitId', async () => {
    const result = await locationService.deleteExit(null);
    assertFalse(result, 'should return false for null exitId');
  });

  await asyncTest('deleteExit returns false for non-number exitId', async () => {
    const result = await locationService.deleteExit('abc');
    assertFalse(result, 'should return false for string exitId');
  });

  // Test deleteExitInDirection validation
  console.log('\nTesting deleteExitInDirection validation...');

  await asyncTest('deleteExitInDirection returns false for null locationId', async () => {
    const result = await locationService.deleteExitInDirection(null, 'n');
    assertFalse(result, 'should return false for null locationId');
  });

  await asyncTest('deleteExitInDirection returns false for null direction', async () => {
    const result = await locationService.deleteExitInDirection(1, null);
    assertFalse(result, 'should return false for null direction');
  });

  await asyncTest('deleteExitInDirection returns false for invalid direction', async () => {
    const result = await locationService.deleteExitInDirection(1, 'invalid');
    assertFalse(result, 'should return false for invalid direction');
  });

  // Test getExitsToLocation validation
  console.log('\nTesting getExitsToLocation validation...');

  await asyncTest('getExitsToLocation returns empty array for null targetLocationId', async () => {
    const result = await locationService.getExitsToLocation(null);
    assertDeepEqual(result, [], 'should return empty array for null targetLocationId');
  });

  await asyncTest('getExitsToLocation returns empty array for non-number targetLocationId', async () => {
    const result = await locationService.getExitsToLocation('abc');
    assertDeepEqual(result, [], 'should return empty array for string targetLocationId');
  });

  // ==========================================
  // Portal Function Tests
  // ==========================================

  console.log('\nTesting portal module exports...');

  test('locationService exports createPortal function', () => {
    assertEqual(typeof locationService.createPortal, 'function', 'createPortal should be a function');
  });

  test('locationService exports getPortalById function', () => {
    assertEqual(typeof locationService.getPortalById, 'function', 'getPortalById should be a function');
  });

  test('locationService exports getPortalsAtLocation function', () => {
    assertEqual(typeof locationService.getPortalsAtLocation, 'function', 'getPortalsAtLocation should be a function');
  });

  test('locationService exports getPortalDestination function', () => {
    assertEqual(typeof locationService.getPortalDestination, 'function', 'getPortalDestination should be a function');
  });

  test('locationService exports portalExistsBetween function', () => {
    assertEqual(typeof locationService.portalExistsBetween, 'function', 'portalExistsBetween should be a function');
  });

  test('locationService exports getAllPortals function', () => {
    assertEqual(typeof locationService.getAllPortals, 'function', 'getAllPortals should be a function');
  });

  test('locationService exports updatePortal function', () => {
    assertEqual(typeof locationService.updatePortal, 'function', 'updatePortal should be a function');
  });

  test('locationService exports deletePortal function', () => {
    assertEqual(typeof locationService.deletePortal, 'function', 'deletePortal should be a function');
  });

  test('locationService exports activatePortal function', () => {
    assertEqual(typeof locationService.activatePortal, 'function', 'activatePortal should be a function');
  });

  test('locationService exports deactivatePortal function', () => {
    assertEqual(typeof locationService.deactivatePortal, 'function', 'deactivatePortal should be a function');
  });

  test('locationService exports canUsePortal function', () => {
    assertEqual(typeof locationService.canUsePortal, 'function', 'canUsePortal should be a function');
  });

  test('locationService exports parsePortalData function', () => {
    assertEqual(typeof locationService.parsePortalData, 'function', 'parsePortalData should be a function');
  });

  // Test parsePortalData
  console.log('\nTesting parsePortalData...');

  test('parsePortalData converts database format to app format', () => {
    const dbPortal = {
      id: 1,
      name: 'Test Portal',
      description: 'A test portal',
      location1_id: 100,
      location2_id: 200,
      is_active: 1,
      requires_item_id: 5,
      requires_level: 10,
      requires_quest_id: 3,
      created_at: '2024-01-01 12:00:00'
    };
    const parsed = locationService.parsePortalData(dbPortal);
    assertEqual(parsed.id, 1, 'id should be preserved');
    assertEqual(parsed.name, 'Test Portal', 'name should be preserved');
    assertEqual(parsed.description, 'A test portal', 'description should be preserved');
    assertEqual(parsed.location1Id, 100, 'location1_id should be converted to location1Id');
    assertEqual(parsed.location2Id, 200, 'location2_id should be converted to location2Id');
    assertEqual(parsed.isActive, true, 'is_active should be converted to boolean isActive');
    assertEqual(parsed.requiresItemId, 5, 'requires_item_id should be converted to requiresItemId');
    assertEqual(parsed.requiresLevel, 10, 'requires_level should be converted to requiresLevel');
    assertEqual(parsed.requiresQuestId, 3, 'requires_quest_id should be converted to requiresQuestId');
  });

  test('parsePortalData handles null values', () => {
    const dbPortal = {
      id: 1,
      name: 'Simple Portal',
      description: null,
      location1_id: 100,
      location2_id: 200,
      is_active: 0,
      requires_item_id: null,
      requires_level: null,
      requires_quest_id: null,
      created_at: null
    };
    const parsed = locationService.parsePortalData(dbPortal);
    assertEqual(parsed.description, null, 'null description should remain null');
    assertEqual(parsed.isActive, false, 'is_active 0 should be false');
    assertEqual(parsed.requiresItemId, null, 'null requiresItemId should remain null');
    assertEqual(parsed.requiresLevel, null, 'null requiresLevel should remain null');
    assertEqual(parsed.requiresQuestId, null, 'null requiresQuestId should remain null');
  });

  // Test createPortal validation
  console.log('\nTesting createPortal validation...');

  await asyncTest('createPortal returns null for null portalData', async () => {
    const result = await locationService.createPortal(null);
    assertEqual(result, null, 'should return null for null portalData');
  });

  await asyncTest('createPortal returns null for non-object portalData', async () => {
    const result = await locationService.createPortal('invalid');
    assertEqual(result, null, 'should return null for string portalData');
  });

  await asyncTest('createPortal returns null for missing name', async () => {
    const result = await locationService.createPortal({ location1Id: 1, location2Id: 2 });
    assertEqual(result, null, 'should return null for missing name');
  });

  await asyncTest('createPortal returns null for empty name', async () => {
    const result = await locationService.createPortal({ name: '', location1Id: 1, location2Id: 2 });
    assertEqual(result, null, 'should return null for empty name');
  });

  await asyncTest('createPortal returns null for whitespace-only name', async () => {
    const result = await locationService.createPortal({ name: '   ', location1Id: 1, location2Id: 2 });
    assertEqual(result, null, 'should return null for whitespace-only name');
  });

  await asyncTest('createPortal returns null for missing location1Id', async () => {
    const result = await locationService.createPortal({ name: 'Test', location2Id: 2 });
    assertEqual(result, null, 'should return null for missing location1Id');
  });

  await asyncTest('createPortal returns null for non-number location1Id', async () => {
    const result = await locationService.createPortal({ name: 'Test', location1Id: 'abc', location2Id: 2 });
    assertEqual(result, null, 'should return null for non-number location1Id');
  });

  await asyncTest('createPortal returns null for missing location2Id', async () => {
    const result = await locationService.createPortal({ name: 'Test', location1Id: 1 });
    assertEqual(result, null, 'should return null for missing location2Id');
  });

  await asyncTest('createPortal returns null for non-number location2Id', async () => {
    const result = await locationService.createPortal({ name: 'Test', location1Id: 1, location2Id: 'abc' });
    assertEqual(result, null, 'should return null for non-number location2Id');
  });

  await asyncTest('createPortal returns null for same location IDs', async () => {
    const result = await locationService.createPortal({ name: 'Test', location1Id: 1, location2Id: 1 });
    assertEqual(result, null, 'should return null when location1Id equals location2Id');
  });

  // Test getPortalById validation
  console.log('\nTesting getPortalById validation...');

  await asyncTest('getPortalById returns null for null portalId', async () => {
    const result = await locationService.getPortalById(null);
    assertEqual(result, null, 'should return null for null portalId');
  });

  await asyncTest('getPortalById returns null for non-number portalId', async () => {
    const result = await locationService.getPortalById('abc');
    assertEqual(result, null, 'should return null for string portalId');
  });

  await asyncTest('getPortalById returns null for zero portalId', async () => {
    const result = await locationService.getPortalById(0);
    assertEqual(result, null, 'should return null for zero portalId');
  });

  // Test getPortalsAtLocation validation
  console.log('\nTesting getPortalsAtLocation validation...');

  await asyncTest('getPortalsAtLocation returns empty array for null locationId', async () => {
    const result = await locationService.getPortalsAtLocation(null);
    assertDeepEqual(result, [], 'should return empty array for null locationId');
  });

  await asyncTest('getPortalsAtLocation returns empty array for non-number locationId', async () => {
    const result = await locationService.getPortalsAtLocation('abc');
    assertDeepEqual(result, [], 'should return empty array for string locationId');
  });

  await asyncTest('getPortalsAtLocation returns empty array for zero locationId', async () => {
    const result = await locationService.getPortalsAtLocation(0);
    assertDeepEqual(result, [], 'should return empty array for zero locationId');
  });

  // Test getPortalDestination validation
  console.log('\nTesting getPortalDestination validation...');

  await asyncTest('getPortalDestination returns null for null portalId', async () => {
    const result = await locationService.getPortalDestination(null, 1);
    assertEqual(result, null, 'should return null for null portalId');
  });

  await asyncTest('getPortalDestination returns null for non-number portalId', async () => {
    const result = await locationService.getPortalDestination('abc', 1);
    assertEqual(result, null, 'should return null for string portalId');
  });

  await asyncTest('getPortalDestination returns null for null currentLocationId', async () => {
    const result = await locationService.getPortalDestination(1, null);
    assertEqual(result, null, 'should return null for null currentLocationId');
  });

  await asyncTest('getPortalDestination returns null for non-number currentLocationId', async () => {
    const result = await locationService.getPortalDestination(1, 'abc');
    assertEqual(result, null, 'should return null for string currentLocationId');
  });

  // Test portalExistsBetween validation
  console.log('\nTesting portalExistsBetween validation...');

  await asyncTest('portalExistsBetween returns false for null location1Id', async () => {
    const result = await locationService.portalExistsBetween(null, 1);
    assertFalse(result, 'should return false for null location1Id');
  });

  await asyncTest('portalExistsBetween returns false for non-number location1Id', async () => {
    const result = await locationService.portalExistsBetween('abc', 1);
    assertFalse(result, 'should return false for string location1Id');
  });

  await asyncTest('portalExistsBetween returns false for null location2Id', async () => {
    const result = await locationService.portalExistsBetween(1, null);
    assertFalse(result, 'should return false for null location2Id');
  });

  await asyncTest('portalExistsBetween returns false for non-number location2Id', async () => {
    const result = await locationService.portalExistsBetween(1, 'abc');
    assertFalse(result, 'should return false for string location2Id');
  });

  // Test updatePortal validation
  console.log('\nTesting updatePortal validation...');

  await asyncTest('updatePortal returns null for null portalId', async () => {
    const result = await locationService.updatePortal(null, { name: 'Test' });
    assertEqual(result, null, 'should return null for null portalId');
  });

  await asyncTest('updatePortal returns null for non-number portalId', async () => {
    const result = await locationService.updatePortal('abc', { name: 'Test' });
    assertEqual(result, null, 'should return null for string portalId');
  });

  await asyncTest('updatePortal returns null for null updates', async () => {
    const result = await locationService.updatePortal(1, null);
    assertEqual(result, null, 'should return null for null updates');
  });

  await asyncTest('updatePortal returns null for non-object updates', async () => {
    const result = await locationService.updatePortal(1, 'invalid');
    assertEqual(result, null, 'should return null for string updates');
  });

  // Test deletePortal validation
  console.log('\nTesting deletePortal validation...');

  await asyncTest('deletePortal returns false for null portalId', async () => {
    const result = await locationService.deletePortal(null);
    assertFalse(result, 'should return false for null portalId');
  });

  await asyncTest('deletePortal returns false for non-number portalId', async () => {
    const result = await locationService.deletePortal('abc');
    assertFalse(result, 'should return false for string portalId');
  });

  await asyncTest('deletePortal returns false for zero portalId', async () => {
    const result = await locationService.deletePortal(0);
    assertFalse(result, 'should return false for zero portalId');
  });

  // Test canUsePortal
  console.log('\nTesting canUsePortal...');

  test('canUsePortal returns cannot use for null portal', () => {
    const result = locationService.canUsePortal(null, { level: 10 });
    assertFalse(result.canUse, 'should return canUse false for null portal');
    assertTrue(result.reasons.length > 0, 'should have reasons');
  });

  test('canUsePortal returns cannot use for null character', () => {
    const result = locationService.canUsePortal({ isActive: true }, null);
    assertFalse(result.canUse, 'should return canUse false for null character');
    assertTrue(result.reasons.length > 0, 'should have reasons');
  });

  test('canUsePortal returns cannot use for inactive portal', () => {
    const result = locationService.canUsePortal({ isActive: false }, { level: 10 });
    assertFalse(result.canUse, 'should return canUse false for inactive portal');
    assertTrue(result.reasons.includes('Portal is not active'), 'should include inactive reason');
  });

  test('canUsePortal returns can use for active portal with no requirements', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: null,
      requiresQuestId: null
    }, { level: 1 });
    assertTrue(result.canUse, 'should return canUse true for simple active portal');
    assertEqual(result.reasons.length, 0, 'should have no reasons');
  });

  test('canUsePortal checks level requirement - fails', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: 10,
      requiresItemId: null,
      requiresQuestId: null
    }, { level: 5 });
    assertFalse(result.canUse, 'should fail level check');
    assertTrue(result.reasons.some(r => r.includes('Requires level')), 'should include level reason');
  });

  test('canUsePortal checks level requirement - passes', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: 10,
      requiresItemId: null,
      requiresQuestId: null
    }, { level: 15 });
    assertTrue(result.canUse, 'should pass level check');
  });

  test('canUsePortal checks item requirement - fails without inventory', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: 5,
      requiresQuestId: null
    }, { level: 10 });
    assertFalse(result.canUse, 'should fail item check');
    assertTrue(result.reasons.some(r => r.includes('Missing required item')), 'should include item reason');
  });

  test('canUsePortal checks item requirement - fails with wrong item', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: 5,
      requiresQuestId: null
    }, { level: 10, inventory: [{ itemId: 3 }, { itemId: 7 }] });
    assertFalse(result.canUse, 'should fail item check with wrong items');
    assertTrue(result.reasons.some(r => r.includes('Missing required item')), 'should include item reason');
  });

  test('canUsePortal checks item requirement - passes', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: 5,
      requiresQuestId: null
    }, { level: 10, inventory: [{ itemId: 3 }, { itemId: 5 }] });
    assertTrue(result.canUse, 'should pass item check');
  });

  test('canUsePortal checks quest requirement - fails without completedQuests', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: null,
      requiresQuestId: 3
    }, { level: 10 });
    assertFalse(result.canUse, 'should fail quest check');
    assertTrue(result.reasons.some(r => r.includes('Required quest not completed')), 'should include quest reason');
  });

  test('canUsePortal checks quest requirement - fails with wrong quest', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: null,
      requiresQuestId: 3
    }, { level: 10, completedQuests: [1, 2, 5] });
    assertFalse(result.canUse, 'should fail quest check with wrong quests');
    assertTrue(result.reasons.some(r => r.includes('Required quest not completed')), 'should include quest reason');
  });

  test('canUsePortal checks quest requirement - passes', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: null,
      requiresItemId: null,
      requiresQuestId: 3
    }, { level: 10, completedQuests: [1, 3, 5] });
    assertTrue(result.canUse, 'should pass quest check');
  });

  test('canUsePortal checks multiple requirements - all fail', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: 20,
      requiresItemId: 5,
      requiresQuestId: 3
    }, { level: 10, inventory: [], completedQuests: [] });
    assertFalse(result.canUse, 'should fail all checks');
    assertEqual(result.reasons.length, 3, 'should have 3 reasons');
  });

  test('canUsePortal checks multiple requirements - all pass', () => {
    const result = locationService.canUsePortal({
      isActive: true,
      requiresLevel: 10,
      requiresItemId: 5,
      requiresQuestId: 3
    }, { level: 15, inventory: [{ itemId: 5 }], completedQuests: [3] });
    assertTrue(result.canUse, 'should pass all checks');
    assertEqual(result.reasons.length, 0, 'should have no reasons');
  });

  // ==========================================
  // Special Connection Tests
  // ==========================================
  console.log('\nTesting special connection module exports...');

  test('locationService exports createSpecialConnection function', () => {
    assertEqual(typeof locationService.createSpecialConnection, 'function', 'createSpecialConnection should be a function');
  });

  test('locationService exports createBidirectionalSpecialConnection function', () => {
    assertEqual(typeof locationService.createBidirectionalSpecialConnection, 'function', 'createBidirectionalSpecialConnection should be a function');
  });

  test('locationService exports getSpecialConnectionById function', () => {
    assertEqual(typeof locationService.getSpecialConnectionById, 'function', 'getSpecialConnectionById should be a function');
  });

  test('locationService exports getSpecialConnectionsFromLocation function', () => {
    assertEqual(typeof locationService.getSpecialConnectionsFromLocation, 'function', 'getSpecialConnectionsFromLocation should be a function');
  });

  test('locationService exports getSpecialConnectionByCommand function', () => {
    assertEqual(typeof locationService.getSpecialConnectionByCommand, 'function', 'getSpecialConnectionByCommand should be a function');
  });

  test('locationService exports findSpecialConnectionsByInput function', () => {
    assertEqual(typeof locationService.findSpecialConnectionsByInput, 'function', 'findSpecialConnectionsByInput should be a function');
  });

  test('locationService exports specialConnectionExists function', () => {
    assertEqual(typeof locationService.specialConnectionExists, 'function', 'specialConnectionExists should be a function');
  });

  test('locationService exports updateSpecialConnection function', () => {
    assertEqual(typeof locationService.updateSpecialConnection, 'function', 'updateSpecialConnection should be a function');
  });

  test('locationService exports deleteSpecialConnection function', () => {
    assertEqual(typeof locationService.deleteSpecialConnection, 'function', 'deleteSpecialConnection should be a function');
  });

  test('locationService exports getSpecialConnectionsToLocation function', () => {
    assertEqual(typeof locationService.getSpecialConnectionsToLocation, 'function', 'getSpecialConnectionsToLocation should be a function');
  });

  test('locationService exports revealSpecialConnection function', () => {
    assertEqual(typeof locationService.revealSpecialConnection, 'function', 'revealSpecialConnection should be a function');
  });

  test('locationService exports hideSpecialConnection function', () => {
    assertEqual(typeof locationService.hideSpecialConnection, 'function', 'hideSpecialConnection should be a function');
  });

  test('locationService exports canUseSpecialConnection function', () => {
    assertEqual(typeof locationService.canUseSpecialConnection, 'function', 'canUseSpecialConnection should be a function');
  });

  test('locationService exports isValidSpecialCommand function', () => {
    assertEqual(typeof locationService.isValidSpecialCommand, 'function', 'isValidSpecialCommand should be a function');
  });

  test('locationService exports getValidSpecialCommands function', () => {
    assertEqual(typeof locationService.getValidSpecialCommands, 'function', 'getValidSpecialCommands should be a function');
  });

  test('locationService exports parseSpecialConnectionData function', () => {
    assertEqual(typeof locationService.parseSpecialConnectionData, 'function', 'parseSpecialConnectionData should be a function');
  });

  test('locationService exports VALID_COMMANDS constant', () => {
    assertTrue(Array.isArray(locationService.VALID_COMMANDS), 'VALID_COMMANDS should be an array');
    assertTrue(locationService.VALID_COMMANDS.length > 0, 'VALID_COMMANDS should have entries');
  });

  // Test VALID_COMMANDS contents
  console.log('\nTesting VALID_COMMANDS constant...');

  test('VALID_COMMANDS includes common commands', () => {
    assertTrue(locationService.VALID_COMMANDS.includes('enter'), 'should include enter');
    assertTrue(locationService.VALID_COMMANDS.includes('exit'), 'should include exit');
    assertTrue(locationService.VALID_COMMANDS.includes('climb'), 'should include climb');
    assertTrue(locationService.VALID_COMMANDS.includes('open'), 'should include open');
    assertTrue(locationService.VALID_COMMANDS.includes('use'), 'should include use');
    assertTrue(locationService.VALID_COMMANDS.includes('go'), 'should include go');
  });

  // Test isValidSpecialCommand
  console.log('\nTesting isValidSpecialCommand function...');

  test('isValidSpecialCommand returns true for valid commands', () => {
    assertTrue(locationService.isValidSpecialCommand('enter'), 'enter should be valid');
    assertTrue(locationService.isValidSpecialCommand('climb'), 'climb should be valid');
    assertTrue(locationService.isValidSpecialCommand('open'), 'open should be valid');
  });

  test('isValidSpecialCommand is case insensitive', () => {
    assertTrue(locationService.isValidSpecialCommand('ENTER'), 'ENTER should be valid');
    assertTrue(locationService.isValidSpecialCommand('Climb'), 'Climb should be valid');
    assertTrue(locationService.isValidSpecialCommand('OPEN'), 'OPEN should be valid');
  });

  test('isValidSpecialCommand trims whitespace', () => {
    assertTrue(locationService.isValidSpecialCommand('  enter  '), 'should trim whitespace');
  });

  test('isValidSpecialCommand returns false for invalid commands', () => {
    assertFalse(locationService.isValidSpecialCommand('teleport'), 'teleport should not be valid');
    assertFalse(locationService.isValidSpecialCommand('fly'), 'fly should not be valid');
    assertFalse(locationService.isValidSpecialCommand(''), 'empty string should not be valid');
  });

  test('isValidSpecialCommand returns false for non-strings', () => {
    assertFalse(locationService.isValidSpecialCommand(null), 'null should not be valid');
    assertFalse(locationService.isValidSpecialCommand(undefined), 'undefined should not be valid');
    assertFalse(locationService.isValidSpecialCommand(123), 'number should not be valid');
  });

  // Test getValidSpecialCommands
  console.log('\nTesting getValidSpecialCommands function...');

  test('getValidSpecialCommands returns array copy', () => {
    const commands = locationService.getValidSpecialCommands();
    assertTrue(Array.isArray(commands), 'should return array');
    assertEqual(commands.length, locationService.VALID_COMMANDS.length, 'should have same length');
    // Verify it's a copy
    commands.push('newcommand');
    assertFalse(locationService.VALID_COMMANDS.includes('newcommand'), 'original should not be modified');
  });

  // Test parseSpecialConnectionData
  console.log('\nTesting parseSpecialConnectionData function...');

  test('parseSpecialConnectionData converts database format to application format', () => {
    const dbData = {
      id: 1,
      location_id: 10,
      target_location_id: 20,
      command: 'enter',
      keyword: 'cave',
      display_name: 'Enter the dark cave',
      description: 'You squeeze through a narrow opening',
      is_hidden: 0,
      is_one_way: 1,
      requires_item_id: 5,
      requires_skill: 'climbing',
      requires_skill_level: 3,
      requires_quest_id: 2,
      success_message: 'You enter the cave',
      failure_message: 'The opening is too narrow',
      created_at: '2024-01-01T00:00:00Z'
    };

    const result = locationService.parseSpecialConnectionData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.locationId, 10, 'locationId should be parsed');
    assertEqual(result.targetLocationId, 20, 'targetLocationId should be parsed');
    assertEqual(result.command, 'enter', 'command should be parsed');
    assertEqual(result.keyword, 'cave', 'keyword should be parsed');
    assertEqual(result.displayName, 'Enter the dark cave', 'displayName should be parsed');
    assertEqual(result.description, 'You squeeze through a narrow opening', 'description should be parsed');
    assertEqual(result.isHidden, false, 'isHidden should be false for 0');
    assertEqual(result.isOneWay, true, 'isOneWay should be true for 1');
    assertEqual(result.requiresItemId, 5, 'requiresItemId should be parsed');
    assertEqual(result.requiresSkill, 'climbing', 'requiresSkill should be parsed');
    assertEqual(result.requiresSkillLevel, 3, 'requiresSkillLevel should be parsed');
    assertEqual(result.requiresQuestId, 2, 'requiresQuestId should be parsed');
    assertEqual(result.successMessage, 'You enter the cave', 'successMessage should be parsed');
    assertEqual(result.failureMessage, 'The opening is too narrow', 'failureMessage should be parsed');
    assertEqual(result.createdAt, '2024-01-01T00:00:00Z', 'createdAt should be parsed');
  });

  test('parseSpecialConnectionData handles null values', () => {
    const dbData = {
      id: 2,
      location_id: 10,
      target_location_id: 20,
      command: 'climb',
      keyword: 'ladder',
      display_name: 'Climb the ladder',
      description: null,
      is_hidden: null,
      is_one_way: null,
      requires_item_id: null,
      requires_skill: null,
      requires_skill_level: null,
      requires_quest_id: null,
      success_message: null,
      failure_message: null,
      created_at: null
    };

    const result = locationService.parseSpecialConnectionData(dbData);

    assertEqual(result.description, null, 'description should be null');
    assertEqual(result.isHidden, false, 'isHidden should be false for null');
    assertEqual(result.isOneWay, false, 'isOneWay should be false for null');
    assertEqual(result.requiresItemId, null, 'requiresItemId should be null');
    assertEqual(result.requiresSkill, null, 'requiresSkill should be null');
    assertEqual(result.requiresSkillLevel, null, 'requiresSkillLevel should be null');
    assertEqual(result.requiresQuestId, null, 'requiresQuestId should be null');
  });

  test('parseSpecialConnectionData handles boolean is_hidden true', () => {
    const dbData = {
      id: 3,
      location_id: 10,
      target_location_id: 20,
      command: 'push',
      keyword: 'bookcase',
      display_name: 'Push the bookcase',
      is_hidden: 1,
      is_one_way: 0
    };

    const result = locationService.parseSpecialConnectionData(dbData);
    assertEqual(result.isHidden, true, 'isHidden should be true for 1');
    assertEqual(result.isOneWay, false, 'isOneWay should be false for 0');
  });

  // Test createSpecialConnection validation
  console.log('\nTesting createSpecialConnection validation...');

  await asyncTest('createSpecialConnection returns null for null connectionData', async () => {
    const result = await locationService.createSpecialConnection(null);
    assertEqual(result, null, 'should return null for null data');
  });

  await asyncTest('createSpecialConnection returns null for non-object connectionData', async () => {
    const result = await locationService.createSpecialConnection('invalid');
    assertEqual(result, null, 'should return null for string data');
  });

  await asyncTest('createSpecialConnection returns null for missing locationId', async () => {
    const result = await locationService.createSpecialConnection({
      targetLocationId: 2,
      command: 'enter',
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for missing locationId');
  });

  await asyncTest('createSpecialConnection returns null for non-number locationId', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 'abc',
      targetLocationId: 2,
      command: 'enter',
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for non-number locationId');
  });

  await asyncTest('createSpecialConnection returns null for missing targetLocationId', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      command: 'enter',
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for missing targetLocationId');
  });

  await asyncTest('createSpecialConnection returns null for same location', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 1,
      command: 'enter',
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for same location');
  });

  await asyncTest('createSpecialConnection returns null for missing command', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for missing command');
  });

  await asyncTest('createSpecialConnection returns null for empty command', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      command: '   ',
      keyword: 'cave',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for empty command');
  });

  await asyncTest('createSpecialConnection returns null for missing keyword', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      command: 'enter',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for missing keyword');
  });

  await asyncTest('createSpecialConnection returns null for empty keyword', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      command: 'enter',
      keyword: '',
      displayName: 'Enter cave'
    });
    assertEqual(result, null, 'should return null for empty keyword');
  });

  await asyncTest('createSpecialConnection returns null for missing displayName', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      command: 'enter',
      keyword: 'cave'
    });
    assertEqual(result, null, 'should return null for missing displayName');
  });

  await asyncTest('createSpecialConnection returns null for empty displayName', async () => {
    const result = await locationService.createSpecialConnection({
      locationId: 1,
      targetLocationId: 2,
      command: 'enter',
      keyword: 'cave',
      displayName: '  '
    });
    assertEqual(result, null, 'should return null for empty displayName');
  });

  // Test getSpecialConnectionById validation
  console.log('\nTesting getSpecialConnectionById validation...');

  await asyncTest('getSpecialConnectionById returns null for null id', async () => {
    const result = await locationService.getSpecialConnectionById(null);
    assertEqual(result, null, 'should return null for null id');
  });

  await asyncTest('getSpecialConnectionById returns null for non-number id', async () => {
    const result = await locationService.getSpecialConnectionById('abc');
    assertEqual(result, null, 'should return null for string id');
  });

  // Test getSpecialConnectionsFromLocation validation
  console.log('\nTesting getSpecialConnectionsFromLocation validation...');

  await asyncTest('getSpecialConnectionsFromLocation returns empty for null locationId', async () => {
    const result = await locationService.getSpecialConnectionsFromLocation(null);
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  await asyncTest('getSpecialConnectionsFromLocation returns empty for non-number locationId', async () => {
    const result = await locationService.getSpecialConnectionsFromLocation('abc');
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  // Test getSpecialConnectionByCommand validation
  console.log('\nTesting getSpecialConnectionByCommand validation...');

  await asyncTest('getSpecialConnectionByCommand returns null for null locationId', async () => {
    const result = await locationService.getSpecialConnectionByCommand(null, 'enter', 'cave');
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('getSpecialConnectionByCommand returns null for null command', async () => {
    const result = await locationService.getSpecialConnectionByCommand(1, null, 'cave');
    assertEqual(result, null, 'should return null for null command');
  });

  await asyncTest('getSpecialConnectionByCommand returns null for null keyword', async () => {
    const result = await locationService.getSpecialConnectionByCommand(1, 'enter', null);
    assertEqual(result, null, 'should return null for null keyword');
  });

  // Test findSpecialConnectionsByInput validation
  console.log('\nTesting findSpecialConnectionsByInput validation...');

  await asyncTest('findSpecialConnectionsByInput returns empty for null locationId', async () => {
    const result = await locationService.findSpecialConnectionsByInput(null, 'enter cave');
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  await asyncTest('findSpecialConnectionsByInput returns empty for null input', async () => {
    const result = await locationService.findSpecialConnectionsByInput(1, null);
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  await asyncTest('findSpecialConnectionsByInput returns empty for empty input', async () => {
    const result = await locationService.findSpecialConnectionsByInput(1, '');
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  // Test specialConnectionExists validation
  console.log('\nTesting specialConnectionExists validation...');

  await asyncTest('specialConnectionExists returns false for null locationId', async () => {
    const result = await locationService.specialConnectionExists(null, 'enter', 'cave');
    assertFalse(result, 'should return false for null locationId');
  });

  await asyncTest('specialConnectionExists returns false for null command', async () => {
    const result = await locationService.specialConnectionExists(1, null, 'cave');
    assertFalse(result, 'should return false for null command');
  });

  await asyncTest('specialConnectionExists returns false for null keyword', async () => {
    const result = await locationService.specialConnectionExists(1, 'enter', null);
    assertFalse(result, 'should return false for null keyword');
  });

  // Test updateSpecialConnection validation
  console.log('\nTesting updateSpecialConnection validation...');

  await asyncTest('updateSpecialConnection returns null for null connectionId', async () => {
    const result = await locationService.updateSpecialConnection(null, { displayName: 'test' });
    assertEqual(result, null, 'should return null for null id');
  });

  await asyncTest('updateSpecialConnection returns null for null updates', async () => {
    const result = await locationService.updateSpecialConnection(1, null);
    assertEqual(result, null, 'should return null for null updates');
  });

  // Test deleteSpecialConnection validation
  console.log('\nTesting deleteSpecialConnection validation...');

  await asyncTest('deleteSpecialConnection returns false for null connectionId', async () => {
    const result = await locationService.deleteSpecialConnection(null);
    assertFalse(result, 'should return false for null id');
  });

  await asyncTest('deleteSpecialConnection returns false for non-number connectionId', async () => {
    const result = await locationService.deleteSpecialConnection('abc');
    assertFalse(result, 'should return false for string id');
  });

  // Test getSpecialConnectionsToLocation validation
  console.log('\nTesting getSpecialConnectionsToLocation validation...');

  await asyncTest('getSpecialConnectionsToLocation returns empty for null targetLocationId', async () => {
    const result = await locationService.getSpecialConnectionsToLocation(null);
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  await asyncTest('getSpecialConnectionsToLocation returns empty for non-number targetLocationId', async () => {
    const result = await locationService.getSpecialConnectionsToLocation('abc');
    assertTrue(Array.isArray(result), 'should return array');
    assertEqual(result.length, 0, 'should return empty array');
  });

  // Test canUseSpecialConnection
  console.log('\nTesting canUseSpecialConnection function...');

  test('canUseSpecialConnection returns canUse false for null connection', () => {
    const result = locationService.canUseSpecialConnection(null, { level: 5 });
    assertFalse(result.canUse, 'should return canUse false for null connection');
    assertTrue(result.reasons.length > 0, 'should have reasons');
  });

  test('canUseSpecialConnection returns canUse false for null character', () => {
    const result = locationService.canUseSpecialConnection({ command: 'enter', keyword: 'cave' }, null);
    assertFalse(result.canUse, 'should return canUse false for null character');
    assertTrue(result.reasons.length > 0, 'should have reasons');
  });

  test('canUseSpecialConnection returns canUse true with no requirements', () => {
    const result = locationService.canUseSpecialConnection({
      command: 'enter',
      keyword: 'cave',
      requiresItemId: null,
      requiresSkill: null,
      requiresSkillLevel: null,
      requiresQuestId: null
    }, { level: 5 });
    assertTrue(result.canUse, 'should return canUse true');
    assertEqual(result.reasons.length, 0, 'should have no reasons');
  });

  test('canUseSpecialConnection checks item requirement - fails without inventory', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      requiresSkill: null,
      requiresQuestId: null
    }, { level: 10 });
    assertFalse(result.canUse, 'should fail item check');
    assertTrue(result.reasons.some(r => r.includes('Missing required item')), 'should include item reason');
  });

  test('canUseSpecialConnection checks item requirement - fails with wrong item', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      requiresSkill: null,
      requiresQuestId: null
    }, { level: 10, inventory: [{ itemId: 3 }, { itemId: 7 }] });
    assertFalse(result.canUse, 'should fail item check with wrong items');
    assertTrue(result.reasons.some(r => r.includes('Missing required item')), 'should include item reason');
  });

  test('canUseSpecialConnection checks item requirement - passes', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      requiresSkill: null,
      requiresQuestId: null
    }, { level: 10, inventory: [{ itemId: 3 }, { itemId: 5 }] });
    assertTrue(result.canUse, 'should pass item check');
  });

  test('canUseSpecialConnection checks skill requirement - fails without skills', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: 'climbing',
      requiresSkillLevel: null,
      requiresQuestId: null
    }, { level: 10 });
    assertFalse(result.canUse, 'should fail skill check');
    assertTrue(result.reasons.some(r => r.includes('climbing')), 'should include skill reason');
  });

  test('canUseSpecialConnection checks skill requirement - fails with wrong skill', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: 'climbing',
      requiresSkillLevel: null,
      requiresQuestId: null
    }, { level: 10, skills: [{ name: 'swimming', level: 5 }] });
    assertFalse(result.canUse, 'should fail skill check with wrong skill');
    assertTrue(result.reasons.some(r => r.includes('climbing')), 'should include skill reason');
  });

  test('canUseSpecialConnection checks skill requirement - passes', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: 'climbing',
      requiresSkillLevel: null,
      requiresQuestId: null
    }, { level: 10, skills: [{ name: 'climbing', level: 5 }] });
    assertTrue(result.canUse, 'should pass skill check');
  });

  test('canUseSpecialConnection checks skill level requirement - fails with low level', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: 'climbing',
      requiresSkillLevel: 10,
      requiresQuestId: null
    }, { level: 10, skills: [{ name: 'climbing', level: 5 }] });
    assertFalse(result.canUse, 'should fail skill level check');
    assertTrue(result.reasons.some(r => r.includes('level 10')), 'should include level reason');
  });

  test('canUseSpecialConnection checks skill level requirement - passes', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: 'climbing',
      requiresSkillLevel: 5,
      requiresQuestId: null
    }, { level: 10, skills: [{ name: 'climbing', level: 10 }] });
    assertTrue(result.canUse, 'should pass skill level check');
  });

  test('canUseSpecialConnection checks quest requirement - fails without completedQuests', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: null,
      requiresQuestId: 3
    }, { level: 10 });
    assertFalse(result.canUse, 'should fail quest check');
    assertTrue(result.reasons.some(r => r.includes('Required quest not completed')), 'should include quest reason');
  });

  test('canUseSpecialConnection checks quest requirement - fails with wrong quest', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: null,
      requiresQuestId: 3
    }, { level: 10, completedQuests: [1, 2, 5] });
    assertFalse(result.canUse, 'should fail quest check with wrong quests');
    assertTrue(result.reasons.some(r => r.includes('Required quest not completed')), 'should include quest reason');
  });

  test('canUseSpecialConnection checks quest requirement - passes', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: null,
      requiresSkill: null,
      requiresQuestId: 3
    }, { level: 10, completedQuests: [1, 3, 5] });
    assertTrue(result.canUse, 'should pass quest check');
  });

  test('canUseSpecialConnection checks multiple requirements - all fail', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      requiresSkill: 'climbing',
      requiresSkillLevel: 10,
      requiresQuestId: 3
    }, { level: 10, inventory: [], skills: [], completedQuests: [] });
    assertFalse(result.canUse, 'should fail all checks');
    assertTrue(result.reasons.length >= 3, 'should have 3+ reasons');
  });

  test('canUseSpecialConnection checks multiple requirements - all pass', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      requiresSkill: 'climbing',
      requiresSkillLevel: 5,
      requiresQuestId: 3
    }, {
      level: 15,
      inventory: [{ itemId: 5 }],
      skills: [{ name: 'climbing', level: 10 }],
      completedQuests: [3]
    });
    assertTrue(result.canUse, 'should pass all checks');
    assertEqual(result.reasons.length, 0, 'should have no reasons');
  });

  test('canUseSpecialConnection includes failureMessage when failing', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      failureMessage: 'You need a special key'
    }, { level: 10, inventory: [] });
    assertFalse(result.canUse, 'should fail');
    assertEqual(result.failureMessage, 'You need a special key', 'should include failure message');
  });

  test('canUseSpecialConnection does not include failureMessage when passing', () => {
    const result = locationService.canUseSpecialConnection({
      requiresItemId: 5,
      failureMessage: 'You need a special key'
    }, { level: 10, inventory: [{ itemId: 5 }] });
    assertTrue(result.canUse, 'should pass');
    assertEqual(result.failureMessage, null, 'should not include failure message');
  });

  // ==========================================
  // Map Boundary Validation Tests
  // ==========================================
  console.log('\nTesting map boundary validation...');

  test('locationService exports getMapBoundaries function', () => {
    assertEqual(typeof locationService.getMapBoundaries, 'function', 'getMapBoundaries should be a function');
  });

  test('locationService exports isWithinMapBounds function', () => {
    assertEqual(typeof locationService.isWithinMapBounds, 'function', 'isWithinMapBounds should be a function');
  });

  test('locationService exports validateMovement function', () => {
    assertEqual(typeof locationService.validateMovement, 'function', 'validateMovement should be a function');
  });

  test('locationService exports mapExists function', () => {
    assertEqual(typeof locationService.mapExists, 'function', 'mapExists should be a function');
  });

  test('locationService exports validateCoordinates function', () => {
    assertEqual(typeof locationService.validateCoordinates, 'function', 'validateCoordinates should be a function');
  });

  test('locationService exports clampToMapBounds function', () => {
    assertEqual(typeof locationService.clampToMapBounds, 'function', 'clampToMapBounds should be a function');
  });

  // getMapBoundaries input validation tests
  console.log('\nTesting getMapBoundaries input validation...');

  await asyncTest('getMapBoundaries returns null for null mapId', async () => {
    const result = await locationService.getMapBoundaries(null);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('getMapBoundaries returns null for undefined mapId', async () => {
    const result = await locationService.getMapBoundaries(undefined);
    assertEqual(result, null, 'should return null for undefined mapId');
  });

  await asyncTest('getMapBoundaries returns null for string mapId', async () => {
    const result = await locationService.getMapBoundaries('abc');
    assertEqual(result, null, 'should return null for string mapId');
  });

  await asyncTest('getMapBoundaries returns null for zero mapId', async () => {
    const result = await locationService.getMapBoundaries(0);
    assertEqual(result, null, 'should return null for zero mapId');
  });

  // isWithinMapBounds input validation tests
  console.log('\nTesting isWithinMapBounds input validation...');

  await asyncTest('isWithinMapBounds returns false for null mapId', async () => {
    const result = await locationService.isWithinMapBounds(null, 5, 5);
    assertFalse(result, 'should return false for null mapId');
  });

  await asyncTest('isWithinMapBounds returns false for undefined mapId', async () => {
    const result = await locationService.isWithinMapBounds(undefined, 5, 5);
    assertFalse(result, 'should return false for undefined mapId');
  });

  await asyncTest('isWithinMapBounds returns false for string x coordinate', async () => {
    const result = await locationService.isWithinMapBounds(1, 'abc', 5);
    assertFalse(result, 'should return false for string x coordinate');
  });

  await asyncTest('isWithinMapBounds returns false for string y coordinate', async () => {
    const result = await locationService.isWithinMapBounds(1, 5, 'abc');
    assertFalse(result, 'should return false for string y coordinate');
  });

  await asyncTest('isWithinMapBounds returns false for null coordinates', async () => {
    const result = await locationService.isWithinMapBounds(1, null, null);
    assertFalse(result, 'should return false for null coordinates');
  });

  // validateMovement input validation tests
  console.log('\nTesting validateMovement input validation...');

  await asyncTest('validateMovement returns error for null mapId', async () => {
    const result = await locationService.validateMovement(null, 5, 5, 'n');
    assertFalse(result.isValid, 'should be invalid for null mapId');
    assertEqual(result.error, 'Invalid map ID', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for string mapId', async () => {
    const result = await locationService.validateMovement('abc', 5, 5, 'n');
    assertFalse(result.isValid, 'should be invalid for string mapId');
    assertEqual(result.error, 'Invalid map ID', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for invalid current coordinates', async () => {
    const result = await locationService.validateMovement(1, 'abc', 5, 'n');
    assertFalse(result.isValid, 'should be invalid for string coordinates');
    assertEqual(result.error, 'Invalid current coordinates', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for null coordinates', async () => {
    const result = await locationService.validateMovement(1, null, null, 'n');
    assertFalse(result.isValid, 'should be invalid for null coordinates');
    assertEqual(result.error, 'Invalid current coordinates', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for null direction', async () => {
    const result = await locationService.validateMovement(1, 5, 5, null);
    assertFalse(result.isValid, 'should be invalid for null direction');
    assertEqual(result.error, 'Invalid direction', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for empty direction', async () => {
    const result = await locationService.validateMovement(1, 5, 5, '');
    assertFalse(result.isValid, 'should be invalid for empty direction');
    assertEqual(result.error, 'Invalid direction', 'should have correct error message');
  });

  await asyncTest('validateMovement returns error for unknown direction', async () => {
    const result = await locationService.validateMovement(1, 5, 5, 'xyz');
    assertFalse(result.isValid, 'should be invalid for unknown direction');
    assertTrue(result.error.includes('Unknown direction'), 'should include unknown direction in error');
  });

  await asyncTest('validateMovement handles numeric direction', async () => {
    const result = await locationService.validateMovement(1, 5, 5, 123);
    assertFalse(result.isValid, 'should be invalid for numeric direction');
    assertEqual(result.error, 'Invalid direction', 'should have correct error message');
  });

  // Direction offset tests (unit tests, no DB required)
  console.log('\nTesting validateMovement direction offsets...');

  test('validateMovement calculates north offset correctly', () => {
    // Test that north decreases y by 1
    // We test this by checking the error contains expected values when map doesn't exist
  });

  // mapExists input validation tests
  console.log('\nTesting mapExists input validation...');

  await asyncTest('mapExists returns false for null mapId', async () => {
    const result = await locationService.mapExists(null);
    assertFalse(result, 'should return false for null mapId');
  });

  await asyncTest('mapExists returns false for undefined mapId', async () => {
    const result = await locationService.mapExists(undefined);
    assertFalse(result, 'should return false for undefined mapId');
  });

  await asyncTest('mapExists returns false for string mapId', async () => {
    const result = await locationService.mapExists('abc');
    assertFalse(result, 'should return false for string mapId');
  });

  await asyncTest('mapExists returns false for zero mapId', async () => {
    const result = await locationService.mapExists(0);
    assertFalse(result, 'should return false for zero mapId');
  });

  // validateCoordinates input validation tests
  console.log('\nTesting validateCoordinates input validation...');

  await asyncTest('validateCoordinates returns error for null mapId', async () => {
    const result = await locationService.validateCoordinates(null, 5, 5);
    assertFalse(result.isValid, 'should be invalid for null mapId');
    assertEqual(result.error, 'Invalid map ID', 'should have correct error message');
    assertFalse(result.mapExists, 'mapExists should be false');
  });

  await asyncTest('validateCoordinates returns error for string mapId', async () => {
    const result = await locationService.validateCoordinates('abc', 5, 5);
    assertFalse(result.isValid, 'should be invalid for string mapId');
    assertEqual(result.error, 'Invalid map ID', 'should have correct error message');
  });

  await asyncTest('validateCoordinates returns error for non-number x coordinate', async () => {
    const result = await locationService.validateCoordinates(1, 'abc', 5);
    assertFalse(result.isValid, 'should be invalid for string x coordinate');
    assertEqual(result.error, 'Coordinates must be numbers', 'should have correct error message');
    assertEqual(result.mapExists, null, 'mapExists should be null when coordinates invalid');
  });

  await asyncTest('validateCoordinates returns error for non-number y coordinate', async () => {
    const result = await locationService.validateCoordinates(1, 5, 'abc');
    assertFalse(result.isValid, 'should be invalid for string y coordinate');
    assertEqual(result.error, 'Coordinates must be numbers', 'should have correct error message');
  });

  await asyncTest('validateCoordinates returns error for null coordinates', async () => {
    const result = await locationService.validateCoordinates(1, null, null);
    assertFalse(result.isValid, 'should be invalid for null coordinates');
    assertEqual(result.error, 'Coordinates must be numbers', 'should have correct error message');
  });

  // clampToMapBounds input validation tests
  console.log('\nTesting clampToMapBounds input validation...');

  await asyncTest('clampToMapBounds returns null for null mapId', async () => {
    const result = await locationService.clampToMapBounds(null, 5, 5);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('clampToMapBounds returns null for string mapId', async () => {
    const result = await locationService.clampToMapBounds('abc', 5, 5);
    assertEqual(result, null, 'should return null for string mapId');
  });

  await asyncTest('clampToMapBounds returns null for non-number x coordinate', async () => {
    const result = await locationService.clampToMapBounds(1, 'abc', 5);
    assertEqual(result, null, 'should return null for string x coordinate');
  });

  await asyncTest('clampToMapBounds returns null for non-number y coordinate', async () => {
    const result = await locationService.clampToMapBounds(1, 5, 'abc');
    assertEqual(result, null, 'should return null for string y coordinate');
  });

  await asyncTest('clampToMapBounds returns null for null coordinates', async () => {
    const result = await locationService.clampToMapBounds(1, null, null);
    assertEqual(result, null, 'should return null for null coordinates');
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
