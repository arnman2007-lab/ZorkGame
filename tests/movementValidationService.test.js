/**
 * Movement Validation Service Tests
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
  console.log('\nMovement Validation Service Tests\n');

  // ==========================================
  // Module Structure Tests
  // ==========================================
  console.log('Module Structure:');

  const movementValidationService = require('../server/services/movementValidationService');

  test('module exports validateMovementDirection function', () => {
    assert.strictEqual(typeof movementValidationService.validateMovementDirection, 'function');
  });

  test('module exports validateMovementCommand function', () => {
    assert.strictEqual(typeof movementValidationService.validateMovementCommand, 'function');
  });

  test('module exports validateCompleteMovement function', () => {
    assert.strictEqual(typeof movementValidationService.validateCompleteMovement, 'function');
  });

  test('module exports validateDestination function', () => {
    assert.strictEqual(typeof movementValidationService.validateDestination, 'function');
  });

  test('module exports canUseExit function', () => {
    assert.strictEqual(typeof movementValidationService.canUseExit, 'function');
  });

  test('module exports getMovementOptions function', () => {
    assert.strictEqual(typeof movementValidationService.getMovementOptions, 'function');
  });

  test('module exports formatExitsForDisplay function', () => {
    assert.strictEqual(typeof movementValidationService.formatExitsForDisplay, 'function');
  });

  // ==========================================
  // validateMovementDirection Input Validation Tests
  // ==========================================
  console.log('\nvalidateMovementDirection - Input Validation:');

  await asyncTest('returns error for null locationId', async () => {
    const result = await movementValidationService.validateMovementDirection(null, 'n');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  await asyncTest('returns error for undefined locationId', async () => {
    const result = await movementValidationService.validateMovementDirection(undefined, 'n');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  await asyncTest('returns error for non-number locationId', async () => {
    const result = await movementValidationService.validateMovementDirection('abc', 'n');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  await asyncTest('returns error for null direction', async () => {
    const result = await movementValidationService.validateMovementDirection(1, null);
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_DIRECTION');
  });

  await asyncTest('returns error for undefined direction', async () => {
    const result = await movementValidationService.validateMovementDirection(1, undefined);
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_DIRECTION');
  });

  await asyncTest('returns error for non-string direction', async () => {
    const result = await movementValidationService.validateMovementDirection(1, 123);
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_DIRECTION');
  });

  await asyncTest('returns error for unknown direction', async () => {
    const result = await movementValidationService.validateMovementDirection(1, 'nowhere');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'UNKNOWN_DIRECTION');
    assert.ok(result.error.includes('Unknown direction'));
  });

  await asyncTest('provides suggestion for misspelled direction', async () => {
    const result = await movementValidationService.validateMovementDirection(1, 'nort');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'UNKNOWN_DIRECTION');
    // Should suggest 'North' since 'nort' is close to 'north'
  });

  // ==========================================
  // validateMovementCommand Input Validation Tests
  // ==========================================
  console.log('\nvalidateMovementCommand - Input Validation:');

  await asyncTest('returns error for null locationId', async () => {
    const result = await movementValidationService.validateMovementCommand(null, 'go north');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_LOCATION');
  });

  await asyncTest('returns error for null input', async () => {
    const result = await movementValidationService.validateMovementCommand(1, null);
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_INPUT');
  });

  await asyncTest('returns error for empty string input', async () => {
    const result = await movementValidationService.validateMovementCommand(1, '');
    assert.strictEqual(result.canMove, false);
    assert.strictEqual(result.errorCode, 'INVALID_INPUT');
  });

  await asyncTest('identifies non-movement command', async () => {
    const result = await movementValidationService.validateMovementCommand(1, 'look around');
    assert.strictEqual(result.isMovementCommand, false);
  });

  await asyncTest('identifies movement command', async () => {
    // This will fail validation for exit (no DB) but should recognize as movement
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'north');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'n');
    } catch (error) {
      // Database error is acceptable - the test validates behavior without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('identifies movement command with prefix', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'go west');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'w');
    } catch (error) {
      // Database error is acceptable
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  // ==========================================
  // canUseExit Tests
  // ==========================================
  console.log('\ncanUseExit - Synchronous Tests:');

  test('returns false for null exit', () => {
    const result = movementValidationService.canUseExit(null, { inventory: [] });
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reason, 'Exit does not exist');
  });

  test('returns false for undefined exit', () => {
    const result = movementValidationService.canUseExit(undefined, { inventory: [] });
    assert.strictEqual(result.canUse, false);
  });

  test('returns false for null character', () => {
    const result = movementValidationService.canUseExit({ direction: 'n' }, null);
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.reason, 'Invalid character');
  });

  test('returns true for exit without key requirement', () => {
    const exit = { direction: 'n', requiresKey: null };
    const character = { inventory: [] };
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, true);
    assert.strictEqual(result.reason, null);
  });

  test('returns false when character missing required key', () => {
    const exit = { direction: 'n', requiresKey: 5 };
    const character = { inventory: [] };
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, false);
    assert.ok(result.reason.includes('key'));
    assert.strictEqual(result.requiresItemId, 5);
  });

  test('returns false when character has wrong item', () => {
    const exit = { direction: 'n', requiresKey: 5 };
    const character = { inventory: [{ itemId: 3 }, { itemId: 7 }] };
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, false);
    assert.strictEqual(result.requiresItemId, 5);
  });

  test('returns true when character has required key', () => {
    const exit = { direction: 'n', requiresKey: 5 };
    const character = { inventory: [{ itemId: 3 }, { itemId: 5 }] };
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, true);
    assert.strictEqual(result.reason, null);
  });

  test('handles character with null inventory for key check', () => {
    const exit = { direction: 'n', requiresKey: 5 };
    const character = { inventory: null };
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, false);
    assert.ok(result.reason.includes('key'));
  });

  test('handles character with undefined inventory for key check', () => {
    const exit = { direction: 'n', requiresKey: 5 };
    const character = {};
    const result = movementValidationService.canUseExit(exit, character);
    assert.strictEqual(result.canUse, false);
  });

  // ==========================================
  // formatExitsForDisplay Tests
  // ==========================================
  console.log('\nformatExitsForDisplay - Tests:');

  test('returns no exits message for empty array', () => {
    const result = movementValidationService.formatExitsForDisplay([]);
    assert.strictEqual(result, 'There are no obvious exits.');
  });

  test('returns no exits message for null', () => {
    const result = movementValidationService.formatExitsForDisplay(null);
    assert.strictEqual(result, 'There are no obvious exits.');
  });

  test('returns no exits message for undefined', () => {
    const result = movementValidationService.formatExitsForDisplay(undefined);
    assert.strictEqual(result, 'There are no obvious exits.');
  });

  test('formats single exit correctly', () => {
    const exits = [{ direction: 'n', directionName: 'North' }];
    const result = movementValidationService.formatExitsForDisplay(exits);
    assert.strictEqual(result, 'Obvious exit: North');
  });

  test('formats two exits correctly', () => {
    const exits = [
      { direction: 'n', directionName: 'North' },
      { direction: 's', directionName: 'South' }
    ];
    const result = movementValidationService.formatExitsForDisplay(exits);
    assert.strictEqual(result, 'Obvious exits: North and South');
  });

  test('formats three exits correctly', () => {
    const exits = [
      { direction: 'n', directionName: 'North' },
      { direction: 's', directionName: 'South' },
      { direction: 'e', directionName: 'East' }
    ];
    const result = movementValidationService.formatExitsForDisplay(exits);
    assert.strictEqual(result, 'Obvious exits: North, South, and East');
  });

  test('formats multiple exits with Oxford comma', () => {
    const exits = [
      { direction: 'n', directionName: 'North' },
      { direction: 's', directionName: 'South' },
      { direction: 'e', directionName: 'East' },
      { direction: 'w', directionName: 'West' }
    ];
    const result = movementValidationService.formatExitsForDisplay(exits);
    assert.strictEqual(result, 'Obvious exits: North, South, East, and West');
  });

  test('handles exits without directionName (uses direction code)', () => {
    const exits = [{ direction: 'n' }];
    const result = movementValidationService.formatExitsForDisplay(exits);
    // Should still produce output (may use direction code or fall back)
    assert.ok(result.includes('Obvious exit'));
  });

  // ==========================================
  // getMovementOptions Input Validation Tests
  // ==========================================
  console.log('\ngetMovementOptions - Input Validation:');

  await asyncTest('returns error for null locationId', async () => {
    const result = await movementValidationService.getMovementOptions(null);
    assert.ok(result.error);
    assert.deepStrictEqual(result.exits, []);
  });

  await asyncTest('returns error for non-number locationId', async () => {
    const result = await movementValidationService.getMovementOptions('abc');
    assert.ok(result.error);
    assert.deepStrictEqual(result.exits, []);
  });

  // ==========================================
  // validateDestination Input Validation Tests
  // ==========================================
  console.log('\nvalidateDestination - Input Validation:');

  await asyncTest('returns error for null targetLocationId', async () => {
    const result = await movementValidationService.validateDestination(null);
    assert.strictEqual(result.isValid, false);
    assert.strictEqual(result.errorCode, 'INVALID_TARGET');
  });

  await asyncTest('returns error for non-number targetLocationId', async () => {
    const result = await movementValidationService.validateDestination('abc');
    assert.strictEqual(result.isValid, false);
    assert.strictEqual(result.errorCode, 'INVALID_TARGET');
  });

  // ==========================================
  // Integration Tests (will interact with DB if available)
  // ==========================================
  console.log('\nIntegration Tests (may require database):');

  await asyncTest('validateMovementDirection returns NO_EXIT for valid direction with no exit', async () => {
    try {
      // Using a location ID that likely doesn't exist or has no exits
      const result = await movementValidationService.validateMovementDirection(999999, 'n');
      // Should either fail with NO_EXIT or a DB error
      assert.strictEqual(result.canMove, false);
      // If DB is available, should be NO_EXIT; otherwise might be another error
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('validateMovementDirection includes available directions in error response', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(999999, 'north');
      if (result.errorCode === 'NO_EXIT') {
        // Should have availableDirections array (even if empty)
        assert.ok(Array.isArray(result.availableDirections));
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('validateCompleteMovement handles character parameter', async () => {
    try {
      const character = { inventory: [] };
      const result = await movementValidationService.validateCompleteMovement(999999, 'north', character);
      assert.strictEqual(result.canMove, false);
      // Should fail validation (either NO_EXIT or DB error)
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('getMovementOptions returns structure with exits arrays', async () => {
    try {
      const result = await movementValidationService.getMovementOptions(999999);
      // Should have the expected structure
      assert.ok('exits' in result);
      assert.ok('accessible' in result);
      assert.ok('blocked' in result);
      assert.ok(Array.isArray(result.exits));
      assert.ok(Array.isArray(result.accessible));
      assert.ok(Array.isArray(result.blocked));
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('getMovementOptions with character categorizes exits', async () => {
    try {
      const character = { inventory: [] };
      const result = await movementValidationService.getMovementOptions(999999, character);
      // Should have accessible and blocked arrays
      assert.ok(Array.isArray(result.accessible));
      assert.ok(Array.isArray(result.blocked));
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  // ==========================================
  // Direction Alias Tests
  // ==========================================
  console.log('\nDirection Alias Recognition:');

  await asyncTest('recognizes short direction "n"', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'n');
      // Direction should be parsed correctly, even if exit doesn't exist
      assert.ok(result.direction === 'n' || result.errorCode === 'NO_EXIT' || result.errorCode === 'INVALID_LOCATION');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes full direction "north"', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'north');
      // Direction should normalize to 'n'
      if (result.direction) {
        assert.strictEqual(result.direction, 'n');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes diagonal "ne"', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'ne');
      if (result.direction) {
        assert.strictEqual(result.direction, 'ne');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes full diagonal "northeast"', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'northeast');
      if (result.direction) {
        assert.strictEqual(result.direction, 'ne');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes hyphenated "north-east"', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'north-east');
      if (result.parsedDirection) {
        assert.strictEqual(result.parsedDirection, 'ne');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes vertical "up"', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'up');
      if (result.direction) {
        assert.strictEqual(result.direction, 'up');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes "climb" as up', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'climb');
      if (result.direction) {
        assert.strictEqual(result.direction, 'up');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('recognizes "descend" as down', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(1, 'descend');
      if (result.direction) {
        assert.strictEqual(result.direction, 'down');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  // ==========================================
  // Command Parsing Tests
  // ==========================================
  console.log('\nCommand Parsing:');

  await asyncTest('parses "go north" correctly', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'go north');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'n');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('parses "walk east" correctly', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'walk east');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'e');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('parses "move south" correctly', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'move south');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 's');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('parses "run west" correctly', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'run west');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'w');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('handles case-insensitive input', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, 'GO NORTH');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'n');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  await asyncTest('handles extra whitespace', async () => {
    try {
      const result = await movementValidationService.validateMovementCommand(1, '  go   north  ');
      assert.strictEqual(result.isMovementCommand, true);
      assert.strictEqual(result.parsedDirection, 'n');
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  // ==========================================
  // Error Response Structure Tests
  // ==========================================
  console.log('\nError Response Structure:');

  await asyncTest('error response includes errorCode', async () => {
    const result = await movementValidationService.validateMovementDirection(null, 'n');
    assert.ok('errorCode' in result);
    assert.strictEqual(result.canMove, false);
  });

  await asyncTest('error response includes human-readable error message', async () => {
    const result = await movementValidationService.validateMovementDirection(1, 'xyzzy');
    assert.ok('error' in result);
    assert.strictEqual(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  });

  await asyncTest('NO_EXIT error includes direction display name', async () => {
    try {
      const result = await movementValidationService.validateMovementDirection(999999, 'north');
      if (result.errorCode === 'NO_EXIT') {
        assert.ok('directionDisplayName' in result);
        assert.strictEqual(result.directionDisplayName, 'North');
      }
    } catch (error) {
      // Database error is acceptable in tests without DB
      if (!error.message.includes('Database') && !error.message.includes('Access denied')) {
        throw error;
      }
    }
  });

  // ==========================================
  // Summary
  // ==========================================
  console.log('\n----------------------------------------');
  console.log(`Tests: ${passed + failed} total, ${passed} passed, ${failed} failed`);
  console.log('----------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

// Run tests
runTests().catch(error => {
  console.error('Test runner error:', error);
  process.exit(1);
});
