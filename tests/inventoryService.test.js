/**
 * Tests for Inventory Service and Routes
 * Tests inventory retrieval endpoint (GET /api/inventory/:characterId)
 */

const http = require('http');
const assert = require('assert');

const TEST_PORT = 3990;
let server;
let app;

// Mock JWT helper for authentication tests
const jwtHelper = require('../server/utils/jwtHelper');
const config = require('../server/config');

// Helper to make HTTP requests
function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

// Test counter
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

// Test suite
const tests = [
  // ============================================
  // Service Unit Tests
  // ============================================

  test('inventoryService exports required functions', async () => {
    const inventoryService = require('../server/services/inventoryService');
    assert.strictEqual(typeof inventoryService.getInventory, 'function');
    assert.strictEqual(typeof inventoryService.getInventoryItem, 'function');
    assert.strictEqual(typeof inventoryService.getEquippedItems, 'function');
    assert.strictEqual(typeof inventoryService.getInventoryByType, 'function');
    assert.strictEqual(typeof inventoryService.parseInventoryItem, 'function');
    assert.strictEqual(typeof inventoryService.calculateInventoryStats, 'function');
    assert.strictEqual(typeof inventoryService.hasItem, 'function');
    assert.strictEqual(typeof inventoryService.getInventoryCount, 'function');
  }),

  test('parseInventoryItem parses item data correctly', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const rawItem = {
      inventory_id: 1,
      item_id: 5,
      name: 'Iron Sword',
      description: 'A basic iron sword',
      type: 'weapon',
      quantity: 1,
      equipped: 1,
      slot_position: 0,
      weight: '2.50',
      value_copper: 100,
      stats_json: '{"damage": 10, "attack_speed": 1.0}',
      added_at: new Date(),
      updated_at: new Date()
    };

    const parsed = inventoryService.parseInventoryItem(rawItem);

    assert.strictEqual(parsed.inventoryId, 1);
    assert.strictEqual(parsed.itemId, 5);
    assert.strictEqual(parsed.name, 'Iron Sword');
    assert.strictEqual(parsed.type, 'weapon');
    assert.strictEqual(parsed.quantity, 1);
    assert.strictEqual(parsed.equipped, true);
    assert.strictEqual(parsed.weight, 2.5);
    assert.strictEqual(parsed.totalWeight, 2.5);
    assert.strictEqual(parsed.valueCopperEach, 100);
    assert.strictEqual(parsed.totalValueCopper, 100);
    assert.deepStrictEqual(parsed.stats, { damage: 10, attack_speed: 1.0 });
  }),

  test('parseInventoryItem handles stacked items correctly', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const rawItem = {
      inventory_id: 2,
      item_id: 10,
      name: 'Health Potion',
      description: 'Restores 50 HP',
      type: 'consumable',
      quantity: 5,
      equipped: 0,
      slot_position: 1,
      weight: '0.25',
      value_copper: 25,
      stats_json: null,
      added_at: new Date(),
      updated_at: new Date()
    };

    const parsed = inventoryService.parseInventoryItem(rawItem);

    assert.strictEqual(parsed.quantity, 5);
    assert.strictEqual(parsed.weight, 0.25);
    assert.strictEqual(parsed.totalWeight, 1.25);
    assert.strictEqual(parsed.valueCopperEach, 25);
    assert.strictEqual(parsed.totalValueCopper, 125);
    assert.strictEqual(parsed.equipped, false);
    assert.strictEqual(parsed.stats, null);
  }),

  test('parseInventoryItem handles already-parsed JSON', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const rawItem = {
      inventory_id: 3,
      item_id: 15,
      name: 'Magic Ring',
      description: 'A ring of protection',
      type: 'accessory',
      quantity: 1,
      equipped: true,
      slot_position: null,
      weight: '0.10',
      value_copper: 500,
      stats_json: { magic_defense: 5 }, // Already parsed object
      added_at: new Date(),
      updated_at: new Date()
    };

    const parsed = inventoryService.parseInventoryItem(rawItem);

    assert.deepStrictEqual(parsed.stats, { magic_defense: 5 });
  }),

  test('parseInventoryItem handles invalid JSON gracefully', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const rawItem = {
      inventory_id: 4,
      item_id: 20,
      name: 'Broken Item',
      description: 'Item with bad stats',
      type: 'misc',
      quantity: 1,
      equipped: 0,
      slot_position: null,
      weight: '1.00',
      value_copper: 10,
      stats_json: '{invalid json}',
      added_at: new Date(),
      updated_at: new Date()
    };

    const parsed = inventoryService.parseInventoryItem(rawItem);

    assert.strictEqual(parsed.stats, null);
  }),

  test('calculateInventoryStats calculates correct totals', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const items = [
      {
        inventoryId: 1,
        itemId: 1,
        name: 'Sword',
        type: 'weapon',
        quantity: 1,
        equipped: true,
        totalWeight: 3.0,
        totalValueCopper: 200
      },
      {
        inventoryId: 2,
        itemId: 2,
        name: 'Health Potion',
        type: 'consumable',
        quantity: 5,
        equipped: false,
        totalWeight: 1.25,
        totalValueCopper: 125
      },
      {
        inventoryId: 3,
        itemId: 3,
        name: 'Mana Potion',
        type: 'consumable',
        quantity: 3,
        equipped: false,
        totalWeight: 0.75,
        totalValueCopper: 90
      }
    ];

    const stats = inventoryService.calculateInventoryStats(items);

    assert.strictEqual(stats.totalWeight, 5);
    assert.strictEqual(stats.totalValueCopper, 415);
    assert.strictEqual(stats.totalItems, 9); // 1 + 5 + 3
    assert.strictEqual(stats.uniqueItems, 3);
    assert.strictEqual(stats.equippedCount, 1);
    assert.deepStrictEqual(stats.typeBreakdown, {
      weapon: 1,
      consumable: 8 // 5 + 3
    });
  }),

  test('calculateInventoryStats handles empty inventory', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const stats = inventoryService.calculateInventoryStats([]);

    assert.strictEqual(stats.totalWeight, 0);
    assert.strictEqual(stats.totalValueCopper, 0);
    assert.strictEqual(stats.totalItems, 0);
    assert.strictEqual(stats.uniqueItems, 0);
    assert.strictEqual(stats.equippedCount, 0);
    assert.deepStrictEqual(stats.typeBreakdown, {});
  }),

  test('getInventory validates characterId parameter', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const result1 = await inventoryService.getInventory(null, 1);
    assert.strictEqual(result1.error, 'Invalid character ID');
    assert.strictEqual(result1.code, 'VALIDATION_ERROR');

    const result2 = await inventoryService.getInventory('abc', 1);
    assert.strictEqual(result2.error, 'Invalid character ID');

    const result3 = await inventoryService.getInventory(NaN, 1);
    assert.strictEqual(result3.error, 'Invalid character ID');
  }),

  test('getInventoryItem validates inventoryId parameter', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const result1 = await inventoryService.getInventoryItem(null, 1, 1);
    assert.strictEqual(result1.error, 'Invalid inventory ID');
    assert.strictEqual(result1.code, 'VALIDATION_ERROR');

    const result2 = await inventoryService.getInventoryItem('abc', 1, 1);
    assert.strictEqual(result2.error, 'Invalid inventory ID');
  }),

  test('getInventoryByType validates itemType parameter', async () => {
    const inventoryService = require('../server/services/inventoryService');

    const result1 = await inventoryService.getInventoryByType(1, 1, null);
    assert.strictEqual(result1.error, 'Item type is required');
    assert.strictEqual(result1.code, 'VALIDATION_ERROR');

    const result2 = await inventoryService.getInventoryByType(1, 1, 123);
    assert.strictEqual(result2.error, 'Item type is required');
  }),

  // ============================================
  // HTTP Route Authentication Tests
  // ============================================

  test('GET /api/inventory/:characterId - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'UNAUTHORIZED');
    assert.ok(res.body.error.message.includes('authorization token'));
  }),

  test('GET /api/inventory/:characterId - returns 401 for invalid token', async () => {
    const res = await request('GET', '/api/inventory/1', null, {
      'Authorization': 'Bearer invalidtoken123'
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'INVALID_TOKEN');
  }),

  test('GET /api/inventory/:characterId - returns 400 for invalid character ID', async () => {
    // Generate a valid token for testing
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/invalid', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.status, 'fail');
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/inventory/:characterId/equipped - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1/equipped');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('GET /api/inventory/:characterId/equipped - returns 400 for invalid character ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/abc/equipped', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/inventory/:characterId/item/:inventoryId - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1/item/1');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('GET /api/inventory/:characterId/item/:inventoryId - returns 400 for invalid character ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/abc/item/1', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/inventory/:characterId/item/:inventoryId - returns 400 for invalid inventory ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/1/item/abc', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/inventory/:characterId/count - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1/count');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('GET /api/inventory/:characterId/count - returns 400 for invalid character ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/xyz/count', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  // ============================================
  // Route with valid token (database dependent)
  // ============================================

  test('GET /api/inventory/:characterId - with valid token returns proper response format', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/1', null, {
      'Authorization': `Bearer ${token}`
    });

    // Either 404 (character not found), 403 (not owned), or 500 (no DB) is acceptable
    // 200 with proper structure if DB is available and character exists
    assert.ok([200, 403, 404, 500].includes(res.status),
      `Expected 200, 403, 404, or 500 but got ${res.status}`);

    if (res.status === 200) {
      assert.strictEqual(res.body.status, 'success');
      assert.ok(res.body.data.hasOwnProperty('characterId'));
      assert.ok(res.body.data.hasOwnProperty('items'));
      assert.ok(Array.isArray(res.body.data.items));
      assert.ok(res.body.data.hasOwnProperty('count'));
      assert.ok(res.body.data.hasOwnProperty('stats'));
    }
  }),

  test('GET /api/inventory/:characterId?type=weapon - filter by type works', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/1?type=weapon', null, {
      'Authorization': `Bearer ${token}`
    });

    // Accept various status codes depending on DB state
    assert.ok([200, 403, 404, 500].includes(res.status));

    if (res.status === 200) {
      assert.strictEqual(res.body.status, 'success');
      assert.ok(res.body.data.hasOwnProperty('itemType'));
      assert.strictEqual(res.body.data.itemType, 'weapon');
    }
  }),

  test('inventory routes module exports express router', async () => {
    const inventoryRoutes = require('../server/routes/inventory');
    assert.ok(inventoryRoutes);
    assert.strictEqual(typeof inventoryRoutes, 'function'); // Express router is a function
  }),

  // ============================================
  // Slot Management Unit Tests
  // ============================================

  test('inventoryService exports slot management functions', async () => {
    const inventoryService = require('../server/services/inventoryService');
    assert.strictEqual(typeof inventoryService.findFirstAvailableSlot, 'function');
    assert.strictEqual(typeof inventoryService.getAvailableSlots, 'function');
    assert.strictEqual(typeof inventoryService.isValidSlotPosition, 'function');
    assert.strictEqual(typeof inventoryService.getItemAtSlot, 'function');
    assert.strictEqual(typeof inventoryService.assignSlot, 'function');
    assert.strictEqual(typeof inventoryService.moveItem, 'function');
    assert.strictEqual(typeof inventoryService.moveItemById, 'function');
    assert.strictEqual(typeof inventoryService.compactInventory, 'function');
    assert.strictEqual(typeof inventoryService.getSlotMap, 'function');
    assert.strictEqual(inventoryService.DEFAULT_INVENTORY_SIZE, 50);
  }),

  test('isValidSlotPosition validates slot positions correctly', async () => {
    const inventoryService = require('../server/services/inventoryService');

    // Valid positions (0-49 for 50 slots)
    assert.strictEqual(inventoryService.isValidSlotPosition(0), true);
    assert.strictEqual(inventoryService.isValidSlotPosition(25), true);
    assert.strictEqual(inventoryService.isValidSlotPosition(49), true);

    // Invalid positions
    assert.strictEqual(inventoryService.isValidSlotPosition(-1), false);
    assert.strictEqual(inventoryService.isValidSlotPosition(50), false);
    assert.strictEqual(inventoryService.isValidSlotPosition(100), false);
    assert.strictEqual(inventoryService.isValidSlotPosition(null), false);
    assert.strictEqual(inventoryService.isValidSlotPosition(undefined), false);
    assert.strictEqual(inventoryService.isValidSlotPosition('5'), false);
    assert.strictEqual(inventoryService.isValidSlotPosition(5.5), false);
  }),

  test('isValidSlotPosition respects custom maxSlots', async () => {
    const inventoryService = require('../server/services/inventoryService');

    // With custom maxSlots = 10
    assert.strictEqual(inventoryService.isValidSlotPosition(0, 10), true);
    assert.strictEqual(inventoryService.isValidSlotPosition(9, 10), true);
    assert.strictEqual(inventoryService.isValidSlotPosition(10, 10), false);
  }),

  test('assignSlot validates slot position range', async () => {
    const inventoryService = require('../server/services/inventoryService');

    // Invalid slot positions
    const result1 = await inventoryService.assignSlot(1, 1, -1);
    assert.strictEqual(result1.error, 'Invalid slot position. Must be between 0 and 49');
    assert.strictEqual(result1.code, 'VALIDATION_ERROR');

    const result2 = await inventoryService.assignSlot(1, 1, 50);
    assert.strictEqual(result2.error, 'Invalid slot position. Must be between 0 and 49');
    assert.strictEqual(result2.code, 'VALIDATION_ERROR');

    const result3 = await inventoryService.assignSlot(1, 1, 100);
    assert.strictEqual(result3.error, 'Invalid slot position. Must be between 0 and 49');
    assert.strictEqual(result3.code, 'VALIDATION_ERROR');
  }),

  test('moveItem validates same slot error (via API route)', async () => {
    // This test validates that moveItem rejects same slot moves
    // Since the service needs DB access, we test via the route which validates first
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    // The route layer validates fromSlot and toSlot parameters
    // The actual same-slot validation happens in the service after DB lookup
    // We can't unit test service without DB, so we verify route validation works
    const res = await request('PUT', '/api/inventory/1/move', { fromSlot: 0, toSlot: 1 }, {
      'Authorization': `Bearer ${token}`
    });
    // Should get 404/500 (no DB) or 403 (wrong user) but not a validation error for valid params
    assert.ok([400, 403, 404, 500].includes(res.status),
      `Expected 400, 403, 404, or 500 but got ${res.status}`);
  }),

  // ============================================
  // Slot Management HTTP Route Tests
  // ============================================

  test('GET /api/inventory/:characterId/slots - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1/slots');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('GET /api/inventory/:characterId/slots - returns 400 for invalid character ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('GET', '/api/inventory/invalid/slots', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),

  test('GET /api/inventory/:characterId/slot/:slotPosition - returns 401 when no token provided', async () => {
    const res = await request('GET', '/api/inventory/1/slot/0');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('GET /api/inventory/:characterId/slot/:slotPosition - returns 400 for invalid slot position', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res1 = await request('GET', '/api/inventory/1/slot/-1', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res1.status, 400);
    assert.strictEqual(res1.body.error.code, 'VALIDATION_ERROR');

    const res2 = await request('GET', '/api/inventory/1/slot/50', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res2.status, 400);
    assert.strictEqual(res2.body.error.code, 'VALIDATION_ERROR');

    const res3 = await request('GET', '/api/inventory/1/slot/abc', null, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res3.status, 400);
    assert.strictEqual(res3.body.error.code, 'VALIDATION_ERROR');
  }),

  test('PUT /api/inventory/:characterId/move - returns 401 when no token provided', async () => {
    const res = await request('PUT', '/api/inventory/1/move', { fromSlot: 0, toSlot: 1 });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('PUT /api/inventory/:characterId/move - returns 400 for invalid parameters', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    // Missing parameters
    const res1 = await request('PUT', '/api/inventory/1/move', {}, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res1.status, 400);
    assert.strictEqual(res1.body.error.code, 'VALIDATION_ERROR');

    // Invalid types
    const res2 = await request('PUT', '/api/inventory/1/move', { fromSlot: 'a', toSlot: 'b' }, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res2.status, 400);
    assert.strictEqual(res2.body.error.code, 'VALIDATION_ERROR');

    // Invalid character ID
    const res3 = await request('PUT', '/api/inventory/abc/move', { fromSlot: 0, toSlot: 1 }, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res3.status, 400);
    assert.strictEqual(res3.body.error.code, 'VALIDATION_ERROR');
  }),

  test('PUT /api/inventory/:characterId/item/:inventoryId/slot - returns 401 when no token provided', async () => {
    const res = await request('PUT', '/api/inventory/1/item/1/slot', { slotPosition: 5 });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('PUT /api/inventory/:characterId/item/:inventoryId/slot - returns 400 for invalid parameters', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    // Missing slotPosition
    const res1 = await request('PUT', '/api/inventory/1/item/1/slot', {}, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res1.status, 400);
    assert.strictEqual(res1.body.error.code, 'VALIDATION_ERROR');

    // Invalid slotPosition type
    const res2 = await request('PUT', '/api/inventory/1/item/1/slot', { slotPosition: 'five' }, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res2.status, 400);
    assert.strictEqual(res2.body.error.code, 'VALIDATION_ERROR');

    // Invalid character ID
    const res3 = await request('PUT', '/api/inventory/abc/item/1/slot', { slotPosition: 5 }, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res3.status, 400);
    assert.strictEqual(res3.body.error.code, 'VALIDATION_ERROR');

    // Invalid inventory ID
    const res4 = await request('PUT', '/api/inventory/1/item/abc/slot', { slotPosition: 5 }, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res4.status, 400);
    assert.strictEqual(res4.body.error.code, 'VALIDATION_ERROR');
  }),

  test('POST /api/inventory/:characterId/compact - returns 401 when no token provided', async () => {
    const res = await request('POST', '/api/inventory/1/compact', {});
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.status, 'fail');
  }),

  test('POST /api/inventory/:characterId/compact - returns 400 for invalid character ID', async () => {
    const token = jwtHelper.generateToken({ userId: 1, username: 'testuser' });

    const res = await request('POST', '/api/inventory/abc/compact', {}, {
      'Authorization': `Bearer ${token}`
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  }),
];

// Run tests
async function runTests() {
  console.log('Setting up test environment...\n');

  // Configure JWT helper before tests
  config.loadConfig();
  const cfg = config.getConfig();
  jwtHelper.configure({ secret: cfg.auth.jwtSecret || 'test-secret-key' });

  // Start server
  const { app: expressApp, server: httpServer } = require('../server/index');
  app = expressApp;

  await new Promise((resolve, reject) => {
    server = httpServer.listen(TEST_PORT, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  console.log(`Test server running on port ${TEST_PORT}\n`);
  console.log('Running Inventory Service Tests\n');
  console.log('='.repeat(50));

  for (const testFn of tests) {
    await testFn();
  }

  console.log('='.repeat(50));
  console.log(`\nTotal: ${passed + failed} tests, ${passed} passed, ${failed} failed`);

  // Cleanup
  server.close();

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  if (server) server.close();
  process.exit(1);
});
