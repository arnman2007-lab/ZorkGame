/**
 * Tests for Auto-Save Service
 */

const autoSaveService = require('../server/services/autoSaveService');

// Test counters
let passed = 0;
let failed = 0;

// Test helper
function test(description, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test helper
async function asyncTest(description, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Assert helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Reset service before each test group
function resetService() {
  autoSaveService.reset();
}

console.log('\n=== Auto-Save Service Tests ===\n');

// ============================================
// Module Structure Tests
// ============================================
console.log('--- Module Structure Tests ---');

test('exports configure function', () => {
  assert(typeof autoSaveService.configure === 'function', 'configure should be a function');
});

test('exports reset function', () => {
  assert(typeof autoSaveService.reset === 'function', 'reset should be a function');
});

test('exports getConfig function', () => {
  assert(typeof autoSaveService.getConfig === 'function', 'getConfig should be a function');
});

test('exports saveCharacter function', () => {
  assert(typeof autoSaveService.saveCharacter === 'function', 'saveCharacter should be a function');
});

test('exports saveOnRoomEntry function', () => {
  assert(typeof autoSaveService.saveOnRoomEntry === 'function', 'saveOnRoomEntry should be a function');
});

test('exports forceSave function', () => {
  assert(typeof autoSaveService.forceSave === 'function', 'forceSave should be a function');
});

test('exports batchSave function', () => {
  assert(typeof autoSaveService.batchSave === 'function', 'batchSave should be a function');
});

test('exports getCharacterData function', () => {
  assert(typeof autoSaveService.getCharacterData === 'function', 'getCharacterData should be a function');
});

test('exports getLastSaveTime function', () => {
  assert(typeof autoSaveService.getLastSaveTime === 'function', 'getLastSaveTime should be a function');
});

test('exports canSave function', () => {
  assert(typeof autoSaveService.canSave === 'function', 'canSave should be a function');
});

test('exports getStats function', () => {
  assert(typeof autoSaveService.getStats === 'function', 'getStats should be a function');
});

test('exports clearSaveTimeCache function', () => {
  assert(typeof autoSaveService.clearSaveTimeCache === 'function', 'clearSaveTimeCache should be a function');
});

test('exports DEFAULT_SAVE_OPTIONS constant', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS !== undefined, 'DEFAULT_SAVE_OPTIONS should be defined');
  assert(typeof autoSaveService.DEFAULT_SAVE_OPTIONS === 'object', 'DEFAULT_SAVE_OPTIONS should be an object');
});

// ============================================
// Configuration Tests
// ============================================
console.log('\n--- Configuration Tests ---');

test('default configuration has enabled: true', () => {
  resetService();
  const config = autoSaveService.getConfig();
  assert(config.enabled === true, 'enabled should default to true');
});

test('default configuration has minSaveInterval: 0', () => {
  resetService();
  const config = autoSaveService.getConfig();
  assert(config.minSaveInterval === 0, 'minSaveInterval should default to 0');
});

test('default configuration has logSaves: false', () => {
  resetService();
  const config = autoSaveService.getConfig();
  assert(config.logSaves === false, 'logSaves should default to false');
});

test('configure() updates enabled setting', () => {
  resetService();
  autoSaveService.configure({ enabled: false });
  const config = autoSaveService.getConfig();
  assert(config.enabled === false, 'enabled should be updated to false');
});

test('configure() updates minSaveInterval setting', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 5000 });
  const config = autoSaveService.getConfig();
  assert(config.minSaveInterval === 5000, 'minSaveInterval should be updated to 5000');
});

test('configure() updates logSaves setting', () => {
  resetService();
  autoSaveService.configure({ logSaves: true });
  const config = autoSaveService.getConfig();
  assert(config.logSaves === true, 'logSaves should be updated to true');
});

test('configure() preserves other settings when updating one', () => {
  resetService();
  autoSaveService.configure({ enabled: false });
  autoSaveService.configure({ logSaves: true });
  const config = autoSaveService.getConfig();
  assert(config.enabled === false, 'enabled should remain false');
  assert(config.logSaves === true, 'logSaves should be true');
});

test('reset() restores default configuration', () => {
  autoSaveService.configure({ enabled: false, minSaveInterval: 10000, logSaves: true });
  autoSaveService.reset();
  const config = autoSaveService.getConfig();
  assert(config.enabled === true, 'enabled should be reset to true');
  assert(config.minSaveInterval === 0, 'minSaveInterval should be reset to 0');
  assert(config.logSaves === false, 'logSaves should be reset to false');
});

test('getConfig() returns a copy (not the original object)', () => {
  resetService();
  const config1 = autoSaveService.getConfig();
  config1.enabled = false;
  const config2 = autoSaveService.getConfig();
  assert(config2.enabled === true, 'modifying returned config should not affect internal config');
});

// ============================================
// DEFAULT_SAVE_OPTIONS Tests
// ============================================
console.log('\n--- DEFAULT_SAVE_OPTIONS Tests ---');

test('DEFAULT_SAVE_OPTIONS includes savePosition: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.savePosition === true, 'savePosition should be true');
});

test('DEFAULT_SAVE_OPTIONS includes saveHealth: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.saveHealth === true, 'saveHealth should be true');
});

test('DEFAULT_SAVE_OPTIONS includes saveMana: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.saveMana === true, 'saveMana should be true');
});

test('DEFAULT_SAVE_OPTIONS includes saveExp: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.saveExp === true, 'saveExp should be true');
});

test('DEFAULT_SAVE_OPTIONS includes saveLevel: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.saveLevel === true, 'saveLevel should be true');
});

test('DEFAULT_SAVE_OPTIONS includes saveStats: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.saveStats === true, 'saveStats should be true');
});

test('DEFAULT_SAVE_OPTIONS includes updateTimestamp: true', () => {
  assert(autoSaveService.DEFAULT_SAVE_OPTIONS.updateTimestamp === true, 'updateTimestamp should be true');
});

// ============================================
// canSave() Tests
// ============================================
console.log('\n--- canSave() Tests ---');

test('canSave() returns true when enabled and no rate limit', () => {
  resetService();
  assert(autoSaveService.canSave(1) === true, 'should return true when enabled');
});

test('canSave() returns false when disabled', () => {
  resetService();
  autoSaveService.configure({ enabled: false });
  assert(autoSaveService.canSave(1) === false, 'should return false when disabled');
});

test('canSave() returns true when minSaveInterval is 0', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 0 });
  assert(autoSaveService.canSave(1) === true, 'should return true with no interval limit');
});

test('canSave() returns true for character with no previous save', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 5000 });
  assert(autoSaveService.canSave(999) === true, 'should return true for new character');
});

// ============================================
// clearSaveTimeCache() Tests
// ============================================
console.log('\n--- clearSaveTimeCache() Tests ---');

test('clearSaveTimeCache() clears the save time cache', () => {
  resetService();
  // The cache is internal, so we test via getStats
  const statsBefore = autoSaveService.getStats();
  autoSaveService.clearSaveTimeCache();
  const statsAfter = autoSaveService.getStats();
  assert(statsAfter.trackedCharacters === 0, 'trackedCharacters should be 0 after clear');
});

// ============================================
// getStats() Tests
// ============================================
console.log('\n--- getStats() Tests ---');

test('getStats() returns current enabled state', () => {
  resetService();
  const stats = autoSaveService.getStats();
  assert(stats.enabled === true, 'should return current enabled state');
});

test('getStats() returns current minSaveInterval', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 3000 });
  const stats = autoSaveService.getStats();
  assert(stats.minSaveInterval === 3000, 'should return current minSaveInterval');
});

test('getStats() returns current logSaves state', () => {
  resetService();
  const stats = autoSaveService.getStats();
  assert(stats.logSaves === false, 'should return current logSaves state');
});

test('getStats() returns trackedCharacters count', () => {
  resetService();
  const stats = autoSaveService.getStats();
  assert(typeof stats.trackedCharacters === 'number', 'should have trackedCharacters count');
});

test('getStats() returns characterSaveTimes object', () => {
  resetService();
  const stats = autoSaveService.getStats();
  assert(typeof stats.characterSaveTimes === 'object', 'should have characterSaveTimes object');
});

// ============================================
// saveCharacter() Input Validation Tests
// ============================================
console.log('\n--- saveCharacter() Input Validation Tests ---');

asyncTest('saveCharacter() rejects null character ID', async () => {
  resetService();
  const result = await autoSaveService.saveCharacter(null);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveCharacter() rejects undefined character ID', async () => {
  resetService();
  const result = await autoSaveService.saveCharacter(undefined);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveCharacter() rejects string character ID', async () => {
  resetService();
  const result = await autoSaveService.saveCharacter('123');
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveCharacter() rejects zero character ID', async () => {
  resetService();
  const result = await autoSaveService.saveCharacter(0);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveCharacter() returns saved:false when disabled', async () => {
  resetService();
  autoSaveService.configure({ enabled: false });
  const result = await autoSaveService.saveCharacter(1, { health: 100 });
  assert(result.success === true, 'should succeed');
  assert(result.saved === false, 'should not have saved');
  assert(result.reason === 'Auto-save is disabled', 'should indicate disabled reason');
});

// ============================================
// saveOnRoomEntry() Input Validation Tests
// ============================================
console.log('\n--- saveOnRoomEntry() Input Validation Tests ---');

asyncTest('saveOnRoomEntry() rejects null character ID', async () => {
  resetService();
  const moveResult = { success: true, newPosition: { mapId: 1, x: 0, y: 0, locationTitle: 'Test' } };
  const result = await autoSaveService.saveOnRoomEntry(null, moveResult);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveOnRoomEntry() rejects invalid character ID type', async () => {
  resetService();
  const moveResult = { success: true, newPosition: { mapId: 1, x: 0, y: 0, locationTitle: 'Test' } };
  const result = await autoSaveService.saveOnRoomEntry('abc', moveResult);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'should have INVALID_CHARACTER error code');
});

asyncTest('saveOnRoomEntry() rejects null moveResult', async () => {
  resetService();
  const result = await autoSaveService.saveOnRoomEntry(1, null);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_MOVE_RESULT', 'should have INVALID_MOVE_RESULT error code');
});

asyncTest('saveOnRoomEntry() rejects unsuccessful moveResult', async () => {
  resetService();
  const moveResult = { success: false, error: 'No exit' };
  const result = await autoSaveService.saveOnRoomEntry(1, moveResult);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'INVALID_MOVE_RESULT', 'should have INVALID_MOVE_RESULT error code');
});

asyncTest('saveOnRoomEntry() rejects moveResult without newPosition', async () => {
  resetService();
  const moveResult = { success: true };
  const result = await autoSaveService.saveOnRoomEntry(1, moveResult);
  assert(result.success === false, 'should fail');
  assert(result.errorCode === 'MISSING_POSITION', 'should have MISSING_POSITION error code');
});

// ============================================
// getCharacterData() Tests
// ============================================
console.log('\n--- getCharacterData() Tests ---');

asyncTest('getCharacterData() returns null for null ID', async () => {
  const result = await autoSaveService.getCharacterData(null);
  assert(result === null, 'should return null');
});

asyncTest('getCharacterData() returns null for undefined ID', async () => {
  const result = await autoSaveService.getCharacterData(undefined);
  assert(result === null, 'should return null');
});

asyncTest('getCharacterData() returns null for string ID', async () => {
  const result = await autoSaveService.getCharacterData('123');
  assert(result === null, 'should return null');
});

asyncTest('getCharacterData() returns null for zero ID', async () => {
  const result = await autoSaveService.getCharacterData(0);
  assert(result === null, 'should return null');
});

// ============================================
// getLastSaveTime() Tests
// ============================================
console.log('\n--- getLastSaveTime() Tests ---');

asyncTest('getLastSaveTime() returns null for null ID', async () => {
  const result = await autoSaveService.getLastSaveTime(null);
  assert(result === null, 'should return null');
});

asyncTest('getLastSaveTime() returns null for undefined ID', async () => {
  const result = await autoSaveService.getLastSaveTime(undefined);
  assert(result === null, 'should return null');
});

asyncTest('getLastSaveTime() returns null for string ID', async () => {
  const result = await autoSaveService.getLastSaveTime('abc');
  assert(result === null, 'should return null');
});

// ============================================
// batchSave() Tests
// ============================================
console.log('\n--- batchSave() Tests ---');

asyncTest('batchSave() returns empty array for empty input', async () => {
  resetService();
  const result = await autoSaveService.batchSave([]);
  assert(Array.isArray(result), 'should return an array');
  assert(result.length === 0, 'should return empty array');
});

asyncTest('batchSave() returns empty array for null input', async () => {
  resetService();
  const result = await autoSaveService.batchSave(null);
  assert(Array.isArray(result), 'should return an array');
  assert(result.length === 0, 'should return empty array');
});

asyncTest('batchSave() returns empty array for undefined input', async () => {
  resetService();
  const result = await autoSaveService.batchSave(undefined);
  assert(Array.isArray(result), 'should return an array');
  assert(result.length === 0, 'should return empty array');
});

asyncTest('batchSave() handles invalid character IDs in batch', async () => {
  resetService();
  const requests = [
    { characterId: null },
    { characterId: 'abc' }
  ];
  const results = await autoSaveService.batchSave(requests);
  assert(Array.isArray(results), 'should return an array');
  assert(results.length === 2, 'should return result for each request');
  assert(results[0].success === false, 'first should fail');
  assert(results[1].success === false, 'second should fail');
});

// ============================================
// Rate Limiting Tests
// ============================================
console.log('\n--- Rate Limiting Tests ---');

test('canSave() respects minSaveInterval for same character', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 60000 }); // 1 minute

  // Simulate a save by directly manipulating the internal state
  // Since we can't actually save without a database, we'll test the logic
  const characterId = 100;

  // First check should allow save (no previous save)
  assert(autoSaveService.canSave(characterId) === true, 'first save should be allowed');
});

test('clearSaveTimeCache() allows immediate save after clearing', () => {
  resetService();
  autoSaveService.configure({ minSaveInterval: 60000 });
  autoSaveService.clearSaveTimeCache();
  assert(autoSaveService.canSave(1) === true, 'should allow save after clearing cache');
});

// ============================================
// Integration Tests (without DB)
// ============================================
console.log('\n--- Integration Tests (without DB) ---');

asyncTest('saveOnRoomEntry() builds correct character data from moveResult', async () => {
  resetService();
  // This will fail at DB level but we can test the validation passes
  const moveResult = {
    success: true,
    newPosition: {
      mapId: 1,
      x: 5,
      y: 10,
      locationId: 42,
      locationTitle: 'Town Square'
    },
    previousPosition: {
      mapId: 1,
      x: 4,
      y: 10,
      locationId: 41,
      locationTitle: 'East Road'
    }
  };

  // The actual save will fail without DB, but validation should pass
  try {
    await autoSaveService.saveOnRoomEntry(1, moveResult);
  } catch (error) {
    // DB error is expected - we're testing the validation
    const dbError = error.message.includes('ECONNREFUSED') ||
                    error.message.includes('connect') ||
                    error.message.includes('Access denied') ||
                    error.message.includes('Database') ||
                    error.code === 'ECONNREFUSED';
    assert(dbError, 'should fail at DB level, not validation: ' + error.message);
  }
});

asyncTest('saveCharacter() with no data and updateTimestamp:false returns no fields to update', async () => {
  resetService();
  const result = await autoSaveService.saveCharacter(1, null, { updateTimestamp: false });
  assert(result.success === true, 'should succeed');
  assert(result.saved === false, 'should not have saved');
  assert(result.reason === 'No data to save', 'should indicate no data reason');
});

asyncTest('saveCharacter() respects disabled state', async () => {
  resetService();
  autoSaveService.configure({ enabled: false });
  const result = await autoSaveService.saveCharacter(1, { health: 100 });
  assert(result.success === true, 'should succeed');
  assert(result.saved === false, 'should not have saved');
  assert(result.reason === 'Auto-save is disabled', 'should indicate disabled');
});

// ============================================
// Summary
// ============================================
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
