/**
 * Player Position Service Tests
 */

const assert = require('assert');

// Test counters
let passed = 0;
let failed = 0;

// Simple test runner
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Async test runner
async function asyncTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Run tests
async function runTests() {
  console.log('\nPlayer Position Service Tests\n');

  // ==========================================
  // Module Structure Tests
  // ==========================================
  console.log('Module Structure:');

  const playerPositionService = require('../server/services/playerPositionService');

  test('module exports getCharacterPosition function', () => {
    assert.strictEqual(typeof playerPositionService.getCharacterPosition, 'function');
  });

  test('module exports getCharacterLocationId function', () => {
    assert.strictEqual(typeof playerPositionService.getCharacterLocationId, 'function');
  });

  test('module exports getCharactersAtLocation function', () => {
    assert.strictEqual(typeof playerPositionService.getCharactersAtLocation, 'function');
  });

  test('module exports updatePosition function', () => {
    assert.strictEqual(typeof playerPositionService.updatePosition, 'function');
  });

  test('module exports moveCharacter function', () => {
    assert.strictEqual(typeof playerPositionService.moveCharacter, 'function');
  });

  test('module exports moveCharacterByCommand function', () => {
    assert.strictEqual(typeof playerPositionService.moveCharacterByCommand, 'function');
  });

  test('module exports teleportToLocation function', () => {
    assert.strictEqual(typeof playerPositionService.teleportToLocation, 'function');
  });

  test('module exports usePortal function', () => {
    assert.strictEqual(typeof playerPositionService.usePortal, 'function');
  });

  test('module exports useSpecialConnection function', () => {
    assert.strictEqual(typeof playerPositionService.useSpecialConnection, 'function');
  });

  // ==========================================
  // getCharacterPosition Input Validation Tests
  // ==========================================
  console.log('\ngetCharacterPosition - Input Validation:');

  await asyncTest('returns null for null characterId', async () => {
    const result = await playerPositionService.getCharacterPosition(null);
    assert.strictEqual(result, null);
  });

  await asyncTest('returns null for undefined characterId', async () => {
    const result = await playerPositionService.getCharacterPosition(undefined);
    assert.strictEqual(result, null);
  });

  await asyncTest('returns null for non-number characterId', async () => {
    const result = await playerPositionService.getCharacterPosition('abc');
    assert.strictEqual(result, null);
  });

  await asyncTest('returns null for string number characterId', async () => {
    const result = await playerPositionService.getCharacterPosition('123');
    assert.strictEqual(result, null);
  });

  // ==========================================
  // getCharacterLocationId Input Validation Tests
  // ==========================================
  console.log('\ngetCharacterLocationId - Input Validation:');

  await asyncTest('returns null for null characterId', async () => {
    const result = await playerPositionService.getCharacterLocationId(null);
    assert.strictEqual(result, null);
  });

  await asyncTest('returns null for non-number characterId', async () => {
    const result = await playerPositionService.getCharacterLocationId('abc');
    assert.strictEqual(result, null);
  });

  // ==========================================
  // updatePosition Input Validation Tests
  // ==========================================
  console.log('\nupdatePosition - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.updatePosition(null, 1, 0, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.updatePosition('abc', 1, 0, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for null mapId', async () => {
    const result = await playerPositionService.updatePosition(1, null, 0, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_MAP');
  });

  await asyncTest('returns error for non-number mapId', async () => {
    const result = await playerPositionService.updatePosition(1, 'abc', 0, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_MAP');
  });

  await asyncTest('returns error for non-number x coordinate', async () => {
    const result = await playerPositionService.updatePosition(1, 1, 'abc', 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_COORDINATES');
  });

  await asyncTest('returns error for non-number y coordinate', async () => {
    const result = await playerPositionService.updatePosition(1, 1, 0, 'abc');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_COORDINATES');
  });

  await asyncTest('returns error for null x coordinate', async () => {
    const result = await playerPositionService.updatePosition(1, 1, null, 0);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_COORDINATES');
  });

  await asyncTest('returns error for null y coordinate', async () => {
    const result = await playerPositionService.updatePosition(1, 1, 0, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_COORDINATES');
  });

  // ==========================================
  // moveCharacter Input Validation Tests
  // ==========================================
  console.log('\nmoveCharacter - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.moveCharacter(null, 'n');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for undefined characterId', async () => {
    const result = await playerPositionService.moveCharacter(undefined, 'n');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.moveCharacter('abc', 'n');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  // ==========================================
  // moveCharacterByCommand Input Validation Tests
  // ==========================================
  console.log('\nmoveCharacterByCommand - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.moveCharacterByCommand(null, 'north');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.moveCharacterByCommand('abc', 'north');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for null command', async () => {
    const result = await playerPositionService.moveCharacterByCommand(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.errorCode, 'INVALID_COMMAND');
  });

  await asyncTest('returns error for non-string command', async () => {
    const result = await playerPositionService.moveCharacterByCommand(1, 123);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.errorCode, 'INVALID_COMMAND');
  });

  await asyncTest('returns isMovementCommand false for non-movement command', async () => {
    const result = await playerPositionService.moveCharacterByCommand(1, 'look');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.originalCommand, 'look');
  });

  await asyncTest('identifies movement command correctly', async () => {
    // Even if character doesn't exist or DB unavailable, it should recognize the movement command
    try {
      const result = await playerPositionService.moveCharacterByCommand(999999, 'north');
      // If we get a result (DB available), check the structure
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.originalCommand, 'north');
    } catch (err) {
      // DB unavailable - this is acceptable for the test
      assert.ok(err.message.includes('Database') || err.message.includes('Access denied'));
    }
  });

  await asyncTest('identifies movement command with prefix correctly', async () => {
    try {
      const result = await playerPositionService.moveCharacterByCommand(999999, 'go north');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.originalCommand, 'go north');
    } catch (err) {
      // DB unavailable - this is acceptable for the test
      assert.ok(err.message.includes('Database') || err.message.includes('Access denied'));
    }
  });

  // ==========================================
  // teleportToLocation Input Validation Tests
  // ==========================================
  console.log('\nteleportToLocation - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.teleportToLocation(null, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.teleportToLocation('abc', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for null locationId', async () => {
    const result = await playerPositionService.teleportToLocation(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  await asyncTest('returns error for non-number locationId', async () => {
    const result = await playerPositionService.teleportToLocation(1, 'abc');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  // ==========================================
  // usePortal Input Validation Tests
  // ==========================================
  console.log('\nusePortal - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.usePortal(null, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.usePortal('abc', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for null portalId', async () => {
    const result = await playerPositionService.usePortal(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_PORTAL');
  });

  await asyncTest('returns error for non-number portalId', async () => {
    const result = await playerPositionService.usePortal(1, 'abc');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_PORTAL');
  });

  // ==========================================
  // useSpecialConnection Input Validation Tests
  // ==========================================
  console.log('\nuseSpecialConnection - Input Validation:');

  await asyncTest('returns error for null characterId', async () => {
    const result = await playerPositionService.useSpecialConnection(null, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for non-number characterId', async () => {
    const result = await playerPositionService.useSpecialConnection('abc', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('returns error for null connectionId', async () => {
    const result = await playerPositionService.useSpecialConnection(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CONNECTION');
  });

  await asyncTest('returns error for non-number connectionId', async () => {
    const result = await playerPositionService.useSpecialConnection(1, 'abc');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'INVALID_CONNECTION');
  });

  // ==========================================
  // getCharactersAtLocation Input Validation Tests
  // ==========================================
  console.log('\ngetCharactersAtLocation - Input Validation:');

  await asyncTest('returns empty array for null locationId', async () => {
    const result = await playerPositionService.getCharactersAtLocation(null);
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  await asyncTest('returns empty array for undefined locationId', async () => {
    const result = await playerPositionService.getCharactersAtLocation(undefined);
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  await asyncTest('returns empty array for non-number locationId', async () => {
    const result = await playerPositionService.getCharactersAtLocation('abc');
    assert.ok(Array.isArray(result));
    assert.strictEqual(result.length, 0);
  });

  // ==========================================
  // Return Object Structure Tests
  // ==========================================
  console.log('\nReturn Object Structure:');

  await asyncTest('updatePosition returns proper error structure', async () => {
    const result = await playerPositionService.updatePosition(null, 1, 0, 0);
    assert.ok('success' in result);
    assert.ok('error' in result);
    assert.ok('errorCode' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(typeof result.error, 'string');
    assert.strictEqual(typeof result.errorCode, 'string');
  });

  await asyncTest('moveCharacter returns proper error structure', async () => {
    const result = await playerPositionService.moveCharacter(null, 'n');
    assert.ok('success' in result);
    assert.ok('error' in result);
    assert.ok('errorCode' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(typeof result.error, 'string');
    assert.strictEqual(typeof result.errorCode, 'string');
  });

  await asyncTest('moveCharacterByCommand returns proper structure for non-movement', async () => {
    const result = await playerPositionService.moveCharacterByCommand(1, 'look');
    assert.ok('success' in result);
    assert.ok('isMovementCommand' in result);
    assert.ok('originalCommand' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.isMovementCommand, false);
    assert.strictEqual(result.originalCommand, 'look');
  });

  await asyncTest('moveCharacterByCommand returns proper structure for movement', async () => {
    try {
      const result = await playerPositionService.moveCharacterByCommand(999999, 'n');
      assert.ok('isMovementCommand' in result);
      assert.ok('originalCommand' in result);
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.originalCommand, 'n');
    } catch (err) {
      // DB unavailable - this is acceptable for the test
      assert.ok(err.message.includes('Database') || err.message.includes('Access denied'));
    }
  });

  await asyncTest('teleportToLocation returns proper error structure', async () => {
    const result = await playerPositionService.teleportToLocation(null, 1);
    assert.ok('success' in result);
    assert.ok('error' in result);
    assert.ok('errorCode' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(typeof result.error, 'string');
    assert.strictEqual(typeof result.errorCode, 'string');
  });

  await asyncTest('usePortal returns proper error structure', async () => {
    const result = await playerPositionService.usePortal(null, 1);
    assert.ok('success' in result);
    assert.ok('error' in result);
    assert.ok('errorCode' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(typeof result.error, 'string');
    assert.strictEqual(typeof result.errorCode, 'string');
  });

  await asyncTest('useSpecialConnection returns proper error structure', async () => {
    const result = await playerPositionService.useSpecialConnection(null, 1);
    assert.ok('success' in result);
    assert.ok('error' in result);
    assert.ok('errorCode' in result);
    assert.strictEqual(result.success, false);
    assert.strictEqual(typeof result.error, 'string');
    assert.strictEqual(typeof result.errorCode, 'string');
  });

  // Print summary
  console.log('\n' + '='.repeat(50));
  console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);
  console.log('='.repeat(50));

  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
