/**
 * Visibility Service Tests
 */

// Test utilities
let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    testResults.push({ name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, passed: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function asyncTest(name, fn) {
  return new Promise(async (resolve) => {
    try {
      await fn();
      testsPassed++;
      testResults.push({ name, passed: true });
      console.log(`  ✓ ${name}`);
      resolve();
    } catch (err) {
      testsFailed++;
      testResults.push({ name, passed: false, error: err.message });
      console.log(`  ✗ ${name}`);
      console.log(`    ${err.message}`);
      resolve();
    }
  });
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}" but got "${actual}"`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected truthy value but got "${value}"`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected falsy value but got "${value}"`);
  }
}

function assertDeepEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(`${message}: expected ${expectedStr} but got ${actualStr}`);
  }
}

// Run tests
async function runTests() {
  console.log('\n=== Visibility Service Tests ===\n');

  // ==========================================
  // Test module structure
  // ==========================================
  console.log('Testing visibilityService module structure...');

  const visibilityService = require('../server/services/visibilityService');

  test('visibilityService exports getVisibleItems function', () => {
    assertEqual(typeof visibilityService.getVisibleItems, 'function', 'getVisibleItems should be a function');
  });

  test('visibilityService exports getVisibleItemCount function', () => {
    assertEqual(typeof visibilityService.getVisibleItemCount, 'function', 'getVisibleItemCount should be a function');
  });

  test('visibilityService exports parseLocationItemData function', () => {
    assertEqual(typeof visibilityService.parseLocationItemData, 'function', 'parseLocationItemData should be a function');
  });

  test('visibilityService exports canSeeItem function', () => {
    assertEqual(typeof visibilityService.canSeeItem, 'function', 'canSeeItem should be a function');
  });

  test('visibilityService exports getVisibleNpcs function', () => {
    assertEqual(typeof visibilityService.getVisibleNpcs, 'function', 'getVisibleNpcs should be a function');
  });

  test('visibilityService exports getVisibleNpcCount function', () => {
    assertEqual(typeof visibilityService.getVisibleNpcCount, 'function', 'getVisibleNpcCount should be a function');
  });

  test('visibilityService exports parseNpcData function', () => {
    assertEqual(typeof visibilityService.parseNpcData, 'function', 'parseNpcData should be a function');
  });

  test('visibilityService exports canSeeNpc function', () => {
    assertEqual(typeof visibilityService.canSeeNpc, 'function', 'canSeeNpc should be a function');
  });

  test('visibilityService exports getVisiblePlayers function', () => {
    assertEqual(typeof visibilityService.getVisiblePlayers, 'function', 'getVisiblePlayers should be a function');
  });

  test('visibilityService exports getVisiblePlayerCount function', () => {
    assertEqual(typeof visibilityService.getVisiblePlayerCount, 'function', 'getVisiblePlayerCount should be a function');
  });

  test('visibilityService exports parseCharacterVisibilityData function', () => {
    assertEqual(typeof visibilityService.parseCharacterVisibilityData, 'function', 'parseCharacterVisibilityData should be a function');
  });

  test('visibilityService exports canSeePlayer function', () => {
    assertEqual(typeof visibilityService.canSeePlayer, 'function', 'canSeePlayer should be a function');
  });

  test('visibilityService exports getVisibleExits function', () => {
    assertEqual(typeof visibilityService.getVisibleExits, 'function', 'getVisibleExits should be a function');
  });

  test('visibilityService exports getVisiblePortals function', () => {
    assertEqual(typeof visibilityService.getVisiblePortals, 'function', 'getVisiblePortals should be a function');
  });

  test('visibilityService exports getVisibleSpecialConnections function', () => {
    assertEqual(typeof visibilityService.getVisibleSpecialConnections, 'function', 'getVisibleSpecialConnections should be a function');
  });

  test('visibilityService exports getLocationView function', () => {
    assertEqual(typeof visibilityService.getLocationView, 'function', 'getLocationView should be a function');
  });

  test('visibilityService exports getLocationDescription function', () => {
    assertEqual(typeof visibilityService.getLocationDescription, 'function', 'getLocationDescription should be a function');
  });

  // ==========================================
  // Test parseLocationItemData function
  // ==========================================
  console.log('\nTesting parseLocationItemData function...');

  test('parseLocationItemData converts database format to application format', () => {
    const dbData = {
      id: 1,
      location_id: 5,
      item_id: 10,
      item_name: 'Rusty Sword',
      item_description: 'A worn blade',
      item_type: 'weapon',
      quantity: 1,
      dropped_by_character_id: 100,
      dropped_by_name: 'TestPlayer',
      dropped_at: '2024-01-01T00:00:00Z',
      expires_at: null
    };

    const result = visibilityService.parseLocationItemData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.locationId, 5, 'locationId should be parsed');
    assertEqual(result.itemId, 10, 'itemId should be parsed');
    assertEqual(result.itemName, 'Rusty Sword', 'itemName should be parsed');
    assertEqual(result.itemDescription, 'A worn blade', 'itemDescription should be parsed');
    assertEqual(result.itemType, 'weapon', 'itemType should be parsed');
    assertEqual(result.quantity, 1, 'quantity should be parsed');
    assertEqual(result.droppedByCharacterId, 100, 'droppedByCharacterId should be parsed');
    assertEqual(result.droppedByName, 'TestPlayer', 'droppedByName should be parsed');
    assertEqual(result.expiresAt, null, 'expiresAt should be null');
  });

  test('parseLocationItemData handles null dropped_by_name', () => {
    const dbData = {
      id: 2,
      location_id: 1,
      item_id: 5,
      item_name: 'Gold Coin',
      item_description: 'Shiny',
      item_type: 'currency',
      quantity: 50,
      dropped_by_character_id: null,
      dropped_by_name: null,
      dropped_at: '2024-01-01T00:00:00Z',
      expires_at: '2024-01-02T00:00:00Z'
    };

    const result = visibilityService.parseLocationItemData(dbData);
    assertEqual(result.droppedByCharacterId, null, 'droppedByCharacterId should be null');
    assertEqual(result.droppedByName, null, 'droppedByName should be null');
    assertEqual(result.expiresAt, '2024-01-02T00:00:00Z', 'expiresAt should be set');
  });

  // ==========================================
  // Test parseNpcData function
  // ==========================================
  console.log('\nTesting parseNpcData function...');

  test('parseNpcData converts database format to application format', () => {
    const dbData = {
      id: 1,
      location_id: 5,
      name: 'Gandalf',
      description: 'A wise wizard',
      dialogue_json: '{"greeting": "Hello, traveler!"}',
      shop_inventory_json: null,
      is_hostile: 0
    };

    const result = visibilityService.parseNpcData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.locationId, 5, 'locationId should be parsed');
    assertEqual(result.name, 'Gandalf', 'name should be parsed');
    assertEqual(result.description, 'A wise wizard', 'description should be parsed');
    assertEqual(result.isHostile, false, 'isHostile should be false');
    assertEqual(result.hasDialogue, true, 'hasDialogue should be true');
    assertEqual(result.isShopkeeper, false, 'isShopkeeper should be false');
  });

  test('parseNpcData handles shopkeeper NPC', () => {
    const dbData = {
      id: 2,
      location_id: 10,
      name: 'Merchant Tom',
      description: 'A friendly merchant',
      dialogue_json: null,
      shop_inventory_json: '[{"item_id": 1, "price": 100}]',
      is_hostile: 0
    };

    const result = visibilityService.parseNpcData(dbData);

    assertEqual(result.isShopkeeper, true, 'isShopkeeper should be true');
    assertEqual(result.hasDialogue, false, 'hasDialogue should be false');
    assertTrue(Array.isArray(result.shopInventory), 'shopInventory should be an array');
  });

  test('parseNpcData handles hostile NPC', () => {
    const dbData = {
      id: 3,
      location_id: 15,
      name: 'Goblin Scout',
      description: 'A small but aggressive creature',
      dialogue_json: null,
      shop_inventory_json: null,
      is_hostile: 1
    };

    const result = visibilityService.parseNpcData(dbData);

    assertEqual(result.isHostile, true, 'isHostile should be true');
    assertEqual(result.isShopkeeper, false, 'isShopkeeper should be false');
    assertEqual(result.hasDialogue, false, 'hasDialogue should be false');
  });

  test('parseNpcData handles already-parsed JSON objects', () => {
    const dbData = {
      id: 4,
      location_id: 20,
      name: 'Innkeeper',
      description: 'The friendly innkeeper',
      dialogue_json: { greeting: 'Welcome!' },
      shop_inventory_json: [{ item_id: 5, price: 50 }],
      is_hostile: 0
    };

    const result = visibilityService.parseNpcData(dbData);

    assertTrue(result.hasDialogue, 'hasDialogue should be true');
    assertTrue(result.isShopkeeper, 'isShopkeeper should be true');
    assertEqual(result.dialogue.greeting, 'Welcome!', 'dialogue should be parsed');
  });

  test('parseNpcData handles invalid JSON gracefully', () => {
    const dbData = {
      id: 5,
      location_id: 25,
      name: 'Broken NPC',
      description: 'Test',
      dialogue_json: 'not valid json {{{',
      shop_inventory_json: 'also bad [[[',
      is_hostile: 0
    };

    const result = visibilityService.parseNpcData(dbData);

    assertEqual(result.dialogue, null, 'dialogue should be null for invalid JSON');
    assertEqual(result.shopInventory, null, 'shopInventory should be null for invalid JSON');
    assertEqual(result.hasDialogue, false, 'hasDialogue should be false');
    assertEqual(result.isShopkeeper, false, 'isShopkeeper should be false');
  });

  // ==========================================
  // Test parseCharacterVisibilityData function
  // ==========================================
  console.log('\nTesting parseCharacterVisibilityData function...');

  test('parseCharacterVisibilityData converts database format to application format', () => {
    const dbData = {
      id: 1,
      user_id: 100,
      name: 'HeroPlayer',
      race: 'Human',
      class: 'Warrior',
      level: 10
    };

    const result = visibilityService.parseCharacterVisibilityData(dbData);

    assertEqual(result.id, 1, 'id should be parsed');
    assertEqual(result.userId, 100, 'userId should be parsed');
    assertEqual(result.name, 'HeroPlayer', 'name should be parsed');
    assertEqual(result.race, 'Human', 'race should be parsed');
    assertEqual(result.class, 'Warrior', 'class should be parsed');
    assertEqual(result.level, 10, 'level should be parsed');
  });

  // ==========================================
  // Test getVisibleItems validation
  // ==========================================
  console.log('\nTesting getVisibleItems validation...');

  await asyncTest('getVisibleItems returns empty array for null locationId', async () => {
    const result = await visibilityService.getVisibleItems(null);
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for null locationId');
  });

  await asyncTest('getVisibleItems returns empty array for non-number locationId', async () => {
    const result = await visibilityService.getVisibleItems('abc');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for string locationId');
  });

  await asyncTest('getVisibleItems returns empty array for undefined locationId', async () => {
    const result = await visibilityService.getVisibleItems(undefined);
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for undefined locationId');
  });

  // ==========================================
  // Test getVisibleItemCount validation
  // ==========================================
  console.log('\nTesting getVisibleItemCount validation...');

  await asyncTest('getVisibleItemCount returns 0 for null locationId', async () => {
    const result = await visibilityService.getVisibleItemCount(null);
    assertEqual(result, 0, 'should return 0 for null locationId');
  });

  await asyncTest('getVisibleItemCount returns 0 for non-number locationId', async () => {
    const result = await visibilityService.getVisibleItemCount('abc');
    assertEqual(result, 0, 'should return 0 for string locationId');
  });

  // ==========================================
  // Test getVisibleNpcs validation
  // ==========================================
  console.log('\nTesting getVisibleNpcs validation...');

  await asyncTest('getVisibleNpcs returns empty array for null locationId', async () => {
    const result = await visibilityService.getVisibleNpcs(null);
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for null locationId');
  });

  await asyncTest('getVisibleNpcs returns empty array for non-number locationId', async () => {
    const result = await visibilityService.getVisibleNpcs('abc');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for string locationId');
  });

  // ==========================================
  // Test getVisibleNpcCount validation
  // ==========================================
  console.log('\nTesting getVisibleNpcCount validation...');

  await asyncTest('getVisibleNpcCount returns 0 for null locationId', async () => {
    const result = await visibilityService.getVisibleNpcCount(null);
    assertEqual(result, 0, 'should return 0 for null locationId');
  });

  await asyncTest('getVisibleNpcCount returns 0 for non-number locationId', async () => {
    const result = await visibilityService.getVisibleNpcCount('abc');
    assertEqual(result, 0, 'should return 0 for string locationId');
  });

  // ==========================================
  // Test getVisiblePlayers validation
  // ==========================================
  console.log('\nTesting getVisiblePlayers validation...');

  await asyncTest('getVisiblePlayers returns empty array for null locationId', async () => {
    const result = await visibilityService.getVisiblePlayers(null);
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for null locationId');
  });

  await asyncTest('getVisiblePlayers returns empty array for non-number locationId', async () => {
    const result = await visibilityService.getVisiblePlayers('abc');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for string locationId');
  });

  // ==========================================
  // Test getVisiblePlayerCount validation
  // ==========================================
  console.log('\nTesting getVisiblePlayerCount validation...');

  await asyncTest('getVisiblePlayerCount returns 0 for null locationId', async () => {
    const result = await visibilityService.getVisiblePlayerCount(null);
    assertEqual(result, 0, 'should return 0 for null locationId');
  });

  await asyncTest('getVisiblePlayerCount returns 0 for non-number locationId', async () => {
    const result = await visibilityService.getVisiblePlayerCount('abc');
    assertEqual(result, 0, 'should return 0 for string locationId');
  });

  // ==========================================
  // Test getLocationView validation
  // ==========================================
  console.log('\nTesting getLocationView validation...');

  await asyncTest('getLocationView returns null for null locationId', async () => {
    const result = await visibilityService.getLocationView(null);
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('getLocationView returns null for non-number locationId', async () => {
    const result = await visibilityService.getLocationView('abc');
    assertEqual(result, null, 'should return null for string locationId');
  });

  await asyncTest('getLocationView returns null for undefined locationId', async () => {
    const result = await visibilityService.getLocationView(undefined);
    assertEqual(result, null, 'should return null for undefined locationId');
  });

  // ==========================================
  // Test getLocationDescription validation
  // ==========================================
  console.log('\nTesting getLocationDescription validation...');

  await asyncTest('getLocationDescription returns null for null locationId', async () => {
    const result = await visibilityService.getLocationDescription(null);
    assertEqual(result, null, 'should return null for null locationId');
  });

  await asyncTest('getLocationDescription returns null for non-number locationId', async () => {
    const result = await visibilityService.getLocationDescription('abc');
    assertEqual(result, null, 'should return null for string locationId');
  });

  // ==========================================
  // Test canSeeItem validation
  // ==========================================
  console.log('\nTesting canSeeItem validation...');

  await asyncTest('canSeeItem returns false for null locationId', async () => {
    const result = await visibilityService.canSeeItem(null, 1);
    assertEqual(result, false, 'should return false for null locationId');
  });

  await asyncTest('canSeeItem returns false for non-number locationId', async () => {
    const result = await visibilityService.canSeeItem('abc', 1);
    assertEqual(result, false, 'should return false for string locationId');
  });

  await asyncTest('canSeeItem returns false for null itemId', async () => {
    const result = await visibilityService.canSeeItem(1, null);
    assertEqual(result, false, 'should return false for null itemId');
  });

  await asyncTest('canSeeItem returns false for non-number itemId', async () => {
    const result = await visibilityService.canSeeItem(1, 'abc');
    assertEqual(result, false, 'should return false for string itemId');
  });

  // ==========================================
  // Test canSeeNpc validation
  // ==========================================
  console.log('\nTesting canSeeNpc validation...');

  await asyncTest('canSeeNpc returns false for null locationId', async () => {
    const result = await visibilityService.canSeeNpc(null, 1);
    assertEqual(result, false, 'should return false for null locationId');
  });

  await asyncTest('canSeeNpc returns false for non-number locationId', async () => {
    const result = await visibilityService.canSeeNpc('abc', 1);
    assertEqual(result, false, 'should return false for string locationId');
  });

  await asyncTest('canSeeNpc returns false for null npcId', async () => {
    const result = await visibilityService.canSeeNpc(1, null);
    assertEqual(result, false, 'should return false for null npcId');
  });

  await asyncTest('canSeeNpc returns false for non-number npcId', async () => {
    const result = await visibilityService.canSeeNpc(1, 'abc');
    assertEqual(result, false, 'should return false for string npcId');
  });

  // ==========================================
  // Test canSeePlayer validation
  // ==========================================
  console.log('\nTesting canSeePlayer validation...');

  await asyncTest('canSeePlayer returns false for null locationId', async () => {
    const result = await visibilityService.canSeePlayer(null, 1);
    assertEqual(result, false, 'should return false for null locationId');
  });

  await asyncTest('canSeePlayer returns false for non-number locationId', async () => {
    const result = await visibilityService.canSeePlayer('abc', 1);
    assertEqual(result, false, 'should return false for string locationId');
  });

  await asyncTest('canSeePlayer returns false for null characterId', async () => {
    const result = await visibilityService.canSeePlayer(1, null);
    assertEqual(result, false, 'should return false for null characterId');
  });

  await asyncTest('canSeePlayer returns false for non-number characterId', async () => {
    const result = await visibilityService.canSeePlayer(1, 'abc');
    assertEqual(result, false, 'should return false for string characterId');
  });

  // ==========================================
  // Test getVisibleExits validation (delegates to locationService)
  // ==========================================
  console.log('\nTesting getVisibleExits validation...');

  await asyncTest('getVisibleExits returns empty array for null locationId', async () => {
    const result = await visibilityService.getVisibleExits(null);
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for null locationId');
  });

  await asyncTest('getVisibleExits returns empty array for non-number locationId', async () => {
    const result = await visibilityService.getVisibleExits('abc');
    assertTrue(Array.isArray(result), 'should return an array');
    assertEqual(result.length, 0, 'should return empty array for string locationId');
  });

  // Print test summary
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total: ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults
      .filter(r => !r.passed)
      .forEach(r => console.log(`  - ${r.name}: ${r.error}`));
    process.exit(1);
  }

  process.exit(0);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
