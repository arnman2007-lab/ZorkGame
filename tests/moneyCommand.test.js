/**
 * Tests for Money Command
 */

const moneyCommand = require('../server/commands/moneyCommand');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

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
  const promise = fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((error) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${error.message}`);
    });
  asyncTests.push(promise);
}

// Simple assertion
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Money Command Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

console.log('--- Module Export Tests ---');

test('module exports isMoneyCommand function', () => {
  assert(typeof moneyCommand.isMoneyCommand === 'function');
});

test('module exports parseMoneyCommand function', () => {
  assert(typeof moneyCommand.parseMoneyCommand === 'function');
});

test('module exports executeMoney function', () => {
  assert(typeof moneyCommand.executeMoney === 'function');
});

test('module exports executeMoneyCommand function', () => {
  assert(typeof moneyCommand.executeMoneyCommand === 'function');
});

test('module exports formatMoneyResult function', () => {
  assert(typeof moneyCommand.formatMoneyResult === 'function');
});

test('module exports getMoneyAliases function', () => {
  assert(typeof moneyCommand.getMoneyAliases === 'function');
});

test('module exports MONEY_ALIASES array', () => {
  assert(Array.isArray(moneyCommand.MONEY_ALIASES));
  assert(moneyCommand.MONEY_ALIASES.length > 0);
});

// ==========================================
// isMoneyCommand Tests
// ==========================================

console.log('\n--- isMoneyCommand Tests ---');

test('recognizes "money" command', () => {
  assert(moneyCommand.isMoneyCommand('money') === true);
});

test('recognizes "gold" command', () => {
  assert(moneyCommand.isMoneyCommand('gold') === true);
});

test('recognizes "wealth" command', () => {
  assert(moneyCommand.isMoneyCommand('wealth') === true);
});

test('recognizes "balance" command', () => {
  assert(moneyCommand.isMoneyCommand('balance') === true);
});

test('recognizes "cash" command', () => {
  assert(moneyCommand.isMoneyCommand('cash') === true);
});

test('recognizes "coins" command', () => {
  assert(moneyCommand.isMoneyCommand('coins') === true);
});

test('recognizes "purse" command', () => {
  assert(moneyCommand.isMoneyCommand('purse') === true);
});

test('recognizes "check balance" command', () => {
  assert(moneyCommand.isMoneyCommand('check balance') === true);
});

test('recognizes "check money" command', () => {
  assert(moneyCommand.isMoneyCommand('check money') === true);
});

test('recognizes "check gold" command', () => {
  assert(moneyCommand.isMoneyCommand('check gold') === true);
});

test('recognizes "check wealth" command', () => {
  assert(moneyCommand.isMoneyCommand('check wealth') === true);
});

test('is case insensitive', () => {
  assert(moneyCommand.isMoneyCommand('MONEY') === true);
  assert(moneyCommand.isMoneyCommand('Gold') === true);
  assert(moneyCommand.isMoneyCommand('CHECK BALANCE') === true);
});

test('handles leading/trailing whitespace', () => {
  assert(moneyCommand.isMoneyCommand('  money  ') === true);
  assert(moneyCommand.isMoneyCommand(' gold ') === true);
});

test('rejects null input', () => {
  assert(moneyCommand.isMoneyCommand(null) === false);
});

test('rejects undefined input', () => {
  assert(moneyCommand.isMoneyCommand(undefined) === false);
});

test('rejects empty string', () => {
  assert(moneyCommand.isMoneyCommand('') === false);
});

test('rejects non-string input', () => {
  assert(moneyCommand.isMoneyCommand(123) === false);
  assert(moneyCommand.isMoneyCommand({}) === false);
});

test('rejects unrelated commands', () => {
  assert(moneyCommand.isMoneyCommand('look') === false);
  assert(moneyCommand.isMoneyCommand('inventory') === false);
  assert(moneyCommand.isMoneyCommand('attack') === false);
  assert(moneyCommand.isMoneyCommand('help') === false);
});

test('rejects partial matches', () => {
  assert(moneyCommand.isMoneyCommand('money please') === false);
  assert(moneyCommand.isMoneyCommand('give money') === false);
  assert(moneyCommand.isMoneyCommand('golden') === false);
});

// ==========================================
// parseMoneyCommand Tests
// ==========================================

console.log('\n--- parseMoneyCommand Tests ---');

test('parses "money" correctly', () => {
  const result = moneyCommand.parseMoneyCommand('money');
  assert(result.isMoney === true);
  assert(result.originalInput === 'money');
});

test('parses "gold" correctly', () => {
  const result = moneyCommand.parseMoneyCommand('gold');
  assert(result.isMoney === true);
});

test('parses "check balance" correctly', () => {
  const result = moneyCommand.parseMoneyCommand('check balance');
  assert(result.isMoney === true);
});

test('parses case insensitive input', () => {
  const result = moneyCommand.parseMoneyCommand('MONEY');
  assert(result.isMoney === true);
  assert(result.originalInput === 'MONEY');
});

test('returns error for null input', () => {
  const result = moneyCommand.parseMoneyCommand(null);
  assert(result.isMoney === false);
  assert(result.error === 'Invalid input');
});

test('returns error for undefined input', () => {
  const result = moneyCommand.parseMoneyCommand(undefined);
  assert(result.isMoney === false);
  assert(result.error === 'Invalid input');
});

test('returns error for empty string', () => {
  const result = moneyCommand.parseMoneyCommand('');
  assert(result.isMoney === false);
  assert(result.error === 'Empty input');
});

test('returns error for whitespace-only string', () => {
  const result = moneyCommand.parseMoneyCommand('   ');
  assert(result.isMoney === false);
  assert(result.error === 'Empty input');
});

test('returns false for unrecognized commands', () => {
  const result = moneyCommand.parseMoneyCommand('look');
  assert(result.isMoney === false);
  assert(result.originalInput === 'look');
});

test('returns false for non-string input', () => {
  const result = moneyCommand.parseMoneyCommand(42);
  assert(result.isMoney === false);
  assert(result.error === 'Invalid input');
});

// ==========================================
// executeMoney Tests
// ==========================================

console.log('\n--- executeMoney Tests ---');

asyncTest('returns error for invalid character ID (null)', async () => {
  const result = await moneyCommand.executeMoney(null);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (0)', async () => {
  const result = await moneyCommand.executeMoney(0);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (negative)', async () => {
  const result = await moneyCommand.executeMoney(-1);
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns error for invalid character ID (string)', async () => {
  const result = await moneyCommand.executeMoney('abc');
  assert(result.success === false);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

asyncTest('returns character not found for missing character', async () => {
  const result = await moneyCommand.executeMoney(999, {
    characterData: null
  });
  assert(result.success === false);
  assert(result.errorCode === 'CHARACTER_NOT_FOUND');
});

asyncTest('returns success with 0 copper for new character', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 0 }
  });
  assert(result.success === true);
  assert(result.characterId === 1);
  assert(result.characterName === 'TestHero');
  assert(result.totalCopper === 0);
  assert(result.gold === 0);
  assert(result.silver === 0);
  assert(result.copper === 0);
  assert(result.formatted === '0c');
});

asyncTest('returns correct breakdown for copper only', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 50 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 50);
  assert(result.gold === 0);
  assert(result.silver === 0);
  assert(result.copper === 50);
  assert(result.formatted === '50c');
});

asyncTest('returns correct breakdown for silver and copper', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 350 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 350);
  assert(result.gold === 0);
  assert(result.silver === 3);
  assert(result.copper === 50);
  assert(result.formatted === '3s 50c');
});

asyncTest('returns correct breakdown for gold silver copper', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 25350 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 25350);
  assert(result.gold === 2);
  assert(result.silver === 53);
  assert(result.copper === 50);
  assert(result.formatted === '2g 53s 50c');
});

asyncTest('returns correct breakdown for exact gold', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 10000 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 10000);
  assert(result.gold === 1);
  assert(result.silver === 0);
  assert(result.copper === 0);
  assert(result.formatted === '1g');
});

asyncTest('returns correct breakdown for exact silver', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 100 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 100);
  assert(result.gold === 0);
  assert(result.silver === 1);
  assert(result.copper === 0);
  assert(result.formatted === '1s');
});

asyncTest('returns long format', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 25350 }
  });
  assert(result.success === true);
  assert(result.formattedLong === '2 gold 53 silver 50 copper');
});

asyncTest('returns full format with all denominations', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 50 }
  });
  assert(result.success === true);
  assert(result.formattedFull === '0 gold 0 silver 50 copper');
});

asyncTest('handles large amounts', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 1234567 }
  });
  assert(result.success === true);
  assert(result.totalCopper === 1234567);
  assert(result.gold === 123);
  assert(result.silver === 45);
  assert(result.copper === 67);
});

asyncTest('handles missing currency_copper field (defaults to 0)', async () => {
  const result = await moneyCommand.executeMoney(1, {
    characterData: { id: 1, name: 'TestHero' }
  });
  assert(result.success === true);
  assert(result.totalCopper === 0);
  assert(result.gold === 0);
  assert(result.silver === 0);
  assert(result.copper === 0);
});

asyncTest('handles database errors gracefully', async () => {
  const mockDb = {
    query: async () => { throw new Error('Database connection failed'); }
  };
  const result = await moneyCommand.executeMoney(1, { db: mockDb });
  assert(result.success === false);
  assert(result.errorCode === 'MONEY_ERROR');
  assert(result.error === 'Database connection failed');
});

asyncTest('handles db returning empty array', async () => {
  const mockDb = {
    query: async () => []
  };
  const result = await moneyCommand.executeMoney(1, { db: mockDb });
  assert(result.success === false);
  assert(result.errorCode === 'CHARACTER_NOT_FOUND');
});

asyncTest('handles db returning character data', async () => {
  const mockDb = {
    query: async () => [{ id: 5, name: 'DBHero', currency_copper: 5000 }]
  };
  const result = await moneyCommand.executeMoney(5, { db: mockDb });
  assert(result.success === true);
  assert(result.characterId === 5);
  assert(result.characterName === 'DBHero');
  assert(result.totalCopper === 5000);
  assert(result.silver === 50);
  assert(result.copper === 0);
});

// ==========================================
// executeMoneyCommand Tests
// ==========================================

console.log('\n--- executeMoneyCommand Tests ---');

asyncTest('returns not money command for unrecognized input', async () => {
  const result = await moneyCommand.executeMoneyCommand(1, 'look');
  assert(result.success === false);
  assert(result.isMoneyCommand === false);
  assert(result.errorCode === 'NOT_MONEY_COMMAND');
});

asyncTest('executes money command for valid input', async () => {
  const result = await moneyCommand.executeMoneyCommand(1, 'money', {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
  });
  assert(result.success === true);
  assert(result.isMoneyCommand === true);
  assert(result.totalCopper === 500);
});

asyncTest('executes with "gold" alias', async () => {
  const result = await moneyCommand.executeMoneyCommand(1, 'gold', {
    characterData: { id: 1, name: 'TestHero', currency_copper: 10000 }
  });
  assert(result.success === true);
  assert(result.isMoneyCommand === true);
  assert(result.gold === 1);
});

asyncTest('executes with "check balance" alias', async () => {
  const result = await moneyCommand.executeMoneyCommand(1, 'check balance', {
    characterData: { id: 1, name: 'TestHero', currency_copper: 250 }
  });
  assert(result.success === true);
  assert(result.isMoneyCommand === true);
  assert(result.totalCopper === 250);
});

asyncTest('passes through invalid character error', async () => {
  const result = await moneyCommand.executeMoneyCommand(0, 'money');
  assert(result.success === false);
  assert(result.isMoneyCommand === true);
  assert(result.errorCode === 'INVALID_CHARACTER');
});

// ==========================================
// formatMoneyResult Tests
// ==========================================

console.log('\n--- formatMoneyResult Tests ---');

test('formats empty purse message for 0 copper', () => {
  const result = moneyCommand.formatMoneyResult({
    success: true,
    totalCopper: 0,
    gold: 0,
    silver: 0,
    copper: 0,
    formatted: '0c',
    formattedLong: '0 copper',
    formattedFull: '0 gold 0 silver 0 copper'
  });
  assert(result === 'Your purse is empty. You have no money.');
});

test('formats copper only amount', () => {
  const result = moneyCommand.formatMoneyResult({
    success: true,
    totalCopper: 50,
    gold: 0,
    silver: 0,
    copper: 50,
    formatted: '50c',
    formattedLong: '50 copper',
    formattedFull: '0 gold 0 silver 50 copper'
  });
  assert(result === 'You have 50 copper.');
});

test('formats silver and copper with breakdown', () => {
  const result = moneyCommand.formatMoneyResult({
    success: true,
    totalCopper: 350,
    gold: 0,
    silver: 3,
    copper: 50,
    formatted: '3s 50c',
    formattedLong: '3 silver 50 copper',
    formattedFull: '0 gold 3 silver 50 copper'
  });
  assert(result.includes('You have 3 silver 50 copper.'));
  assert(result.includes('(3s 50c)'));
  assert(result.includes('Total: 350 copper'));
});

test('formats gold silver copper with breakdown', () => {
  const result = moneyCommand.formatMoneyResult({
    success: true,
    totalCopper: 25350,
    gold: 2,
    silver: 53,
    copper: 50,
    formatted: '2g 53s 50c',
    formattedLong: '2 gold 53 silver 50 copper',
    formattedFull: '2 gold 53 silver 50 copper'
  });
  assert(result.includes('You have 2 gold 53 silver 50 copper.'));
  assert(result.includes('(2g 53s 50c)'));
  assert(result.includes('Total: 25350 copper'));
});

test('formats exact gold without short breakdown', () => {
  const result = moneyCommand.formatMoneyResult({
    success: true,
    totalCopper: 10000,
    gold: 1,
    silver: 0,
    copper: 0,
    formatted: '1g',
    formattedLong: '1 gold',
    formattedFull: '1 gold 0 silver 0 copper'
  });
  assert(result.includes('You have 1 gold.'));
  // Only one denomination, so no short breakdown
  assert(!result.includes('(1g)'));
  assert(result.includes('Total: 10000 copper'));
});

test('formats error result', () => {
  const result = moneyCommand.formatMoneyResult({
    success: false,
    error: 'Character not found'
  });
  assert(result === 'Character not found');
});

test('formats null result', () => {
  const result = moneyCommand.formatMoneyResult(null);
  assert(result === 'Could not check your money.');
});

test('formats undefined result', () => {
  const result = moneyCommand.formatMoneyResult(undefined);
  assert(result === 'Could not check your money.');
});

test('formats result with no error message', () => {
  const result = moneyCommand.formatMoneyResult({ success: false });
  assert(result === 'Could not check your money.');
});

// ==========================================
// getMoneyAliases Tests
// ==========================================

console.log('\n--- getMoneyAliases Tests ---');

test('returns array of aliases', () => {
  const aliases = moneyCommand.getMoneyAliases();
  assert(Array.isArray(aliases));
  assert(aliases.length > 0);
});

test('returns a copy (not reference to original)', () => {
  const aliases = moneyCommand.getMoneyAliases();
  aliases.push('fake');
  const aliases2 = moneyCommand.getMoneyAliases();
  assert(!aliases2.includes('fake'));
});

test('includes expected aliases', () => {
  const aliases = moneyCommand.getMoneyAliases();
  assert(aliases.includes('money'));
  assert(aliases.includes('gold'));
  assert(aliases.includes('wealth'));
  assert(aliases.includes('balance'));
  assert(aliases.includes('cash'));
  assert(aliases.includes('coins'));
  assert(aliases.includes('purse'));
});

// ==========================================
// Migration File Tests
// ==========================================

console.log('\n--- Migration File Tests ---');

const fs = require('fs');
const path = require('path');

test('migration file 029 exists', () => {
  const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '029_add_character_currency.sql');
  assert(fs.existsSync(migrationPath), 'Migration file 029_add_character_currency.sql should exist');
});

test('migration adds currency_copper column', () => {
  const migrationPath = path.join(__dirname, '..', 'database', 'migrations', '029_add_character_currency.sql');
  const content = fs.readFileSync(migrationPath, 'utf8');
  assert(content.includes('currency_copper'), 'Migration should contain currency_copper column');
  assert(content.includes('ALTER TABLE characters'), 'Migration should alter characters table');
  assert(content.includes('INT UNSIGNED'), 'Currency should be INT UNSIGNED');
  assert(content.includes('DEFAULT 0'), 'Currency should default to 0');
});

// ==========================================
// Run all async tests and report results
// ==========================================

Promise.all(asyncTests)
  .then(() => {
    console.log('\n=================================');
    console.log(`Tests: ${passed} passed, ${failed} failed`);
    console.log('=================================\n');
    process.exit(failed > 0 ? 1 : 0);
  })
  .catch((error) => {
    console.error('Test suite error:', error);
    process.exit(1);
  });
