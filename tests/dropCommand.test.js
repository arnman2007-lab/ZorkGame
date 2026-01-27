/**
 * Tests for Drop Command
 */

const dropCommand = require('../server/commands/dropCommand');

// Track test results
let passed = 0;
let failed = 0;

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test function
function asyncTest(name, fn) {
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Assert equal
function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected} but got ${actual}`);
  }
}

// Assert includes
function assertIncludes(array, value, message) {
  if (!array.includes(value)) {
    throw new Error(message || `Expected array to include ${value}`);
  }
}

console.log('\n=== Drop Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('dropCommand module exports isDropCommand function', () => {
  assert(typeof dropCommand.isDropCommand === 'function');
});

test('dropCommand module exports parseDropCommand function', () => {
  assert(typeof dropCommand.parseDropCommand === 'function');
});

test('dropCommand module exports executeDrop function', () => {
  assert(typeof dropCommand.executeDrop === 'function');
});

test('dropCommand module exports executeDropAll function', () => {
  assert(typeof dropCommand.executeDropAll === 'function');
});

test('dropCommand module exports executeDropCommand function', () => {
  assert(typeof dropCommand.executeDropCommand === 'function');
});

test('dropCommand module exports findItemInInventory function', () => {
  assert(typeof dropCommand.findItemInInventory === 'function');
});

test('dropCommand module exports dropItemToGround function', () => {
  assert(typeof dropCommand.dropItemToGround === 'function');
});

test('dropCommand module exports formatDropMessage function', () => {
  assert(typeof dropCommand.formatDropMessage === 'function');
});

test('dropCommand module exports formatDropAllMessage function', () => {
  assert(typeof dropCommand.formatDropAllMessage === 'function');
});

test('dropCommand module exports formatDropResult function', () => {
  assert(typeof dropCommand.formatDropResult === 'function');
});

test('dropCommand module exports getDropAliases function', () => {
  assert(typeof dropCommand.getDropAliases === 'function');
});

test('dropCommand module exports getDropPrefixes function', () => {
  assert(typeof dropCommand.getDropPrefixes === 'function');
});

test('dropCommand module exports addDropAlias function', () => {
  assert(typeof dropCommand.addDropAlias === 'function');
});

test('dropCommand module exports addDropPrefix function', () => {
  assert(typeof dropCommand.addDropPrefix === 'function');
});

test('dropCommand module exports DROP_ALIASES constant', () => {
  assert(Array.isArray(dropCommand.DROP_ALIASES));
});

test('dropCommand module exports DROP_PREFIXES constant', () => {
  assert(Array.isArray(dropCommand.DROP_PREFIXES));
});

test('dropCommand module exports DROP_ALL_TARGETS constant', () => {
  assert(Array.isArray(dropCommand.DROP_ALL_TARGETS));
});

// ==========================================
// isDropCommand Tests
// ==========================================

console.log('\n--- isDropCommand Tests ---');

test('isDropCommand recognizes "drop" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('drop'), true);
});

test('isDropCommand recognizes "discard" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('discard'), true);
});

test('isDropCommand recognizes "toss" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('toss'), true);
});

test('isDropCommand recognizes "throw" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('throw'), true);
});

test('isDropCommand recognizes "leave" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('leave'), true);
});

test('isDropCommand recognizes "put" as a drop command', () => {
  assertEqual(dropCommand.isDropCommand('put'), true);
});

test('isDropCommand recognizes "drop sword" with target', () => {
  assertEqual(dropCommand.isDropCommand('drop sword'), true);
});

test('isDropCommand recognizes "drop all" with target', () => {
  assertEqual(dropCommand.isDropCommand('drop all'), true);
});

test('isDropCommand recognizes "put down item" with two-word prefix', () => {
  assertEqual(dropCommand.isDropCommand('put down item'), true);
});

test('isDropCommand is case-insensitive for DROP', () => {
  assertEqual(dropCommand.isDropCommand('DROP'), true);
});

test('isDropCommand is case-insensitive for Drop Sword', () => {
  assertEqual(dropCommand.isDropCommand('Drop Sword'), true);
});

test('isDropCommand is case-insensitive for DISCARD ALL', () => {
  assertEqual(dropCommand.isDropCommand('DISCARD ALL'), true);
});

test('isDropCommand handles leading whitespace', () => {
  assertEqual(dropCommand.isDropCommand('  drop  '), true);
});

test('isDropCommand handles trailing whitespace with target', () => {
  assertEqual(dropCommand.isDropCommand('  drop sword  '), true);
});

test('isDropCommand returns false for non-drop commands', () => {
  assertEqual(dropCommand.isDropCommand('take sword'), false);
});

test('isDropCommand returns false for "look"', () => {
  assertEqual(dropCommand.isDropCommand('look'), false);
});

test('isDropCommand returns false for empty string', () => {
  assertEqual(dropCommand.isDropCommand(''), false);
});

test('isDropCommand returns false for null', () => {
  assertEqual(dropCommand.isDropCommand(null), false);
});

test('isDropCommand returns false for undefined', () => {
  assertEqual(dropCommand.isDropCommand(undefined), false);
});

test('isDropCommand returns false for number', () => {
  assertEqual(dropCommand.isDropCommand(123), false);
});

// ==========================================
// parseDropCommand Tests
// ==========================================

console.log('\n--- parseDropCommand Tests ---');

test('parseDropCommand parses "drop" without target', () => {
  const result = dropCommand.parseDropCommand('drop');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, false);
  assert(result.error !== undefined, 'Should have error message');
});

test('parseDropCommand parses "drop sword" with target', () => {
  const result = dropCommand.parseDropCommand('drop sword');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'sword');
  assertEqual(result.isAll, false);
});

test('parseDropCommand parses "drop all" as drop all command', () => {
  const result = dropCommand.parseDropCommand('drop all');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'all');
  assertEqual(result.isAll, true);
});

test('parseDropCommand parses "drop everything" as drop all command', () => {
  const result = dropCommand.parseDropCommand('drop everything');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'everything');
  assertEqual(result.isAll, true);
});

test('parseDropCommand parses "drop *" as drop all command', () => {
  const result = dropCommand.parseDropCommand('drop *');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, '*');
  assertEqual(result.isAll, true);
});

test('parseDropCommand parses "discard potion" correctly', () => {
  const result = dropCommand.parseDropCommand('discard potion');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'potion');
});

test('parseDropCommand parses "toss gold coin" correctly', () => {
  const result = dropCommand.parseDropCommand('toss gold coin');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'gold coin');
});

test('parseDropCommand parses "put down shield" correctly', () => {
  const result = dropCommand.parseDropCommand('put down shield');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'shield');
});

test('parseDropCommand handles case insensitivity', () => {
  const result = dropCommand.parseDropCommand('DROP SWORD');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'sword');
});

test('parseDropCommand handles extra whitespace', () => {
  const result = dropCommand.parseDropCommand('  drop   sword  ');
  assertEqual(result.isDrop, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'sword');
});

test('parseDropCommand returns isDrop false for non-drop commands', () => {
  const result = dropCommand.parseDropCommand('take sword');
  assertEqual(result.isDrop, false);
});

test('parseDropCommand returns isDrop false for null', () => {
  const result = dropCommand.parseDropCommand(null);
  assertEqual(result.isDrop, false);
});

test('parseDropCommand returns isDrop false for empty string', () => {
  const result = dropCommand.parseDropCommand('');
  assertEqual(result.isDrop, false);
});

test('parseDropCommand stores originalInput', () => {
  const result = dropCommand.parseDropCommand('drop sword');
  assertEqual(result.originalInput, 'drop sword');
});

// ==========================================
// Format Functions Tests
// ==========================================

console.log('\n--- Format Functions Tests ---');

test('formatDropMessage formats single item drop', () => {
  const result = dropCommand.formatDropMessage({
    itemName: 'Sword',
    quantityDropped: 1
  });
  assertEqual(result, 'You drop Sword.');
});

test('formatDropMessage formats multiple items drop', () => {
  const result = dropCommand.formatDropMessage({
    itemName: 'Gold Coin',
    quantityDropped: 5
  });
  assertEqual(result, 'You drop 5 Gold Coin.');
});

test('formatDropAllMessage formats single item', () => {
  const result = dropCommand.formatDropAllMessage({
    dropped: [{ name: 'Sword', quantity: 1 }],
    failed: []
  });
  assertEqual(result, 'You drop Sword.');
});

test('formatDropAllMessage formats single item with quantity', () => {
  const result = dropCommand.formatDropAllMessage({
    dropped: [{ name: 'Gold Coin', quantity: 10 }],
    failed: []
  });
  assertEqual(result, 'You drop 10 Gold Coin.');
});

test('formatDropAllMessage formats multiple items', () => {
  const result = dropCommand.formatDropAllMessage({
    dropped: [
      { name: 'Sword', quantity: 1 },
      { name: 'Shield', quantity: 1 }
    ],
    failed: []
  });
  assert(result.includes('You drop:'));
  assert(result.includes('- Sword'));
  assert(result.includes('- Shield'));
});

test('formatDropAllMessage handles equipped items failure', () => {
  const result = dropCommand.formatDropAllMessage({
    dropped: [{ name: 'Sword', quantity: 1 }],
    failed: [{ name: 'Armor', reason: 'Item is equipped' }]
  });
  assert(result.includes('Some items are equipped'));
});

test('formatDropResult returns message for success', () => {
  const result = dropCommand.formatDropResult({
    success: true,
    message: 'You drop Sword.'
  });
  assertEqual(result, 'You drop Sword.');
});

test('formatDropResult returns error for failure', () => {
  const result = dropCommand.formatDropResult({
    success: false,
    error: 'Item not found'
  });
  assertEqual(result, 'Item not found');
});

test('formatDropResult returns default message for null', () => {
  const result = dropCommand.formatDropResult(null);
  assertEqual(result, 'You cannot drop that.');
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getDropAliases returns array of aliases', () => {
  const aliases = dropCommand.getDropAliases();
  assert(Array.isArray(aliases));
  assertIncludes(aliases, 'drop');
  assertIncludes(aliases, 'discard');
  assertIncludes(aliases, 'toss');
});

test('getDropPrefixes returns array of prefixes', () => {
  const prefixes = dropCommand.getDropPrefixes();
  assert(Array.isArray(prefixes));
  assertIncludes(prefixes, 'drop ');
  assertIncludes(prefixes, 'discard ');
  assertIncludes(prefixes, 'put down ');
});

test('addDropAlias adds new alias', () => {
  const result = dropCommand.addDropAlias('abandon');
  assertEqual(result, true);
  assert(dropCommand.isDropCommand('abandon sword'));
});

test('addDropAlias returns false for existing alias', () => {
  const result = dropCommand.addDropAlias('drop');
  assertEqual(result, false);
});

test('addDropAlias returns false for null', () => {
  const result = dropCommand.addDropAlias(null);
  assertEqual(result, false);
});

test('addDropAlias returns false for empty string', () => {
  const result = dropCommand.addDropAlias('');
  assertEqual(result, false);
});

test('addDropPrefix adds new prefix', () => {
  const result = dropCommand.addDropPrefix('release');
  assertEqual(result, true);
  assert(dropCommand.isDropCommand('release sword'));
});

test('addDropPrefix returns false for existing prefix', () => {
  const result = dropCommand.addDropPrefix('drop');
  assertEqual(result, false);
});

test('addDropPrefix adds trailing space if missing', () => {
  dropCommand.addDropPrefix('dispose');
  const prefixes = dropCommand.getDropPrefixes();
  assertIncludes(prefixes, 'dispose ');
});

// ==========================================
// Constants Tests
// ==========================================

console.log('\n--- Constants Tests ---');

test('DROP_ALIASES contains expected aliases', () => {
  assertIncludes(dropCommand.DROP_ALIASES, 'drop');
  assertIncludes(dropCommand.DROP_ALIASES, 'discard');
  assertIncludes(dropCommand.DROP_ALIASES, 'toss');
  assertIncludes(dropCommand.DROP_ALIASES, 'throw');
  assertIncludes(dropCommand.DROP_ALIASES, 'leave');
  assertIncludes(dropCommand.DROP_ALIASES, 'put');
});

test('DROP_PREFIXES contains expected prefixes', () => {
  assertIncludes(dropCommand.DROP_PREFIXES, 'drop ');
  assertIncludes(dropCommand.DROP_PREFIXES, 'discard ');
  assertIncludes(dropCommand.DROP_PREFIXES, 'toss ');
  assertIncludes(dropCommand.DROP_PREFIXES, 'throw ');
  assertIncludes(dropCommand.DROP_PREFIXES, 'leave ');
  assertIncludes(dropCommand.DROP_PREFIXES, 'put down ');
});

test('DROP_ALL_TARGETS contains expected targets', () => {
  assertIncludes(dropCommand.DROP_ALL_TARGETS, 'all');
  assertIncludes(dropCommand.DROP_ALL_TARGETS, 'everything');
  assertIncludes(dropCommand.DROP_ALL_TARGETS, '*');
});

// ==========================================
// Execution Tests (require database - test error handling)
// ==========================================

console.log('\n--- Execution Error Handling Tests ---');

async function runAsyncTests() {
  await asyncTest('executeDrop returns error for invalid character ID (null)', async () => {
    const result = await dropCommand.executeDrop(null, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDrop returns error for invalid character ID (0)', async () => {
    const result = await dropCommand.executeDrop(0, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDrop returns error for invalid character ID (negative)', async () => {
    const result = await dropCommand.executeDrop(-1, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDrop returns error for invalid character ID (string)', async () => {
    const result = await dropCommand.executeDrop('abc', 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDrop returns error for no target', async () => {
    const result = await dropCommand.executeDrop(1, null);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  });

  await asyncTest('executeDrop returns error for empty target', async () => {
    const result = await dropCommand.executeDrop(1, '');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  });

  await asyncTest('executeDrop returns error for whitespace-only target', async () => {
    const result = await dropCommand.executeDrop(1, '   ');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  });

  await asyncTest('executeDropAll returns error for invalid character ID', async () => {
    const result = await dropCommand.executeDropAll(null);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDropAll returns error for character ID 0', async () => {
    const result = await dropCommand.executeDropAll(0);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  });

  await asyncTest('executeDropCommand returns error for non-drop command', async () => {
    const result = await dropCommand.executeDropCommand(1, 'take sword');
    assertEqual(result.success, false);
    assertEqual(result.isDropCommand, false);
    assertEqual(result.errorCode, 'NOT_DROP_COMMAND');
  });

  await asyncTest('executeDropCommand returns error for no target', async () => {
    const result = await dropCommand.executeDropCommand(1, 'drop');
    assertEqual(result.success, false);
    assertEqual(result.isDropCommand, true);
    assertEqual(result.errorCode, 'NO_TARGET');
  });

  await asyncTest('executeDropCommand returns error for drop with only spaces', async () => {
    const result = await dropCommand.executeDropCommand(1, 'drop   ');
    assertEqual(result.success, false);
    assertEqual(result.isDropCommand, true);
    assertEqual(result.errorCode, 'NO_TARGET');
  });

  await asyncTest('executeDropCommand handles drop all when database unavailable', async () => {
    // This will fail but should handle the error gracefully
    const result = await dropCommand.executeDropCommand(999999, 'drop all');
    // Either success false with DROP_ERROR or INVALID_LOCATION
    assert(result.success === false, 'Should return failure for non-existent character');
  });

  await asyncTest('executeDrop handles database unavailable gracefully', async () => {
    // This will fail but should handle the error gracefully
    const result = await dropCommand.executeDrop(999999, 'sword');
    // Either ITEM_NOT_FOUND, INVALID_LOCATION, or DROP_ERROR
    assert(result.success === false, 'Should return failure');
  });
}

// Run async tests and print summary
runAsyncTests()
  .then(() => {
    console.log(`\n=== Test Summary ===`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test execution error:', error);
    process.exit(1);
  });
