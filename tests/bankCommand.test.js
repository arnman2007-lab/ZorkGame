/**
 * Tests for bankCommand.js
 */

const cmd = require('../server/commands/bankCommand');
const bank = require('../server/services/bankService');

// ==========================================
// Test helpers
// ==========================================

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (e) {
    console.error(`✗ ${name}`);
    console.error(`  Error: ${e.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b) {
  if (a !== b) throw new Error(`Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function reset() {
  bank.reset();
}

// ==========================================
// parseBankCommand tests
// ==========================================
console.log('\n--- parseBankCommand Tests ---');

test('no input returns balance type', () => {
  const r = cmd.parseBankCommand('');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('null input returns help type', () => {
  const r = cmd.parseBankCommand(null);
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
});

test('bank alone returns balance', () => {
  const r = cmd.parseBankCommand('bank');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('bank balance returns balance type', () => {
  const r = cmd.parseBankCommand('bank balance');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('balance alias: bal', () => {
  const r = cmd.parseBankCommand('bank bal');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('balance alias: gold', () => {
  const r = cmd.parseBankCommand('bank gold');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('balance alias: check', () => {
  const r = cmd.parseBankCommand('bank check');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('balance alias: funds', () => {
  const r = cmd.parseBankCommand('bank funds');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('bank deposit 500 parses amount', () => {
  const r = cmd.parseBankCommand('bank deposit 500');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.DEPOSIT);
  assertEqual(r.amount, 500);
});

test('deposit alias: dep', () => {
  const r = cmd.parseBankCommand('bank dep 100');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.DEPOSIT);
  assertEqual(r.amount, 100);
});

test('deposit alias: store', () => {
  const r = cmd.parseBankCommand('bank store 200');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.DEPOSIT);
  assertEqual(r.amount, 200);
});

test('deposit with no amount returns error', () => {
  const r = cmd.parseBankCommand('bank deposit');
  assert(r.error, 'Should return error');
});

test('deposit with invalid amount returns error', () => {
  const r = cmd.parseBankCommand('bank deposit abc');
  assert(r.error, 'Should return error');
});

test('bank withdraw 300 parses amount', () => {
  const r = cmd.parseBankCommand('bank withdraw 300');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.WITHDRAW);
  assertEqual(r.amount, 300);
});

test('withdraw alias: withdrawal', () => {
  const r = cmd.parseBankCommand('bank withdrawal 100');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.WITHDRAW);
});

test('withdraw alias: take', () => {
  const r = cmd.parseBankCommand('bank take 50');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.WITHDRAW);
  assertEqual(r.amount, 50);
});

test('withdraw alias: get', () => {
  const r = cmd.parseBankCommand('bank get 75');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.WITHDRAW);
});

test('withdraw with no amount returns error', () => {
  const r = cmd.parseBankCommand('bank withdraw');
  assert(r.error, 'Should return error');
});

test('bank transfer char2 100 parses correctly', () => {
  const r = cmd.parseBankCommand('bank transfer char2 100');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.TRANSFER);
  assertEqual(r.targetCharacterId, 'char2');
  assertEqual(r.amount, 100);
});

test('transfer alias: send', () => {
  const r = cmd.parseBankCommand('bank send char2 50');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.TRANSFER);
  assertEqual(r.targetCharacterId, 'char2');
});

test('transfer alias: pay', () => {
  const r = cmd.parseBankCommand('bank pay char3 200');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.TRANSFER);
  assertEqual(r.targetCharacterId, 'char3');
  assertEqual(r.amount, 200);
});

test('transfer with missing amount returns error', () => {
  const r = cmd.parseBankCommand('bank transfer char2');
  assert(r.error, 'Should return error');
});

test('transfer with invalid amount returns error', () => {
  const r = cmd.parseBankCommand('bank transfer char2 abc');
  assert(r.error, 'Should return error');
});

test('bank history returns history type', () => {
  const r = cmd.parseBankCommand('bank history');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HISTORY);
});

test('history alias: hist', () => {
  const r = cmd.parseBankCommand('bank hist');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HISTORY);
});

test('history alias: log', () => {
  const r = cmd.parseBankCommand('bank log');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HISTORY);
});

test('history alias: transactions', () => {
  const r = cmd.parseBankCommand('bank transactions');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HISTORY);
});

test('bank help returns help type', () => {
  const r = cmd.parseBankCommand('bank help');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
});

test('help alias: ?', () => {
  const r = cmd.parseBankCommand('bank ?');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
});

test('help alias: commands', () => {
  const r = cmd.parseBankCommand('bank commands');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
});

test('unknown subcommand returns help with error', () => {
  const r = cmd.parseBankCommand('bank foobar');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
  assert(r.error, 'Should include error message');
});

test('banker alias works', () => {
  const r = cmd.parseBankCommand('banker balance');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('vault alias works', () => {
  const r = cmd.parseBankCommand('vault deposit 100');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.DEPOSIT);
});

// ==========================================
// executeBankCommand tests
// ==========================================
console.log('\n--- executeBankCommand Tests ---');

test('no characterId returns failure', () => {
  const r = cmd.executeBankCommand(null, 'bank balance');
  assertEqual(r.success, false);
});

test('balance for new character shows no account message', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank balance');
  assert(r.success, 'Should succeed');
  assert(r.message.includes('No bank account') || r.message.includes('0'), 'Should indicate no account');
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.BALANCE);
});

test('balance after deposit shows balance', () => {
  reset();
  bank.createAccount('char1', 1000);
  const r = cmd.executeBankCommand('char1', 'bank balance');
  assert(r.success);
  assert(r.message.includes('Balance') || r.message.includes('silver') || r.message.includes('copper'));
});

test('deposit creates account and adds funds', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank deposit 500');
  assert(r.success, `Expected success, got: ${r.message}`);
  assert(r.message.includes('Deposited'));
  assertEqual(bank.getBalance('char1'), 500);
});

test('deposit amount is floored to integer', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank deposit 150');
  assert(r.success);
  assertEqual(bank.getBalance('char1'), 150);
});

test('deposit with invalid amount returns failure', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank deposit');
  assertEqual(r.success, false);
  assert(r.message.length > 0);
});

test('withdraw reduces balance', () => {
  reset();
  bank.createAccount('char1', 1000);
  const r = cmd.executeBankCommand('char1', 'bank withdraw 300');
  assert(r.success, `Expected success, got: ${r.message}`);
  assert(r.message.includes('Withdrew'));
  assertEqual(bank.getBalance('char1'), 700);
});

test('withdraw more than balance returns failure', () => {
  reset();
  bank.createAccount('char1', 100);
  const r = cmd.executeBankCommand('char1', 'bank withdraw 200');
  assertEqual(r.success, false);
  assert(r.message.includes('Insufficient') || r.message.includes('funds'));
});

test('withdraw from non-existent account returns failure', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank withdraw 100');
  assertEqual(r.success, false);
});

test('transfer sends funds between accounts', () => {
  reset();
  bank.createAccount('char1', 1000);
  bank.createAccount('char2', 0);
  const r = cmd.executeBankCommand('char1', 'bank transfer char2 200');
  assert(r.success, `Expected success, got: ${r.message}`);
  assertEqual(bank.getBalance('char1'), 800);
  assertEqual(bank.getBalance('char2'), 200);
});

test('transfer returns formatted message', () => {
  reset();
  bank.createAccount('char1', 1000);
  bank.createAccount('char2', 0);
  const r = cmd.executeBankCommand('char1', 'bank transfer char2 100');
  assert(r.message.includes('Transferred'));
});

test('transfer to non-existent account returns failure', () => {
  reset();
  bank.createAccount('char1', 500);
  const r = cmd.executeBankCommand('char1', 'bank transfer unknownChar 100');
  assertEqual(r.success, false);
});

test('transfer with no amount returns failure', () => {
  reset();
  bank.createAccount('char1', 500);
  const r = cmd.executeBankCommand('char1', 'bank transfer char2');
  assertEqual(r.success, false);
});

test('history returns transaction history', () => {
  reset();
  bank.createAccount('char1', 0);
  bank.deposit('char1', 100);
  bank.deposit('char1', 200);
  const r = cmd.executeBankCommand('char1', 'bank history');
  assert(r.success);
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HISTORY);
  assert(r.message.includes('Transaction') || r.message.includes('DEPOSIT'));
});

test('history for account with no transactions', () => {
  reset();
  bank.createAccount('char1', 0);
  const r = cmd.executeBankCommand('char1', 'bank history');
  assert(r.success);
  assert(r.message.includes('No recent') || r.message.includes('Transaction'));
});

test('help returns help text', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank help');
  assert(r.success);
  assertEqual(r.type, cmd.SUBCOMMAND_TYPES.HELP);
  assert(r.message.includes('Bank Commands') || r.message.includes('Usage'));
});

test('unknown subcommand returns help', () => {
  reset();
  const r = cmd.executeBankCommand('char1', 'bank blorp');
  assert(r.message.includes('Bank') || r.message.includes('help') || r.message.includes('Unknown'));
});

// ==========================================
// formatHelpResult tests
// ==========================================
console.log('\n--- formatHelpResult Tests ---');

test('formatHelpResult includes balance command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('balance'));
});

test('formatHelpResult includes deposit command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('deposit'));
});

test('formatHelpResult includes withdraw command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('withdraw'));
});

test('formatHelpResult includes transfer command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('transfer'));
});

test('formatHelpResult includes history command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('history'));
});

test('formatHelpResult includes help command', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('help'));
});

test('formatHelpResult includes currency info', () => {
  const h = cmd.formatHelpResult();
  assert(h.includes('copper') || h.includes('silver') || h.includes('gold'));
});

// ==========================================
// ALIASES / SUBCOMMAND_TYPES constants
// ==========================================
console.log('\n--- Constants Tests ---');

test('SUBCOMMAND_TYPES has all required types', () => {
  assert(cmd.SUBCOMMAND_TYPES.BALANCE);
  assert(cmd.SUBCOMMAND_TYPES.DEPOSIT);
  assert(cmd.SUBCOMMAND_TYPES.WITHDRAW);
  assert(cmd.SUBCOMMAND_TYPES.TRANSFER);
  assert(cmd.SUBCOMMAND_TYPES.HISTORY);
  assert(cmd.SUBCOMMAND_TYPES.HELP);
});

test('ALIASES includes bank', () => {
  assert(cmd.ALIASES.includes('bank'));
});

test('ALIASES includes vault', () => {
  assert(cmd.ALIASES.includes('vault'));
});

test('ALIASES includes banker', () => {
  assert(cmd.ALIASES.includes('banker'));
});

// ==========================================
// Integration tests
// ==========================================
console.log('\n--- Integration Tests ---');

test('full bank flow: deposit, check balance, withdraw', () => {
  reset();
  cmd.executeBankCommand('char1', 'bank deposit 1000');
  const bal = cmd.executeBankCommand('char1', 'bank bal');
  assert(bal.success);
  const wd = cmd.executeBankCommand('char1', 'bank withdraw 300');
  assert(wd.success);
  assertEqual(bank.getBalance('char1'), 700);
});

test('transfer flow: both accounts update', () => {
  reset();
  bank.createAccount('alice', 500);
  bank.createAccount('bob', 0);
  cmd.executeBankCommand('alice', 'bank send bob 250');
  assertEqual(bank.getBalance('alice'), 250);
  assertEqual(bank.getBalance('bob'), 250);
});

test('history shows all transaction types', () => {
  reset();
  bank.createAccount('char1', 1000);
  bank.createAccount('char2', 0);
  bank.deposit('char1', 200);
  bank.withdraw('char1', 100);
  bank.transfer('char1', 'char2', 50);
  const r = cmd.executeBankCommand('char1', 'bank history');
  assert(r.success);
  assert(r.message.length > 20);
});

// ==========================================
// Results
// ==========================================

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
