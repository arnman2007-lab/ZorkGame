/**
 * Tests for Corpse Service
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected defined value, got ${value}`);
  }
}

function assertContains(str, substring, message = '') {
  if (!str || !str.includes(substring)) {
    throw new Error(`${message} Expected "${str}" to contain "${substring}"`);
  }
}

function assertGreater(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} > ${expected}`);
  }
}

// ============================================
// Mock database layer
// ============================================

const mockDb = {
  _data: new Map(),
  _nextId: 1,
  _queryResults: [],

  query: async function(sql, params) {
    // INSERT
    if (sql.trim().toUpperCase().startsWith('INSERT')) {
      const id = mockDb._nextId++;
      return { insertId: id, affectedRows: 1 };
    }
    // DELETE
    if (sql.trim().toUpperCase().startsWith('DELETE')) {
      return { affectedRows: mockDb._queryResults.length || 0 };
    }
    // UPDATE
    if (sql.trim().toUpperCase().startsWith('UPDATE')) {
      return { affectedRows: 1 };
    }
    // SELECT (multi)
    return mockDb._queryResults || [];
  },

  queryOne: async function(sql, params) {
    if (mockDb._queryResults.length > 0) {
      return mockDb._queryResults[0];
    }
    return null;
  },

  reset: function() {
    mockDb._data.clear();
    mockDb._nextId = 1;
    mockDb._queryResults = [];
  },

  setQueryResults: function(results) {
    mockDb._queryResults = results;
  }
};

// Override require for database module
const Module = require('module');
const originalRequire = Module.prototype.require;
Module.prototype.require = function(id) {
  if (id === '../database' || id === '../../database') {
    return mockDb;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the service (after mock is set up)
const corpseService = require('../server/services/corpseService');
const fs = require('fs');
const path = require('path');

// ============================================
// Run all tests in async IIFE
// ============================================

(async () => {
  console.log('\n=== Corpse Service Tests ===\n');

  // Reset state before tests
  corpseService.reset();
  mockDb.reset();

  // ============================================
  // Constants Tests
  // ============================================

  console.log('\n--- Constants Tests ---\n');

  test('CORPSE_RESULT_CODES should be defined', () => {
    assertDefined(corpseService.CORPSE_RESULT_CODES);
    assertEqual(corpseService.CORPSE_RESULT_CODES.SUCCESS, 'success');
    assertEqual(corpseService.CORPSE_RESULT_CODES.CORPSE_NOT_FOUND, 'corpse_not_found');
    assertEqual(corpseService.CORPSE_RESULT_CODES.CORPSE_ALREADY_LOOTED, 'corpse_already_looted');
    assertEqual(corpseService.CORPSE_RESULT_CODES.CORPSE_EXPIRED, 'corpse_expired');
    assertEqual(corpseService.CORPSE_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
    assertEqual(corpseService.CORPSE_RESULT_CODES.INVALID_CHARACTER_ID, 'invalid_character_id');
    assertEqual(corpseService.CORPSE_RESULT_CODES.INVALID_CORPSE_ID, 'invalid_corpse_id');
    assertEqual(corpseService.CORPSE_RESULT_CODES.INVALID_LOCATION, 'invalid_location');
    assertEqual(corpseService.CORPSE_RESULT_CODES.DATABASE_ERROR, 'database_error');
    assertEqual(corpseService.CORPSE_RESULT_CODES.NO_ITEMS, 'no_items');
  });

  test('CORPSE_STATES should be defined', () => {
    assertDefined(corpseService.CORPSE_STATES);
    assertEqual(corpseService.CORPSE_STATES.FRESH, 'fresh');
    assertEqual(corpseService.CORPSE_STATES.LOOTED, 'looted');
    assertEqual(corpseService.CORPSE_STATES.EXPIRED, 'expired');
  });

  test('CORPSE_EVENTS should be defined', () => {
    assertDefined(corpseService.CORPSE_EVENTS);
    assertEqual(corpseService.CORPSE_EVENTS.CORPSE_CREATED, 'corpse_created');
    assertEqual(corpseService.CORPSE_EVENTS.CORPSE_LOOTED, 'corpse_looted');
    assertEqual(corpseService.CORPSE_EVENTS.CORPSE_EXPIRED, 'corpse_expired');
    assertEqual(corpseService.CORPSE_EVENTS.CORPSE_CLEANED_UP, 'corpse_cleaned_up');
  });

  test('DEFAULT_CORPSE_CONFIG should be defined with correct defaults', () => {
    assertDefined(corpseService.DEFAULT_CORPSE_CONFIG);
    assertEqual(corpseService.DEFAULT_CORPSE_CONFIG.decayTimeMinutes, 30);
    assertEqual(corpseService.DEFAULT_CORPSE_CONFIG.maxCorpsesPerLocation, 20);
    assertEqual(corpseService.DEFAULT_CORPSE_CONFIG.maxCorpsesPerCharacter, 5);
    assertEqual(corpseService.DEFAULT_CORPSE_CONFIG.lootingEnabled, false);
    assertEqual(corpseService.DEFAULT_CORPSE_CONFIG.corpseCreationEnabled, true);
  });

  // ============================================
  // Configuration Tests
  // ============================================

  console.log('\n--- Configuration Tests ---\n');

  test('getConfig should return current configuration', () => {
    corpseService.resetConfig();
    const config = corpseService.getConfig();
    assertDefined(config);
    assertEqual(config.decayTimeMinutes, 30);
    assertEqual(config.lootingEnabled, false);
    assertEqual(config.corpseCreationEnabled, true);
  });

  test('updateConfig should merge new values', () => {
    corpseService.resetConfig();
    const updated = corpseService.updateConfig({ decayTimeMinutes: 60 });
    assertEqual(updated.decayTimeMinutes, 60);
    assertEqual(updated.lootingEnabled, false);
  });

  test('resetConfig should restore defaults', () => {
    corpseService.updateConfig({ decayTimeMinutes: 999, lootingEnabled: true });
    const config = corpseService.resetConfig();
    assertEqual(config.decayTimeMinutes, 30);
    assertEqual(config.lootingEnabled, false);
  });

  test('toggleLooting should enable/disable looting', () => {
    corpseService.resetConfig();
    assertEqual(corpseService.isLootingEnabled(), false);
    corpseService.toggleLooting(true);
    assertEqual(corpseService.isLootingEnabled(), true);
    corpseService.toggleLooting(false);
    assertEqual(corpseService.isLootingEnabled(), false);
  });

  test('toggleCorpseCreation should enable/disable corpse creation', () => {
    corpseService.resetConfig();
    assertEqual(corpseService.isCorpseCreationEnabled(), true);
    corpseService.toggleCorpseCreation(false);
    assertEqual(corpseService.isCorpseCreationEnabled(), false);
    corpseService.toggleCorpseCreation(true);
    assertEqual(corpseService.isCorpseCreationEnabled(), true);
  });

  // ============================================
  // createCorpse Validation Tests
  // ============================================

  console.log('\n--- createCorpse Validation Tests ---\n');

  await testAsync('createCorpse should reject invalid character ID (null)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(null);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('createCorpse should reject invalid character ID (zero)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(0);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('createCorpse should reject invalid character ID (string)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse('abc');
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('createCorpse should reject invalid character ID (negative)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(-1);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('createCorpse should fail when corpse creation is disabled', async () => {
    corpseService.reset();
    mockDb.reset();
    corpseService.toggleCorpseCreation(false);
    const result = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 5, y: 5 },
      characterName: 'TestHero'
    });
    assertFalse(result.success);
    assertContains(result.message, 'disabled');
  });

  await testAsync('createCorpse should fail without death location', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(1, { characterName: 'TestHero' });
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_location');
  });

  await testAsync('createCorpse should fail with empty death location', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(1, {
      characterName: 'TestHero',
      deathLocation: {}
    });
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_location');
  });

  // ============================================
  // createCorpse Success Tests
  // ============================================

  console.log('\n--- createCorpse Success Tests ---\n');

  await testAsync('createCorpse should succeed with valid data and characterName', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 10, mapId: 1, x: 5, y: 3 },
      characterName: 'BraveKnight',
      cause: 'combat',
      killerName: 'Dark Goblin',
      killerId: 42,
      items: [
        { id: 1, name: 'Iron Sword', quantity: 1 },
        { id: 2, name: 'Health Potion', quantity: 3 }
      ]
    });

    assertTrue(result.success);
    assertEqual(result.resultCode, 'success');
    assertDefined(result.corpseId);
    assertDefined(result.corpse);
    assertEqual(result.corpse.characterId, 1);
    assertEqual(result.corpse.characterName, 'BraveKnight');
    assertEqual(result.corpse.locationId, 10);
    assertEqual(result.corpse.mapId, 1);
    assertEqual(result.corpse.x, 5);
    assertEqual(result.corpse.y, 3);
    assertEqual(result.corpse.cause, 'combat');
    assertEqual(result.corpse.killerName, 'Dark Goblin');
    assertEqual(result.corpse.itemCount, 2);
    assertEqual(result.corpse.state, 'fresh');
    assertDefined(result.corpse.expiresAt);
    assertContains(result.message, 'BraveKnight');
  });

  await testAsync('createCorpse should look up character name from DB when not provided', async () => {
    corpseService.reset();
    mockDb.reset();
    mockDb.setQueryResults([{ name: 'DBHero' }]);
    const result = await corpseService.createCorpse(5, {
      deathLocation: { locationId: 20, mapId: 2, x: 10, y: 10 },
      cause: 'fall'
    });

    assertTrue(result.success);
    assertEqual(result.corpse.characterName, 'DBHero');
  });

  await testAsync('createCorpse should fail when character not found in DB', async () => {
    corpseService.reset();
    mockDb.reset();
    mockDb.setQueryResults([]);
    const result = await corpseService.createCorpse(999, {
      deathLocation: { locationId: 20, mapId: 2, x: 10, y: 10 }
    });

    assertFalse(result.success);
    assertEqual(result.errorCode, 'character_not_found');
  });

  await testAsync('createCorpse should use default values for optional fields', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 5, mapId: 1, x: 0, y: 0 },
      characterName: 'SimpleCorpse'
    });

    assertTrue(result.success);
    assertEqual(result.corpse.cause, 'unknown');
    assertEqual(result.corpse.killerName, null);
    assertEqual(result.corpse.itemCount, 0);
  });

  await testAsync('createCorpse should emit CORPSE_CREATED event', async () => {
    corpseService.reset();
    mockDb.reset();

    let eventReceived = null;
    corpseService.onCorpseEvent(corpseService.CORPSE_EVENTS.CORPSE_CREATED, (data) => {
      eventReceived = data;
    });

    await corpseService.createCorpse(7, {
      deathLocation: { locationId: 3, mapId: 1, x: 1, y: 1 },
      characterName: 'EventHero',
      items: [{ id: 1, name: 'Shield', quantity: 1 }]
    });

    assertDefined(eventReceived);
    assertEqual(eventReceived.characterId, 7);
    assertEqual(eventReceived.characterName, 'EventHero');
    assertEqual(eventReceived.locationId, 3);
    assertEqual(eventReceived.itemCount, 1);
  });

  await testAsync('createCorpse should respect custom decay time', async () => {
    corpseService.reset();
    mockDb.reset();
    const beforeCreate = Date.now();
    const result = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 0, y: 0 },
      characterName: 'DecayTest',
      decayTimeMinutes: 60
    });

    assertTrue(result.success);
    const expiresAt = new Date(result.corpse.expiresAt).getTime();
    const expectedMin = beforeCreate + 60 * 60 * 1000 - 5000;
    const expectedMax = beforeCreate + 60 * 60 * 1000 + 5000;
    assertTrue(expiresAt >= expectedMin, `Expires at ${expiresAt} should be >= ${expectedMin}`);
    assertTrue(expiresAt <= expectedMax, `Expires at ${expiresAt} should be <= ${expectedMax}`);
  });

  await testAsync('createCorpse should use default mapId when not provided', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1 },
      characterName: 'DefaultMap'
    });

    assertTrue(result.success);
    assertEqual(result.corpse.mapId, 1);
    assertEqual(result.corpse.x, 0);
    assertEqual(result.corpse.y, 0);
  });

  // ============================================
  // getCorpse Tests
  // ============================================

  console.log('\n--- getCorpse Tests ---\n');

  await testAsync('getCorpse should reject invalid corpse ID (null)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCorpse(null);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_corpse_id');
  });

  await testAsync('getCorpse should reject invalid corpse ID (zero)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCorpse(0);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_corpse_id');
  });

  await testAsync('getCorpse should reject invalid corpse ID (negative)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCorpse(-5);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_corpse_id');
  });

  await testAsync('getCorpse should return cached corpse when available', async () => {
    corpseService.reset();
    mockDb.reset();

    // Create a corpse first to populate cache
    const createResult = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 5, y: 5 },
      characterName: 'CachedHero'
    });
    assertTrue(createResult.success);

    // Clear mock results so DB would return nothing
    mockDb.setQueryResults([]);

    // Now get it (should use cache)
    const getResult = await corpseService.getCorpse(createResult.corpseId);
    assertTrue(getResult.success);
    assertEqual(getResult.corpse.characterName, 'CachedHero');
  });

  await testAsync('getCorpse should return from DB when not cached', async () => {
    corpseService.reset();
    mockDb.reset();
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    mockDb.setQueryResults([{
      id: 100,
      character_id: 5,
      character_name: 'DBCorpse',
      location_id: 10,
      map_id: 1,
      x_coord: 3,
      y_coord: 7,
      death_cause: 'combat',
      killer_name: 'Orc',
      killer_id: 50,
      items_json: '[{"id":1,"name":"Sword"}]',
      is_looted: 0,
      looted_by_character_id: null,
      looted_at: null,
      expires_at: futureDate,
      created_at: new Date()
    }]);

    const result = await corpseService.getCorpse(100);
    assertTrue(result.success);
    assertEqual(result.corpse.id, 100);
    assertEqual(result.corpse.characterName, 'DBCorpse');
    assertEqual(result.corpse.cause, 'combat');
    assertEqual(result.corpse.items.length, 1);
    assertEqual(result.corpse.state, 'fresh');
  });

  await testAsync('getCorpse should return not found when corpse does not exist', async () => {
    corpseService.reset();
    mockDb.reset();
    mockDb.setQueryResults([]);
    const result = await corpseService.getCorpse(999);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'corpse_not_found');
  });

  // ============================================
  // getCorpsesAtLocation Tests
  // ============================================

  console.log('\n--- getCorpsesAtLocation Tests ---\n');

  await testAsync('getCorpsesAtLocation should reject invalid location ID', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCorpsesAtLocation(null);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_location');
  });

  await testAsync('getCorpsesAtLocation should reject zero location ID', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCorpsesAtLocation(0);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_location');
  });

  await testAsync('getCorpsesAtLocation should return corpses at location', async () => {
    corpseService.reset();
    mockDb.reset();
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    mockDb.setQueryResults([
      {
        id: 1, character_id: 1, character_name: 'Hero1', location_id: 5,
        map_id: 1, x_coord: 0, y_coord: 0, death_cause: 'combat',
        killer_name: 'Goblin', killer_id: 10, items_json: '[]', is_looted: 0,
        looted_by_character_id: null, looted_at: null, expires_at: futureDate,
        created_at: new Date()
      },
      {
        id: 2, character_id: 2, character_name: 'Hero2', location_id: 5,
        map_id: 1, x_coord: 0, y_coord: 0, death_cause: 'fall',
        killer_name: null, killer_id: null, items_json: '[]', is_looted: 0,
        looted_by_character_id: null, looted_at: null, expires_at: futureDate,
        created_at: new Date()
      }
    ]);

    const result = await corpseService.getCorpsesAtLocation(5);
    assertTrue(result.success);
    assertEqual(result.count, 2);
    assertEqual(result.locationId, 5);
    assertEqual(result.corpses[0].characterName, 'Hero1');
    assertEqual(result.corpses[1].characterName, 'Hero2');
  });

  await testAsync('getCorpsesAtLocation should return empty array when no corpses', async () => {
    corpseService.reset();
    mockDb.reset();
    mockDb.setQueryResults([]);
    const result = await corpseService.getCorpsesAtLocation(99);
    assertTrue(result.success);
    assertEqual(result.count, 0);
    assertEqual(result.corpses.length, 0);
  });

  // ============================================
  // getCharacterCorpses Tests
  // ============================================

  console.log('\n--- getCharacterCorpses Tests ---\n');

  await testAsync('getCharacterCorpses should reject invalid character ID', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.getCharacterCorpses(null);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('getCharacterCorpses should return character corpses', async () => {
    corpseService.reset();
    mockDb.reset();
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    mockDb.setQueryResults([
      {
        id: 10, character_id: 3, character_name: 'DyingHero', location_id: 1,
        map_id: 1, x_coord: 0, y_coord: 0, death_cause: 'combat',
        killer_name: 'Dragon', killer_id: 100, items_json: '[{"id":1,"name":"Amulet"}]',
        is_looted: 0, looted_by_character_id: null, looted_at: null,
        expires_at: futureDate, created_at: new Date()
      }
    ]);

    const result = await corpseService.getCharacterCorpses(3);
    assertTrue(result.success);
    assertEqual(result.count, 1);
    assertEqual(result.characterId, 3);
    assertEqual(result.corpses[0].characterName, 'DyingHero');
    assertEqual(result.corpses[0].items.length, 1);
  });

  // ============================================
  // lootCorpse Tests
  // ============================================

  console.log('\n--- lootCorpse Tests ---\n');

  await testAsync('lootCorpse should reject invalid corpse ID', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.lootCorpse(null, 1);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_corpse_id');
  });

  await testAsync('lootCorpse should reject invalid looter ID', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.lootCorpse(1, null);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'invalid_character_id');
  });

  await testAsync('lootCorpse should fail when looting is disabled (default)', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.lootCorpse(1, 2);
    assertFalse(result.success);
    assertEqual(result.errorCode, 'no_items');
    assertContains(result.message, 'future feature');
  });

  await testAsync('lootCorpse should succeed when looting is enabled', async () => {
    corpseService.reset();
    mockDb.reset();
    corpseService.toggleLooting(true);

    // Create a corpse first
    const createResult = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 0, y: 0 },
      characterName: 'LootTarget',
      items: [{ id: 5, name: 'Gold Ring', quantity: 1 }]
    });
    assertTrue(createResult.success);

    const lootResult = await corpseService.lootCorpse(createResult.corpseId, 2);
    assertTrue(lootResult.success);
    assertEqual(lootResult.looterId, 2);
    assertEqual(lootResult.itemCount, 1);
    assertContains(lootResult.message, 'LootTarget');
  });

  await testAsync('lootCorpse should fail on already looted corpse', async () => {
    corpseService.reset();
    mockDb.reset();
    corpseService.toggleLooting(true);

    // Create and loot a corpse
    const createResult = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 0, y: 0 },
      characterName: 'AlreadyLooted',
      items: [{ id: 1, name: 'Sword', quantity: 1 }]
    });
    assertTrue(createResult.success);

    // Loot it once
    const lootResult1 = await corpseService.lootCorpse(createResult.corpseId, 2);
    assertTrue(lootResult1.success);

    // Try to loot again
    const lootResult2 = await corpseService.lootCorpse(createResult.corpseId, 3);
    assertFalse(lootResult2.success);
    assertEqual(lootResult2.errorCode, 'corpse_already_looted');
  });

  await testAsync('lootCorpse should emit CORPSE_LOOTED event', async () => {
    corpseService.reset();
    mockDb.reset();
    corpseService.toggleLooting(true);

    let eventReceived = null;
    corpseService.onCorpseEvent(corpseService.CORPSE_EVENTS.CORPSE_LOOTED, (data) => {
      eventReceived = data;
    });

    const createResult = await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 0, y: 0 },
      characterName: 'LootEvent',
      items: [{ id: 1, name: 'Gem', quantity: 2 }]
    });

    await corpseService.lootCorpse(createResult.corpseId, 5);

    assertDefined(eventReceived);
    assertEqual(eventReceived.looterId, 5);
    assertEqual(eventReceived.characterName, 'LootEvent');
  });

  // ============================================
  // cleanupExpiredCorpses Tests
  // ============================================

  console.log('\n--- cleanupExpiredCorpses Tests ---\n');

  await testAsync('cleanupExpiredCorpses should return success', async () => {
    corpseService.reset();
    mockDb.reset();
    const result = await corpseService.cleanupExpiredCorpses();
    assertTrue(result.success);
    assertEqual(result.resultCode, 'success');
    assertDefined(result.deletedCount);
    assertContains(result.message, 'Cleaned up');
  });

  await testAsync('cleanupExpiredCorpses should emit event when corpses are cleaned', async () => {
    corpseService.reset();
    mockDb.reset();
    // Mock DELETE to return 3 affected rows
    const origQuery = mockDb.query;
    mockDb.query = async function(sql, params) {
      if (sql.trim().toUpperCase().startsWith('DELETE')) {
        return { affectedRows: 3 };
      }
      return origQuery.call(mockDb, sql, params);
    };

    let eventReceived = null;
    corpseService.onCorpseEvent(corpseService.CORPSE_EVENTS.CORPSE_CLEANED_UP, (data) => {
      eventReceived = data;
    });

    const result = await corpseService.cleanupExpiredCorpses();
    assertTrue(result.success);
    assertEqual(result.deletedCount, 3);
    assertDefined(eventReceived);
    assertEqual(eventReceived.deletedCount, 3);

    // Restore original query
    mockDb.query = origQuery;
  });

  // ============================================
  // getCorpseState Tests
  // ============================================

  console.log('\n--- getCorpseState Tests ---\n');

  test('getCorpseState should return FRESH for active corpse', () => {
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    const state = corpseService.getCorpseState({
      isLooted: false,
      expiresAt: futureDate
    });
    assertEqual(state, 'fresh');
  });

  test('getCorpseState should return LOOTED for looted corpse', () => {
    const state = corpseService.getCorpseState({
      isLooted: true,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000)
    });
    assertEqual(state, 'looted');
  });

  test('getCorpseState should return EXPIRED for expired corpse', () => {
    const state = corpseService.getCorpseState({
      isLooted: false,
      expiresAt: new Date(Date.now() - 60 * 1000)
    });
    assertEqual(state, 'expired');
  });

  test('getCorpseState should return LOOTED over EXPIRED when both', () => {
    const state = corpseService.getCorpseState({
      isLooted: true,
      expiresAt: new Date(Date.now() - 60 * 1000)
    });
    assertEqual(state, 'looted');
  });

  // ============================================
  // Formatting Tests
  // ============================================

  console.log('\n--- Formatting Tests ---\n');

  test('formatCorpse should display basic corpse', () => {
    const text = corpseService.formatCorpse({
      characterName: 'FallenKnight',
      isLooted: false,
      items: [],
      cause: 'unknown',
      killerName: null
    });
    assertContains(text, 'FallenKnight');
    assertContains(text, 'corpse of');
  });

  test('formatCorpse should display item count', () => {
    const text = corpseService.formatCorpse({
      characterName: 'RichHero',
      isLooted: false,
      items: [{ id: 1 }, { id: 2 }, { id: 3 }],
      cause: 'combat',
      killerName: null
    });
    assertContains(text, '3 items');
  });

  test('formatCorpse should display killer when combat death', () => {
    const text = corpseService.formatCorpse({
      characterName: 'UnluckyHero',
      isLooted: false,
      items: [],
      cause: 'combat',
      killerName: 'Shadow Dragon'
    });
    assertContains(text, 'Shadow Dragon');
    assertContains(text, 'Slain by');
  });

  test('formatCorpse should show looted state', () => {
    const text = corpseService.formatCorpse({
      characterName: 'EmptyCorpse',
      isLooted: true,
      items: [],
      cause: 'combat',
      killerName: null
    });
    assertContains(text, 'looted');
    assertContains(text, 'EmptyCorpse');
  });

  test('formatCorpse should handle single item correctly', () => {
    const text = corpseService.formatCorpse({
      characterName: 'OneItem',
      isLooted: false,
      items: [{ id: 1 }],
      cause: 'unknown',
      killerName: null
    });
    assertContains(text, '1 item');
    assertFalse(text.includes('1 items'), 'Should not pluralize for single item');
  });

  test('formatCorpseCompact should return compact display', () => {
    const text = corpseService.formatCorpseCompact({
      characterName: 'CompactHero',
      isLooted: false
    });
    assertContains(text, 'Corpse of CompactHero');
  });

  test('formatCorpseCompact should show looted indicator', () => {
    const text = corpseService.formatCorpseCompact({
      characterName: 'LootedHero',
      isLooted: true
    });
    assertContains(text, 'Corpse of LootedHero');
    assertContains(text, '(looted)');
  });

  // ============================================
  // Event System Tests
  // ============================================

  console.log('\n--- Event System Tests ---\n');

  test('onCorpseEvent should register listener', () => {
    corpseService.reset();
    const callback = () => {};
    corpseService.onCorpseEvent('test_event', callback);
    const stats = corpseService.getCorpseStats();
    assertGreater(stats.eventListeners, 0);
  });

  test('offCorpseEvent should remove listener', () => {
    corpseService.reset();
    const callback = () => {};
    corpseService.onCorpseEvent('test_event', callback);
    corpseService.offCorpseEvent('test_event', callback);
    const stats = corpseService.getCorpseStats();
    assertEqual(stats.eventListeners, 0);
  });

  test('offCorpseEvent should handle non-existent event gracefully', () => {
    corpseService.reset();
    const callback = () => {};
    corpseService.offCorpseEvent('nonexistent_event', callback);
  });

  // ============================================
  // Stats & Reset Tests
  // ============================================

  console.log('\n--- Stats & Reset Tests ---\n');

  test('getCorpseStats should return service statistics', () => {
    corpseService.reset();
    const stats = corpseService.getCorpseStats();
    assertDefined(stats);
    assertEqual(stats.cachedCorpses, 0);
    assertEqual(stats.eventListeners, 0);
    assertDefined(stats.config);
    assertEqual(stats.config.decayTimeMinutes, 30);
  });

  await testAsync('getCorpseStats should reflect cached corpses', async () => {
    corpseService.reset();
    mockDb.reset();
    await corpseService.createCorpse(1, {
      deathLocation: { locationId: 1, mapId: 1, x: 0, y: 0 },
      characterName: 'CachedTest'
    });
    const stats = corpseService.getCorpseStats();
    assertEqual(stats.cachedCorpses, 1);
  });

  test('reset should clear all state', () => {
    corpseService.onCorpseEvent('test', () => {});
    corpseService.updateConfig({ decayTimeMinutes: 999 });
    corpseService.reset();
    const stats = corpseService.getCorpseStats();
    assertEqual(stats.cachedCorpses, 0);
    assertEqual(stats.eventListeners, 0);
    assertEqual(stats.config.decayTimeMinutes, 30);
  });

  // ============================================
  // Migration Schema Tests
  // ============================================

  console.log('\n--- Migration Schema Tests ---\n');

  const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '028_create_corpses_table.sql');

  test('Migration file 028_create_corpses_table.sql should exist', () => {
    assertTrue(fs.existsSync(migrationPath), 'Migration file should exist');
  });

  test('Migration should create corpses table', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'CREATE TABLE');
    assertContains(sql, 'corpses');
  });

  test('Migration should include character_id column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'character_id');
  });

  test('Migration should include character_name column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'character_name');
  });

  test('Migration should include location_id column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'location_id');
  });

  test('Migration should include map_id column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'map_id');
  });

  test('Migration should include coordinates', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'x_coord');
    assertContains(sql, 'y_coord');
  });

  test('Migration should include death_cause column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'death_cause');
  });

  test('Migration should include killer columns', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'killer_name');
    assertContains(sql, 'killer_id');
  });

  test('Migration should include items_json column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'items_json');
  });

  test('Migration should include is_looted column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'is_looted');
  });

  test('Migration should include looted_by_character_id column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'looted_by_character_id');
  });

  test('Migration should include expires_at column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'expires_at');
  });

  test('Migration should include created_at column', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'created_at');
  });

  test('Migration should have foreign key for character_id', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'FOREIGN KEY (character_id)');
    assertContains(sql, 'REFERENCES characters(id)');
  });

  test('Migration should have foreign key for location_id', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'FOREIGN KEY (location_id)');
    assertContains(sql, 'REFERENCES locations(id)');
  });

  test('Migration should include indexes', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'INDEX idx_character_id');
    assertContains(sql, 'INDEX idx_location_id');
    assertContains(sql, 'INDEX idx_expires_at');
  });

  test('Migration should use InnoDB engine', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'ENGINE=InnoDB');
  });

  test('Migration should use utf8mb4 charset', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assertContains(sql, 'utf8mb4');
  });

  // ============================================
  // Results Summary
  // ============================================

  // Restore original require
  Module.prototype.require = originalRequire;

  console.log('\n========================================');
  console.log(`Results: ${passed}/${passed + failed} tests passed`);
  console.log('========================================\n');

  if (failures.length > 0) {
    console.log('Failed tests:');
    failures.forEach(f => {
      console.log(`  ✗ ${f.name}`);
      console.log(`    ${f.error}`);
    });
    console.log('');
    process.exit(1);
  }

  process.exit(0);
})();
