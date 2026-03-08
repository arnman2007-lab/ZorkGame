/**
 * Location Lookup Optimizer Tests
 *
 * Validates caching behaviour, JOIN-based optimized queries, and batch lookup
 * without requiring a live database connection.
 *
 * Tests run sequentially to avoid mock-function race conditions.
 */

'use strict';

// ── Test harness ──────────────────────────────────────────────────────────────

let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, msg) {
  if (!value) throw new Error(`${msg}: expected truthy but got "${value}"`);
}

function assertNull(value, msg) {
  if (value !== null) throw new Error(`${msg}: expected null but got "${value}"`);
}

// ── Load modules ──────────────────────────────────────────────────────────────

const optimizer = require('../server/services/locationLookupOptimizer');
const dbModule  = require('../server/database');

const originalQueryOne = dbModule.queryOne;
const originalQuery    = dbModule.query;

// ── Main (sequential) ─────────────────────────────────────────────────────────

(async () => {
  console.log('\nLocation Lookup Optimizer Tests');
  console.log('================================\n');

  // ── Module structure ────────────────────────────────────────────────────────

  console.log('Module structure:');

  test('exports getLocationByCoords', () => {
    assertTrue(typeof optimizer.getLocationByCoords === 'function', 'should be function');
  });
  test('exports getLocationById', () => {
    assertTrue(typeof optimizer.getLocationById === 'function', 'should be function');
  });
  test('exports getLocationWithExits', () => {
    assertTrue(typeof optimizer.getLocationWithExits === 'function', 'should be function');
  });
  test('exports batchGetLocationsByIds', () => {
    assertTrue(typeof optimizer.batchGetLocationsByIds === 'function', 'should be function');
  });
  test('exports invalidateLocationCache', () => {
    assertTrue(typeof optimizer.invalidateLocationCache === 'function', 'should be function');
  });
  test('exports getCacheStats', () => {
    assertTrue(typeof optimizer.getCacheStats === 'function', 'should be function');
  });
  test('exports flushCache', () => {
    assertTrue(typeof optimizer.flushCache === 'function', 'should be function');
  });

  // ── Input validation ────────────────────────────────────────────────────────

  console.log('\nInput validation:');

  await asyncTest('getLocationByCoords returns null for null mapId', async () => {
    assertNull(await optimizer.getLocationByCoords(null, 10, 20), 'null mapId');
  });
  await asyncTest('getLocationByCoords returns null for string mapId', async () => {
    assertNull(await optimizer.getLocationByCoords('abc', 10, 20), 'string mapId');
  });
  await asyncTest('getLocationByCoords returns null for string x', async () => {
    assertNull(await optimizer.getLocationByCoords(1, 'ten', 20), 'string x');
  });
  await asyncTest('getLocationByCoords returns null for string y', async () => {
    assertNull(await optimizer.getLocationByCoords(1, 10, 'twenty'), 'string y');
  });
  await asyncTest('getLocationById returns null for null id', async () => {
    assertNull(await optimizer.getLocationById(null), 'null id');
  });
  await asyncTest('getLocationById returns null for string id', async () => {
    assertNull(await optimizer.getLocationById('abc'), 'string id');
  });
  await asyncTest('getLocationWithExits returns null for null id', async () => {
    assertNull(await optimizer.getLocationWithExits(null), 'null id');
  });
  await asyncTest('getLocationWithExits returns null for string id', async () => {
    assertNull(await optimizer.getLocationWithExits('xyz'), 'string id');
  });
  await asyncTest('batchGetLocationsByIds returns [] for empty array', async () => {
    const result = await optimizer.batchGetLocationsByIds([]);
    assertTrue(Array.isArray(result) && result.length === 0, 'should be empty array');
  });
  await asyncTest('batchGetLocationsByIds returns [] for null input', async () => {
    const result = await optimizer.batchGetLocationsByIds(null);
    assertTrue(Array.isArray(result) && result.length === 0, 'should be empty array');
  });
  await asyncTest('batchGetLocationsByIds filters all-invalid ids', async () => {
    const result = await optimizer.batchGetLocationsByIds(['a', null, undefined]);
    assertTrue(Array.isArray(result) && result.length === 0, 'should be empty array');
  });

  // ── Cache stats / flush ─────────────────────────────────────────────────────

  console.log('\nCache utilities:');

  await asyncTest('getCacheStats returns stats object with expected keys', async () => {
    const stats = optimizer.getCacheStats();
    assertTrue(typeof stats === 'object', 'should be object');
    assertTrue('hits'    in stats, 'hits field');
    assertTrue('misses'  in stats, 'misses field');
    assertTrue('size'    in stats, 'size field');
    assertTrue('hitRate' in stats, 'hitRate field');
  });

  await asyncTest('flushCache returns a number', async () => {
    assertTrue(typeof optimizer.flushCache() === 'number', 'should return number');
  });

  await asyncTest('invalidateLocationCache does not throw', async () => {
    optimizer.invalidateLocationCache();
    optimizer.invalidateLocationCache(42);
    assertTrue(true, 'should not throw');
  });

  // ── Caching with mocked DB ──────────────────────────────────────────────────

  console.log('\nCaching behaviour:');

  await asyncTest('getLocationByCoords caches result (DB called only once)', async () => {
    optimizer.flushCache();
    let calls = 0;
    dbModule.queryOne = async () => {
      calls++;
      return { id: 1, map_id: 1, x_coord: 5, y_coord: 5,
               title: 'Forest Clearing', description: 'Trees.',
               is_safe_zone: 0, created_at: new Date() };
    };
    try {
      const first  = await optimizer.getLocationByCoords(1, 5, 5);
      const second = await optimizer.getLocationByCoords(1, 5, 5);
      assertEqual(calls, 1, 'DB call count');
      assertEqual(first.title,  'Forest Clearing', 'first title');
      assertEqual(second.title, 'Forest Clearing', 'second title (cache)');
    } finally {
      dbModule.queryOne = originalQueryOne;
    }
  });

  await asyncTest('getLocationByCoords parses location fields correctly', async () => {
    optimizer.flushCache();
    dbModule.queryOne = async () => ({
      id: 7, map_id: 2, x_coord: 3, y_coord: 9, title: 'Rocky Pass',
      description: 'Harsh.', is_safe_zone: 1, created_at: new Date('2024-01-01')
    });
    try {
      const loc = await optimizer.getLocationByCoords(2, 3, 9);
      assertEqual(loc.id,        7,    'id');
      assertEqual(loc.mapId,     2,    'mapId');
      assertEqual(loc.x,         3,    'x');
      assertEqual(loc.y,         9,    'y');
      assertEqual(loc.title,     'Rocky Pass', 'title');
      assertEqual(loc.isSafeZone, true, 'isSafeZone boolean');
    } finally {
      dbModule.queryOne = originalQueryOne;
    }
  });

  await asyncTest('getLocationByCoords caches null for missing location', async () => {
    optimizer.flushCache();
    let calls = 0;
    dbModule.queryOne = async () => { calls++; return null; };
    try {
      const first  = await optimizer.getLocationByCoords(1, 99, 99);
      const second = await optimizer.getLocationByCoords(1, 99, 99);
      assertNull(first,  'first should be null');
      assertNull(second, 'second should be null (cached)');
      assertEqual(calls, 1, 'DB should be called only once');
    } finally {
      dbModule.queryOne = originalQueryOne;
    }
  });

  await asyncTest('getLocationById caches result', async () => {
    optimizer.flushCache();
    let calls = 0;
    dbModule.queryOne = async () => {
      calls++;
      return { id: 10, map_id: 1, x_coord: 0, y_coord: 0,
               title: 'Town Square', description: 'Center.',
               is_safe_zone: 1, created_at: new Date() };
    };
    try {
      await optimizer.getLocationById(10);
      await optimizer.getLocationById(10);
      assertEqual(calls, 1, 'DB should be called only once');
    } finally {
      dbModule.queryOne = originalQueryOne;
    }
  });

  await asyncTest('getLocationWithExits returns location with exits array', async () => {
    optimizer.flushCache();
    dbModule.query = async () => [
      { id: 5, map_id: 1, x_coord: 2, y_coord: 2, title: 'Cave Entrance',
        description: 'Dark.', is_safe_zone: 0, created_at: new Date(),
        exit_id: 11, direction: 'north', target_location_id: 6, requires_key: null,
        target_title: 'Cave Interior', target_map_id: 1, target_x: 2, target_y: 3 },
      { id: 5, map_id: 1, x_coord: 2, y_coord: 2, title: 'Cave Entrance',
        description: 'Dark.', is_safe_zone: 0, created_at: new Date(),
        exit_id: 12, direction: 'south', target_location_id: 4, requires_key: null,
        target_title: 'Forest Path', target_map_id: 1, target_x: 2, target_y: 1 }
    ];
    try {
      const loc = await optimizer.getLocationWithExits(5);
      assertEqual(loc.id,           5,               'location id');
      assertEqual(loc.title,        'Cave Entrance', 'title');
      assertTrue(Array.isArray(loc.exits),            'exits is array');
      assertEqual(loc.exits.length, 2,               'exit count');
      assertEqual(loc.exits[0].direction, 'north',   'first exit direction');
      assertEqual(loc.exits[1].direction, 'south',   'second exit direction');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  await asyncTest('getLocationWithExits returns empty exits when location has none', async () => {
    optimizer.flushCache();
    dbModule.query = async () => [
      { id: 99, map_id: 1, x_coord: 0, y_coord: 0, title: 'Dead End',
        description: 'Nowhere.', is_safe_zone: 0, created_at: new Date(),
        exit_id: null, direction: null, target_location_id: null, requires_key: null,
        target_title: null, target_map_id: null, target_x: null, target_y: null }
    ];
    try {
      const loc = await optimizer.getLocationWithExits(99);
      assertEqual(loc.id,           99, 'id');
      assertTrue(Array.isArray(loc.exits),            'exits is array');
      assertEqual(loc.exits.length, 0,  'should have no exits');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  await asyncTest('getLocationWithExits returns null for missing location', async () => {
    optimizer.flushCache();
    dbModule.query = async () => [];
    try {
      const result = await optimizer.getLocationWithExits(999);
      assertNull(result, 'missing location should be null');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  await asyncTest('getLocationWithExits caches result', async () => {
    optimizer.flushCache();
    let calls = 0;
    dbModule.query = async () => {
      calls++;
      return [{ id: 1, map_id: 1, x_coord: 0, y_coord: 0, title: 'Start',
                description: '.', is_safe_zone: 1, created_at: new Date(),
                exit_id: null, direction: null, target_location_id: null,
                requires_key: null, target_title: null, target_map_id: null,
                target_x: null, target_y: null }];
    };
    try {
      await optimizer.getLocationWithExits(1);
      await optimizer.getLocationWithExits(1);
      assertEqual(calls, 1, 'DB should be called only once');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  await asyncTest('batchGetLocationsByIds deduplicates ids', async () => {
    optimizer.flushCache();
    let capturedParams;
    dbModule.query = async (sql, params) => { capturedParams = params; return []; };
    try {
      await optimizer.batchGetLocationsByIds([1, 2, 1, 3, 2]);
      assertEqual(capturedParams.length, 3, 'deduplication: 5 → 3 unique ids');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  await asyncTest('batchGetLocationsByIds parses all results', async () => {
    optimizer.flushCache();
    dbModule.query = async () => [
      { id: 1, map_id: 1, x_coord: 0, y_coord: 0, title: 'A', description: '', is_safe_zone: 0, created_at: new Date() },
      { id: 2, map_id: 1, x_coord: 1, y_coord: 0, title: 'B', description: '', is_safe_zone: 1, created_at: new Date() }
    ];
    try {
      const results = await optimizer.batchGetLocationsByIds([1, 2]);
      assertEqual(results.length,    2,    'should return 2 locations');
      assertEqual(results[0].title,  'A',  'first title');
      assertEqual(results[1].title,  'B',  'second title');
      assertEqual(results[1].isSafeZone, true, 'isSafeZone boolean');
    } finally {
      dbModule.query = originalQuery;
    }
  });

  // ── Cache invalidation ──────────────────────────────────────────────────────

  console.log('\nCache invalidation:');

  await asyncTest('invalidateLocationCache forces DB re-read after cache hit', async () => {
    optimizer.flushCache();
    let calls = 0;
    dbModule.queryOne = async () => {
      calls++;
      return { id: 5, map_id: 1, x_coord: 1, y_coord: 1,
               title: 'Old Title', description: '', is_safe_zone: 0, created_at: new Date() };
    };
    try {
      // Populate cache
      await optimizer.getLocationById(5);
      assertEqual(calls, 1, 'DB called once to populate');

      // Invalidate + re-read (mock still active)
      optimizer.invalidateLocationCache(5);
      await optimizer.getLocationById(5);

      assertEqual(calls, 2, 'DB called again after invalidation');
    } finally {
      dbModule.queryOne = originalQueryOne;
    }
  });

  // ── Summary ─────────────────────────────────────────────────────────────────

  console.log(`\n${'='.repeat(40)}`);
  console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);

  if (testsFailed > 0) {
    console.log('\nSome tests failed.');
    process.exit(1);
  } else {
    console.log('\nAll tests passed!');
    process.exit(0);
  }
})();
