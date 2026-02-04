/**
 * Tests for Currency Transaction Service
 */

const currencyTransactionService = require('../server/services/currencyTransactionService');

// Track test results
let passed = 0;
let failed = 0;
const asyncTests = [];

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

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || ''} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

console.log('\n=== Currency Transaction Service Tests ===\n');

// ==========================================
// Module Export Tests
// ==========================================

test('exports addCurrency function', () => {
  assert(typeof currencyTransactionService.addCurrency === 'function');
});

test('exports removeCurrency function', () => {
  assert(typeof currencyTransactionService.removeCurrency === 'function');
});

test('exports transferCurrency function', () => {
  assert(typeof currencyTransactionService.transferCurrency === 'function');
});

test('exports validateAmount function', () => {
  assert(typeof currencyTransactionService.validateAmount === 'function');
});

test('exports validateCharacterId function', () => {
  assert(typeof currencyTransactionService.validateCharacterId === 'function');
});

test('exports formatTransactionResult function', () => {
  assert(typeof currencyTransactionService.formatTransactionResult === 'function');
});

test('exports TRANSACTION_TYPES constants', () => {
  assert(currencyTransactionService.TRANSACTION_TYPES != null);
  assertEqual(currencyTransactionService.TRANSACTION_TYPES.ADD, 'add');
  assertEqual(currencyTransactionService.TRANSACTION_TYPES.REMOVE, 'remove');
  assertEqual(currencyTransactionService.TRANSACTION_TYPES.TRANSFER, 'transfer');
});

test('exports TRANSACTION_RESULT_CODES constants', () => {
  assert(currencyTransactionService.TRANSACTION_RESULT_CODES != null);
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.SUCCESS, 'success');
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.INVALID_AMOUNT, 'invalid_amount');
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.INVALID_CHARACTER, 'invalid_character');
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS, 'insufficient_funds');
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.SAME_CHARACTER, 'same_character');
  assertEqual(currencyTransactionService.TRANSACTION_RESULT_CODES.DATABASE_ERROR, 'database_error');
});

// ==========================================
// validateAmount Tests
// ==========================================

console.log('\n--- validateAmount ---');

test('validateAmount: valid positive integer', () => {
  const result = currencyTransactionService.validateAmount(100);
  assert(result.valid === true);
  assert(result.error === null);
});

test('validateAmount: valid 1 copper', () => {
  const result = currencyTransactionService.validateAmount(1);
  assert(result.valid === true);
});

test('validateAmount: valid large amount', () => {
  const result = currencyTransactionService.validateAmount(999999);
  assert(result.valid === true);
});

test('validateAmount: rejects zero', () => {
  const result = currencyTransactionService.validateAmount(0);
  assert(result.valid === false);
  assert(result.error.includes('greater than zero'));
});

test('validateAmount: rejects negative', () => {
  const result = currencyTransactionService.validateAmount(-100);
  assert(result.valid === false);
  assert(result.error.includes('greater than zero'));
});

test('validateAmount: rejects float', () => {
  const result = currencyTransactionService.validateAmount(10.5);
  assert(result.valid === false);
  assert(result.error.includes('whole number'));
});

test('validateAmount: rejects NaN', () => {
  const result = currencyTransactionService.validateAmount(NaN);
  assert(result.valid === false);
});

test('validateAmount: rejects string', () => {
  const result = currencyTransactionService.validateAmount('100');
  assert(result.valid === false);
});

test('validateAmount: rejects null', () => {
  const result = currencyTransactionService.validateAmount(null);
  assert(result.valid === false);
});

test('validateAmount: rejects undefined', () => {
  const result = currencyTransactionService.validateAmount(undefined);
  assert(result.valid === false);
});

test('validateAmount: rejects Infinity', () => {
  const result = currencyTransactionService.validateAmount(Infinity);
  assert(result.valid === false);
  assert(result.error.includes('finite'));
});

// ==========================================
// validateCharacterId Tests
// ==========================================

console.log('\n--- validateCharacterId ---');

test('validateCharacterId: valid ID', () => {
  const result = currencyTransactionService.validateCharacterId(1);
  assert(result.valid === true);
  assert(result.error === null);
});

test('validateCharacterId: valid large ID', () => {
  const result = currencyTransactionService.validateCharacterId(9999);
  assert(result.valid === true);
});

test('validateCharacterId: rejects zero', () => {
  const result = currencyTransactionService.validateCharacterId(0);
  assert(result.valid === false);
});

test('validateCharacterId: rejects negative', () => {
  const result = currencyTransactionService.validateCharacterId(-1);
  assert(result.valid === false);
});

test('validateCharacterId: rejects float', () => {
  const result = currencyTransactionService.validateCharacterId(1.5);
  assert(result.valid === false);
});

test('validateCharacterId: rejects string', () => {
  const result = currencyTransactionService.validateCharacterId('1');
  assert(result.valid === false);
});

test('validateCharacterId: rejects null', () => {
  const result = currencyTransactionService.validateCharacterId(null);
  assert(result.valid === false);
});

test('validateCharacterId: rejects NaN', () => {
  const result = currencyTransactionService.validateCharacterId(NaN);
  assert(result.valid === false);
});

// ==========================================
// addCurrency Tests
// ==========================================

console.log('\n--- addCurrency ---');

asyncTest('addCurrency: adds copper to character', async () => {
  const result = await currencyTransactionService.addCurrency(1, 500, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 1000 }
  });
  assert(result.success === true);
  assertEqual(result.type, 'add');
  assertEqual(result.characterId, 1);
  assertEqual(result.amount, 500);
  assertEqual(result.previousBalance, 1000);
  assertEqual(result.newBalance, 1500);
});

asyncTest('addCurrency: adds to character with zero balance', async () => {
  const result = await currencyTransactionService.addCurrency(1, 100, {
    characterData: { id: 1, name: 'Newbie', currency_copper: 0 }
  });
  assert(result.success === true);
  assertEqual(result.previousBalance, 0);
  assertEqual(result.newBalance, 100);
});

asyncTest('addCurrency: includes formatted amounts', async () => {
  const result = await currencyTransactionService.addCurrency(1, 10000, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 5000 }
  });
  assert(result.success === true);
  assertEqual(result.formatted, '1g');
  assertEqual(result.formattedNewBalance, '1g 50s');
});

asyncTest('addCurrency: preserves reason', async () => {
  const result = await currencyTransactionService.addCurrency(1, 100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 0 },
    reason: 'quest_reward'
  });
  assert(result.success === true);
  assertEqual(result.reason, 'quest_reward');
});

asyncTest('addCurrency: null reason by default', async () => {
  const result = await currencyTransactionService.addCurrency(1, 100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 0 }
  });
  assert(result.success === true);
  assertEqual(result.reason, null);
});

asyncTest('addCurrency: rejects invalid character ID', async () => {
  const result = await currencyTransactionService.addCurrency(-1, 100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('addCurrency: rejects invalid amount (zero)', async () => {
  const result = await currencyTransactionService.addCurrency(1, 0, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 100 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_amount');
});

asyncTest('addCurrency: rejects invalid amount (negative)', async () => {
  const result = await currencyTransactionService.addCurrency(1, -50, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 100 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_amount');
});

asyncTest('addCurrency: rejects null character data', async () => {
  const result = await currencyTransactionService.addCurrency(1, 100, {
    characterData: null
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
  assert(result.error.includes('not found'));
});

asyncTest('addCurrency: handles missing currency_copper field', async () => {
  const result = await currencyTransactionService.addCurrency(1, 200, {
    characterData: { id: 1, name: 'TestHero' }
  });
  assert(result.success === true);
  assertEqual(result.previousBalance, 0);
  assertEqual(result.newBalance, 200);
});

asyncTest('addCurrency: works with mock database', async () => {
  const mockDb = {
    query: async (sql, params) => {
      if (sql.includes('SELECT')) {
        return [{ id: 1, name: 'DBHero', currency_copper: 500 }];
      }
      return { affectedRows: 1 };
    }
  };
  const result = await currencyTransactionService.addCurrency(1, 300, { db: mockDb });
  assert(result.success === true);
  assertEqual(result.previousBalance, 500);
  assertEqual(result.newBalance, 800);
});

asyncTest('addCurrency: returns error for missing DB character', async () => {
  const mockDb = {
    query: async () => []
  };
  const result = await currencyTransactionService.addCurrency(999, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('addCurrency: handles database errors', async () => {
  const mockDb = {
    query: async () => { throw new Error('DB connection lost'); }
  };
  const result = await currencyTransactionService.addCurrency(1, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'database_error');
});

// ==========================================
// removeCurrency Tests
// ==========================================

console.log('\n--- removeCurrency ---');

asyncTest('removeCurrency: removes copper from character', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 300, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 1000 }
  });
  assert(result.success === true);
  assertEqual(result.type, 'remove');
  assertEqual(result.characterId, 1);
  assertEqual(result.amount, 300);
  assertEqual(result.previousBalance, 1000);
  assertEqual(result.newBalance, 700);
});

asyncTest('removeCurrency: removes exact balance', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 500, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
  });
  assert(result.success === true);
  assertEqual(result.newBalance, 0);
});

asyncTest('removeCurrency: includes formatted amounts', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 150, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 10000 }
  });
  assert(result.success === true);
  assertEqual(result.formatted, '1s 50c');
});

asyncTest('removeCurrency: rejects insufficient funds', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 1000, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'insufficient_funds');
  assertEqual(result.currentBalance, 500);
  assertEqual(result.requested, 1000);
  assertEqual(result.shortfall, 500);
  assert(typeof result.formattedShortfall === 'string');
});

asyncTest('removeCurrency: rejects when balance is zero', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 1, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'insufficient_funds');
});

asyncTest('removeCurrency: rejects invalid character ID', async () => {
  const result = await currencyTransactionService.removeCurrency('abc', 100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('removeCurrency: rejects invalid amount', async () => {
  const result = await currencyTransactionService.removeCurrency(1, -100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_amount');
});

asyncTest('removeCurrency: rejects null character data', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 100, {
    characterData: null
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('removeCurrency: preserves reason', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 100, {
    characterData: { id: 1, name: 'TestHero', currency_copper: 500 },
    reason: 'shop_purchase'
  });
  assert(result.success === true);
  assertEqual(result.reason, 'shop_purchase');
});

asyncTest('removeCurrency: works with mock database', async () => {
  const mockDb = {
    query: async (sql, params) => {
      if (sql.includes('SELECT')) {
        return [{ id: 1, name: 'DBHero', currency_copper: 2000 }];
      }
      return { affectedRows: 1 };
    }
  };
  const result = await currencyTransactionService.removeCurrency(1, 500, { db: mockDb });
  assert(result.success === true);
  assertEqual(result.previousBalance, 2000);
  assertEqual(result.newBalance, 1500);
});

asyncTest('removeCurrency: insufficient funds with mock DB', async () => {
  const mockDb = {
    query: async (sql) => {
      if (sql.includes('SELECT')) {
        return [{ id: 1, name: 'DBHero', currency_copper: 100 }];
      }
      return { affectedRows: 1 };
    }
  };
  const result = await currencyTransactionService.removeCurrency(1, 500, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'insufficient_funds');
});

asyncTest('removeCurrency: handles database errors', async () => {
  const mockDb = {
    query: async () => { throw new Error('DB timeout'); }
  };
  const result = await currencyTransactionService.removeCurrency(1, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'database_error');
});

// ==========================================
// transferCurrency Tests
// ==========================================

console.log('\n--- transferCurrency ---');

asyncTest('transferCurrency: transfers copper between characters', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 500, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 2000 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 300 }
  });
  assert(result.success === true);
  assertEqual(result.type, 'transfer');
  assertEqual(result.fromCharacterId, 1);
  assertEqual(result.toCharacterId, 2);
  assertEqual(result.amount, 500);
  assertEqual(result.fromPreviousBalance, 2000);
  assertEqual(result.fromNewBalance, 1500);
  assertEqual(result.toPreviousBalance, 300);
  assertEqual(result.toNewBalance, 800);
});

asyncTest('transferCurrency: transfers entire balance', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 1000, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 1000 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === true);
  assertEqual(result.fromNewBalance, 0);
  assertEqual(result.toNewBalance, 1000);
});

asyncTest('transferCurrency: includes formatted amount', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 10000, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 50000 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === true);
  assertEqual(result.formatted, '1g');
});

asyncTest('transferCurrency: preserves reason', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 },
    reason: 'player_trade'
  });
  assert(result.success === true);
  assertEqual(result.reason, 'player_trade');
});

asyncTest('transferCurrency: rejects same character', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 1, 100, {
    fromCharacterData: { id: 1, name: 'Self', currency_copper: 500 },
    toCharacterData: { id: 1, name: 'Self', currency_copper: 500 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'same_character');
});

asyncTest('transferCurrency: rejects insufficient funds', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 1000, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'insufficient_funds');
  assertEqual(result.shortfall, 500);
});

asyncTest('transferCurrency: rejects invalid sender ID', async () => {
  const result = await currencyTransactionService.transferCurrency(-1, 2, 100, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
  assert(result.error.includes('sender'));
});

asyncTest('transferCurrency: rejects invalid recipient ID', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 0, 100, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
  assert(result.error.includes('recipient'));
});

asyncTest('transferCurrency: rejects invalid amount', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 0, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_amount');
});

asyncTest('transferCurrency: rejects null sender', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, {
    fromCharacterData: null,
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
  assert(result.error.includes('Sender'));
});

asyncTest('transferCurrency: rejects null recipient', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 500 },
    toCharacterData: null
  });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
  assert(result.error.includes('Recipient'));
});

asyncTest('transferCurrency: works with mock database', async () => {
  const mockDb = {
    query: async (sql, params) => {
      if (sql.includes('SELECT') && params[0] === 1) {
        return [{ id: 1, name: 'DBSender', currency_copper: 5000 }];
      }
      if (sql.includes('SELECT') && params[0] === 2) {
        return [{ id: 2, name: 'DBReceiver', currency_copper: 1000 }];
      }
      return { affectedRows: 1 };
    }
  };
  const result = await currencyTransactionService.transferCurrency(1, 2, 2000, { db: mockDb });
  assert(result.success === true);
  assertEqual(result.fromPreviousBalance, 5000);
  assertEqual(result.fromNewBalance, 3000);
  assertEqual(result.toPreviousBalance, 1000);
  assertEqual(result.toNewBalance, 3000);
});

asyncTest('transferCurrency: sender not found in DB', async () => {
  const mockDb = {
    query: async (sql, params) => {
      if (sql.includes('SELECT') && params[0] === 1) {
        return [];
      }
      return [{ id: 2, name: 'DBReceiver', currency_copper: 1000 }];
    }
  };
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('transferCurrency: recipient not found in DB', async () => {
  const mockDb = {
    query: async (sql, params) => {
      if (sql.includes('SELECT') && params[0] === 1) {
        return [{ id: 1, name: 'DBSender', currency_copper: 5000 }];
      }
      if (sql.includes('SELECT') && params[0] === 2) {
        return [];
      }
      return { affectedRows: 1 };
    }
  };
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'invalid_character');
});

asyncTest('transferCurrency: handles database errors', async () => {
  const mockDb = {
    query: async () => { throw new Error('DB crashed'); }
  };
  const result = await currencyTransactionService.transferCurrency(1, 2, 100, { db: mockDb });
  assert(result.success === false);
  assertEqual(result.errorCode, 'database_error');
});

// ==========================================
// formatTransactionResult Tests
// ==========================================

console.log('\n--- formatTransactionResult ---');

test('formatTransactionResult: formats add result', () => {
  const result = currencyTransactionService.formatTransactionResult({
    success: true,
    type: 'add',
    formatted: '5s',
    formattedNewBalance: '1g 5s'
  });
  assert(result.includes('Received'));
  assert(result.includes('5s'));
  assert(result.includes('1g 5s'));
});

test('formatTransactionResult: formats remove result', () => {
  const result = currencyTransactionService.formatTransactionResult({
    success: true,
    type: 'remove',
    formatted: '2s 50c',
    formattedNewBalance: '3g'
  });
  assert(result.includes('Spent'));
  assert(result.includes('2s 50c'));
  assert(result.includes('3g'));
});

test('formatTransactionResult: formats transfer result', () => {
  const result = currencyTransactionService.formatTransactionResult({
    success: true,
    type: 'transfer',
    formatted: '1g'
  });
  assert(result.includes('Transferred'));
  assert(result.includes('1g'));
});

test('formatTransactionResult: formats failed result with error', () => {
  const result = currencyTransactionService.formatTransactionResult({
    success: false,
    error: 'Insufficient funds'
  });
  assertEqual(result, 'Insufficient funds');
});

test('formatTransactionResult: handles null result', () => {
  const result = currencyTransactionService.formatTransactionResult(null);
  assertEqual(result, 'Transaction failed.');
});

test('formatTransactionResult: handles failed result without error message', () => {
  const result = currencyTransactionService.formatTransactionResult({
    success: false
  });
  assertEqual(result, 'Transaction failed.');
});

// ==========================================
// Edge Cases & Integration
// ==========================================

console.log('\n--- Edge Cases ---');

asyncTest('addCurrency: large amounts work correctly', async () => {
  const result = await currencyTransactionService.addCurrency(1, 999999, {
    characterData: { id: 1, name: 'Rich', currency_copper: 1 }
  });
  assert(result.success === true);
  assertEqual(result.newBalance, 1000000);
});

asyncTest('removeCurrency: 1 copper edge case', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 1, {
    characterData: { id: 1, name: 'Poor', currency_copper: 1 }
  });
  assert(result.success === true);
  assertEqual(result.newBalance, 0);
});

asyncTest('transferCurrency: 1 copper transfer', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 1, {
    fromCharacterData: { id: 1, name: 'Sender', currency_copper: 1 },
    toCharacterData: { id: 2, name: 'Receiver', currency_copper: 0 }
  });
  assert(result.success === true);
  assertEqual(result.fromNewBalance, 0);
  assertEqual(result.toNewBalance, 1);
});

asyncTest('addCurrency: type field is always add', async () => {
  const result = await currencyTransactionService.addCurrency(1, 100, {
    characterData: { id: 1, name: 'Test', currency_copper: 0 }
  });
  assertEqual(result.type, 'add');
});

asyncTest('removeCurrency: type field is always remove', async () => {
  const result = await currencyTransactionService.removeCurrency(1, 50, {
    characterData: { id: 1, name: 'Test', currency_copper: 100 }
  });
  assertEqual(result.type, 'remove');
});

asyncTest('transferCurrency: type field is always transfer', async () => {
  const result = await currencyTransactionService.transferCurrency(1, 2, 50, {
    fromCharacterData: { id: 1, name: 'A', currency_copper: 100 },
    toCharacterData: { id: 2, name: 'B', currency_copper: 0 }
  });
  assertEqual(result.type, 'transfer');
});

// Wait for all async tests, then print summary
Promise.all(asyncTests).then(() => {
  console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
});
