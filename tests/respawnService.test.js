/**
 * Tests for Respawn Service
 * Tests the respawn endpoint and player notification functionality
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

// Mock death handler service
let mockIsCharacterDead = false;
let mockDeathData = null;
let mockClearDeathStateResult = { success: true, wasInDeadState: true };

const mockDeathHandlerService = {
  isCharacterDead: (characterId) => mockIsCharacterDead,
  getDeathData: (characterId) => mockDeathData,
  clearDeathState: (characterId) => mockClearDeathStateResult
};

// Mock respawn location service
let mockFindRespawnLocationResult = null;

const mockRespawnLocationService = {
  findRespawnLocation: async (characterId) => mockFindRespawnLocationResult,
  formatRespawnLocationCompact: (result) =>
    result.success ? `You will respawn at ${result.location.title}.` : 'No respawn location available.'
};

// Mock player position service
const mockPlayerPositionService = {
  getCharacterPosition: async (characterId) => null,
  updatePosition: async (characterId, mapId, x, y) => ({ success: true })
};

// Mock movement broadcast service
let mockGetClientIdResult = null;
let mockGetWssResult = null;
let mockBroadcastToLocationCalled = false;
let mockUpdateCharacterLocationCalled = false;

const mockMovementBroadcastService = {
  getClientIdForCharacter: (characterId) => mockGetClientIdResult,
  getWebSocketServer: () => mockGetWssResult,
  broadcastToLocation: (locationId, message, excludeClientId) => {
    mockBroadcastToLocationCalled = true;
  },
  updateCharacterLocation: (characterId, locationId) => {
    mockUpdateCharacterLocationCalled = true;
  }
};

// Replace requires with mocks before loading service
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
  if (id === '../database') {
    return mockDb;
  }
  if (id === './deathHandlerService') {
    return mockDeathHandlerService;
  }
  if (id === './respawnLocationService') {
    return mockRespawnLocationService;
  }
  if (id === './playerPositionService') {
    return mockPlayerPositionService;
  }
  if (id === './movementBroadcastService') {
    return mockMovementBroadcastService;
  }
  return originalRequire.apply(this, arguments);
};

// Now require the service
const respawnService = require('../server/services/respawnService');

// Restore original require after loading
Module.prototype.require = originalRequire;

// Reset all mocks before each test
function resetMocks() {
  mockDbQueryOneResult = null;
  mockDbQueryResult = [];
  mockDbError = null;
  mockIsCharacterDead = false;
  mockDeathData = null;
  mockClearDeathStateResult = { success: true, wasInDeadState: true };
  mockFindRespawnLocationResult = null;
  mockGetClientIdResult = null;
  mockGetWssResult = null;
  mockBroadcastToLocationCalled = false;
  mockUpdateCharacterLocationCalled = false;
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

// ============================================
// Test Suite
// ============================================

console.log('\n📋 Respawn Service Tests\n');

// Constants Tests
console.log('Constants:');

test('should export RESPAWN_RESULT_CODES', () => {
  assert(respawnService.RESPAWN_RESULT_CODES, 'RESPAWN_RESULT_CODES should be defined');
  assert.strictEqual(respawnService.RESPAWN_RESULT_CODES.SUCCESS, 'success');
  assert.strictEqual(respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
  assert.strictEqual(respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD, 'character_not_dead');
  assert.strictEqual(respawnService.RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION, 'no_respawn_location');
  assert.strictEqual(respawnService.RESPAWN_RESULT_CODES.NOT_AUTHORIZED, 'not_authorized');
});

test('should export RESPAWN_EVENTS', () => {
  assert(respawnService.RESPAWN_EVENTS, 'RESPAWN_EVENTS should be defined');
  assert.strictEqual(respawnService.RESPAWN_EVENTS.PLAYER_RESPAWNED, 'player_respawned');
  assert.strictEqual(respawnService.RESPAWN_EVENTS.PLAYER_APPEARED, 'player_appeared');
});

test('should export RESPAWN_MESSAGE_TYPES', () => {
  assert(respawnService.RESPAWN_MESSAGE_TYPES, 'RESPAWN_MESSAGE_TYPES should be defined');
  assert.strictEqual(respawnService.RESPAWN_MESSAGE_TYPES.RESPAWN_COMPLETE, 'respawn_complete');
  assert.strictEqual(respawnService.RESPAWN_MESSAGE_TYPES.PLAYER_RESPAWNED_NEARBY, 'player_respawned_nearby');
});

test('should export DEFAULT_RESPAWN_HEALTH_PERCENT', () => {
  assert.strictEqual(respawnService.DEFAULT_RESPAWN_HEALTH_PERCENT, 50);
});

test('should export DEFAULT_RESPAWN_MANA_PERCENT', () => {
  assert.strictEqual(respawnService.DEFAULT_RESPAWN_MANA_PERCENT, 25);
});

// Calculate Respawn Stats Tests
console.log('\nCalculate Respawn Stats:');

test('should calculate respawn stats with default percentages', () => {
  const character = { maxHealth: 100, maxMana: 100 };
  const stats = respawnService.calculateRespawnStats(character);

  assert.strictEqual(stats.health, 50);
  assert.strictEqual(stats.mana, 25);
  assert.strictEqual(stats.maxHealth, 100);
  assert.strictEqual(stats.maxMana, 100);
  assert.strictEqual(stats.healthPercent, 50);
  assert.strictEqual(stats.manaPercent, 25);
});

test('should calculate respawn stats with custom percentages', () => {
  const character = { maxHealth: 200, maxMana: 80 };
  const stats = respawnService.calculateRespawnStats(character, { healthPercent: 75, manaPercent: 50 });

  assert.strictEqual(stats.health, 150);
  assert.strictEqual(stats.mana, 40);
  assert.strictEqual(stats.healthPercent, 75);
  assert.strictEqual(stats.manaPercent, 50);
});

test('should ensure minimum 1 health on respawn', () => {
  const character = { maxHealth: 1, maxMana: 100 };
  const stats = respawnService.calculateRespawnStats(character, { healthPercent: 1 });

  assert(stats.health >= 1, 'Health should be at least 1');
});

test('should handle zero mana correctly', () => {
  const character = { maxHealth: 100, maxMana: 0 };
  const stats = respawnService.calculateRespawnStats(character);

  assert.strictEqual(stats.mana, 0);
});

// respawnCharacter Tests
console.log('\nRespawn Character:');

testAsync('should reject invalid character ID (null)', async () => {
  const result = await respawnService.respawnCharacter(null, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('should reject invalid character ID (string)', async () => {
  const result = await respawnService.respawnCharacter('abc', 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('should reject invalid character ID (negative)', async () => {
  const result = await respawnService.respawnCharacter(-1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('should reject invalid character ID (zero)', async () => {
  const result = await respawnService.respawnCharacter(0, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('should return error if character not found', async () => {
  mockDbQueryOneResult = null;

  const result = await respawnService.respawnCharacter(1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND);
});

testAsync('should return error if character not owned by user', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 2, // Different user
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: JSON.stringify({ health: 10, mana: 5 })
  };

  const result = await respawnService.respawnCharacter(1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.NOT_AUTHORIZED);
});

testAsync('should return error if character not dead', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 100,
    mana: 50,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: JSON.stringify({ health: 10, mana: 5 })
  };
  mockIsCharacterDead = false;

  const result = await respawnService.respawnCharacter(1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD);
});

testAsync('should return error if no respawn location found', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: JSON.stringify({ health: 10, mana: 5 })
  };
  mockIsCharacterDead = true;
  mockFindRespawnLocationResult = { success: false, error: 'No location found' };

  const result = await respawnService.respawnCharacter(1, 1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.NO_RESPAWN_LOCATION);
});

testAsync('should successfully respawn a dead character', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 10,
    y_coord: 10,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: JSON.stringify({ health: 10, mana: 5 })
  };
  mockIsCharacterDead = true;
  mockDeathData = {
    cause: 'combat',
    killerName: 'Goblin',
    deathTime: Date.now() - 30000
  };
  mockFindRespawnLocationResult = {
    success: true,
    location: {
      id: 1,
      mapId: 1,
      x: 0,
      y: 0,
      title: 'Town Square',
      isSafeZone: true
    },
    respawnType: 'nearest_safe_zone'
  };

  const result = await respawnService.respawnCharacter(1, 1, { skipNotification: true });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.characterId, 1);
  assert.strictEqual(result.characterName, 'TestChar');
  assert.strictEqual(result.level, 5);
  assert.strictEqual(result.location.title, 'Town Square');
  assert.strictEqual(result.respawnType, 'nearest_safe_zone');
  assert.strictEqual(result.health, 55); // (100+10) * 50%
  assert.strictEqual(result.mana, 13); // (50+5) * 25% = 13.75, floored to 13
  assert.strictEqual(result.maxHealth, 110);
  assert.strictEqual(result.maxMana, 55);
});

testAsync('should allow respawn without userId for admin use', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 5,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 10,
    y_coord: 10,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: null
  };
  mockIsCharacterDead = true;
  mockFindRespawnLocationResult = {
    success: true,
    location: {
      id: 1,
      mapId: 1,
      x: 0,
      y: 0,
      title: 'Town Square',
      isSafeZone: true
    },
    respawnType: 'nearest_safe_zone'
  };

  // Pass null userId to skip authorization check
  const result = await respawnService.respawnCharacter(1, null, { skipNotification: true });

  assert.strictEqual(result.success, true);
});

testAsync('should include death data in result', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 10,
    y_coord: 10,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: null
  };
  mockIsCharacterDead = true;
  mockDeathData = {
    cause: 'combat',
    killerName: 'Dragon',
    deathTime: Date.now() - 60000
  };
  mockFindRespawnLocationResult = {
    success: true,
    location: {
      id: 1,
      mapId: 1,
      x: 0,
      y: 0,
      title: 'Town Square',
      isSafeZone: true
    },
    respawnType: 'nearest_safe_zone'
  };

  const result = await respawnService.respawnCharacter(1, 1, { skipNotification: true });

  assert.strictEqual(result.success, true);
  assert(result.deathData, 'Should include death data');
  assert.strictEqual(result.deathData.cause, 'combat');
  assert.strictEqual(result.deathData.killerName, 'Dragon');
  assert(result.deathData.timeDeadMs >= 60000, 'Should calculate time dead');
});

// getRespawnPreview Tests
console.log('\nGet Respawn Preview:');

testAsync('should reject invalid character ID', async () => {
  const result = await respawnService.getRespawnPreview('invalid');

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('should return error if character not found', async () => {
  mockDbQueryOneResult = null;

  const result = await respawnService.getRespawnPreview(1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_FOUND);
});

testAsync('should return error if character not dead', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 100,
    mana: 50,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: null
  };
  mockIsCharacterDead = false;

  const result = await respawnService.getRespawnPreview(1);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.errorCode, respawnService.RESPAWN_RESULT_CODES.CHARACTER_NOT_DEAD);
});

testAsync('should return preview for dead character', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 10,
    y_coord: 10,
    starting_stats_json: JSON.stringify({ health: 100, mana: 50 }),
    stat_bonuses_json: null
  };
  mockIsCharacterDead = true;
  mockDeathData = {
    cause: 'combat',
    killerName: 'Skeleton',
    deathTime: Date.now() - 45000
  };
  mockFindRespawnLocationResult = {
    success: true,
    location: {
      id: 1,
      mapId: 1,
      x: 0,
      y: 0,
      title: 'Town Square',
      isSafeZone: true
    },
    respawnType: 'nearest_safe_zone'
  };

  const result = await respawnService.getRespawnPreview(1);

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.preview, true);
  assert.strictEqual(result.characterId, 1);
  assert.strictEqual(result.location.title, 'Town Square');
  assert.strictEqual(result.respawnType, 'nearest_safe_zone');
  assert.strictEqual(result.health, 50);
  assert.strictEqual(result.mana, 12); // 50 * 25% = 12.5, floored
  assert(result.deathData, 'Should include death data');
});

// Notification Functions Tests
console.log('\nNotification Functions:');

test('should create respawn notification', () => {
  const respawnResult = {
    characterId: 1,
    characterName: 'TestChar',
    location: { id: 1, mapId: 1, x: 0, y: 0, title: 'Town Square' },
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100
  };

  const notification = respawnService.createRespawnNotification(respawnResult);

  assert.strictEqual(notification.type, respawnService.RESPAWN_MESSAGE_TYPES.RESPAWN_COMPLETE);
  assert.strictEqual(notification.characterId, 1);
  assert.strictEqual(notification.characterName, 'TestChar');
  assert.strictEqual(notification.health, 50);
  assert.strictEqual(notification.maxHealth, 100);
  assert(notification.displayText.includes('YOU HAVE RESPAWNED'));
  assert(notification.displayText.includes('Town Square'));
  assert(notification.timestamp, 'Should have timestamp');
});

test('should create nearby respawn notification', () => {
  const respawnResult = {
    characterId: 1,
    characterName: 'TestChar'
  };

  const notification = respawnService.createNearbyRespawnNotification(respawnResult);

  assert.strictEqual(notification.type, respawnService.RESPAWN_MESSAGE_TYPES.PLAYER_RESPAWNED_NEARBY);
  assert.strictEqual(notification.characterId, 1);
  assert.strictEqual(notification.characterName, 'TestChar');
  assert.strictEqual(notification.displayText, 'TestChar has returned from the dead.');
  assert(notification.timestamp, 'Should have timestamp');
});

// Formatting Tests
console.log('\nFormatting Functions:');

test('should format successful respawn result', () => {
  const result = {
    success: true,
    characterName: 'TestChar',
    level: 5,
    location: { title: 'Town Square' },
    respawnType: 'nearest_safe_zone',
    health: 50,
    maxHealth: 100,
    mana: 25,
    maxMana: 100
  };

  const formatted = respawnService.formatRespawnResult(result);

  assert(formatted.includes('RESPAWN COMPLETE'));
  assert(formatted.includes('TestChar'));
  assert(formatted.includes('Town Square'));
  assert(formatted.includes('Health: 50'));
  assert(formatted.includes('Mana: 25'));
});

test('should format failed respawn result', () => {
  const result = {
    success: false,
    error: 'Character not dead'
  };

  const formatted = respawnService.formatRespawnResult(result);

  assert(formatted.includes('Respawn failed'));
  assert(formatted.includes('Character not dead'));
});

test('should handle null result in formatting', () => {
  const formatted = respawnService.formatRespawnResult(null);

  assert(formatted.includes('Respawn failed'));
  assert(formatted.includes('Unknown error'));
});

// Character Stats Calculation Tests
console.log('\nCharacter Stats Calculation:');

testAsync('should calculate max stats from class and race', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Elf',
    class: 'Mage',
    level: 10,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: JSON.stringify({ health: 80, mana: 120 }),
    stat_bonuses_json: JSON.stringify({ health: 0, mana: 20 })
  };

  const character = await respawnService.getCharacterWithStats(1);

  assert.strictEqual(character.maxHealth, 80); // 80 + 0
  assert.strictEqual(character.maxMana, 140); // 120 + 20
});

testAsync('should handle missing stat data gracefully', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: null,
    stat_bonuses_json: null
  };

  const character = await respawnService.getCharacterWithStats(1);

  assert.strictEqual(character.maxHealth, 100); // Default 100
  assert.strictEqual(character.maxMana, 50); // Default 50
});

testAsync('should handle malformed JSON gracefully', async () => {
  mockDbQueryOneResult = {
    id: 1,
    user_id: 1,
    name: 'TestChar',
    race: 'Human',
    class: 'Warrior',
    level: 5,
    health: 0,
    mana: 0,
    current_map: 1,
    x_coord: 0,
    y_coord: 0,
    starting_stats_json: '{invalid json',
    stat_bonuses_json: '{also invalid'
  };

  const character = await respawnService.getCharacterWithStats(1);

  assert.strictEqual(character.maxHealth, 100); // Default fallback
  assert.strictEqual(character.maxMana, 50); // Default fallback
});

testAsync('should return null for non-existent character', async () => {
  mockDbQueryOneResult = null;

  const character = await respawnService.getCharacterWithStats(999);

  assert.strictEqual(character, null);
});

// ============================================
// Test Results
// ============================================

console.log('\n' + '='.repeat(50));
console.log(`Tests passed: ${testsPassed}`);
console.log(`Tests failed: ${testsFailed}`);
console.log('='.repeat(50));

// Exit with appropriate code
process.exit(testsFailed > 0 ? 1 : 0);
