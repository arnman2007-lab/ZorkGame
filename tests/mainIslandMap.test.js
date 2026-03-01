/**
 * Main Island Map Seed Tests
 * Validates the map configuration and terrain generator without requiring a DB connection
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

// Load the seed module
const {
  MAP_CONFIG,
  STARTING_COORDS,
  TERRAIN_ZONES,
  getTerrainAt,
  terrainGenerator,
  seedMainIslandMap
} = require('../database/seeds/mainIslandMap');

async function runTests() {
  console.log('\n=== Main Island Map Seed Tests ===\n');

  // Test module exports
  console.log('Testing module exports...');

  test('MAP_CONFIG is exported', () => {
    assertTrue(typeof MAP_CONFIG === 'object', 'MAP_CONFIG should be an object');
  });

  test('STARTING_COORDS is exported', () => {
    assertTrue(typeof STARTING_COORDS === 'object', 'STARTING_COORDS should be an object');
  });

  test('TERRAIN_ZONES is exported', () => {
    assertTrue(Array.isArray(TERRAIN_ZONES), 'TERRAIN_ZONES should be an array');
  });

  test('getTerrainAt is exported as a function', () => {
    assertEqual(typeof getTerrainAt, 'function', 'getTerrainAt should be a function');
  });

  test('terrainGenerator is exported as a function', () => {
    assertEqual(typeof terrainGenerator, 'function', 'terrainGenerator should be a function');
  });

  test('seedMainIslandMap is exported as a function', () => {
    assertEqual(typeof seedMainIslandMap, 'function', 'seedMainIslandMap should be a function');
  });

  // Test MAP_CONFIG
  console.log('\nTesting MAP_CONFIG...');

  test('MAP_CONFIG has name "Main Island"', () => {
    assertEqual(MAP_CONFIG.name, 'Main Island', 'map name should be Main Island');
  });

  test('MAP_CONFIG width is 1000', () => {
    assertEqual(MAP_CONFIG.width, 1000, 'map width should be 1000');
  });

  test('MAP_CONFIG height is 1000', () => {
    assertEqual(MAP_CONFIG.height, 1000, 'map height should be 1000');
  });

  test('MAP_CONFIG is not an instance', () => {
    assertFalse(MAP_CONFIG.isInstance, 'main island should not be an instance');
  });

  test('MAP_CONFIG has a description', () => {
    assertTrue(MAP_CONFIG.description && MAP_CONFIG.description.length > 0, 'map should have a description');
  });

  // Test STARTING_COORDS
  console.log('\nTesting STARTING_COORDS...');

  test('STARTING_COORDS.x is within map bounds', () => {
    assertTrue(STARTING_COORDS.x >= 0 && STARTING_COORDS.x < MAP_CONFIG.width,
      'starting x should be within map bounds');
  });

  test('STARTING_COORDS.y is within map bounds', () => {
    assertTrue(STARTING_COORDS.y >= 0 && STARTING_COORDS.y < MAP_CONFIG.height,
      'starting y should be within map bounds');
  });

  test('STARTING_COORDS is in town terrain', () => {
    const { terrain } = getTerrainAt(STARTING_COORDS.x, STARTING_COORDS.y);
    assertEqual(terrain, 'town', 'starting coords should be in town terrain');
  });

  test('STARTING_COORDS is in a safe zone', () => {
    const { isSafeZone } = getTerrainAt(STARTING_COORDS.x, STARTING_COORDS.y);
    assertTrue(isSafeZone, 'starting coords should be a safe zone');
  });

  // Test TERRAIN_ZONES
  console.log('\nTesting TERRAIN_ZONES...');

  test('TERRAIN_ZONES has at least 5 zones', () => {
    assertTrue(TERRAIN_ZONES.length >= 5, 'should have at least 5 terrain zones');
  });

  test('TERRAIN_ZONES includes a town zone', () => {
    const townZone = TERRAIN_ZONES.find(z => z.terrain === 'town');
    assertTrue(townZone !== undefined, 'should have a town zone');
  });

  test('TERRAIN_ZONES town zone is a safe zone', () => {
    const townZone = TERRAIN_ZONES.find(z => z.terrain === 'town');
    assertTrue(townZone && townZone.isSafeZone, 'town zone should be a safe zone');
  });

  test('TERRAIN_ZONES includes a mountain zone', () => {
    const mountainZone = TERRAIN_ZONES.find(z => z.terrain === 'mountain');
    assertTrue(mountainZone !== undefined, 'should have a mountain zone');
  });

  test('TERRAIN_ZONES includes a forest zone', () => {
    const forestZone = TERRAIN_ZONES.find(z => z.terrain === 'forest');
    assertTrue(forestZone !== undefined, 'should have a forest zone');
  });

  test('TERRAIN_ZONES includes a water zone', () => {
    const waterZone = TERRAIN_ZONES.find(z => z.terrain === 'water');
    assertTrue(waterZone !== undefined, 'should have a water zone');
  });

  test('TERRAIN_ZONES includes a road zone', () => {
    const roadZone = TERRAIN_ZONES.find(z => z.terrain === 'road');
    assertTrue(roadZone !== undefined, 'should have a road zone');
  });

  // Test getTerrainAt
  console.log('\nTesting getTerrainAt...');

  test('center (500,500) is town terrain', () => {
    const { terrain } = getTerrainAt(500, 500);
    assertEqual(terrain, 'town', 'center should be town');
  });

  test('center (500,500) is a safe zone', () => {
    const { isSafeZone } = getTerrainAt(500, 500);
    assertTrue(isSafeZone, 'center should be safe zone');
  });

  test('northern area (500,800) is mountain terrain', () => {
    const { terrain } = getTerrainAt(500, 800);
    assertEqual(terrain, 'mountain', 'north should be mountain');
  });

  test('northern area mountain is not a safe zone', () => {
    const { isSafeZone } = getTerrainAt(500, 800);
    assertFalse(isSafeZone, 'mountain should not be a safe zone');
  });

  test('eastern area (800,400) is water terrain', () => {
    const { terrain } = getTerrainAt(800, 400);
    assertEqual(terrain, 'water', 'east should be water');
  });

  test('western area (100,400) is forest terrain', () => {
    const { terrain } = getTerrainAt(100, 400);
    assertEqual(terrain, 'forest', 'west should be forest');
  });

  test('central area (300,300) is plains terrain', () => {
    const { terrain } = getTerrainAt(300, 300);
    assertEqual(terrain, 'plains', 'unspecified central area should be plains');
  });

  test('plains terrain is not a safe zone', () => {
    const { isSafeZone } = getTerrainAt(300, 300);
    assertFalse(isSafeZone, 'plains should not be a safe zone');
  });

  test('getTerrainAt returns object with terrain and isSafeZone', () => {
    const result = getTerrainAt(0, 0);
    assertTrue('terrain' in result, 'result should have terrain property');
    assertTrue('isSafeZone' in result, 'result should have isSafeZone property');
  });

  // Test terrainGenerator
  console.log('\nTesting terrainGenerator...');

  test('terrainGenerator returns a string', () => {
    const result = terrainGenerator(500, 500);
    assertEqual(typeof result, 'string', 'should return a string');
  });

  test('terrainGenerator matches getTerrainAt for town center', () => {
    const gen = terrainGenerator(500, 500);
    const { terrain } = getTerrainAt(500, 500);
    assertEqual(gen, terrain, 'terrainGenerator should match getTerrainAt');
  });

  test('terrainGenerator matches getTerrainAt for mountain area', () => {
    const gen = terrainGenerator(500, 900);
    const { terrain } = getTerrainAt(500, 900);
    assertEqual(gen, terrain, 'terrainGenerator should match getTerrainAt for mountains');
  });

  test('terrainGenerator covers all map edges', () => {
    const corners = [
      [0, 0], [999, 0], [0, 999], [999, 999]
    ];
    for (const [x, y] of corners) {
      const result = terrainGenerator(x, y);
      assertTrue(typeof result === 'string' && result.length > 0,
        `corner (${x},${y}) should return a terrain string`);
    }
  });

  // Test terrain distribution (sampled)
  console.log('\nTesting terrain distribution (sampled)...');

  test('at least some locations are plains', () => {
    let plainsCount = 0;
    // Sample 100 points in the central area
    for (let x = 250; x < 500; x += 25) {
      for (let y = 250; y < 500; y += 25) {
        if (terrainGenerator(x, y) === 'plains') plainsCount++;
      }
    }
    assertTrue(plainsCount > 0, 'should have some plains terrain');
  });

  test('northern area is predominantly mountain', () => {
    let mountainCount = 0;
    const sampleSize = 20;
    for (let x = 100; x < 900; x += 40) {
      if (terrainGenerator(x, 850) === 'mountain') mountainCount++;
    }
    assertTrue(mountainCount > sampleSize * 0.8,
      `most northern tiles should be mountain (got ${mountainCount}/${sampleSize})`);
  });

  test('eastern area is predominantly water/coast', () => {
    let waterCount = 0;
    let sampleSize = 0;
    for (let y = 100; y < 700; y += 60) {
      const t = terrainGenerator(850, y);
      if (t === 'water') waterCount++;
      sampleSize++;
    }
    assertTrue(waterCount > sampleSize * 0.8,
      `most eastern tiles should be water (got ${waterCount}/${sampleSize})`);
  });

  test('western area is predominantly forest', () => {
    let forestCount = 0;
    let sampleSize = 0;
    for (let y = 100; y < 700; y += 60) {
      const t = terrainGenerator(100, y);
      if (t === 'forest') forestCount++;
      sampleSize++;
    }
    assertTrue(forestCount > sampleSize * 0.8,
      `most western tiles should be forest (got ${forestCount}/${sampleSize})`);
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
