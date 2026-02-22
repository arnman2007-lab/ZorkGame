/**
 * Tests for Guild Bank Service
 * Covers: getGuildBank, depositToGuildBank, withdrawFromGuildBank, moveGuildBankItem
 */

const guildService = require('../server/services/guildService');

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

// Helper: create a guild, return guildId (leaderId = 1)
function createTestGuild(leaderId = 1, name = 'Test Guild', tag = 'TG') {
  const r = guildService.createGuild(leaderId, { name, tag, leaderData: { name: `Leader${leaderId}` } });
  if (!r.success) throw new Error(`createGuild failed: ${r.error}`);
  return r.guildId;
}

// Helper: add a member with a given rank directly
function addMember(guildId, characterId, characterName, rankName = 'Member') {
  const guild = guildService.getGuildById(guildId);
  guild.members.push({ characterId, characterName, rankName, joinedAt: Date.now() });
  guildService._registerTestGuild(guild);
}

// Helper: default item data
function makeItem(overrides = {}) {
  return { itemId: 101, itemName: 'Iron Sword', quantity: 1, ...overrides };
}

console.log('\n=== Guild Bank Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports bank functions', () => {
  const fns = ['getGuildBank', 'depositToGuildBank', 'withdrawFromGuildBank', 'moveGuildBankItem'];
  for (const fn of fns) assert(typeof guildService[fn] === 'function', `Missing: ${fn}`);
});

test('GUILD_RESULTS has bank codes', () => {
  const r = guildService.GUILD_RESULTS;
  assert(r.BANK_FULL === 'bank_full');
  assert(r.BANK_SLOT_EMPTY === 'bank_slot_empty');
  assert(r.NO_BANK_PERMISSION === 'no_bank_permission');
  assert(r.INVALID_QUANTITY === 'invalid_quantity');
  assert(r.INVALID_ITEM === 'invalid_item');
  assert(r.SAME_SLOT === 'same_slot');
});

test('GUILD_EVENTS has bank events', () => {
  const e = guildService.GUILD_EVENTS;
  assert(e.ITEM_DEPOSITED === 'item_deposited');
  assert(e.ITEM_WITHDRAWN === 'item_withdrawn');
  assert(e.ITEM_MOVED === 'item_moved');
});

test('new guild starts with empty bank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const guild = guildService.getGuildById(guildId);
  assert(Array.isArray(guild.bank));
  assertEqual(guild.bank.length, 0);
});

test('new guild has DEFAULT_BANK_CAPACITY', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const guild = guildService.getGuildById(guildId);
  assertEqual(guild.bankCapacity, guildService.DEFAULT_BANK_CAPACITY);
});

// ==========================================
// getGuildBank
// ==========================================
console.log('\n--- getGuildBank Tests ---');

test('Guild Master can view the bank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildBank(guildId, 1);
  assert(r.success, r.error);
  assert(Array.isArray(r.bank));
  assertEqual(r.slotsUsed, 0);
  assertEqual(r.capacity, guildService.DEFAULT_BANK_CAPACITY);
});

test('Officer (canBank=true) can view the bank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Bob', 'Officer');
  const r = guildService.getGuildBank(guildId, 2);
  assert(r.success, r.error);
});

test('Member (canBank=false) cannot view the bank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.getGuildBank(guildId, 2);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_BANK_PERMISSION);
});

test('fails for unknown guild', () => {
  guildService.reset();
  const r = guildService.getGuildBank('guild_99999_1', 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.GUILD_NOT_FOUND);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.getGuildBank(guildId, 99);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.getGuildBank('g1', 0);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

// ==========================================
// depositToGuildBank
// ==========================================
console.log('\n--- depositToGuildBank Tests ---');

test('Guild Master can deposit an item', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, makeItem());
  assert(r.success, r.error);
  assertEqual(r.slotPosition, 1);
  assert(r.message.includes('Iron Sword'));
});

test('deposit appears in bank', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.bank.length, 1);
  assertEqual(bankResult.bank[0].itemName, 'Iron Sword');
  assertEqual(bankResult.bank[0].quantity, 1);
});

test('slotsUsed increases after deposit', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 102, itemName: 'Shield' }));
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.slotsUsed, 2);
});

test('slots are assigned sequentially', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r1 = guildService.depositToGuildBank(guildId, 1, makeItem());
  const r2 = guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 102, itemName: 'Shield' }));
  assertEqual(r1.slotPosition, 1);
  assertEqual(r2.slotPosition, 2);
});

test('depositor info is recorded', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.bank[0].depositedByCharacterId, 1);
  assert(typeof bankResult.bank[0].depositedAt === 'number');
});

test('deposit with explicit quantity', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 10 }));
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.bank[0].quantity, 10);
});

test('emits ITEM_DEPOSITED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.ITEM_DEPOSITED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  assert(fired);
});

test('fails when bank is full', () => {
  guildService.reset();
  guildService.configure({ bankCapacity: 2 });
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 101, itemName: 'Item 1' }));
  guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 102, itemName: 'Item 2' }));
  const r = guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 103, itemName: 'Item 3' }));
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.BANK_FULL);
});

test('Member (canBank=false) cannot deposit', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  const r = guildService.depositToGuildBank(guildId, 2, makeItem());
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_BANK_PERMISSION);
});

test('fails for missing itemId', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, { itemName: 'Test' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_ITEM);
});

test('fails for negative itemId', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, { itemId: -1, itemName: 'Test' });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_ITEM);
});

test('fails for missing itemName', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, { itemId: 101 });
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_ITEM);
});

test('fails for invalid quantity (0)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 0 }));
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_QUANTITY);
});

test('fails for invalid quantity (negative)', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: -5 }));
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_QUANTITY);
});

test('fails for null itemData', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 1, null);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_ITEM);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.depositToGuildBank('g1', 0, makeItem());
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.depositToGuildBank(guildId, 99, makeItem());
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

// ==========================================
// withdrawFromGuildBank
// ==========================================
console.log('\n--- withdrawFromGuildBank Tests ---');

test('Guild Master can withdraw all of an item', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 5 }));
  const r = guildService.withdrawFromGuildBank(guildId, 1, 1);
  assert(r.success, r.error);
  assertEqual(r.item.quantity, 5);
  assertEqual(r.item.itemName, 'Iron Sword');
});

test('slot is removed after full withdrawal', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  guildService.withdrawFromGuildBank(guildId, 1, 1);
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.slotsUsed, 0);
});

test('can withdraw partial quantity', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 10 }));
  const r = guildService.withdrawFromGuildBank(guildId, 1, 1, 3);
  assert(r.success, r.error);
  assertEqual(r.item.quantity, 3);
  // Slot should still exist with 7 remaining
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.bank[0].quantity, 7);
});

test('slot remains after partial withdrawal', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 5 }));
  guildService.withdrawFromGuildBank(guildId, 1, 1, 2);
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.slotsUsed, 1);
  assertEqual(bankResult.bank[0].quantity, 3);
});

test('emits ITEM_WITHDRAWN event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.ITEM_WITHDRAWN, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  guildService.withdrawFromGuildBank(guildId, 1, 1);
  assert(fired);
});

test('fails for empty slot', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.withdrawFromGuildBank(guildId, 1, 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.BANK_SLOT_EMPTY);
});

test('fails when quantity exceeds slot quantity', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 3 }));
  const r = guildService.withdrawFromGuildBank(guildId, 1, 1, 10);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_QUANTITY);
});

test('fails for quantity = 0', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ quantity: 5 }));
  const r = guildService.withdrawFromGuildBank(guildId, 1, 1, 0);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_QUANTITY);
});

test('Member (canBank=false) cannot withdraw', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.depositToGuildBank(guildId, 1, makeItem());
  const r = guildService.withdrawFromGuildBank(guildId, 2, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_BANK_PERMISSION);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.withdrawFromGuildBank('g1', 0, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.withdrawFromGuildBank(guildId, 99, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

// ==========================================
// moveGuildBankItem
// ==========================================
console.log('\n--- moveGuildBankItem Tests ---');

test('can move item to empty slot', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem()); // slot 1
  const r = guildService.moveGuildBankItem(guildId, 1, 1, 5);
  assert(r.success, r.error);
  const bankResult = guildService.getGuildBank(guildId, 1);
  assertEqual(bankResult.bank[0].slotPosition, 5);
});

test('can swap two items', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 101, itemName: 'Sword' }));     // slot 1
  guildService.depositToGuildBank(guildId, 1, makeItem({ itemId: 102, itemName: 'Shield' }));    // slot 2
  const r = guildService.moveGuildBankItem(guildId, 1, 1, 2);
  assert(r.success, r.error);
  const bankResult = guildService.getGuildBank(guildId, 1);
  const slot1 = bankResult.bank.find(s => s.slotPosition === 1);
  const slot2 = bankResult.bank.find(s => s.slotPosition === 2);
  assertEqual(slot1.itemName, 'Shield');
  assertEqual(slot2.itemName, 'Sword');
});

test('emits ITEM_MOVED event', () => {
  guildService.reset();
  let fired = false;
  guildService.on(guildService.GUILD_EVENTS.ITEM_MOVED, () => { fired = true; });
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  guildService.moveGuildBankItem(guildId, 1, 1, 5);
  assert(fired);
});

test('fails for same slot', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  guildService.depositToGuildBank(guildId, 1, makeItem());
  const r = guildService.moveGuildBankItem(guildId, 1, 1, 1);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.SAME_SLOT);
});

test('fails for empty source slot', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.moveGuildBankItem(guildId, 1, 5, 10);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.BANK_SLOT_EMPTY);
});

test('Member (canBank=false) cannot move items', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  addMember(guildId, 2, 'Alice', 'Member');
  guildService.depositToGuildBank(guildId, 1, makeItem());
  const r = guildService.moveGuildBankItem(guildId, 2, 1, 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NO_BANK_PERMISSION);
});

test('fails for invalid character ID', () => {
  guildService.reset();
  const r = guildService.moveGuildBankItem('g1', 0, 1, 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.INVALID_CHARACTER);
});

test('fails for non-member', () => {
  guildService.reset();
  const guildId = createTestGuild(1);
  const r = guildService.moveGuildBankItem(guildId, 99, 1, 5);
  assert(!r.success);
  assertEqual(r.errorCode, guildService.GUILD_RESULTS.NOT_IN_GUILD);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
