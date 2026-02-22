/**
 * Tests for NPC Loot Table Service
 * Covers: registerLootTable, getLootTable, getLootTableForNpc,
 *         generateLoot, getAllLootTables, hasLootTable
 */

const npcLootTableService = require('../server/services/npcLootTableService');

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

// Deterministic RNG helpers
const alwaysDrop = () => 0;    // rng() <= chance always true (chance > 0)
const neverDrop = () => 1;     // rng() <= chance always false

function makeTableData(overrides = {}) {
  return {
    npcId: 1,
    entries: [
      { itemType: 'goblin_ear', chance: 0.5, minQty: 1, maxQty: 2 },
      { itemType: 'rusty_dagger', chance: 0.1, minQty: 1, maxQty: 1 }
    ],
    guaranteedItems: [],
    currencyMin: 1,
    currencyMax: 10,
    ...overrides
  };
}

console.log('\n=== NPC Loot Table Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports LOOT_RESULTS', () => {
  const r = npcLootTableService.LOOT_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.TABLE_NOT_FOUND === 'table_not_found');
  assert(r.INVALID_DATA === 'invalid_data');
  assert(r.INVALID_NPC === 'invalid_npc');
});

test('exports LOOT_EVENTS', () => {
  const e = npcLootTableService.LOOT_EVENTS;
  assert(e.TABLE_REGISTERED === 'table_registered');
  assert(e.LOOT_GENERATED === 'loot_generated');
});

test('exports all required functions', () => {
  const fns = ['registerLootTable', 'getLootTable', 'getLootTableForNpc',
    'getAllLootTables', 'hasLootTable', 'generateLoot', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcLootTableService[fn] === 'function', `Missing: ${fn}`);
});

// ==========================================
// registerLootTable
// ==========================================
console.log('\n--- registerLootTable Tests ---');

test('fails for null data', () => {
  const r = npcLootTableService.registerLootTable(null);
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.INVALID_DATA);
});

test('fails for invalid npcId', () => {
  const r = npcLootTableService.registerLootTable({ npcId: 0, entries: [] });
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.INVALID_NPC);
});

test('fails for entry with no itemType', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [{ chance: 0.5 }]
  });
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.INVALID_DATA);
});

test('fails for entry with chance out of range', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [{ itemType: 'sword', chance: 1.5 }]
  });
  assert(!r.success);
});

test('fails for entry with minQty < 1', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [{ itemType: 'sword', chance: 0.5, minQty: 0, maxQty: 1 }]
  });
  assert(!r.success);
});

test('fails for entry with maxQty < minQty', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [{ itemType: 'sword', chance: 0.5, minQty: 5, maxQty: 2 }]
  });
  assert(!r.success);
});

test('fails for guaranteed item without itemType', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [],
    guaranteedItems: [{ qty: 1 }]
  });
  assert(!r.success);
});

test('fails for guaranteed item with qty < 1', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [],
    guaranteedItems: [{ itemType: 'key', qty: 0 }]
  });
  assert(!r.success);
});

test('fails for currencyMax < currencyMin', () => {
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [],
    currencyMin: 10,
    currencyMax: 5
  });
  assert(!r.success);
});

test('registers valid loot table', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.registerLootTable(makeTableData());
  assert(r.success, r.reason);
  assert(typeof r.table.id === 'string');
  assertEqual(r.table.npcId, 1);
  assertEqual(r.table.entries.length, 2);
});

test('registers table with no entries (empty loot)', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.registerLootTable({ npcId: 1, entries: [] });
  assert(r.success);
  assertEqual(r.table.entries.length, 0);
});

test('registers with guaranteed items', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [],
    guaranteedItems: [{ itemType: 'quest_key', qty: 1 }]
  });
  assert(r.success);
  assertEqual(r.table.guaranteedItems.length, 1);
});

test('defaults minQty/maxQty to 1 if not provided', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [{ itemType: 'coin', chance: 0.5 }]
  });
  assert(r.success);
  assertEqual(r.table.entries[0].minQty, 1);
  assertEqual(r.table.entries[0].maxQty, 1);
});

// ==========================================
// getLootTable / getLootTableForNpc
// ==========================================
console.log('\n--- getLootTable / getLootTableForNpc Tests ---');

test('getLootTable fails for unknown id', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.getLootTable('loot_table_9999');
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.TABLE_NOT_FOUND);
});

test('getLootTable returns registered table', () => {
  npcLootTableService.reset();
  const reg = npcLootTableService.registerLootTable(makeTableData());
  const r = npcLootTableService.getLootTable(reg.table.id);
  assert(r.success);
  assertEqual(r.table.id, reg.table.id);
});

test('getLootTableForNpc fails when no table', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.getLootTableForNpc(99);
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.TABLE_NOT_FOUND);
});

test('getLootTableForNpc returns table for NPC', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 5 }));
  const r = npcLootTableService.getLootTableForNpc(5);
  assert(r.success);
  assertEqual(r.table.npcId, 5);
});

// ==========================================
// hasLootTable
// ==========================================
console.log('\n--- hasLootTable Tests ---');

test('returns false when no table for NPC', () => {
  npcLootTableService.reset();
  assertEqual(npcLootTableService.hasLootTable(99), false);
});

test('returns true when table registered', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 3 }));
  assertEqual(npcLootTableService.hasLootTable(3), true);
});

// ==========================================
// generateLoot
// ==========================================
console.log('\n--- generateLoot Tests ---');

test('fails for invalid npcId', () => {
  const r = npcLootTableService.generateLoot(0);
  assert(!r.success);
  assertEqual(r.errorCode, npcLootTableService.LOOT_RESULTS.INVALID_NPC);
});

test('returns empty drops for NPC with no loot table (not error)', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.generateLoot(999);
  assert(r.success);
  assertEqual(r.drops.length, 0);
  assertEqual(r.currency, 0);
});

test('drops all entries when rng always rolls low (alwaysDrop)', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 1 }));
  const r = npcLootTableService.generateLoot(1, { rng: alwaysDrop });
  assert(r.success);
  assertEqual(r.drops.length, 2);
  assert(r.drops.some(d => d.itemType === 'goblin_ear'));
  assert(r.drops.some(d => d.itemType === 'rusty_dagger'));
});

test('drops no entries when rng always rolls high (neverDrop)', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 1 }));
  const r = npcLootTableService.generateLoot(1, { rng: neverDrop });
  assert(r.success);
  assertEqual(r.drops.length, 0);
});

test('guaranteed items always dropped regardless of rng', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable({
    npcId: 1,
    entries: [],
    guaranteedItems: [{ itemType: 'goblin_badge', qty: 1 }]
  });
  const r = npcLootTableService.generateLoot(1, { rng: neverDrop });
  assert(r.success);
  assertEqual(r.drops.length, 1);
  assertEqual(r.drops[0].itemType, 'goblin_badge');
  assertEqual(r.drops[0].guaranteed, true);
});

test('currency rolls within range', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable({ npcId: 1, entries: [], currencyMin: 5, currencyMax: 5 });
  const r = npcLootTableService.generateLoot(1, { rng: alwaysDrop });
  assert(r.success);
  assertEqual(r.currency, 5);
});

test('currency is 0 when currencyMin and currencyMax are 0', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable({ npcId: 1, entries: [], currencyMin: 0, currencyMax: 0 });
  const r = npcLootTableService.generateLoot(1, { rng: alwaysDrop });
  assert(r.success);
  assertEqual(r.currency, 0);
});

test('luckMultiplier=0 prevents all drops', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 1 }));
  // With luck=0, adjustedChance = 0, rng() <= 0 only if rng returns exactly 0
  // alwaysDrop returns 0, so 0 <= 0 = true — use a slightly different rng
  const rng = () => 0.001; // above 0
  const r = npcLootTableService.generateLoot(1, { rng, luckMultiplier: 0 });
  assert(r.success);
  assertEqual(r.drops.length, 0);
});

test('luckMultiplier=2 doubles chances (capped at 1)', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable({ npcId: 1, entries: [{ itemType: 'rare_gem', chance: 0.6 }] });
  // With luck=2, adjustedChance = min(1, 1.2) = 1.0, rng() <= 1.0 always true
  const r = npcLootTableService.generateLoot(1, { rng: () => 0.99, luckMultiplier: 2 });
  assert(r.success);
  assertEqual(r.drops.length, 1);
});

test('non-guaranteed drops marked as guaranteed=false', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable({ npcId: 1, entries: [{ itemType: 'coin', chance: 1.0 }] });
  const r = npcLootTableService.generateLoot(1, { rng: alwaysDrop });
  assert(r.success);
  assertEqual(r.drops[0].guaranteed, false);
});

// ==========================================
// getAllLootTables
// ==========================================
console.log('\n--- getAllLootTables Tests ---');

test('returns empty initially', () => {
  npcLootTableService.reset();
  const r = npcLootTableService.getAllLootTables();
  assertEqual(r.total, 0);
});

test('returns all registered tables', () => {
  npcLootTableService.reset();
  npcLootTableService.registerLootTable(makeTableData({ npcId: 1 }));
  npcLootTableService.registerLootTable(makeTableData({ npcId: 2 }));
  const r = npcLootTableService.getAllLootTables();
  assertEqual(r.total, 2);
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits TABLE_REGISTERED on registerLootTable', () => {
  npcLootTableService.reset();
  let fired = null;
  npcLootTableService.on(npcLootTableService.LOOT_EVENTS.TABLE_REGISTERED, (d) => { fired = d; });
  npcLootTableService.registerLootTable(makeTableData({ npcId: 7 }));
  assert(fired !== null);
  assertEqual(fired.npcId, 7);
});

test('emits LOOT_GENERATED on generateLoot', () => {
  npcLootTableService.reset();
  let fired = null;
  npcLootTableService.on(npcLootTableService.LOOT_EVENTS.LOOT_GENERATED, (d) => { fired = d; });
  npcLootTableService.registerLootTable(makeTableData({ npcId: 1 }));
  npcLootTableService.generateLoot(1, { rng: alwaysDrop });
  assert(fired !== null);
  assertEqual(fired.npcId, 1);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
