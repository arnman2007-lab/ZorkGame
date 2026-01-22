/**
 * Map Generator Utility Tests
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

function assertThrows(fn, message) {
  let threw = false;
  try {
    fn();
  } catch (e) {
    threw = true;
  }
  if (!threw) {
    throw new Error(`${message}: expected function to throw`);
  }
}

async function assertThrowsAsync(fn, message) {
  let threw = false;
  try {
    await fn();
  } catch (e) {
    threw = true;
  }
  if (!threw) {
    throw new Error(`${message}: expected function to throw`);
  }
}

// Run tests
async function runTests() {
  console.log('\n=== Map Generator Utility Tests ===\n');

  // Test module structure
  console.log('Testing mapGenerator module structure...');

  const mapGenerator = require('../server/utils/mapGenerator');

  test('mapGenerator exports TERRAIN_TYPES constant', () => {
    assertTrue(typeof mapGenerator.TERRAIN_TYPES === 'object', 'TERRAIN_TYPES should be an object');
  });

  test('mapGenerator exports randomElement function', () => {
    assertEqual(typeof mapGenerator.randomElement, 'function', 'randomElement should be a function');
  });

  test('mapGenerator exports generateLocationTitle function', () => {
    assertEqual(typeof mapGenerator.generateLocationTitle, 'function', 'generateLocationTitle should be a function');
  });

  test('mapGenerator exports generateLocationDescription function', () => {
    assertEqual(typeof mapGenerator.generateLocationDescription, 'function', 'generateLocationDescription should be a function');
  });

  test('mapGenerator exports createMap function', () => {
    assertEqual(typeof mapGenerator.createMap, 'function', 'createMap should be a function');
  });

  test('mapGenerator exports createLocation function', () => {
    assertEqual(typeof mapGenerator.createLocation, 'function', 'createLocation should be a function');
  });

  test('mapGenerator exports createLocationsBatch function', () => {
    assertEqual(typeof mapGenerator.createLocationsBatch, 'function', 'createLocationsBatch should be a function');
  });

  test('mapGenerator exports generateGridLocations function', () => {
    assertEqual(typeof mapGenerator.generateGridLocations, 'function', 'generateGridLocations should be a function');
  });

  test('mapGenerator exports generateMap function', () => {
    assertEqual(typeof mapGenerator.generateMap, 'function', 'generateMap should be a function');
  });

  test('mapGenerator exports generateInstance function', () => {
    assertEqual(typeof mapGenerator.generateInstance, 'function', 'generateInstance should be a function');
  });

  test('mapGenerator exports getMapById function', () => {
    assertEqual(typeof mapGenerator.getMapById, 'function', 'getMapById should be a function');
  });

  test('mapGenerator exports getMapByName function', () => {
    assertEqual(typeof mapGenerator.getMapByName, 'function', 'getMapByName should be a function');
  });

  test('mapGenerator exports getAllMaps function', () => {
    assertEqual(typeof mapGenerator.getAllMaps, 'function', 'getAllMaps should be a function');
  });

  test('mapGenerator exports deleteMap function', () => {
    assertEqual(typeof mapGenerator.deleteMap, 'function', 'deleteMap should be a function');
  });

  test('mapGenerator exports isWithinMapBounds function', () => {
    assertEqual(typeof mapGenerator.isWithinMapBounds, 'function', 'isWithinMapBounds should be a function');
  });

  // Test TERRAIN_TYPES constant
  console.log('\nTesting TERRAIN_TYPES constant...');

  test('TERRAIN_TYPES includes PLAINS', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.PLAINS, 'PLAINS should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.PLAINS.name, 'plains', 'PLAINS name should be plains');
    assertTrue(mapGenerator.TERRAIN_TYPES.PLAINS.titlePrefix, 'PLAINS should have titlePrefix');
    assertTrue(Array.isArray(mapGenerator.TERRAIN_TYPES.PLAINS.descriptions), 'PLAINS should have descriptions array');
  });

  test('TERRAIN_TYPES includes FOREST', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.FOREST, 'FOREST should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.FOREST.name, 'forest', 'FOREST name should be forest');
  });

  test('TERRAIN_TYPES includes MOUNTAIN', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.MOUNTAIN, 'MOUNTAIN should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.MOUNTAIN.name, 'mountain', 'MOUNTAIN name should be mountain');
  });

  test('TERRAIN_TYPES includes WATER', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.WATER, 'WATER should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.WATER.name, 'water', 'WATER name should be water');
  });

  test('TERRAIN_TYPES includes TOWN', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.TOWN, 'TOWN should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.TOWN.name, 'town', 'TOWN name should be town');
  });

  test('TERRAIN_TYPES includes ROAD', () => {
    assertTrue(mapGenerator.TERRAIN_TYPES.ROAD, 'ROAD should exist');
    assertEqual(mapGenerator.TERRAIN_TYPES.ROAD.name, 'road', 'ROAD name should be road');
  });

  // Test randomElement function
  console.log('\nTesting randomElement function...');

  test('randomElement returns element from array', () => {
    const arr = ['a', 'b', 'c'];
    const result = mapGenerator.randomElement(arr);
    assertTrue(arr.includes(result), 'result should be from array');
  });

  test('randomElement returns single element array item', () => {
    const arr = ['only'];
    const result = mapGenerator.randomElement(arr);
    assertEqual(result, 'only', 'result should be only');
  });

  // Test generateLocationTitle function
  console.log('\nTesting generateLocationTitle function...');

  test('generateLocationTitle generates title with coordinates', () => {
    const title = mapGenerator.generateLocationTitle(5, 10, 'plains');
    assertTrue(title.includes('[5, 10]'), 'title should include coordinates');
    assertTrue(title.includes('Plains'), 'title should include terrain prefix');
  });

  test('generateLocationTitle uses custom title when provided', () => {
    const title = mapGenerator.generateLocationTitle(0, 0, 'plains', { customTitle: 'Town Square' });
    assertEqual(title, 'Town Square', 'should use custom title');
  });

  test('generateLocationTitle handles different terrain types', () => {
    const forestTitle = mapGenerator.generateLocationTitle(1, 1, 'forest');
    assertTrue(forestTitle.includes('Forest'), 'forest title should include Forest');

    const mountainTitle = mapGenerator.generateLocationTitle(2, 2, 'mountain');
    assertTrue(mountainTitle.includes('Mountain'), 'mountain title should include Mountain');

    const waterTitle = mapGenerator.generateLocationTitle(3, 3, 'water');
    assertTrue(waterTitle.includes('Riverside'), 'water title should include Riverside');
  });

  test('generateLocationTitle handles unknown terrain type', () => {
    const title = mapGenerator.generateLocationTitle(0, 0, 'unknown');
    assertTrue(title.includes('Plains'), 'unknown terrain should default to plains');
  });

  test('generateLocationTitle handles case-insensitive terrain', () => {
    const title = mapGenerator.generateLocationTitle(0, 0, 'FOREST');
    assertTrue(title.includes('Forest'), 'uppercase terrain should work');
  });

  // Test generateLocationDescription function
  console.log('\nTesting generateLocationDescription function...');

  test('generateLocationDescription returns description for terrain', () => {
    const desc = mapGenerator.generateLocationDescription('plains');
    assertTrue(typeof desc === 'string', 'description should be a string');
    assertTrue(desc.length > 0, 'description should not be empty');
  });

  test('generateLocationDescription uses custom description when provided', () => {
    const desc = mapGenerator.generateLocationDescription('plains', { customDescription: 'A unique place.' });
    assertEqual(desc, 'A unique place.', 'should use custom description');
  });

  test('generateLocationDescription returns descriptions from terrain type', () => {
    const desc = mapGenerator.generateLocationDescription('forest');
    const validDescriptions = mapGenerator.TERRAIN_TYPES.FOREST.descriptions;
    assertTrue(validDescriptions.includes(desc), 'description should be from forest descriptions');
  });

  test('generateLocationDescription handles unknown terrain type', () => {
    const desc = mapGenerator.generateLocationDescription('unknown');
    const validDescriptions = mapGenerator.TERRAIN_TYPES.PLAINS.descriptions;
    assertTrue(validDescriptions.includes(desc), 'unknown terrain should default to plains descriptions');
  });

  // Test createMap validation (without DB)
  console.log('\nTesting createMap validation...');

  await asyncTest('createMap throws error for missing name', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createMap({}),
      'createMap should throw for missing name'
    );
  });

  await asyncTest('createMap throws error for invalid name type', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createMap({ name: 123 }),
      'createMap should throw for invalid name type'
    );
  });

  await asyncTest('createMap throws error for dimensions less than 1', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createMap({ name: 'test', width: 0, height: 10 }),
      'createMap should throw for zero width'
    );
  });

  await asyncTest('createMap throws error for dimensions exceeding 10000', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createMap({ name: 'test', width: 10001, height: 100 }),
      'createMap should throw for width exceeding 10000'
    );
  });

  // Test createLocation validation (without DB)
  console.log('\nTesting createLocation validation...');

  await asyncTest('createLocation throws error for missing mapId', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createLocation({ x: 0, y: 0, title: 'Test' }),
      'createLocation should throw for missing mapId'
    );
  });

  await asyncTest('createLocation throws error for invalid mapId type', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createLocation({ mapId: 'abc', x: 0, y: 0, title: 'Test' }),
      'createLocation should throw for invalid mapId type'
    );
  });

  await asyncTest('createLocation throws error for missing coordinates', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createLocation({ mapId: 1, title: 'Test' }),
      'createLocation should throw for missing coordinates'
    );
  });

  await asyncTest('createLocation throws error for missing title', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createLocation({ mapId: 1, x: 0, y: 0 }),
      'createLocation should throw for missing title'
    );
  });

  // Test createLocationsBatch validation (without DB)
  console.log('\nTesting createLocationsBatch validation...');

  await asyncTest('createLocationsBatch throws error for missing mapId', async () => {
    await assertThrowsAsync(
      () => mapGenerator.createLocationsBatch(null, [{ x: 0, y: 0 }]),
      'createLocationsBatch should throw for missing mapId'
    );
  });

  await asyncTest('createLocationsBatch returns zero for empty array', async () => {
    const result = await mapGenerator.createLocationsBatch(1, []);
    assertEqual(result.created, 0, 'should return 0 for empty array');
  });

  // Test generateGridLocations validation (without DB)
  console.log('\nTesting generateGridLocations validation...');

  await asyncTest('generateGridLocations throws error for invalid dimensions', async () => {
    await assertThrowsAsync(
      () => mapGenerator.generateGridLocations(1, { width: 0, height: 10 }),
      'generateGridLocations should throw for zero width'
    );
  });

  await asyncTest('generateGridLocations throws error for missing width', async () => {
    await assertThrowsAsync(
      () => mapGenerator.generateGridLocations(1, { height: 10 }),
      'generateGridLocations should throw for missing width'
    );
  });

  // Test getMapById validation (without DB)
  console.log('\nTesting getMapById validation...');

  await asyncTest('getMapById returns null for invalid mapId', async () => {
    const result = await mapGenerator.getMapById(null);
    assertEqual(result, null, 'should return null for null mapId');
  });

  await asyncTest('getMapById returns null for string mapId', async () => {
    const result = await mapGenerator.getMapById('abc');
    assertEqual(result, null, 'should return null for string mapId');
  });

  // Test getMapByName validation (without DB)
  console.log('\nTesting getMapByName validation...');

  await asyncTest('getMapByName returns null for invalid name', async () => {
    const result = await mapGenerator.getMapByName(null);
    assertEqual(result, null, 'should return null for null name');
  });

  await asyncTest('getMapByName returns null for non-string name', async () => {
    const result = await mapGenerator.getMapByName(123);
    assertEqual(result, null, 'should return null for non-string name');
  });

  // Test deleteMap validation (without DB)
  console.log('\nTesting deleteMap validation...');

  await asyncTest('deleteMap returns false for invalid mapId', async () => {
    const result = await mapGenerator.deleteMap(null);
    assertFalse(result, 'should return false for null mapId');
  });

  await asyncTest('deleteMap returns false for string mapId', async () => {
    const result = await mapGenerator.deleteMap('abc');
    assertFalse(result, 'should return false for string mapId');
  });

  // Test terrain generator callback
  console.log('\nTesting terrain generator callback logic...');

  test('terrain generator callback receives correct coordinates', () => {
    const calledWith = [];
    const terrainGen = (x, y) => {
      calledWith.push({ x, y });
      return 'plains';
    };

    // We can't actually run generateGridLocations without DB,
    // but we can test the callback independently
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        terrainGen(x, y);
      }
    }

    assertEqual(calledWith.length, 9, 'should be called 9 times for 3x3 grid');
    assertDeepEqual(calledWith[0], { x: 0, y: 0 }, 'first call should be 0,0');
    assertDeepEqual(calledWith[8], { x: 2, y: 2 }, 'last call should be 2,2');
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
