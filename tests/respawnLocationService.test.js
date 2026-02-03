/**
 * Tests for Respawn Location Service
 * Tests the respawn location finder functionality
 */

const assert = require('assert');

// Mock database module
let mockDbQueryOneResult = null;
let mockDbQueryResult = [];
let mockDbError = null;

const mockDb = {
  queryOne: async (sql, params) => {
    if (mockDbError) throw mockDbError;
    return mockDbQueryOneResult;
  },
  query: async (sql, params) => {
    if (mockDbError) throw mockDbError;
    return mockDbQueryResult;
  }
};

// Mock location service
let mockNearestSafeZone = null;
let mockLocationByCoords = null;

const mockLocationService = {
  findNearestSafeZone: async (mapId, x, y) => mockNearestSafeZone,
  getLocationByCoords: async (mapId, x, y) => mockLocationByCoords,
  getLocationsByMapId: async (mapId, options) => {
    if (options && options.safeZonesOnly) {
      return mockDbQueryResult.filter(loc => loc.isSafeZone);
    }
    return mockDbQueryResult;
  },
  parseLocationData: (location) => ({
    id: location.id,
    mapId: location.map_id,
    x: location.x_coord,
    y: location.y_coord,
    title: location.title,
    description: location.description,
    isSafeZone: Boolean(location.is_safe_zone)
  })
};

// Mock death handler service
let mockIsCharacterDead = false;
let mockDeathData = null;

const mockDeathHandlerService = {
  isCharacterDead: (characterId) => mockIsCharacterDead,
  getDeathData: (characterId) => mockDeathData
};

// Replace requires with mocks before loading service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../database') {
    return mockDb;
  }
  if (id === './locationService') {
    return mockLocationService;
  }
  if (id === './deathHandlerService') {
    return mockDeathHandlerService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the service
const respawnLocationService = require('../server/services/respawnLocationService');

// Restore original require after loading
Module.prototype.require = originalRequire;

// Reset all mocks before each test
function resetMocks() {
  mockDbQueryOneResult = null;
  mockDbQueryResult = [];
  mockDbError = null;
  mockNearestSafeZone = null;
  mockLocationByCoords = null;
  mockIsCharacterDead = false;
  mockDeathData = null;
}

// Test utilities
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  resetMocks();
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  resetMocks();
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// ==========================================
// Tests
// ==========================================

console.log('\nRespawn Location Service Tests\n');

// Constants tests
console.log('Constants:');

test('should export RESPAWN_RESULT_CODES', () => {
  assert(respawnLocationService.RESPAWN_RESULT_CODES);
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.SUCCESS, 'success');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD, 'character_not_dead');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.NO_SAFE_ZONE_FOUND, 'no_safe_zone_found');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.NO_LOCATION_FOUND, 'no_location_found');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID, 'invalid_character_id');
  assert.strictEqual(respawnLocationService.RESPAWN_RESULT_CODES.DATABASE_ERROR, 'database_error');
});

test('should export RESPAWN_TYPES', () => {
  assert(respawnLocationService.RESPAWN_TYPES);
  assert.strictEqual(respawnLocationService.RESPAWN_TYPES.ASSIGNED_INN, 'assigned_inn');
  assert.strictEqual(respawnLocationService.RESPAWN_TYPES.NEAREST_SAFE_ZONE, 'nearest_safe_zone');
  assert.strictEqual(respawnLocationService.RESPAWN_TYPES.DEFAULT_SPAWN, 'default_spawn');
  assert.strictEqual(respawnLocationService.RESPAWN_TYPES.FALLBACK, 'fallback');
});

test('should export DEFAULT_SPAWN_CONFIG', () => {
  assert(respawnLocationService.DEFAULT_SPAWN_CONFIG);
  assert.strictEqual(respawnLocationService.DEFAULT_SPAWN_CONFIG.mapId, 1);
  assert.strictEqual(respawnLocationService.DEFAULT_SPAWN_CONFIG.x, 0);
  assert.strictEqual(respawnLocationService.DEFAULT_SPAWN_CONFIG.y, 0);
  assert(respawnLocationService.DEFAULT_SPAWN_CONFIG.title);
});

// Core function exports tests
console.log('\nCore Functions:');

test('should export findRespawnLocation function', () => {
  assert.strictEqual(typeof respawnLocationService.findRespawnLocation, 'function');
});

test('should export findNearestSafeZone function', () => {
  assert.strictEqual(typeof respawnLocationService.findNearestSafeZone, 'function');
});

test('should export getAssignedInn function', () => {
  assert.strictEqual(typeof respawnLocationService.getAssignedInn, 'function');
});

test('should export getDefaultSpawnLocation function', () => {
  assert.strictEqual(typeof respawnLocationService.getDefaultSpawnLocation, 'function');
});

test('should export findRespawnOnMap function', () => {
  assert.strictEqual(typeof respawnLocationService.findRespawnOnMap, 'function');
});

test('should export getSafeZonesOnMap function', () => {
  assert.strictEqual(typeof respawnLocationService.getSafeZonesOnMap, 'function');
});

test('should export findAnySafeZone function', () => {
  assert.strictEqual(typeof respawnLocationService.findAnySafeZone, 'function');
});

test('should export getRespawnStats function', () => {
  assert.strictEqual(typeof respawnLocationService.getRespawnStats, 'function');
});

test('should export formatRespawnLocation function', () => {
  assert.strictEqual(typeof respawnLocationService.formatRespawnLocation, 'function');
});

test('should export formatRespawnLocationCompact function', () => {
  assert.strictEqual(typeof respawnLocationService.formatRespawnLocationCompact, 'function');
});

test('should export reset function', () => {
  assert.strictEqual(typeof respawnLocationService.reset, 'function');
});

// findRespawnLocation tests
console.log('\nfindRespawnLocation:');

(async () => {
  await testAsync('should reject invalid character ID (null)', async () => {
    const result = await respawnLocationService.findRespawnLocation(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should reject invalid character ID (string)', async () => {
    const result = await respawnLocationService.findRespawnLocation('abc');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should reject invalid character ID (negative)', async () => {
    const result = await respawnLocationService.findRespawnLocation(-1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should reject invalid character ID (zero)', async () => {
    const result = await respawnLocationService.findRespawnLocation(0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('should return error if character not found', async () => {
    mockDbQueryOneResult = null;
    const result = await respawnLocationService.findRespawnLocation(999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'character_not_found');
  });

  await testAsync('should return error if character is not dead (requireDead=true)', async () => {
    mockDbQueryOneResult = {
      id: 1,
      user_id: 1,
      name: 'TestChar',
      race: 'Human',
      class: 'Warrior',
      level: 5,
      current_map: 1,
      x_coord: 10,
      y_coord: 10
    };
    mockIsCharacterDead = false;

    const result = await respawnLocationService.findRespawnLocation(1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'character_not_dead');
  });

  await testAsync('should allow living character when requireDead=false', async () => {
    // Mock character query and inn query to fail (table doesn't exist)
    mockDb.queryOne = async (sql, params) => {
      if (sql.includes('FROM characters')) {
        return {
          id: 1,
          user_id: 1,
          name: 'TestChar',
          race: 'Human',
          class: 'Warrior',
          level: 5,
          current_map: 1,
          x_coord: 10,
          y_coord: 10
        };
      }
      if (sql.includes('character_inns')) {
        throw new Error('Table does not exist');
      }
      return null;
    };
    mockIsCharacterDead = false;
    mockNearestSafeZone = {
      id: 100,
      mapId: 1,
      x: 5,
      y: 5,
      title: 'Safe Town',
      isSafeZone: true,
      distance: 7
    };

    const result = await respawnLocationService.findRespawnLocation(1, { requireDead: false });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.respawnType, 'nearest_safe_zone');

    // Reset mock
    mockDb.queryOne = async () => mockDbQueryOneResult;
  });

  await testAsync('should return nearest safe zone when no inn assigned', async () => {
    // Mock character query and inn query to fail (table doesn't exist)
    mockDb.queryOne = async (sql, params) => {
      if (sql.includes('FROM characters')) {
        return {
          id: 1,
          user_id: 1,
          name: 'TestChar',
          race: 'Human',
          class: 'Warrior',
          level: 5,
          current_map: 1,
          x_coord: 10,
          y_coord: 10
        };
      }
      if (sql.includes('character_inns')) {
        throw new Error('Table does not exist');
      }
      return null;
    };
    mockIsCharacterDead = true;
    mockDeathData = {
      deathLocation: {
        mapId: 1,
        x: 10,
        y: 10,
        title: 'Death Location'
      }
    };
    mockNearestSafeZone = {
      id: 100,
      mapId: 1,
      x: 5,
      y: 5,
      title: 'Safe Town',
      isSafeZone: true,
      distance: 10
    };

    const result = await respawnLocationService.findRespawnLocation(1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.resultCode, 'success');
    assert.strictEqual(result.respawnType, 'nearest_safe_zone');
    assert.strictEqual(result.location.title, 'Safe Town');
    assert.strictEqual(result.location.id, 100);
    assert(result.message.includes('Safe Town'));

    // Reset mock
    mockDb.queryOne = async () => mockDbQueryOneResult;
  });

  await testAsync('should include character info in result', async () => {
    mockDbQueryOneResult = {
      id: 1,
      user_id: 1,
      name: 'TestHero',
      race: 'Elf',
      class: 'Mage',
      level: 10,
      current_map: 1,
      x_coord: 10,
      y_coord: 10
    };
    mockIsCharacterDead = true;
    mockNearestSafeZone = {
      id: 100,
      mapId: 1,
      x: 5,
      y: 5,
      title: 'Safe Zone',
      isSafeZone: true
    };

    const result = await respawnLocationService.findRespawnLocation(1);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.characterName, 'TestHero');
  });

  await testAsync('should return default spawn when no safe zone found', async () => {
    // First query for character
    let queryCount = 0;
    mockDb.queryOne = async (sql, params) => {
      queryCount++;
      // Character query
      if (sql.includes('FROM characters')) {
        return {
          id: 1,
          user_id: 1,
          name: 'TestChar',
          current_map: 1,
          x_coord: 10,
          y_coord: 10
        };
      }
      // Inn query - will fail (table doesn't exist simulation)
      if (sql.includes('character_inns')) {
        throw new Error('Table does not exist');
      }
      // Any safe zone query
      if (sql.includes('is_safe_zone = TRUE')) {
        return null;
      }
      // Default spawn location query
      if (sql.includes('FROM locations') && sql.includes('ORDER BY id')) {
        return {
          id: 1,
          map_id: 1,
          x_coord: 0,
          y_coord: 0,
          title: 'Starting Area',
          description: 'The beginning',
          is_safe_zone: false
        };
      }
      return null;
    };
    mockIsCharacterDead = true;
    mockNearestSafeZone = null;
    mockLocationByCoords = null;

    const result = await respawnLocationService.findRespawnLocation(1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.respawnType, 'default_spawn');

    // Reset mock
    mockDb.queryOne = async () => mockDbQueryOneResult;
  });

  // getAssignedInn tests
  console.log('\ngetAssignedInn:');

  await testAsync('should return null when inn table does not exist', async () => {
    mockDb.queryOne = async (sql) => {
      if (sql.includes('character_inns')) {
        throw new Error('Table does not exist');
      }
      return null;
    };

    const result = await respawnLocationService.getAssignedInn(1);
    assert.strictEqual(result, null);

    // Reset mock
    mockDb.queryOne = async () => mockDbQueryOneResult;
  });

  await testAsync('should return null when no inn assigned', async () => {
    mockDbQueryOneResult = null;
    const result = await respawnLocationService.getAssignedInn(1);
    assert.strictEqual(result, null);
  });

  // findNearestSafeZone tests
  console.log('\nfindNearestSafeZone:');

  await testAsync('should find nearest safe zone using death data', async () => {
    mockDeathData = {
      deathLocation: {
        mapId: 1,
        x: 10,
        y: 10
      }
    };
    mockNearestSafeZone = {
      id: 50,
      mapId: 1,
      x: 5,
      y: 5,
      title: 'Village',
      isSafeZone: true,
      distance: 10
    };

    const result = await respawnLocationService.findNearestSafeZone(1, mockDeathData);
    assert(result);
    assert.strictEqual(result.id, 50);
    assert.strictEqual(result.title, 'Village');
  });

  await testAsync('should fall back to character position when no death data', async () => {
    mockDbQueryOneResult = {
      id: 1,
      current_map: 2,
      x_coord: 20,
      y_coord: 30
    };
    mockNearestSafeZone = {
      id: 75,
      mapId: 2,
      x: 15,
      y: 25,
      title: 'Safe Haven',
      isSafeZone: true
    };

    const result = await respawnLocationService.findNearestSafeZone(1, null);
    assert(result);
    assert.strictEqual(result.id, 75);
  });

  await testAsync('should return null when character not found', async () => {
    mockDbQueryOneResult = null;
    const result = await respawnLocationService.findNearestSafeZone(999, null);
    assert.strictEqual(result, null);
  });

  // findAnySafeZone tests
  console.log('\nfindAnySafeZone:');

  await testAsync('should find any safe zone', async () => {
    mockDbQueryOneResult = {
      id: 100,
      map_id: 1,
      x_coord: 0,
      y_coord: 0,
      title: 'First Safe Zone',
      description: 'A safe place',
      is_safe_zone: true
    };

    const result = await respawnLocationService.findAnySafeZone();
    assert(result);
    assert.strictEqual(result.id, 100);
    assert.strictEqual(result.title, 'First Safe Zone');
    assert.strictEqual(result.isSafeZone, true);
  });

  await testAsync('should return null when no safe zones exist', async () => {
    mockDbQueryOneResult = null;
    const result = await respawnLocationService.findAnySafeZone();
    assert.strictEqual(result, null);
  });

  // getDefaultSpawnLocation tests
  console.log('\ngetDefaultSpawnLocation:');

  await testAsync('should return location at default coordinates', async () => {
    mockLocationByCoords = {
      id: 1,
      mapId: 1,
      x: 0,
      y: 0,
      title: 'Starting Point',
      isSafeZone: true
    };

    const result = await respawnLocationService.getDefaultSpawnLocation();
    assert(result);
    assert.strictEqual(result.title, 'Starting Point');
  });

  await testAsync('should fall back to first location on map 1', async () => {
    mockLocationByCoords = null;
    mockDbQueryOneResult = {
      id: 5,
      map_id: 1,
      x_coord: 5,
      y_coord: 5,
      title: 'First Location',
      description: 'Some place',
      is_safe_zone: false
    };

    const result = await respawnLocationService.getDefaultSpawnLocation();
    assert(result);
    assert.strictEqual(result.id, 5);
    assert.strictEqual(result.title, 'First Location');
  });

  // findRespawnOnMap tests
  console.log('\nfindRespawnOnMap:');

  await testAsync('should return null for invalid map ID', async () => {
    const result = await respawnLocationService.findRespawnOnMap(null);
    assert.strictEqual(result, null);
  });

  await testAsync('should return null for non-numeric map ID', async () => {
    const result = await respawnLocationService.findRespawnOnMap('abc');
    assert.strictEqual(result, null);
  });

  await testAsync('should find safe zone on specified map', async () => {
    mockDbQueryOneResult = {
      id: 200,
      map_id: 5,
      x_coord: 10,
      y_coord: 10,
      title: 'Map 5 Safe Zone',
      description: 'Safe area on map 5',
      is_safe_zone: true
    };

    const result = await respawnLocationService.findRespawnOnMap(5);
    assert(result);
    assert.strictEqual(result.id, 200);
    assert.strictEqual(result.mapId, 5);
    assert.strictEqual(result.isSafeZone, true);
  });

  // getSafeZonesOnMap tests
  console.log('\ngetSafeZonesOnMap:');

  await testAsync('should return empty array for invalid map ID', async () => {
    const result = await respawnLocationService.getSafeZonesOnMap(null);
    assert(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  // getRespawnStats tests
  console.log('\ngetRespawnStats:');

  await testAsync('should return statistics object', async () => {
    let queryCount = 0;
    mockDb.queryOne = async (sql) => {
      queryCount++;
      if (sql.includes('COUNT(*)') && sql.includes('is_safe_zone')) {
        return { count: 10 };
      }
      if (sql.includes('COUNT(*)') && sql.includes('maps')) {
        return { count: 3 };
      }
      return { count: 0 };
    };
    mockDb.query = async (sql) => {
      if (sql.includes('GROUP BY map_id')) {
        return [
          { map_id: 1, count: 5 },
          { map_id: 2, count: 3 },
          { map_id: 3, count: 2 }
        ];
      }
      return [];
    };

    const result = await respawnLocationService.getRespawnStats();
    assert(result);
    assert.strictEqual(result.totalSafeZones, 10);
    assert.strictEqual(result.totalMaps, 3);
    assert(Array.isArray(result.safeZonesByMap));
    assert(result.defaultSpawnConfig);

    // Reset mocks
    mockDb.queryOne = async () => mockDbQueryOneResult;
    mockDb.query = async () => mockDbQueryResult;
  });

  await testAsync('should handle database errors gracefully', async () => {
    mockDb.queryOne = async () => { throw new Error('DB Error'); };
    mockDb.query = async () => { throw new Error('DB Error'); };

    const result = await respawnLocationService.getRespawnStats();
    assert(result);
    assert.strictEqual(result.totalSafeZones, 0);
    assert(result.error);

    // Reset mocks
    mockDb.queryOne = async () => mockDbQueryOneResult;
    mockDb.query = async () => mockDbQueryResult;
  });

  // Formatting tests
  console.log('\nFormatting Functions:');

  test('should format respawn location for display', () => {
    const result = {
      success: true,
      respawnType: 'nearest_safe_zone',
      location: {
        id: 1,
        title: 'Town Square',
        x: 10,
        y: 20
      },
      distance: 5
    };

    const formatted = respawnLocationService.formatRespawnLocation(result);
    assert(formatted.includes('Town Square'));
    assert(formatted.includes('RESPAWN LOCATION'));
    assert(formatted.includes('Nearest Safe Zone'));
    assert(formatted.includes('(10, 20)'));
  });

  test('should format assigned inn respawn location', () => {
    const result = {
      success: true,
      respawnType: 'assigned_inn',
      location: {
        id: 1,
        title: 'The Rusty Sword Inn',
        x: 5,
        y: 5
      }
    };

    const formatted = respawnLocationService.formatRespawnLocation(result);
    assert(formatted.includes('Rusty Sword Inn'));
    assert(formatted.includes('Assigned Inn'));
  });

  test('should format default spawn respawn location', () => {
    const result = {
      success: true,
      respawnType: 'default_spawn',
      location: {
        id: 1,
        title: 'Starting Area',
        x: 0,
        y: 0
      }
    };

    const formatted = respawnLocationService.formatRespawnLocation(result);
    assert(formatted.includes('Starting Area'));
    assert(formatted.includes('Default Spawn'));
  });

  test('should handle unsuccessful result in formatRespawnLocation', () => {
    const result = {
      success: false,
      error: 'No location found'
    };

    const formatted = respawnLocationService.formatRespawnLocation(result);
    assert.strictEqual(formatted, 'No respawn location available.');
  });

  test('should handle null result in formatRespawnLocation', () => {
    const formatted = respawnLocationService.formatRespawnLocation(null);
    assert.strictEqual(formatted, 'No respawn location available.');
  });

  test('should format compact respawn location', () => {
    const result = {
      success: true,
      respawnType: 'nearest_safe_zone',
      location: {
        id: 1,
        title: 'Village',
        x: 10,
        y: 20
      },
      distance: 15
    };

    const formatted = respawnLocationService.formatRespawnLocationCompact(result);
    assert(formatted.includes('Village'));
    assert(formatted.includes('15 tiles away'));
  });

  test('should format compact assigned inn respawn', () => {
    const result = {
      success: true,
      respawnType: 'assigned_inn',
      location: {
        id: 1,
        title: 'Tavern',
        x: 5,
        y: 5
      }
    };

    const formatted = respawnLocationService.formatRespawnLocationCompact(result);
    assert(formatted.includes('Tavern'));
    assert(formatted.includes('your assigned inn'));
  });

  test('should handle unsuccessful result in formatRespawnLocationCompact', () => {
    const formatted = respawnLocationService.formatRespawnLocationCompact({ success: false });
    assert.strictEqual(formatted, 'No respawn location available.');
  });

  // reset tests
  console.log('\nreset:');

  test('should not throw when called', () => {
    // Reset is a no-op for this stateless service
    respawnLocationService.reset();
  });

  // Print summary
  console.log('\n========================================');
  console.log(`Tests completed: ${testsPassed + testsFailed}`);
  console.log(`  Passed: ${testsPassed}`);
  console.log(`  Failed: ${testsFailed}`);
  console.log('========================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  }
})();
