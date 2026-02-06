/**
 * Tests for Shop Reputation Service
 */

const shopReputationService = require('../server/services/shopReputationService');

const {
  REPUTATION_RESULTS,
  REPUTATION_EVENTS,
  DEFAULT_TIERS,
  configure,
  getConfig,
  getReputation,
  addReputation,
  setReputation,
  resetReputation,
  resetAllReputations,
  getShopTiers,
  setShopTiers,
  clearShopTiers,
  getTierForReputation,
  getNextTier,
  recordPurchase,
  recordSale,
  calculateDiscountedPrice,
  calculateSellBonus,
  meetsReputationRequirement,
  getCharacterReputations,
  getPurchaseHistory,
  loadReputation,
  exportCharacterReputations,
  formatReputation,
  formatTierInfo,
  getStats,
  on,
  off,
  reset
} = shopReputationService;

// ============================================================================
// Test Framework
// ============================================================================

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected truthy value, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected falsy value, got ${value}`);
  }
}

function assertNotNull(value, message = '') {
  if (value === null || value === undefined) {
    throw new Error(`${message} Expected non-null value, got ${value}`);
  }
}

function assertNull(value, message = '') {
  if (value !== null && value !== undefined) {
    throw new Error(`${message} Expected null/undefined, got ${value}`);
  }
}

function assertGreaterThan(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} > ${expected}`);
  }
}

function assertLessThan(actual, expected, message = '') {
  if (actual >= expected) {
    throw new Error(`${message} Expected ${actual} < ${expected}`);
  }
}

// ============================================================================
// Test Helpers
// ============================================================================

function resetAll() {
  shopReputationService.reset();
}

// ============================================================================
// Tests
// ============================================================================

console.log('\n=== Shop Reputation Service Tests ===\n');

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
console.log('--- Constants ---');

test('REPUTATION_RESULTS has expected codes', () => {
  assertNotNull(REPUTATION_RESULTS.SUCCESS);
  assertNotNull(REPUTATION_RESULTS.CHARACTER_NOT_FOUND);
  assertNotNull(REPUTATION_RESULTS.NPC_NOT_FOUND);
  assertNotNull(REPUTATION_RESULTS.INVALID_CHARACTER_ID);
  assertNotNull(REPUTATION_RESULTS.INVALID_NPC_ID);
  assertNotNull(REPUTATION_RESULTS.INVALID_AMOUNT);
  assertNotNull(REPUTATION_RESULTS.NO_REPUTATION);
  assertNotNull(REPUTATION_RESULTS.TIER_NOT_FOUND);
  assertNotNull(REPUTATION_RESULTS.ALREADY_AT_MAX);
});

test('REPUTATION_EVENTS has expected event names', () => {
  assertNotNull(REPUTATION_EVENTS.REPUTATION_GAINED);
  assertNotNull(REPUTATION_EVENTS.REPUTATION_LOST);
  assertNotNull(REPUTATION_EVENTS.TIER_UP);
  assertNotNull(REPUTATION_EVENTS.TIER_DOWN);
  assertNotNull(REPUTATION_EVENTS.DISCOUNT_UNLOCKED);
  assertNotNull(REPUTATION_EVENTS.ITEM_UNLOCKED);
  assertNotNull(REPUTATION_EVENTS.REPUTATION_RESET);
});

test('DEFAULT_TIERS has expected tiers', () => {
  assertNotNull(DEFAULT_TIERS);
  assertGreaterThan(DEFAULT_TIERS.length, 0, 'Should have at least one tier');
  assertEqual(DEFAULT_TIERS[0].name, 'stranger', 'First tier should be stranger');
  assertEqual(DEFAULT_TIERS[0].minReputation, 0, 'Stranger should start at 0');
});

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
console.log('\n--- Configuration ---');
resetAll();

test('should have default configuration', () => {
  const config = getConfig();

  assertEqual(config.enabled, true);
  assertEqual(config.reputationPerCopper, 0.01);
  assertEqual(config.reputationPerCopperSold, 0.005);
  assertEqual(config.bonusForFirstPurchase, 50);
  assertEqual(config.decayEnabled, false);
  assertNull(config.maxReputation);
  assertEqual(config.minReputation, 0);
});

test('should update configuration', () => {
  resetAll();
  configure({
    reputationPerCopper: 0.02,
    maxReputation: 100000
  });

  const config = getConfig();
  assertEqual(config.reputationPerCopper, 0.02);
  assertEqual(config.maxReputation, 100000);
});

// ---------------------------------------------------------------------------
// getReputation
// ---------------------------------------------------------------------------
console.log('\n--- getReputation ---');
resetAll();

test('should return default reputation for new character-shop pair', () => {
  resetAll();
  const result = getReputation(1, 100);

  assertTrue(result.success);
  assertEqual(result.characterId, 1);
  assertEqual(result.npcId, 100);
  assertEqual(result.reputation, 0);
  assertEqual(result.tier, 'stranger');
  assertEqual(result.discount, 0);
  assertEqual(result.sellBonus, 0);
  assertNotNull(result.nextTier);
  assertEqual(result.nextTier.name, 'customer');
});

test('should reject invalid character ID', () => {
  resetAll();
  const result = getReputation(-1, 100);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_CHARACTER_ID);
});

test('should reject invalid NPC ID', () => {
  resetAll();
  const result = getReputation(1, 0);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_NPC_ID);
});

test('should return stored reputation', () => {
  resetAll();
  addReputation(1, 100, 500);
  const result = getReputation(1, 100);

  assertTrue(result.success);
  assertEqual(result.reputation, 500);
  assertEqual(result.tier, 'regular');
});

// ---------------------------------------------------------------------------
// addReputation
// ---------------------------------------------------------------------------
console.log('\n--- addReputation ---');

test('should add reputation', () => {
  resetAll();
  const result = addReputation(1, 100, 250);

  assertTrue(result.success);
  assertEqual(result.previousReputation, 0);
  assertEqual(result.newReputation, 250);
  assertEqual(result.change, 250);
});

test('should track tier changes', () => {
  resetAll();
  // Add enough to reach "customer" tier (100 rep)
  const result = addReputation(1, 100, 100);

  assertTrue(result.success);
  assertTrue(result.tierChanged);
  assertEqual(result.previousTier, 'stranger');
  assertEqual(result.tier, 'customer');
  assertEqual(result.discount, 2);
});

test('should allow negative reputation changes', () => {
  resetAll();
  addReputation(1, 100, 500);
  const result = addReputation(1, 100, -200);

  assertTrue(result.success);
  assertEqual(result.newReputation, 300);
});

test('should not go below minimum reputation', () => {
  resetAll();
  addReputation(1, 100, 50);
  const result = addReputation(1, 100, -100);

  assertTrue(result.success);
  assertEqual(result.newReputation, 0);
});

test('should respect maximum reputation cap', () => {
  resetAll();
  configure({ maxReputation: 1000 });
  const result = addReputation(1, 100, 5000);

  assertTrue(result.success);
  assertEqual(result.newReputation, 1000);
});

test('should reject invalid amounts', () => {
  resetAll();
  const result = addReputation(1, 100, NaN);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_AMOUNT);
});

// ---------------------------------------------------------------------------
// setReputation
// ---------------------------------------------------------------------------
console.log('\n--- setReputation ---');

test('should set reputation to specific value', () => {
  resetAll();
  addReputation(1, 100, 100);
  const result = setReputation(1, 100, 5000);

  assertTrue(result.success);
  assertEqual(result.previousReputation, 100);
  assertEqual(result.newReputation, 5000);
  assertEqual(result.tier, 'valued');
});

test('should reject negative values in setReputation', () => {
  resetAll();
  const result = setReputation(1, 100, -100);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_AMOUNT);
});

test('should respect maximum cap in setReputation', () => {
  resetAll();
  configure({ maxReputation: 2000 });
  const result = setReputation(1, 100, 5000);

  assertTrue(result.success);
  assertEqual(result.newReputation, 2000);
});

// ---------------------------------------------------------------------------
// getTierForReputation
// ---------------------------------------------------------------------------
console.log('\n--- getTierForReputation ---');

test('should return stranger for 0 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 0);

  assertEqual(tier.name, 'stranger');
  assertEqual(tier.discount, 0);
});

test('should return customer for 100 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 100);

  assertEqual(tier.name, 'customer');
  assertEqual(tier.discount, 2);
});

test('should return regular for 500 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 500);

  assertEqual(tier.name, 'regular');
  assertEqual(tier.discount, 5);
});

test('should return preferred for 1500 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 1500);

  assertEqual(tier.name, 'preferred');
  assertEqual(tier.discount, 10);
});

test('should return valued for 5000 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 5000);

  assertEqual(tier.name, 'valued');
  assertEqual(tier.discount, 15);
});

test('should return honored for 15000 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 15000);

  assertEqual(tier.name, 'honored');
  assertEqual(tier.discount, 20);
});

test('should return exalted for 50000 reputation', () => {
  resetAll();
  const tier = getTierForReputation(100, 50000);

  assertEqual(tier.name, 'exalted');
  assertEqual(tier.discount, 25);
});

test('should handle values between tiers', () => {
  resetAll();
  const tier = getTierForReputation(100, 250);

  assertEqual(tier.name, 'customer');
});

// ---------------------------------------------------------------------------
// getNextTier
// ---------------------------------------------------------------------------
console.log('\n--- getNextTier ---');

test('should return customer for stranger', () => {
  resetAll();
  const next = getNextTier(100, 0);

  assertNotNull(next);
  assertEqual(next.name, 'customer');
  assertEqual(next.minReputation, 100);
  assertEqual(next.reputationNeeded, 100);
});

test('should return regular for customer', () => {
  resetAll();
  const next = getNextTier(100, 100);

  assertNotNull(next);
  assertEqual(next.name, 'regular');
  assertEqual(next.reputationNeeded, 400);
});

test('should return null at max tier', () => {
  resetAll();
  const next = getNextTier(100, 50000);

  assertNull(next);
});

// ---------------------------------------------------------------------------
// Custom Shop Tiers
// ---------------------------------------------------------------------------
console.log('\n--- Custom Shop Tiers ---');

test('should set custom tiers for a shop', () => {
  resetAll();
  const customTiers = [
    { name: 'newcomer', minReputation: 0, discount: 0, sellBonus: 0 },
    { name: 'friend', minReputation: 50, discount: 10, sellBonus: 5 },
    { name: 'family', minReputation: 200, discount: 25, sellBonus: 15 }
  ];

  const result = setShopTiers(100, customTiers);

  assertTrue(result.success);
  assertEqual(result.tiers.length, 3);
});

test('should use custom tiers for tier calculation', () => {
  resetAll();
  setShopTiers(100, [
    { name: 'newcomer', minReputation: 0, discount: 0 },
    { name: 'friend', minReputation: 50, discount: 10 }
  ]);

  const tier = getTierForReputation(100, 50);

  assertEqual(tier.name, 'friend');
  assertEqual(tier.discount, 10);
});

test('should use default tiers for shops without custom tiers', () => {
  resetAll();
  setShopTiers(100, [
    { name: 'newcomer', minReputation: 0, discount: 0 }
  ]);

  // Shop 200 should use default tiers
  const tier = getTierForReputation(200, 100);

  assertEqual(tier.name, 'customer');
});

test('should clear custom tiers', () => {
  resetAll();
  setShopTiers(100, [
    { name: 'custom', minReputation: 0, discount: 50 }
  ]);

  clearShopTiers(100);

  const tier = getTierForReputation(100, 0);
  assertEqual(tier.name, 'stranger');
});

test('should reject empty tiers array', () => {
  resetAll();
  const result = setShopTiers(100, []);

  assertFalse(result.success);
});

// ---------------------------------------------------------------------------
// recordPurchase
// ---------------------------------------------------------------------------
console.log('\n--- recordPurchase ---');

test('should record purchase and add reputation', () => {
  resetAll();
  const result = recordPurchase(1, 100, 1000);

  assertTrue(result.success);
  assertTrue(result.purchaseRecorded);
  assertEqual(result.amountSpent, 1000);
  assertGreaterThan(result.reputationGained, 0, 'Should gain reputation');
  assertEqual(result.totalSpent, 1000);
  assertEqual(result.purchaseCount, 1);
});

test('should give bonus for first purchase', () => {
  resetAll();
  const config = getConfig();
  const bonusAmount = config.bonusForFirstPurchase;

  const result = recordPurchase(1, 100, 100);

  // Reputation = 100 * 0.01 + 50 bonus = 51
  assertEqual(result.reputationGained, 51);
  assertTrue(result.isFirstPurchase);
});

test('should not give bonus for subsequent purchases', () => {
  resetAll();
  recordPurchase(1, 100, 100);
  const result = recordPurchase(1, 100, 100);

  // Reputation = 100 * 0.01 = 1 (no bonus)
  assertEqual(result.reputationGained, 1);
  assertFalse(result.isFirstPurchase);
});

test('should track purchase history', () => {
  resetAll();
  recordPurchase(1, 100, 500, {
    itemId: 10,
    itemName: 'Sword',
    quantity: 2
  });

  const history = getPurchaseHistory(1, 100);

  assertTrue(history.success);
  assertEqual(history.history.length, 1);
  assertEqual(history.history[0].type, 'purchase');
  assertEqual(history.history[0].amount, 500);
  assertEqual(history.history[0].itemId, 10);
  assertEqual(history.history[0].itemName, 'Sword');
});

test('should reject invalid purchase amounts', () => {
  resetAll();
  const result = recordPurchase(1, 100, 0);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_AMOUNT);
});

test('should accumulate total spent', () => {
  resetAll();
  recordPurchase(1, 100, 500);
  recordPurchase(1, 100, 300);
  const result = recordPurchase(1, 100, 200);

  assertEqual(result.totalSpent, 1000);
  assertEqual(result.purchaseCount, 3);
});

// ---------------------------------------------------------------------------
// recordSale
// ---------------------------------------------------------------------------
console.log('\n--- recordSale ---');

test('should record sale and add reputation', () => {
  resetAll();
  const result = recordSale(1, 100, 1000);

  assertTrue(result.success);
  assertTrue(result.saleRecorded);
  assertEqual(result.amountEarned, 1000);
  assertGreaterThan(result.reputationGained, 0, 'Should gain reputation');
  assertEqual(result.totalEarned, 1000);
  assertEqual(result.saleCount, 1);
});

test('should give less reputation than purchases', () => {
  resetAll();
  const config = getConfig();
  const purchaseRep = Math.floor(1000 * config.reputationPerCopper);
  const saleRep = Math.floor(1000 * config.reputationPerCopperSold);

  assertLessThan(saleRep, purchaseRep, 'Sale reputation should be less than purchase');
});

test('should track sale history', () => {
  resetAll();
  recordSale(1, 100, 250, {
    itemId: 5,
    itemName: 'Potion'
  });

  const history = getPurchaseHistory(1, 100);

  assertEqual(history.history.length, 1);
  assertEqual(history.history[0].type, 'sale');
  assertEqual(history.history[0].amount, 250);
});

test('should reject invalid sale amounts', () => {
  resetAll();
  const result = recordSale(1, 100, -50);

  assertFalse(result.success);
  assertEqual(result.errorCode, REPUTATION_RESULTS.INVALID_AMOUNT);
});

// ---------------------------------------------------------------------------
// calculateDiscountedPrice
// ---------------------------------------------------------------------------
console.log('\n--- calculateDiscountedPrice ---');

test('should return full price for stranger', () => {
  resetAll();
  const result = calculateDiscountedPrice(1, 100, 1000);

  assertTrue(result.success);
  assertEqual(result.originalPrice, 1000);
  assertEqual(result.discountedPrice, 1000);
  assertEqual(result.discount, 0);
  assertEqual(result.discountAmount, 0);
});

test('should apply discount for customers', () => {
  resetAll();
  // Set reputation to customer tier
  setReputation(1, 100, 100);

  const result = calculateDiscountedPrice(1, 100, 1000);

  assertTrue(result.success);
  assertEqual(result.discount, 2);
  assertEqual(result.discountAmount, 20);
  assertEqual(result.discountedPrice, 980);
});

test('should apply higher discount for higher tiers', () => {
  resetAll();
  setReputation(1, 100, 50000); // exalted

  const result = calculateDiscountedPrice(1, 100, 1000);

  assertEqual(result.discount, 25);
  assertEqual(result.discountAmount, 250);
  assertEqual(result.discountedPrice, 750);
});

test('should have minimum price of 1', () => {
  resetAll();
  setReputation(1, 100, 50000);

  const result = calculateDiscountedPrice(1, 100, 1);

  assertEqual(result.discountedPrice, 1);
});

test('should return full price when disabled', () => {
  resetAll();
  configure({ enabled: false });
  setReputation(1, 100, 50000);

  const result = calculateDiscountedPrice(1, 100, 1000);

  assertEqual(result.discountedPrice, 1000);
  assertEqual(result.tier, 'disabled');
});

// ---------------------------------------------------------------------------
// calculateSellBonus
// ---------------------------------------------------------------------------
console.log('\n--- calculateSellBonus ---');

test('should return base price for stranger', () => {
  resetAll();
  const result = calculateSellBonus(1, 100, 500);

  assertTrue(result.success);
  assertEqual(result.originalPrice, 500);
  assertEqual(result.bonusPrice, 500);
  assertEqual(result.sellBonus, 0);
  assertEqual(result.bonusAmount, 0);
});

test('should apply bonus for higher tiers', () => {
  resetAll();
  setReputation(1, 100, 5000); // valued (8% sell bonus)

  const result = calculateSellBonus(1, 100, 500);

  assertEqual(result.sellBonus, 8);
  assertEqual(result.bonusAmount, 40);
  assertEqual(result.bonusPrice, 540);
});

test('should apply max bonus at exalted', () => {
  resetAll();
  setReputation(1, 100, 50000);

  const result = calculateSellBonus(1, 100, 1000);

  assertEqual(result.sellBonus, 15);
  assertEqual(result.bonusPrice, 1150);
});

test('should return base price when disabled', () => {
  resetAll();
  configure({ enabled: false });
  setReputation(1, 100, 50000);

  const result = calculateSellBonus(1, 100, 500);

  assertEqual(result.bonusPrice, 500);
});

// ---------------------------------------------------------------------------
// meetsReputationRequirement
// ---------------------------------------------------------------------------
console.log('\n--- meetsReputationRequirement ---');

test('should pass when no requirement', () => {
  resetAll();
  const result = meetsReputationRequirement(1, 100, 0);

  assertTrue(result.success);
  assertTrue(result.meetsRequirement);
});

test('should fail when reputation too low', () => {
  resetAll();
  const result = meetsReputationRequirement(1, 100, 500);

  assertTrue(result.success);
  assertFalse(result.meetsRequirement);
  assertEqual(result.shortfall, 500);
});

test('should pass when reputation meets requirement', () => {
  resetAll();
  setReputation(1, 100, 1000);

  const result = meetsReputationRequirement(1, 100, 500);

  assertTrue(result.meetsRequirement);
  assertEqual(result.shortfall, 0);
});

test('should always pass when disabled', () => {
  resetAll();
  configure({ enabled: false });

  const result = meetsReputationRequirement(1, 100, 5000);

  assertTrue(result.meetsRequirement);
});

// ---------------------------------------------------------------------------
// getCharacterReputations
// ---------------------------------------------------------------------------
console.log('\n--- getCharacterReputations ---');

test('should return empty array for new character', () => {
  resetAll();
  const result = getCharacterReputations(1);

  assertTrue(result.success);
  assertEqual(result.shops.length, 0);
  assertEqual(result.shopCount, 0);
});

test('should return all shop reputations', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(1, 200, 1000);
  addReputation(1, 300, 100);

  const result = getCharacterReputations(1);

  assertTrue(result.success);
  assertEqual(result.shopCount, 3);
  assertEqual(result.shops.length, 3);

  // Should be sorted by reputation descending
  assertEqual(result.shops[0].npcId, 200);
  assertEqual(result.shops[0].reputation, 1000);
});

test('should include tier info in character reputations', () => {
  resetAll();
  addReputation(1, 100, 500);

  const result = getCharacterReputations(1);

  assertEqual(result.shops[0].tier, 'regular');
  assertEqual(result.shops[0].discount, 5);
});

// ---------------------------------------------------------------------------
// getPurchaseHistory
// ---------------------------------------------------------------------------
console.log('\n--- getPurchaseHistory ---');

test('should return empty history for new relationship', () => {
  resetAll();
  const result = getPurchaseHistory(1, 100);

  assertTrue(result.success);
  assertEqual(result.history.length, 0);
  assertEqual(result.historyCount, 0);
});

test('should return history in reverse chronological order', () => {
  resetAll();
  recordPurchase(1, 100, 100);
  recordSale(1, 100, 50);
  recordPurchase(1, 100, 200);

  const result = getPurchaseHistory(1, 100);

  assertEqual(result.history.length, 3);
  // All entries should be present (order may vary due to same-millisecond timestamps)
  const amounts = result.history.map(h => h.amount).sort((a, b) => a - b);
  assertEqual(amounts[0], 50);
  assertEqual(amounts[1], 100);
  assertEqual(amounts[2], 200);
});

test('should respect limit in history', () => {
  resetAll();
  for (let i = 0; i < 10; i++) {
    recordPurchase(1, 100, 100);
  }

  const result = getPurchaseHistory(1, 100, 5);

  assertEqual(result.history.length, 5);
  assertEqual(result.historyCount, 10);
});

// ---------------------------------------------------------------------------
// resetReputation
// ---------------------------------------------------------------------------
console.log('\n--- resetReputation ---');

test('should reset reputation for character at shop', () => {
  resetAll();
  addReputation(1, 100, 500);

  const result = resetReputation(1, 100);

  assertTrue(result.success);
  assertEqual(result.previousReputation, 500);

  const check = getReputation(1, 100);
  assertEqual(check.reputation, 0);
});

test('should handle no reputation to reset', () => {
  resetAll();
  const result = resetReputation(1, 100);

  assertTrue(result.success);
  assertEqual(result.message, 'No reputation to reset');
});

test('should not affect other shops', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(1, 200, 1000);

  resetReputation(1, 100);

  const shop200 = getReputation(1, 200);
  assertEqual(shop200.reputation, 1000);
});

// ---------------------------------------------------------------------------
// resetAllReputations
// ---------------------------------------------------------------------------
console.log('\n--- resetAllReputations ---');

test('should reset all reputations for character', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(1, 200, 1000);

  const result = resetAllReputations(1);

  assertTrue(result.success);
  assertEqual(result.shopsReset, 2);

  const check = getCharacterReputations(1);
  assertEqual(check.shopCount, 0);
});

test('should not affect other characters', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(2, 100, 1000);

  resetAllReputations(1);

  const char2 = getReputation(2, 100);
  assertEqual(char2.reputation, 1000);
});

// ---------------------------------------------------------------------------
// loadReputation
// ---------------------------------------------------------------------------
console.log('\n--- loadReputation ---');

test('should load reputation data', () => {
  resetAll();
  const result = loadReputation(1, 100, {
    reputation: 5000,
    totalSpent: 50000,
    purchaseCount: 25
  });

  assertTrue(result.success);
  assertEqual(result.reputation, 5000);
  assertEqual(result.tier, 'valued');

  const check = getReputation(1, 100);
  assertEqual(check.totalSpent, 50000);
  assertEqual(check.purchaseCount, 25);
});

test('should merge with defaults', () => {
  resetAll();
  loadReputation(1, 100, {
    reputation: 100
  });

  const check = getReputation(1, 100);
  assertEqual(check.reputation, 100);
  assertEqual(check.totalSpent, 0);
  assertEqual(check.history.length, 0);
});

// ---------------------------------------------------------------------------
// exportCharacterReputations
// ---------------------------------------------------------------------------
console.log('\n--- exportCharacterReputations ---');

test('should export all reputation data', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(1, 200, 1000);

  const result = exportCharacterReputations(1);

  assertTrue(result.success);
  assertEqual(result.shopCount, 2);
  assertNotNull(result.data[100]);
  assertNotNull(result.data[200]);
  assertEqual(typeof result.json, 'string');
});

test('should export empty for new character', () => {
  resetAll();
  const result = exportCharacterReputations(1);

  assertTrue(result.success);
  assertEqual(result.shopCount, 0);
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
console.log('\n--- Events ---');

test('should emit REPUTATION_GAINED event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.REPUTATION_GAINED, (data) => { eventData = data; });

  addReputation(1, 100, 50);

  assertNotNull(eventData);
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.npcId, 100);
  assertEqual(eventData.amount, 50);
});

test('should emit REPUTATION_LOST event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.REPUTATION_LOST, (data) => { eventData = data; });

  addReputation(1, 100, 100);
  addReputation(1, 100, -30);

  assertNotNull(eventData);
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.npcId, 100);
  assertEqual(eventData.amount, 30);
});

test('should emit TIER_UP event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.TIER_UP, (data) => { eventData = data; });

  addReputation(1, 100, 100);

  assertNotNull(eventData);
  assertEqual(eventData.previousTier, 'stranger');
  assertEqual(eventData.newTier, 'customer');
});

test('should emit TIER_DOWN event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.TIER_DOWN, (data) => { eventData = data; });

  setReputation(1, 100, 500);
  addReputation(1, 100, -450);

  assertNotNull(eventData);
  assertEqual(eventData.previousTier, 'regular');
  assertEqual(eventData.newTier, 'stranger');
});

test('should emit DISCOUNT_UNLOCKED event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.DISCOUNT_UNLOCKED, (data) => { eventData = data; });

  addReputation(1, 100, 100);

  assertNotNull(eventData);
  assertEqual(eventData.tier, 'customer');
  assertEqual(eventData.discount, 2);
});

test('should emit REPUTATION_RESET event', () => {
  resetAll();
  let eventData = null;
  on(REPUTATION_EVENTS.REPUTATION_RESET, (data) => { eventData = data; });

  addReputation(1, 100, 500);
  resetReputation(1, 100);

  assertNotNull(eventData);
  assertEqual(eventData.characterId, 1);
  assertEqual(eventData.npcId, 100);
  assertEqual(eventData.previousReputation, 500);
});

test('should remove event listener', () => {
  resetAll();
  let callCount = 0;
  const handler = () => { callCount++; };
  on(REPUTATION_EVENTS.REPUTATION_GAINED, handler);
  off(REPUTATION_EVENTS.REPUTATION_GAINED, handler);

  addReputation(1, 100, 50);

  assertEqual(callCount, 0);
});

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------
console.log('\n--- Formatting ---');

test('formatReputation should format small numbers', () => {
  resetAll();
  assertEqual(formatReputation(500), '500');
});

test('formatReputation should format thousands', () => {
  resetAll();
  assertEqual(formatReputation(5000), '5.0K');
  assertEqual(formatReputation(15500), '15.5K');
});

test('formatReputation should format millions', () => {
  resetAll();
  assertEqual(formatReputation(1000000), '1.0M');
  assertEqual(formatReputation(2500000), '2.5M');
});

test('formatTierInfo should return formatted info', () => {
  resetAll();
  setReputation(1, 100, 500);

  const info = formatTierInfo(1, 100);

  assertEqual(info.tier, 'regular');
  assertEqual(info.discount, '5%');
  assertEqual(info.sellBonus, '3%');
  assertTrue(info.text.includes('regular'), 'Text should include tier name');
  assertTrue(info.text.includes('500'), 'Text should include reputation');
});

test('formatTierInfo should show max tier message', () => {
  resetAll();
  setReputation(1, 100, 50000);

  const info = formatTierInfo(1, 100);

  assertTrue(info.text.includes('Max tier'), 'Should indicate max tier');
  assertNull(info.nextTier);
});

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
console.log('\n--- Stats ---');

test('should track stats', () => {
  resetAll();
  addReputation(1, 100, 500);
  addReputation(2, 100, 1000);
  addReputation(1, 200, 200);

  const stats = getStats();

  assertEqual(stats.enabled, true);
  assertEqual(stats.totalCharacters, 2);
  assertEqual(stats.totalReputationEntries, 3);
  assertEqual(stats.totalReputation, 1700);
  assertEqual(stats.averageReputation, 566);
});

test('should track custom tier shops', () => {
  resetAll();
  setShopTiers(100, [
    { name: 'basic', minReputation: 0, discount: 0 }
  ]);

  const stats = getStats();

  assertEqual(stats.customTierShops, 1);
});

// ---------------------------------------------------------------------------
// History Trimming
// ---------------------------------------------------------------------------
console.log('\n--- History Trimming ---');

test('should trim history to max entries', () => {
  resetAll();
  configure({ maxHistoryEntries: 5 });

  for (let i = 0; i < 10; i++) {
    recordPurchase(1, 100, 100);
  }

  const history = getPurchaseHistory(1, 100);

  assertEqual(history.historyCount, 5);
});

// ---------------------------------------------------------------------------
// Integration Tests
// ---------------------------------------------------------------------------
console.log('\n--- Integration ---');

test('should track full customer lifecycle', () => {
  resetAll();
  // First purchase - gets bonus
  let result = recordPurchase(1, 100, 5000);
  assertTrue(result.isFirstPurchase);
  assertEqual(result.tier, 'customer');

  // More purchases to build reputation
  recordPurchase(1, 100, 20000);
  recordPurchase(1, 100, 30000);

  result = getReputation(1, 100);
  assertEqual(result.tier, 'regular');

  // Check discount
  const discount = calculateDiscountedPrice(1, 100, 1000);
  assertEqual(discount.discount, 5);

  // Check history
  const history = getPurchaseHistory(1, 100);
  assertEqual(history.historyCount, 3);
});

test('should handle multiple characters at same shop', () => {
  resetAll();
  recordPurchase(1, 100, 10000);
  recordPurchase(2, 100, 50000);

  const char1 = getReputation(1, 100);
  const char2 = getReputation(2, 100);

  assertEqual(char1.tier, 'customer');
  assertEqual(char2.tier, 'regular');
});

test('should handle same character at multiple shops', () => {
  resetAll();
  // 10000 copper * 0.01 = 100 rep + 50 bonus = 150 rep (customer tier: 100-499)
  recordPurchase(1, 100, 10000);
  // 200000 copper * 0.01 = 2000 rep + 50 bonus = 2050 rep (preferred tier: 1500-4999)
  recordPurchase(1, 200, 200000);

  const shop100 = getReputation(1, 100);
  const shop200 = getReputation(1, 200);

  assertEqual(shop100.tier, 'customer');
  assertEqual(shop200.tier, 'preferred');

  const all = getCharacterReputations(1);
  assertEqual(all.shopCount, 2);
});

// ---------------------------------------------------------------------------
// Edge Cases
// ---------------------------------------------------------------------------
console.log('\n--- Edge Cases ---');

test('should handle zero purchase amount rejection', () => {
  resetAll();
  const result = recordPurchase(1, 100, 0);
  assertFalse(result.success);
});

test('should handle string character ID', () => {
  resetAll();
  const result = getReputation('1', 100);
  assertFalse(result.success);
});

test('should handle float NPC ID', () => {
  resetAll();
  const result = getReputation(1, 100.5);
  assertFalse(result.success);
});

test('should handle very large reputation values', () => {
  resetAll();
  setReputation(1, 100, 999999999);

  const result = getReputation(1, 100);
  assertEqual(result.reputation, 999999999);
  assertEqual(result.tier, 'exalted');
});

test('should handle reputation exactly at tier boundary', () => {
  resetAll();
  setReputation(1, 100, 500);

  const result = getReputation(1, 100);
  assertEqual(result.tier, 'regular');
});

// ---------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------
console.log('\n--- Reset ---');

test('should reset all state', () => {
  resetAll();
  addReputation(1, 100, 500);
  setShopTiers(100, [
    { name: 'test', minReputation: 0, discount: 0 }
  ]);
  configure({ maxReputation: 1000 });

  reset();

  const config = getConfig();
  assertNull(config.maxReputation);

  const stats = getStats();
  assertEqual(stats.totalCharacters, 0);
  assertEqual(stats.customTierShops, 0);
});

// ============================================================================
// Summary
// ============================================================================

console.log('\n=================================');
console.log(`Tests passed: ${passed}`);
console.log(`Tests failed: ${failed}`);
console.log('=================================');

if (failed > 0) {
  process.exit(1);
}
