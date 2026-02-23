/**
 * Tests for Bank Service
 * Tests: TRANSACTION_TYPES, BANK_ERRORS, createAccount, getAccount, hasAccount,
 *        getBalance, deposit, withdraw, transfer, getTransactionHistory,
 *        setConfig, getConfig, formatCurrency, formatBalance,
 *        formatTransactionResult, formatTransactionHistory
 */

const svc = require('../server/services/bankService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function reset() { svc.reset(); }

console.log('\n=== Bank Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports TRANSACTION_TYPES', () => {
  const t = svc.TRANSACTION_TYPES;
  assertEqual(t.DEPOSIT, 'deposit');
  assertEqual(t.WITHDRAWAL, 'withdrawal');
  assertEqual(t.TRANSFER, 'transfer');
  assertEqual(t.INTEREST, 'interest');
  assertEqual(t.FEE, 'fee');
});

test('exports BANK_ERRORS', () => {
  const e = svc.BANK_ERRORS;
  assert(e.ACCOUNT_NOT_FOUND !== undefined);
  assert(e.INSUFFICIENT_BALANCE !== undefined);
  assert(e.INVALID_AMOUNT !== undefined);
  assert(e.EXCEEDS_CAPACITY !== undefined);
});

test('exports required functions', () => {
  const fns = [
    'createAccount', 'getAccount', 'hasAccount', 'getBalance',
    'deposit', 'withdraw', 'transfer',
    'getTransactionHistory', 'setConfig', 'getConfig',
    'formatCurrency', 'formatBalance', 'formatTransactionResult', 'formatTransactionHistory',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// createAccount
// ==========================================
console.log('\n--- createAccount Tests ---');

test('creates account with zero balance', () => {
  reset();
  const result = svc.createAccount('char1');
  assert(result.success);
  assertEqual(result.account.characterId, 'char1');
  assertEqual(result.account.balance, 0);
});

test('creates account with initial balance', () => {
  reset();
  const result = svc.createAccount('char1', 500);
  assert(result.success);
  assertEqual(result.account.balance, 500);
});

test('rejects duplicate account creation', () => {
  reset();
  svc.createAccount('char1');
  const result = svc.createAccount('char1');
  assert(!result.success);
  assert(result.error.includes('already exists'));
});

test('rejects missing characterId', () => {
  reset();
  const result = svc.createAccount(null);
  assert(!result.success);
});

test('rejects negative initial balance', () => {
  reset();
  const result = svc.createAccount('char1', -100);
  assert(!result.success);
});

// ==========================================
// getAccount / hasAccount / getBalance
// ==========================================
console.log('\n--- Account Query Tests ---');

test('getAccount returns account data', () => {
  reset();
  svc.createAccount('char1', 1000);
  const account = svc.getAccount('char1');
  assert(account !== null);
  assertEqual(account.balance, 1000);
  assertEqual(account.characterId, 'char1');
});

test('getAccount returns null for unknown character', () => {
  reset();
  assertEqual(svc.getAccount('unknown'), null);
});

test('hasAccount returns true for existing account', () => {
  reset();
  svc.createAccount('char1');
  assert(svc.hasAccount('char1'));
});

test('hasAccount returns false for non-existing account', () => {
  reset();
  assert(!svc.hasAccount('unknown'));
});

test('getBalance returns balance', () => {
  reset();
  svc.createAccount('char1', 750);
  assertEqual(svc.getBalance('char1'), 750);
});

test('getBalance returns 0 for no account', () => {
  reset();
  assertEqual(svc.getBalance('unknown'), 0);
});

// ==========================================
// deposit
// ==========================================
console.log('\n--- Deposit Tests ---');

test('deposits currency successfully', () => {
  reset();
  svc.createAccount('char1');
  const result = svc.deposit('char1', 500);
  assert(result.success);
  assertEqual(result.deposited, 500);
  assertEqual(result.newBalance, 500);
});

test('auto-creates account on first deposit', () => {
  reset();
  const result = svc.deposit('char_new', 100);
  assert(result.success);
  assert(svc.hasAccount('char_new'));
});

test('accumulates multiple deposits', () => {
  reset();
  svc.deposit('char1', 100);
  svc.deposit('char1', 200);
  assertEqual(svc.getBalance('char1'), 300);
});

test('rejects deposit of 0', () => {
  reset();
  const result = svc.deposit('char1', 0);
  assert(!result.success);
  assert(result.errorCode === svc.BANK_ERRORS.AMOUNT_TOO_SMALL || result.errorCode === svc.BANK_ERRORS.INVALID_AMOUNT);
});

test('rejects negative deposit', () => {
  reset();
  const result = svc.deposit('char1', -100);
  assert(!result.success);
});

test('rejects non-integer deposit', () => {
  reset();
  const result = svc.deposit('char1', 10.5);
  assert(!result.success);
});

test('rejects deposit exceeding max balance', () => {
  reset();
  svc.createAccount('char1');
  const result = svc.deposit('char1', svc.DEFAULT_CONFIG.maxBalance + 1);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.EXCEEDS_CAPACITY);
});

test('rejects deposit with null characterId', () => {
  reset();
  const result = svc.deposit(null, 100);
  assert(!result.success);
});

// ==========================================
// withdraw
// ==========================================
console.log('\n--- Withdrawal Tests ---');

test('withdraws currency successfully', () => {
  reset();
  svc.createAccount('char1', 1000);
  const result = svc.withdraw('char1', 300);
  assert(result.success);
  assertEqual(result.withdrawn, 300);
  assertEqual(result.newBalance, 700);
});

test('allows full balance withdrawal', () => {
  reset();
  svc.createAccount('char1', 500);
  const result = svc.withdraw('char1', 500);
  assert(result.success);
  assertEqual(result.newBalance, 0);
});

test('rejects withdrawal when insufficient funds', () => {
  reset();
  svc.createAccount('char1', 100);
  const result = svc.withdraw('char1', 200);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.INSUFFICIENT_BALANCE);
});

test('rejects withdrawal from non-existent account', () => {
  reset();
  const result = svc.withdraw('unknown', 100);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.ACCOUNT_NOT_FOUND);
});

test('rejects negative withdrawal', () => {
  reset();
  svc.createAccount('char1', 500);
  const result = svc.withdraw('char1', -100);
  assert(!result.success);
});

test('rejects zero withdrawal', () => {
  reset();
  svc.createAccount('char1', 500);
  const result = svc.withdraw('char1', 0);
  assert(!result.success);
});

// ==========================================
// transfer
// ==========================================
console.log('\n--- Transfer Tests ---');

test('transfers currency between accounts', () => {
  reset();
  svc.createAccount('char1', 1000);
  svc.createAccount('char2', 500);
  const result = svc.transfer('char1', 'char2', 300);
  assert(result.success);
  assertEqual(result.transferred, 300);
  assertEqual(svc.getBalance('char1'), 700);
  assertEqual(svc.getBalance('char2'), 800);
});

test('rejects transfer to same account', () => {
  reset();
  svc.createAccount('char1', 1000);
  const result = svc.transfer('char1', 'char1', 100);
  assert(!result.success);
  assert(result.error.includes('same'));
});

test('rejects transfer from non-existent account', () => {
  reset();
  svc.createAccount('char2', 500);
  const result = svc.transfer('unknown', 'char2', 100);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.ACCOUNT_NOT_FOUND);
});

test('rejects transfer to non-existent account', () => {
  reset();
  svc.createAccount('char1', 500);
  const result = svc.transfer('char1', 'unknown', 100);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.ACCOUNT_NOT_FOUND);
});

test('rejects transfer with insufficient funds', () => {
  reset();
  svc.createAccount('char1', 100);
  svc.createAccount('char2');
  const result = svc.transfer('char1', 'char2', 500);
  assert(!result.success);
  assertEqual(result.errorCode, svc.BANK_ERRORS.INSUFFICIENT_BALANCE);
});

test('applies transfer fee when configured', () => {
  reset();
  svc.setConfig({ transferFeePercent: 10 });
  svc.createAccount('char1', 1000);
  svc.createAccount('char2');
  const result = svc.transfer('char1', 'char2', 100);
  assert(result.success);
  assertEqual(result.fee, 10); // 10% of 100
  assertEqual(svc.getBalance('char1'), 890); // 1000 - 100 - 10
  assertEqual(svc.getBalance('char2'), 100); // receives full 100
});

test('no fee when transferFeePercent is 0', () => {
  reset();
  svc.createAccount('char1', 1000);
  svc.createAccount('char2');
  const result = svc.transfer('char1', 'char2', 100);
  assert(result.success);
  assertEqual(result.fee, 0);
});

test('rejects transfer missing fromCharacterId', () => {
  reset();
  const result = svc.transfer(null, 'char2', 100);
  assert(!result.success);
});

test('rejects transfer missing toCharacterId', () => {
  reset();
  svc.createAccount('char1', 500);
  const result = svc.transfer('char1', null, 100);
  assert(!result.success);
});

// ==========================================
// Transaction history
// ==========================================
console.log('\n--- Transaction History Tests ---');

test('records deposit in history', () => {
  reset();
  svc.deposit('char1', 500);
  const history = svc.getTransactionHistory('char1');
  assertEqual(history.length, 1);
  assertEqual(history[0].type, svc.TRANSACTION_TYPES.DEPOSIT);
  assertEqual(history[0].amount, 500);
});

test('records withdrawal in history', () => {
  reset();
  svc.createAccount('char1', 1000);
  svc.withdraw('char1', 200);
  const history = svc.getTransactionHistory('char1');
  // Account creation may not record; find the withdrawal
  const withdrawals = history.filter(t => t.type === svc.TRANSACTION_TYPES.WITHDRAWAL);
  assertEqual(withdrawals.length, 1);
  assertEqual(withdrawals[0].amount, 200);
});

test('records transfer in history for both parties', () => {
  reset();
  svc.createAccount('char1', 1000);
  svc.createAccount('char2');
  svc.transfer('char1', 'char2', 300);
  const fromHistory = svc.getTransactionHistory('char1');
  const toHistory = svc.getTransactionHistory('char2');
  const fromTransfer = fromHistory.find(t => t.type === svc.TRANSACTION_TYPES.TRANSFER);
  const toTransfer = toHistory.find(t => t.type === svc.TRANSACTION_TYPES.TRANSFER);
  assert(fromTransfer !== undefined);
  assert(toTransfer !== undefined);
  assertEqual(fromTransfer.to, 'char2');
  assertEqual(toTransfer.from, 'char1');
});

test('returns empty history for new account', () => {
  reset();
  svc.createAccount('char1');
  const history = svc.getTransactionHistory('char1');
  assertEqual(history.length, 0);
});

test('respects limit parameter', () => {
  reset();
  for (let i = 0; i < 25; i++) {
    svc.deposit('char1', 10);
  }
  const history = svc.getTransactionHistory('char1', 10);
  assertEqual(history.length, 10);
});

test('history includes balance before and after', () => {
  reset();
  svc.createAccount('char1', 500);
  svc.deposit('char1', 100);
  const history = svc.getTransactionHistory('char1');
  const deposit = history.find(t => t.type === svc.TRANSACTION_TYPES.DEPOSIT && t.amount === 100);
  assertEqual(deposit.balanceBefore, 500);
  assertEqual(deposit.balanceAfter, 600);
});

// ==========================================
// Configuration
// ==========================================
console.log('\n--- Configuration Tests ---');

test('getConfig returns default values', () => {
  reset();
  const config = svc.getConfig();
  assert(config.maxBalance > 0);
  assert(config.minTransaction >= 1);
  assertEqual(config.transferFeePercent, 0);
});

test('setConfig updates maxBalance', () => {
  reset();
  svc.setConfig({ maxBalance: 5000000 });
  assertEqual(svc.getConfig().maxBalance, 5000000);
});

test('setConfig updates minTransaction', () => {
  reset();
  svc.setConfig({ minTransaction: 10 });
  assertEqual(svc.getConfig().minTransaction, 10);
});

test('setConfig updates transferFeePercent', () => {
  reset();
  svc.setConfig({ transferFeePercent: 5 });
  assertEqual(svc.getConfig().transferFeePercent, 5);
});

test('setConfig rejects negative values', () => {
  reset();
  const result = svc.setConfig({ maxBalance: -100 });
  assert(!result.success);
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatCurrency formats 0 copper', () => {
  assertEqual(svc.formatCurrency(0), '0 copper');
});

test('formatCurrency formats copper only', () => {
  const result = svc.formatCurrency(50);
  assert(result.includes('50 copper'));
  assert(!result.includes('gold'));
});

test('formatCurrency formats silver', () => {
  const result = svc.formatCurrency(150);
  assert(result.includes('1 silver'));
  assert(result.includes('50 copper'));
});

test('formatCurrency formats gold', () => {
  const result = svc.formatCurrency(10000);
  assert(result.includes('1 gold'));
  assert(!result.includes('silver'));
  assert(!result.includes('copper'));
});

test('formatCurrency formats full gold/silver/copper', () => {
  const result = svc.formatCurrency(12345);
  assert(result.includes('1 gold'));
  assert(result.includes('23 silver'));
  assert(result.includes('45 copper'));
});

test('formatBalance for existing account', () => {
  reset();
  svc.createAccount('char1', 5000);
  const result = svc.formatBalance('char1');
  assert(result.includes('Bank Balance'));
  assert(result.includes('silver') || result.includes('gold') || result.includes('copper'));
});

test('formatBalance for non-existent account', () => {
  reset();
  const result = svc.formatBalance('unknown');
  assert(result.includes('No bank account'));
});

test('formatTransactionResult for deposit', () => {
  reset();
  svc.createAccount('char1');
  const result = svc.deposit('char1', 500);
  const formatted = svc.formatTransactionResult(result, svc.TRANSACTION_TYPES.DEPOSIT);
  assert(formatted.includes('Deposited'));
  assert(formatted.includes('500') || formatted.includes('silver'));
});

test('formatTransactionResult for withdrawal', () => {
  reset();
  svc.createAccount('char1', 1000);
  const result = svc.withdraw('char1', 300);
  const formatted = svc.formatTransactionResult(result, svc.TRANSACTION_TYPES.WITHDRAWAL);
  assert(formatted.includes('Withdrew'));
});

test('formatTransactionResult for failure', () => {
  reset();
  const result = { success: false, error: 'Insufficient funds' };
  const formatted = svc.formatTransactionResult(result, svc.TRANSACTION_TYPES.WITHDRAWAL);
  assertEqual(formatted, 'Insufficient funds');
});

test('formatTransactionHistory for empty history', () => {
  const formatted = svc.formatTransactionHistory([]);
  assert(formatted.includes('No recent'));
});

test('formatTransactionHistory shows transactions', () => {
  reset();
  svc.deposit('char1', 500);
  svc.deposit('char1', 200);
  const history = svc.getTransactionHistory('char1');
  const formatted = svc.formatTransactionHistory(history);
  assert(formatted.includes('DEPOSIT'));
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits DEPOSIT event on deposit', () => {
  reset();
  let eventData = null;
  svc.on(svc.BANK_EVENTS.DEPOSIT, (data) => { eventData = data; });
  svc.deposit('char1', 100);
  assert(eventData !== null);
  assertEqual(eventData.amount, 100);
});

test('emits WITHDRAWAL event on withdrawal', () => {
  reset();
  let eventData = null;
  svc.on(svc.BANK_EVENTS.WITHDRAWAL, (data) => { eventData = data; });
  svc.createAccount('char1', 500);
  svc.withdraw('char1', 200);
  assert(eventData !== null);
  assertEqual(eventData.amount, 200);
});

test('emits TRANSFER event on transfer', () => {
  reset();
  let eventData = null;
  svc.on(svc.BANK_EVENTS.TRANSFER, (data) => { eventData = data; });
  svc.createAccount('char1', 1000);
  svc.createAccount('char2');
  svc.transfer('char1', 'char2', 300);
  assert(eventData !== null);
  assertEqual(eventData.fromCharacterId, 'char1');
  assertEqual(eventData.toCharacterId, 'char2');
  assertEqual(eventData.amount, 300);
});

test('emits ACCOUNT_CREATED on createAccount', () => {
  reset();
  let fired = false;
  svc.on(svc.BANK_EVENTS.ACCOUNT_CREATED, () => { fired = true; });
  svc.createAccount('char1');
  assert(fired);
});

test('off removes event listener', () => {
  reset();
  let count = 0;
  const handler = () => count++;
  svc.on(svc.BANK_EVENTS.DEPOSIT, handler);
  svc.deposit('char1', 100);
  svc.off(svc.BANK_EVENTS.DEPOSIT, handler);
  svc.deposit('char1', 50);
  assertEqual(count, 1);
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('full banking flow: open account, deposit, transfer, withdraw', () => {
  reset();
  // Player 1 opens account and deposits
  svc.createAccount('player1');
  svc.deposit('player1', 10000);
  assertEqual(svc.getBalance('player1'), 10000);

  // Player 2 opens account
  svc.createAccount('player2');

  // Transfer to player 2
  svc.transfer('player1', 'player2', 3000);
  assertEqual(svc.getBalance('player1'), 7000);
  assertEqual(svc.getBalance('player2'), 3000);

  // Withdraw from player 2
  svc.withdraw('player2', 1000);
  assertEqual(svc.getBalance('player2'), 2000);

  // Check history
  const history1 = svc.getTransactionHistory('player1');
  assert(history1.some(t => t.type === svc.TRANSACTION_TYPES.DEPOSIT));
  assert(history1.some(t => t.type === svc.TRANSACTION_TYPES.TRANSFER));
});

test('transfer with fee reduces sender more than receiver gets', () => {
  reset();
  svc.setConfig({ transferFeePercent: 5 });
  svc.createAccount('rich', 10000);
  svc.createAccount('poor');
  svc.transfer('rich', 'poor', 1000);
  const richBalance = svc.getBalance('rich');
  const poorBalance = svc.getBalance('poor');
  // Sender: 10000 - 1000 - 50 (5% fee) = 8950
  // Receiver: 1000 (no fee deducted from receiver)
  assertEqual(richBalance, 8950);
  assertEqual(poorBalance, 1000);
});

test('reset clears all accounts and history', () => {
  svc.createAccount('charX', 500);
  svc.deposit('charX', 100);
  svc.reset();
  assert(!svc.hasAccount('charX'));
  assertEqual(svc.getBalance('charX'), 0);
  assertEqual(svc.getTransactionHistory('charX').length, 0);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
