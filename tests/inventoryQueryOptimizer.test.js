/**
 * Tests for inventoryQueryOptimizer
 *
 * Verifies that the optimized single-JOIN query functions:
 *  - export the expected API
 *  - return correct error codes for validation / not-found / forbidden cases
 *  - return the right shape when a mock DB provides data
 *  - delegate JSON parsing to parseInventoryItem correctly
 */

'use strict';

const assert = require('assert');

// ── Test runner ───────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

// ── DB mock helpers ───────────────────────────────────────────────────────────

/**
 * Temporarily replace require('../server/database') with a mock.
 * Returns a restore function.
 */
function mockDb(mockModule) {
  const resolvedPath = require.resolve('../server/database');
  const original = require.cache[resolvedPath];
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports: mockModule
  };
  return () => {
    if (original) {
      require.cache[resolvedPath] = original;
    } else {
      delete require.cache[resolvedPath];
    }
    // Also purge the optimizer so it picks up the restored DB on next require
    const optimizerPath = require.resolve('../server/services/inventoryQueryOptimizer');
    delete require.cache[optimizerPath];
  };
}

/** Build a minimal inventory row as the DB would return it. */
function makeRow(overrides = {}) {
  return {
    char_id: 1,
    char_name: 'TestChar',
    user_id: 42,
    inventory_id: 10,
    item_id: 5,
    quantity: 1,
    equipped: false,
    slot_position: 0,
    added_at: new Date(),
    updated_at: new Date(),
    name: 'Sword',
    description: 'A sharp sword',
    type: 'weapon',
    weight: '2.5',
    value_copper: 100,
    stats_json: '{"attack":10}',
    ...overrides
  };
}

/** Character row with no inventory (LEFT JOIN returns NULLs). */
function emptyInventoryRow(overrides = {}) {
  return {
    char_id: 1,
    char_name: 'TestChar',
    user_id: 42,
    inventory_id: null,
    item_id: null,
    quantity: null,
    equipped: null,
    slot_position: null,
    added_at: null,
    updated_at: null,
    name: null,
    description: null,
    type: null,
    weight: null,
    value_copper: null,
    stats_json: null,
    ...overrides
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const tests = [

  // ── exports ────────────────────────────────────────────────────────────────
  test('exports expected functions', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    assert.strictEqual(typeof mod.getInventoryOptimized, 'function');
    assert.strictEqual(typeof mod.getEquippedItemsOptimized, 'function');
    assert.strictEqual(typeof mod.getInventoryByTypeOptimized, 'function');
    assert.strictEqual(typeof mod.getCharacterInventorySummary, 'function');
  }),

  // ── getInventoryOptimized ──────────────────────────────────────────────────
  test('getInventoryOptimized: invalid characterId returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getInventoryOptimized('bad', 1);
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getInventoryOptimized: null characterId returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getInventoryOptimized(null, 1);
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getInventoryOptimized: empty DB result returns NOT_FOUND', async () => {
    const restore = mockDb({ query: async () => [], queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryOptimized(1, 42);
      assert.strictEqual(res.code, 'NOT_FOUND');
    } finally {
      restore();
    }
  }),

  test('getInventoryOptimized: mismatched userId returns FORBIDDEN', async () => {
    const rows = [makeRow({ user_id: 99 })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryOptimized(1, 42);
      assert.strictEqual(res.code, 'FORBIDDEN');
    } finally {
      restore();
    }
  }),

  test('getInventoryOptimized: returns correct shape with items', async () => {
    const rows = [makeRow(), makeRow({ inventory_id: 11, item_id: 6, slot_position: 1 })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryOptimized(1, 42);
      assert.strictEqual(res.characterId, 1);
      assert.strictEqual(res.characterName, 'TestChar');
      assert.strictEqual(res.count, 2);
      assert.ok(Array.isArray(res.items));
      assert.ok(res.stats, 'stats should be present');
    } finally {
      restore();
    }
  }),

  test('getInventoryOptimized: handles empty inventory (NULL rows)', async () => {
    const rows = [emptyInventoryRow()];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryOptimized(1, 42);
      assert.strictEqual(res.count, 0);
      assert.deepStrictEqual(res.items, []);
    } finally {
      restore();
    }
  }),

  test('getInventoryOptimized: parses stats_json on items', async () => {
    const rows = [makeRow({ stats_json: '{"attack":15,"defense":5}' })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryOptimized(1, 42);
      assert.deepStrictEqual(res.items[0].stats, { attack: 15, defense: 5 });
    } finally {
      restore();
    }
  }),

  // ── getEquippedItemsOptimized ──────────────────────────────────────────────
  test('getEquippedItemsOptimized: invalid characterId returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getEquippedItemsOptimized(0, 1);
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getEquippedItemsOptimized: empty result returns NOT_FOUND', async () => {
    const restore = mockDb({ query: async () => [], queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getEquippedItemsOptimized(1, 42);
      assert.strictEqual(res.code, 'NOT_FOUND');
    } finally {
      restore();
    }
  }),

  test('getEquippedItemsOptimized: wrong userId returns FORBIDDEN', async () => {
    const rows = [makeRow({ user_id: 7 })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getEquippedItemsOptimized(1, 42);
      assert.strictEqual(res.code, 'FORBIDDEN');
    } finally {
      restore();
    }
  }),

  test('getEquippedItemsOptimized: returns equippedItems array', async () => {
    const rows = [makeRow({ equipped: true })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getEquippedItemsOptimized(1, 42);
      assert.ok(Array.isArray(res.equippedItems));
      assert.strictEqual(res.count, 1);
      assert.strictEqual(res.characterId, 1);
    } finally {
      restore();
    }
  }),

  test('getEquippedItemsOptimized: empty equipped (null rows) returns count 0', async () => {
    const rows = [emptyInventoryRow()];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getEquippedItemsOptimized(1, 42);
      assert.strictEqual(res.count, 0);
    } finally {
      restore();
    }
  }),

  // ── getInventoryByTypeOptimized ────────────────────────────────────────────
  test('getInventoryByTypeOptimized: missing itemType returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getInventoryByTypeOptimized(1, 42, '');
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getInventoryByTypeOptimized: null itemType returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getInventoryByTypeOptimized(1, 42, null);
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getInventoryByTypeOptimized: invalid characterId returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getInventoryByTypeOptimized('x', 42, 'weapon');
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getInventoryByTypeOptimized: empty result returns NOT_FOUND', async () => {
    const restore = mockDb({ query: async () => [], queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryByTypeOptimized(1, 42, 'weapon');
      assert.strictEqual(res.code, 'NOT_FOUND');
    } finally {
      restore();
    }
  }),

  test('getInventoryByTypeOptimized: returns filtered items with itemType field', async () => {
    const rows = [makeRow({ type: 'weapon' })];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryByTypeOptimized(1, 42, 'weapon');
      assert.strictEqual(res.itemType, 'weapon');
      assert.strictEqual(res.count, 1);
      assert.ok(Array.isArray(res.items));
    } finally {
      restore();
    }
  }),

  test('getInventoryByTypeOptimized: empty type result (null rows) returns count 0', async () => {
    const rows = [emptyInventoryRow()];
    const restore = mockDb({ query: async () => rows, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getInventoryByTypeOptimized(1, 42, 'armor');
      assert.strictEqual(res.count, 0);
    } finally {
      restore();
    }
  }),

  // ── getCharacterInventorySummary ───────────────────────────────────────────
  test('getCharacterInventorySummary: invalid characterId returns VALIDATION_ERROR', async () => {
    const mod = require('../server/services/inventoryQueryOptimizer');
    const res = await mod.getCharacterInventorySummary('bad', 1);
    assert.strictEqual(res.code, 'VALIDATION_ERROR');
  }),

  test('getCharacterInventorySummary: null DB result returns NOT_FOUND', async () => {
    const restore = mockDb({ query: async () => null, queryOne: async () => null });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getCharacterInventorySummary(1, 42);
      assert.strictEqual(res.code, 'NOT_FOUND');
    } finally {
      restore();
    }
  }),

  test('getCharacterInventorySummary: wrong userId returns FORBIDDEN', async () => {
    const row = { char_id: 1, char_name: 'TestChar', user_id: 99, level: 5,
      health: 100, mana: 50, item_count: 3, total_weight: '7.5',
      total_value_copper: 200, equipped_count: 1 };
    const restore = mockDb({ query: async () => null, queryOne: async () => row });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getCharacterInventorySummary(1, 42);
      assert.strictEqual(res.code, 'FORBIDDEN');
    } finally {
      restore();
    }
  }),

  test('getCharacterInventorySummary: returns correct summary shape', async () => {
    const row = { char_id: 1, char_name: 'TestChar', user_id: 42, level: 5,
      health: 100, mana: 50, item_count: 3, total_weight: '7.5',
      total_value_copper: 200, equipped_count: 1 };
    const restore = mockDb({ query: async () => null, queryOne: async () => row });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getCharacterInventorySummary(1, 42);
      assert.strictEqual(res.characterId, 1);
      assert.strictEqual(res.characterName, 'TestChar');
      assert.strictEqual(res.level, 5);
      assert.strictEqual(res.health, 100);
      assert.strictEqual(res.mana, 50);
      assert.strictEqual(res.inventory.itemCount, 3);
      assert.strictEqual(res.inventory.equippedCount, 1);
      assert.strictEqual(res.inventory.totalWeight, 7.5);
      assert.strictEqual(res.inventory.totalValueCopper, 200);
    } finally {
      restore();
    }
  }),

  test('getCharacterInventorySummary: totalWeight is a float', async () => {
    const row = { char_id: 1, char_name: 'X', user_id: 42, level: 1,
      health: 50, mana: 20, item_count: 1, total_weight: '3.14',
      total_value_copper: 50, equipped_count: 0 };
    const restore = mockDb({ query: async () => null, queryOne: async () => row });
    delete require.cache[require.resolve('../server/services/inventoryQueryOptimizer')];
    try {
      const mod = require('../server/services/inventoryQueryOptimizer');
      const res = await mod.getCharacterInventorySummary(1, 42);
      assert.strictEqual(typeof res.inventory.totalWeight, 'number');
      assert.strictEqual(res.inventory.totalWeight, 3.14);
    } finally {
      restore();
    }
  })
];

// ── Run ───────────────────────────────────────────────────────────────────────

(async () => {
  console.log('\nRunning inventoryQueryOptimizer tests...\n');

  for (const t of tests) {
    await t();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})();
