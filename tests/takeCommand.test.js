/**
 * Tests for Take Command
 */

const takeCommand = require('../server/commands/takeCommand');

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

console.log('\n=== Take Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('takeCommand module exports isTakeCommand function', () => {
  assert(typeof takeCommand.isTakeCommand === 'function');
});

test('takeCommand module exports parseTakeCommand function', () => {
  assert(typeof takeCommand.parseTakeCommand === 'function');
});

test('takeCommand module exports executeTake function', () => {
  assert(typeof takeCommand.executeTake === 'function');
});

test('takeCommand module exports executeTakeAll function', () => {
  assert(typeof takeCommand.executeTakeAll === 'function');
});

test('takeCommand module exports executeTakeCommand function', () => {
  assert(typeof takeCommand.executeTakeCommand === 'function');
});

test('takeCommand module exports findItemAtLocation function', () => {
  assert(typeof takeCommand.findItemAtLocation === 'function');
});

test('takeCommand module exports takeItemFromGround function', () => {
  assert(typeof takeCommand.takeItemFromGround === 'function');
});

test('takeCommand module exports formatTakeMessage function', () => {
  assert(typeof takeCommand.formatTakeMessage === 'function');
});

test('takeCommand module exports formatTakeAllMessage function', () => {
  assert(typeof takeCommand.formatTakeAllMessage === 'function');
});

test('takeCommand module exports formatTakeResult function', () => {
  assert(typeof takeCommand.formatTakeResult === 'function');
});

test('takeCommand module exports getTakeAliases function', () => {
  assert(typeof takeCommand.getTakeAliases === 'function');
});

test('takeCommand module exports getTakePrefixes function', () => {
  assert(typeof takeCommand.getTakePrefixes === 'function');
});

test('takeCommand module exports addTakeAlias function', () => {
  assert(typeof takeCommand.addTakeAlias === 'function');
});

test('takeCommand module exports addTakePrefix function', () => {
  assert(typeof takeCommand.addTakePrefix === 'function');
});

test('takeCommand module exports TAKE_ALIASES constant', () => {
  assert(Array.isArray(takeCommand.TAKE_ALIASES));
});

test('takeCommand module exports TAKE_PREFIXES constant', () => {
  assert(Array.isArray(takeCommand.TAKE_PREFIXES));
});

test('takeCommand module exports TAKE_ALL_TARGETS constant', () => {
  assert(Array.isArray(takeCommand.TAKE_ALL_TARGETS));
});

// ==========================================
// isTakeCommand Tests
// ==========================================

console.log('\n--- isTakeCommand Tests ---');

test('isTakeCommand recognizes "take" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('take'), true);
});

test('isTakeCommand recognizes "get" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('get'), true);
});

test('isTakeCommand recognizes "grab" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('grab'), true);
});

test('isTakeCommand recognizes "pickup" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('pickup'), true);
});

test('isTakeCommand recognizes "pick" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('pick'), true);
});

test('isTakeCommand recognizes "collect" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('collect'), true);
});

test('isTakeCommand recognizes "loot" as a take command', () => {
  assertEqual(takeCommand.isTakeCommand('loot'), true);
});

test('isTakeCommand recognizes "take sword" with target', () => {
  assertEqual(takeCommand.isTakeCommand('take sword'), true);
});

test('isTakeCommand recognizes "get all" with target', () => {
  assertEqual(takeCommand.isTakeCommand('get all'), true);
});

test('isTakeCommand recognizes "pick up item" with two-word prefix', () => {
  assertEqual(takeCommand.isTakeCommand('pick up item'), true);
});

test('isTakeCommand is case-insensitive for TAKE', () => {
  assertEqual(takeCommand.isTakeCommand('TAKE'), true);
});

test('isTakeCommand is case-insensitive for Take Sword', () => {
  assertEqual(takeCommand.isTakeCommand('Take Sword'), true);
});

test('isTakeCommand is case-insensitive for GET ALL', () => {
  assertEqual(takeCommand.isTakeCommand('GET ALL'), true);
});

test('isTakeCommand handles leading whitespace', () => {
  assertEqual(takeCommand.isTakeCommand('  take  '), true);
});

test('isTakeCommand handles trailing whitespace with target', () => {
  assertEqual(takeCommand.isTakeCommand('  take sword  '), true);
});

test('isTakeCommand does not recognize "look"', () => {
  assertEqual(takeCommand.isTakeCommand('look'), false);
});

test('isTakeCommand does not recognize "drop sword"', () => {
  assertEqual(takeCommand.isTakeCommand('drop sword'), false);
});

test('isTakeCommand does not recognize "attack"', () => {
  assertEqual(takeCommand.isTakeCommand('attack'), false);
});

test('isTakeCommand does not recognize "north"', () => {
  assertEqual(takeCommand.isTakeCommand('north'), false);
});

test('isTakeCommand returns false for null', () => {
  assertEqual(takeCommand.isTakeCommand(null), false);
});

test('isTakeCommand returns false for undefined', () => {
  assertEqual(takeCommand.isTakeCommand(undefined), false);
});

test('isTakeCommand returns false for number', () => {
  assertEqual(takeCommand.isTakeCommand(123), false);
});

test('isTakeCommand returns false for empty string', () => {
  assertEqual(takeCommand.isTakeCommand(''), false);
});

// ==========================================
// parseTakeCommand Tests
// ==========================================

console.log('\n--- parseTakeCommand Tests ---');

test('parseTakeCommand parses "take sword" correctly', () => {
  const result = takeCommand.parseTakeCommand('take sword');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'sword');
  assertEqual(result.isAll, false);
});

test('parseTakeCommand parses "get gold" correctly', () => {
  const result = takeCommand.parseTakeCommand('get gold');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'gold');
  assertEqual(result.isAll, false);
});

test('parseTakeCommand parses "grab rusty key" correctly', () => {
  const result = takeCommand.parseTakeCommand('grab rusty key');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'rusty key');
  assertEqual(result.isAll, false);
});

test('parseTakeCommand parses "pick up healing potion" correctly', () => {
  const result = takeCommand.parseTakeCommand('pick up healing potion');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'healing potion');
  assertEqual(result.isAll, false);
});

test('parseTakeCommand parses "take all" as take all command', () => {
  const result = takeCommand.parseTakeCommand('take all');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'all');
  assertEqual(result.isAll, true);
});

test('parseTakeCommand parses "get everything" as take all command', () => {
  const result = takeCommand.parseTakeCommand('get everything');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'everything');
  assertEqual(result.isAll, true);
});

test('parseTakeCommand parses "loot *" as take all command', () => {
  const result = takeCommand.parseTakeCommand('loot *');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, '*');
  assertEqual(result.isAll, true);
});

test('parseTakeCommand handles "take" without target', () => {
  const result = takeCommand.parseTakeCommand('take');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, false);
  assert(result.error !== undefined, 'Should have error message');
});

test('parseTakeCommand handles "get" without target', () => {
  const result = takeCommand.parseTakeCommand('get');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, false);
  assert(result.error !== undefined, 'Should have error message');
});

test('parseTakeCommand handles "take " with trailing space but no target', () => {
  const result = takeCommand.parseTakeCommand('take ');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, false);
  assert(result.error !== undefined, 'Should have error message');
});

test('parseTakeCommand is case-insensitive for target parsing', () => {
  const result = takeCommand.parseTakeCommand('TAKE SWORD');
  assertEqual(result.isTake, true);
  assertEqual(result.hasTarget, true);
  assertEqual(result.target, 'sword');
});

test('parseTakeCommand preserves original input', () => {
  const result = takeCommand.parseTakeCommand('Take Sword');
  assertEqual(result.originalInput, 'Take Sword');
});

test('parseTakeCommand does not parse "look sword" as take', () => {
  const result = takeCommand.parseTakeCommand('look sword');
  assertEqual(result.isTake, false);
});

test('parseTakeCommand handles null input', () => {
  const result = takeCommand.parseTakeCommand(null);
  assertEqual(result.isTake, false);
});

test('parseTakeCommand handles empty string', () => {
  const result = takeCommand.parseTakeCommand('');
  assertEqual(result.isTake, false);
});

// ==========================================
// Alias Management Tests
// ==========================================

console.log('\n--- Alias Management Tests ---');

test('getTakeAliases returns an array', () => {
  const aliases = takeCommand.getTakeAliases();
  assert(Array.isArray(aliases), 'Should return an array');
});

test('getTakeAliases includes "take"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'take');
});

test('getTakeAliases includes "get"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'get');
});

test('getTakeAliases includes "grab"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'grab');
});

test('getTakeAliases includes "pickup"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'pickup');
});

test('getTakeAliases includes "collect"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'collect');
});

test('getTakeAliases includes "loot"', () => {
  const aliases = takeCommand.getTakeAliases();
  assertIncludes(aliases, 'loot');
});

test('getTakePrefixes returns an array', () => {
  const prefixes = takeCommand.getTakePrefixes();
  assert(Array.isArray(prefixes), 'Should return an array');
});

test('getTakePrefixes includes "take "', () => {
  const prefixes = takeCommand.getTakePrefixes();
  assertIncludes(prefixes, 'take ');
});

test('getTakePrefixes includes "get "', () => {
  const prefixes = takeCommand.getTakePrefixes();
  assertIncludes(prefixes, 'get ');
});

test('getTakePrefixes includes "pick up "', () => {
  const prefixes = takeCommand.getTakePrefixes();
  assertIncludes(prefixes, 'pick up ');
});

test('addTakeAlias adds a new alias', () => {
  const originalCount = takeCommand.getTakeAliases().length;
  const result = takeCommand.addTakeAlias('snatch');
  assertEqual(result, true);
  assertIncludes(takeCommand.getTakeAliases(), 'snatch');
  assertEqual(takeCommand.getTakeAliases().length, originalCount + 1);
});

test('addTakeAlias rejects duplicate alias', () => {
  const originalCount = takeCommand.getTakeAliases().length;
  const result = takeCommand.addTakeAlias('take');
  assertEqual(result, false);
  assertEqual(takeCommand.getTakeAliases().length, originalCount);
});

test('addTakePrefix adds a new prefix', () => {
  const originalCount = takeCommand.getTakePrefixes().length;
  const result = takeCommand.addTakePrefix('acquire ');
  assertEqual(result, true);
  assertIncludes(takeCommand.getTakePrefixes(), 'acquire ');
  assertEqual(takeCommand.getTakePrefixes().length, originalCount + 1);
});

test('addTakePrefix auto-adds trailing space', () => {
  const result = takeCommand.addTakePrefix('obtain');
  assertEqual(result, true);
  assertIncludes(takeCommand.getTakePrefixes(), 'obtain ');
});

test('addTakeAlias rejects null', () => {
  assertEqual(takeCommand.addTakeAlias(null), false);
});

test('addTakeAlias rejects empty string', () => {
  assertEqual(takeCommand.addTakeAlias(''), false);
});

test('addTakeAlias rejects number', () => {
  assertEqual(takeCommand.addTakeAlias(123), false);
});

test('addTakePrefix rejects null', () => {
  assertEqual(takeCommand.addTakePrefix(null), false);
});

test('addTakePrefix rejects empty string', () => {
  assertEqual(takeCommand.addTakePrefix(''), false);
});

test('addTakePrefix rejects number', () => {
  assertEqual(takeCommand.addTakePrefix(123), false);
});

// ==========================================
// Constants Tests
// ==========================================

console.log('\n--- Constants Tests ---');

test('TAKE_ALIASES is a non-empty array', () => {
  assert(Array.isArray(takeCommand.TAKE_ALIASES), 'Should be an array');
  assert(takeCommand.TAKE_ALIASES.length > 0, 'Should not be empty');
});

test('TAKE_PREFIXES is a non-empty array', () => {
  assert(Array.isArray(takeCommand.TAKE_PREFIXES), 'Should be an array');
  assert(takeCommand.TAKE_PREFIXES.length > 0, 'Should not be empty');
});

test('TAKE_ALL_TARGETS includes "all"', () => {
  assertIncludes(takeCommand.TAKE_ALL_TARGETS, 'all');
});

test('TAKE_ALL_TARGETS includes "everything"', () => {
  assertIncludes(takeCommand.TAKE_ALL_TARGETS, 'everything');
});

test('TAKE_ALL_TARGETS includes "*"', () => {
  assertIncludes(takeCommand.TAKE_ALL_TARGETS, '*');
});

// ==========================================
// Formatting Tests
// ==========================================

console.log('\n--- Formatting Tests ---');

test('formatTakeMessage formats single item pickup', () => {
  const result = { itemName: 'Sword', quantityTaken: 1 };
  const message = takeCommand.formatTakeMessage(result);
  assertEqual(message, 'You pick up Sword.');
});

test('formatTakeMessage formats multiple items pickup', () => {
  const result = { itemName: 'Gold Coins', quantityTaken: 5 };
  const message = takeCommand.formatTakeMessage(result);
  assertEqual(message, 'You pick up 5 Gold Coins.');
});

test('formatTakeAllMessage formats single item in take all', () => {
  const results = {
    taken: [{ name: 'Sword', quantity: 1, stacked: false }],
    failed: [],
    totalTaken: 1,
    totalFailed: 0
  };
  const message = takeCommand.formatTakeAllMessage(results);
  assertEqual(message, 'You pick up Sword.');
});

test('formatTakeAllMessage formats multiple items in take all', () => {
  const results = {
    taken: [
      { name: 'Sword', quantity: 1, stacked: false },
      { name: 'Gold Coins', quantity: 10, stacked: false },
      { name: 'Potion', quantity: 1, stacked: false }
    ],
    failed: [],
    totalTaken: 3,
    totalFailed: 0
  };
  const message = takeCommand.formatTakeAllMessage(results);
  assert(message.includes('You pick up:'), 'Should have header');
  assert(message.includes('Sword'), 'Should include Sword');
  assert(message.includes('10 Gold Coins'), 'Should include Gold Coins with quantity');
  assert(message.includes('Potion'), 'Should include Potion');
});

test('formatTakeAllMessage mentions inventory full when applicable', () => {
  const results = {
    taken: [{ name: 'Sword', quantity: 1, stacked: false }],
    failed: [{ name: 'Shield', reason: 'Your inventory is full' }],
    totalTaken: 1,
    totalFailed: 1
  };
  const message = takeCommand.formatTakeAllMessage(results);
  assert(message.includes('inventory is full'), 'Should mention inventory is full');
});

test('formatTakeResult formats successful take result', () => {
  const result = { success: true, message: 'You pick up Sword.' };
  assertEqual(takeCommand.formatTakeResult(result), 'You pick up Sword.');
});

test('formatTakeResult formats failed take result with error', () => {
  const result = { success: false, error: 'You don\'t see "sword" here.' };
  assertEqual(takeCommand.formatTakeResult(result), 'You don\'t see "sword" here.');
});

test('formatTakeResult handles null result', () => {
  assertEqual(takeCommand.formatTakeResult(null), 'You cannot take that.');
});

test('formatTakeResult handles result without error message', () => {
  const result = { success: false };
  assertEqual(takeCommand.formatTakeResult(result), 'You cannot take that.');
});

// ==========================================
// Validation Tests (Async)
// ==========================================

console.log('\n--- Validation Tests ---');

const validationTests = [
  asyncTest('executeTake rejects null character ID', async () => {
    const result = await takeCommand.executeTake(null, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTake rejects string character ID', async () => {
    const result = await takeCommand.executeTake('abc', 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTake rejects zero character ID', async () => {
    const result = await takeCommand.executeTake(0, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTake rejects negative character ID', async () => {
    const result = await takeCommand.executeTake(-1, 'sword');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTake rejects empty target', async () => {
    const result = await takeCommand.executeTake(1, '');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  }),

  asyncTest('executeTake rejects null target', async () => {
    const result = await takeCommand.executeTake(1, null);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  }),

  asyncTest('executeTake rejects whitespace-only target', async () => {
    const result = await takeCommand.executeTake(1, '   ');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'NO_TARGET');
  }),

  asyncTest('executeTakeAll rejects null character ID', async () => {
    const result = await takeCommand.executeTakeAll(null);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTakeAll rejects string character ID', async () => {
    const result = await takeCommand.executeTakeAll('abc');
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTakeAll rejects zero character ID', async () => {
    const result = await takeCommand.executeTakeAll(0);
    assertEqual(result.success, false);
    assertEqual(result.errorCode, 'INVALID_CHARACTER');
  }),

  asyncTest('executeTakeCommand rejects non-take commands', async () => {
    const result = await takeCommand.executeTakeCommand(1, 'look around');
    assertEqual(result.success, false);
    assertEqual(result.isTakeCommand, false);
    assertEqual(result.errorCode, 'NOT_TAKE_COMMAND');
  }),

  asyncTest('executeTakeCommand handles take without target', async () => {
    const result = await takeCommand.executeTakeCommand(1, 'take');
    assertEqual(result.success, false);
    assertEqual(result.isTakeCommand, true);
    assertEqual(result.errorCode, 'NO_TARGET');
  }),

  asyncTest('executeTakeCommand marks result as take command', async () => {
    const result = await takeCommand.executeTakeCommand(1, 'take sword');
    assertEqual(result.isTakeCommand, true);
    assertEqual(result.parsedTarget, 'sword');
    assertEqual(result.wasAll, false);
  }),

  asyncTest('executeTakeCommand marks take all correctly', async () => {
    const result = await takeCommand.executeTakeCommand(1, 'take all');
    assertEqual(result.isTakeCommand, true);
    assertEqual(result.parsedTarget, 'all');
    assertEqual(result.wasAll, true);
  })
];

// Run async tests and print summary
Promise.all(validationTests).then(() => {
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}).catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});
