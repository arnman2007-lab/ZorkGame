/**
 * Tests for Command Alias Service
 */

const commandAliasService = require('../server/services/commandAliasService');

let passed = 0;
let failed = 0;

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

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected "${expected}" but got "${actual}"`);
  }
}

console.log('\n=== Command Alias Service Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('exports resolveAlias function', () => {
  assert(typeof commandAliasService.resolveAlias === 'function');
});

test('exports isAliasesCommand function', () => {
  assert(typeof commandAliasService.isAliasesCommand === 'function');
});

test('exports formatAliasesList function', () => {
  assert(typeof commandAliasService.formatAliasesList === 'function');
});

test('exports getAliasMap function', () => {
  assert(typeof commandAliasService.getAliasMap === 'function');
});

// ==========================================
// resolveAlias Tests
// ==========================================

console.log('\n--- resolveAlias Tests ---');

test('resolves "i" to "inventory"', () => {
  assertEqual(commandAliasService.resolveAlias('i'), 'inventory');
});

test('resolves "inv" to "inventory"', () => {
  assertEqual(commandAliasService.resolveAlias('inv'), 'inventory');
});

test('resolves "l" to "look"', () => {
  assertEqual(commandAliasService.resolveAlias('l'), 'look');
});

test('resolves "st" to "stats"', () => {
  assertEqual(commandAliasService.resolveAlias('st'), 'stats');
});

test('resolves "sk" to "skills"', () => {
  assertEqual(commandAliasService.resolveAlias('sk'), 'skills');
});

test('resolves "m" to "money"', () => {
  assertEqual(commandAliasService.resolveAlias('m'), 'money');
});

test('resolves "eq" to "equip"', () => {
  assertEqual(commandAliasService.resolveAlias('eq'), 'equip');
});

test('resolves "r" to "recipes"', () => {
  assertEqual(commandAliasService.resolveAlias('r'), 'recipes');
});

test('resolves "a" to "attack"', () => {
  assertEqual(commandAliasService.resolveAlias('a'), 'attack');
});

test('resolves "k" to "attack"', () => {
  assertEqual(commandAliasService.resolveAlias('k'), 'attack');
});

test('resolves "f" to "flee"', () => {
  assertEqual(commandAliasService.resolveAlias('f'), 'flee');
});

test('resolves "x" to "examine"', () => {
  assertEqual(commandAliasService.resolveAlias('x'), 'examine');
});

test('resolves "w" to "whisper"', () => {
  assertEqual(commandAliasService.resolveAlias('w'), 'whisper');
});

test('resolves "h" to "aliases"', () => {
  assertEqual(commandAliasService.resolveAlias('h'), 'aliases');
});

test('preserves arguments when resolving alias', () => {
  assertEqual(commandAliasService.resolveAlias('w PlayerName'), 'whisper PlayerName');
});

test('preserves arguments with eq alias', () => {
  assertEqual(commandAliasService.resolveAlias('eq sword'), 'equip sword');
});

test('preserves arguments with a alias', () => {
  assertEqual(commandAliasService.resolveAlias('a goblin'), 'attack goblin');
});

test('returns unknown commands unchanged', () => {
  assertEqual(commandAliasService.resolveAlias('look'), 'look');
});

test('returns unknown commands with args unchanged', () => {
  assertEqual(commandAliasService.resolveAlias('look around'), 'look around');
});

test('is case-insensitive for alias token', () => {
  assertEqual(commandAliasService.resolveAlias('I'), 'inventory');
});

test('handles empty string', () => {
  assertEqual(commandAliasService.resolveAlias(''), '');
});

test('handles whitespace-only string', () => {
  assertEqual(commandAliasService.resolveAlias('   '), '');
});

test('handles non-string input gracefully', () => {
  assertEqual(commandAliasService.resolveAlias(null), null);
});

// ==========================================
// isAliasesCommand Tests
// ==========================================

console.log('\n--- isAliasesCommand Tests ---');

test('"aliases" is recognized as aliases command', () => {
  assert(commandAliasService.isAliasesCommand('aliases'));
});

test('"alias" is recognized as aliases command', () => {
  assert(commandAliasService.isAliasesCommand('alias'));
});

test('"help" is recognized as aliases command', () => {
  assert(commandAliasService.isAliasesCommand('help'));
});

test('"h" is recognized as aliases command', () => {
  assert(commandAliasService.isAliasesCommand('h'));
});

test('"?" is recognized as aliases command', () => {
  assert(commandAliasService.isAliasesCommand('?'));
});

test('"ALIASES" is case-insensitive', () => {
  assert(commandAliasService.isAliasesCommand('ALIASES'));
});

test('"inventory" is not an aliases command', () => {
  assert(!commandAliasService.isAliasesCommand('inventory'));
});

test('"look" is not an aliases command', () => {
  assert(!commandAliasService.isAliasesCommand('look'));
});

// ==========================================
// formatAliasesList Tests
// ==========================================

console.log('\n--- formatAliasesList Tests ---');

test('formatAliasesList returns a non-empty string', () => {
  const result = commandAliasService.formatAliasesList();
  assert(typeof result === 'string' && result.length > 0);
});

test('formatAliasesList includes header line', () => {
  const result = commandAliasService.formatAliasesList();
  assert(result.includes('Command Aliases'));
});

test('formatAliasesList mentions inventory', () => {
  const result = commandAliasService.formatAliasesList();
  assert(result.includes('inventory'));
});

test('formatAliasesList mentions look', () => {
  const result = commandAliasService.formatAliasesList();
  assert(result.includes('look'));
});

// ==========================================
// getAliasMap Tests
// ==========================================

console.log('\n--- getAliasMap Tests ---');

test('getAliasMap returns an object', () => {
  assert(typeof commandAliasService.getAliasMap() === 'object');
});

test('getAliasMap contains "i" → "inventory"', () => {
  const map = commandAliasService.getAliasMap();
  assertEqual(map['i'], 'inventory');
});

test('getAliasMap contains "l" → "look"', () => {
  const map = commandAliasService.getAliasMap();
  assertEqual(map['l'], 'look');
});

test('getAliasMap returns a copy (not original reference)', () => {
  const map1 = commandAliasService.getAliasMap();
  const map2 = commandAliasService.getAliasMap();
  map1['test_key'] = 'test_value';
  assert(map2['test_key'] === undefined, 'Modifying returned map should not affect future calls');
});

// ==========================================
// Summary
// ==========================================

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
