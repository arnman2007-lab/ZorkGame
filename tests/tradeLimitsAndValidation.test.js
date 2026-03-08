/**
 * Trade Limits and Validation Tests
 * Verifies that the trading system enforces proper limits and validation:
 * - Max items per offer (20 items)
 * - Self-trade prevention
 * - Same-location requirement
 * - Combat restriction during trade
 * - Item ownership validation
 * - Currency balance validation
 * - Inventory slot validation
 * - Weight capacity validation
 * - Empty trade prevention
 */

const tradeInitiationService = require('../server/services/tradeInitiationService');
const tradeOfferService = require('../server/services/tradeOfferService');
const tradeValidationService = require('../server/services/tradeValidationService');

const { TRADE_STATES, TRADE_RESULTS } = tradeInitiationService;
const { OFFER_RESULTS } = tradeOfferService;
const { VALIDATION_RESULTS } = tradeValidationService;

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

// Helper: create standard trade options
function makeTradeOptions(overrides = {}) {
  return {
    isOnline: () => true,
    getPosition: () => ({ locationId: 1 }),
    isInCombat: () => false,
    initiatorData: { name: 'Alice' },
    targetData: { name: 'Bob' },
    ...overrides
  };
}

// Helper: create an active trade between char 1 and char 2
function createActiveTrade(locationId = 1) {
  tradeInitiationService.reset();
  const result = tradeInitiationService.initiateTrade(1, 2, makeTradeOptions({
    getPosition: () => ({ locationId })
  }));
  if (!result.success) throw new Error(`Trade initiation failed: ${result.error}`);
  tradeInitiationService.acceptTrade(result.tradeId, 2);
  return result.tradeId;
}

// Helper: set up providers that allow everything
function setupPassingProviders() {
  tradeValidationService.setProviders({
    hasItem: () => ({ hasItem: true, quantity: 99 }),
    getCurrencyBalance: () => 1000000,
    getAvailableSlotCount: () => 50,
    getInventoryWeight: () => ({ totalWeight: 0, maxWeight: 500, remainingCapacity: 500 }),
    getItemWeight: () => 1.0
  });
}

// ===================================================
// Section 1: Trade Initiation Limits
// ===================================================
console.log('\n=== Trade Initiation Limits ===');

test('Prevent self-trade (initiator === target)', () => {
  tradeInitiationService.reset();
  const result = tradeInitiationService.initiateTrade(1, 1, makeTradeOptions());
  if (result.success) throw new Error('Expected self-trade to fail');
  if (result.errorCode !== TRADE_RESULTS.SELF_TRADE) throw new Error(`Expected SELF_TRADE, got ${result.errorCode}`);
});

test('Prevent trade when initiator is in combat', () => {
  tradeInitiationService.reset();
  const result = tradeInitiationService.initiateTrade(1, 2, makeTradeOptions({
    isInCombat: (id) => id === 1
  }));
  if (result.success) throw new Error('Expected combat block to fail');
  if (result.errorCode !== TRADE_RESULTS.INITIATOR_IN_COMBAT) {
    throw new Error(`Expected INITIATOR_IN_COMBAT, got ${result.errorCode}`);
  }
});

test('Prevent trade when target is in combat', () => {
  tradeInitiationService.reset();
  const result = tradeInitiationService.initiateTrade(1, 2, makeTradeOptions({
    isInCombat: (id) => id === 2
  }));
  if (result.success) throw new Error('Expected combat block to fail');
  if (result.errorCode !== TRADE_RESULTS.TARGET_IN_COMBAT) {
    throw new Error(`Expected TARGET_IN_COMBAT, got ${result.errorCode}`);
  }
});

test('Prevent trade when players are in different locations', () => {
  tradeInitiationService.reset();
  let callCount = 0;
  const result = tradeInitiationService.initiateTrade(1, 2, makeTradeOptions({
    getPosition: (id) => {
      callCount++;
      // initiator is at loc 1, target at loc 2
      return { locationId: id === 1 ? 1 : 2 };
    }
  }));
  if (result.success) throw new Error('Expected location mismatch to fail');
  if (result.errorCode !== TRADE_RESULTS.NOT_SAME_LOCATION) {
    throw new Error(`Expected NOT_SAME_LOCATION, got ${result.errorCode}`);
  }
});

test('Prevent duplicate trade (initiator already in a trade)', () => {
  tradeInitiationService.reset();
  // First trade
  tradeInitiationService.initiateTrade(1, 2, makeTradeOptions());
  // Second trade attempt with same initiator
  const result = tradeInitiationService.initiateTrade(1, 3, makeTradeOptions({
    targetData: { name: 'Charlie' }
  }));
  if (result.success) throw new Error('Expected duplicate trade to fail');
  if (result.errorCode !== TRADE_RESULTS.ALREADY_IN_TRADE) {
    throw new Error(`Expected ALREADY_IN_TRADE, got ${result.errorCode}`);
  }
});

test('Prevent duplicate trade (target already in a trade)', () => {
  tradeInitiationService.reset();
  // First trade - char 2 is target
  tradeInitiationService.initiateTrade(1, 2, makeTradeOptions());
  // Second trade - char 2 is now the target again from different initiator
  const result = tradeInitiationService.initiateTrade(3, 2, makeTradeOptions({
    initiatorData: { name: 'Charlie' }
  }));
  if (result.success) throw new Error('Expected target-in-trade to fail');
  if (result.errorCode !== TRADE_RESULTS.TARGET_IN_TRADE) {
    throw new Error(`Expected TARGET_IN_TRADE, got ${result.errorCode}`);
  }
});

// ===================================================
// Section 2: Item Offer Limits
// ===================================================
console.log('\n=== Item Offer Limits ===');

test('Default max items per offer is 20', () => {
  const cfg = tradeOfferService.getConfig();
  if (cfg.maxItemsPerOffer !== 20) throw new Error(`Expected 20, got ${cfg.maxItemsPerOffer}`);
});

test('Adding up to 20 items succeeds', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeOfferService.configure({ maxItemsPerOffer: 20 });

  for (let i = 1; i <= 20; i++) {
    const result = tradeOfferService.addItem(tradeId, 1, { itemId: i, quantity: 1, name: `Item ${i}` });
    if (!result.success) throw new Error(`Failed to add item ${i}: ${result.error}`);
  }
});

test('Adding 21st item is rejected with MAX_ITEMS_EXCEEDED', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeOfferService.configure({ maxItemsPerOffer: 20 });

  for (let i = 1; i <= 20; i++) {
    tradeOfferService.addItem(tradeId, 1, { itemId: i, quantity: 1, name: `Item ${i}` });
  }

  const result = tradeOfferService.addItem(tradeId, 1, { itemId: 21, quantity: 1, name: 'Item 21' });
  if (result.success) throw new Error('Expected 21st item to be rejected');
  if (result.errorCode !== OFFER_RESULTS.MAX_ITEMS_EXCEEDED) {
    throw new Error(`Expected MAX_ITEMS_EXCEEDED, got ${result.errorCode}`);
  }
});

test('Configurable max items limit: lowering to 5 is enforced', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeOfferService.configure({ maxItemsPerOffer: 5 });

  for (let i = 1; i <= 5; i++) {
    tradeOfferService.addItem(tradeId, 1, { itemId: i, quantity: 1, name: `Item ${i}` });
  }

  const result = tradeOfferService.addItem(tradeId, 1, { itemId: 6, quantity: 1, name: 'Item 6' });
  if (result.success) throw new Error('Expected 6th item to fail with max=5');
  if (result.errorCode !== OFFER_RESULTS.MAX_ITEMS_EXCEEDED) {
    throw new Error(`Expected MAX_ITEMS_EXCEEDED, got ${result.errorCode}`);
  }
});

test('Duplicate item in offer is rejected', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();

  tradeOfferService.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
  const result = tradeOfferService.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
  if (result.success) throw new Error('Expected duplicate item to fail');
  if (result.errorCode !== OFFER_RESULTS.DUPLICATE_ITEM &&
      result.errorCode !== OFFER_RESULTS.ITEM_ALREADY_IN_OFFER) {
    throw new Error(`Expected duplicate rejection, got ${result.errorCode}`);
  }
});

test('Invalid item (no itemId) is rejected', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();

  const result = tradeOfferService.addItem(tradeId, 1, { quantity: 1, name: 'Broken' });
  if (result.success) throw new Error('Expected invalid item to fail');
  if (result.errorCode !== OFFER_RESULTS.INVALID_ITEM) {
    throw new Error(`Expected INVALID_ITEM, got ${result.errorCode}`);
  }
});

test('Negative currency offer is rejected', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();

  const result = tradeOfferService.setCurrency(tradeId, 1, -500);
  if (result.success) throw new Error('Expected negative currency to fail');
  if (result.errorCode !== OFFER_RESULTS.INVALID_CURRENCY) {
    throw new Error(`Expected INVALID_CURRENCY, got ${result.errorCode}`);
  }
});

// ===================================================
// Section 3: Trade Validation Limits
// ===================================================
console.log('\n=== Trade Validation Limits ===');

test('Empty trade (no offers from either side) is rejected', () => {
  tradeInitiationService.reset();
  tradeValidationService.reset();
  tradeValidationService.configure({ requireNonEmptyTrade: true });

  const result = tradeInitiationService.initiateTrade(1, 2, makeTradeOptions());
  tradeInitiationService.acceptTrade(result.tradeId, 2);

  const validation = tradeValidationService.validateTrade(result.tradeId);
  if (validation.valid) throw new Error('Expected empty trade to fail validation');
  if (validation.errorCode !== VALIDATION_RESULTS.EMPTY_TRADE) {
    throw new Error(`Expected EMPTY_TRADE, got ${validation.errorCode}`);
  }
});

test('Trade with only currency offer passes empty check', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();
  setupPassingProviders();

  tradeOfferService.setCurrency(tradeId, 1, 100);

  const validation = tradeValidationService.validateTrade(tradeId);
  if (!validation.valid) {
    throw new Error(`Expected currency-only trade to pass: ${JSON.stringify(validation.errors)}`);
  }
});

test('Item ownership validation: rejects trade when initiator lacks offered item', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();

  tradeOfferService.addItem(tradeId, 1, { itemId: 999, quantity: 5, name: 'Rare Gem' });

  // Initiator doesn't have item 999
  tradeValidationService.setProviders({
    hasItem: (charId, itemId) => ({ hasItem: charId !== 1, quantity: 0 }),
    getCurrencyBalance: () => 1000000,
    getAvailableSlotCount: () => 50,
    getInventoryWeight: () => ({ remainingCapacity: 500 }),
    getItemWeight: () => 1
  });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (validation.valid) throw new Error('Expected missing item to fail validation');
  const hasItemError = validation.errors.some(e => e.type === VALIDATION_RESULTS.INITIATOR_MISSING_ITEMS);
  if (!hasItemError) throw new Error(`Expected INITIATOR_MISSING_ITEMS error, got: ${JSON.stringify(validation.errors)}`);
});

test('Currency validation: rejects trade when initiator offers more than they have', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();

  tradeOfferService.setCurrency(tradeId, 1, 50000); // 5 gold

  // Initiator only has 1000 copper
  tradeValidationService.setProviders({
    hasItem: () => ({ hasItem: true, quantity: 99 }),
    getCurrencyBalance: (charId) => charId === 1 ? 1000 : 1000000,
    getAvailableSlotCount: () => 50,
    getInventoryWeight: () => ({ remainingCapacity: 500 }),
    getItemWeight: () => 1
  });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (validation.valid) throw new Error('Expected insufficient currency to fail');
  const hasCurrencyError = validation.errors.some(e => e.type === VALIDATION_RESULTS.INITIATOR_INSUFFICIENT_CURRENCY);
  if (!hasCurrencyError) throw new Error(`Expected INITIATOR_INSUFFICIENT_CURRENCY, got: ${JSON.stringify(validation.errors)}`);
});

test('Inventory slot validation: rejects trade when target has no room', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();

  // Initiator offers 5 items
  for (let i = 1; i <= 5; i++) {
    tradeOfferService.addItem(tradeId, 1, { itemId: i, quantity: 1, name: `Item ${i}` });
  }

  // Target has 0 available slots
  tradeValidationService.setProviders({
    hasItem: () => ({ hasItem: true, quantity: 99 }),
    getCurrencyBalance: () => 1000000,
    getAvailableSlotCount: (charId) => charId === 2 ? 0 : 50,
    getInventoryWeight: () => ({ remainingCapacity: 500 }),
    getItemWeight: () => 1
  });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (validation.valid) throw new Error('Expected full inventory to fail validation');
  const hasSlotError = validation.errors.some(e => e.type === VALIDATION_RESULTS.TARGET_INVENTORY_FULL);
  if (!hasSlotError) throw new Error(`Expected TARGET_INVENTORY_FULL, got: ${JSON.stringify(validation.errors)}`);
});

test('Weight validation: rejects trade when target cannot carry items', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();

  tradeOfferService.addItem(tradeId, 1, { itemId: 50, quantity: 1, name: 'Heavy Boulder' });

  // Target's remaining capacity is 0.5, item weighs 100
  tradeValidationService.setProviders({
    hasItem: () => ({ hasItem: true, quantity: 99 }),
    getCurrencyBalance: () => 1000000,
    getAvailableSlotCount: () => 50,
    getInventoryWeight: (charId) => charId === 2
      ? { totalWeight: 99.5, maxWeight: 100, remainingCapacity: 0.5 }
      : { totalWeight: 0, maxWeight: 100, remainingCapacity: 100 },
    getItemWeight: () => 100
  });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (validation.valid) throw new Error('Expected overweight to fail validation');
  const hasWeightError = validation.errors.some(e => e.type === VALIDATION_RESULTS.TARGET_OVERWEIGHT);
  if (!hasWeightError) throw new Error(`Expected TARGET_OVERWEIGHT, got: ${JSON.stringify(validation.errors)}`);
});

test('Non-participant cannot validate a trade', () => {
  const tradeId = createActiveTrade();
  tradeValidationService.reset();
  setupPassingProviders();

  const validation = tradeValidationService.validateTrade(tradeId, 99); // char 99 not in trade
  if (validation.valid) throw new Error('Expected non-participant to fail');
  if (validation.errorCode !== VALIDATION_RESULTS.NOT_PARTICIPANT) {
    throw new Error(`Expected NOT_PARTICIPANT, got ${validation.errorCode}`);
  }
});

test('Validation fails for non-existent trade', () => {
  tradeValidationService.reset();

  const validation = tradeValidationService.validateTrade('trade_nonexistent_0000');
  if (validation.valid) throw new Error('Expected nonexistent trade to fail');
  if (validation.errorCode !== VALIDATION_RESULTS.TRADE_NOT_FOUND) {
    throw new Error(`Expected TRADE_NOT_FOUND, got ${validation.errorCode}`);
  }
});

// ===================================================
// Section 4: Valid Trade Scenarios
// ===================================================
console.log('\n=== Valid Trade Scenarios ===');

test('Valid trade with items passes all validation', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();
  setupPassingProviders();

  tradeOfferService.addItem(tradeId, 1, { itemId: 1, quantity: 1, name: 'Sword' });
  tradeOfferService.addItem(tradeId, 2, { itemId: 2, quantity: 1, name: 'Shield' });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (!validation.valid) throw new Error(`Expected valid trade: ${JSON.stringify(validation.errors)}`);
  if (validation.errors.length > 0) throw new Error('Expected no errors on valid trade');
});

test('Valid trade with currency-only passes validation', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();
  setupPassingProviders();

  tradeOfferService.setCurrency(tradeId, 1, 10000); // 1 gold
  tradeOfferService.setCurrency(tradeId, 2, 5000);  // 50 silver

  const validation = tradeValidationService.validateTrade(tradeId);
  if (!validation.valid) throw new Error(`Expected valid currency trade: ${JSON.stringify(validation.errors)}`);
});

test('Valid mixed trade (items + currency on both sides) passes validation', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();
  setupPassingProviders();

  tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 3, name: 'Iron Ore' });
  tradeOfferService.setCurrency(tradeId, 1, 100);
  tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 1, name: 'Health Potion' });

  const validation = tradeValidationService.validateTrade(tradeId);
  if (!validation.valid) throw new Error(`Expected mixed trade to pass: ${JSON.stringify(validation.errors)}`);
});

test('Participant can validate their own trade', () => {
  const tradeId = createActiveTrade();
  tradeOfferService.reset();
  tradeValidationService.reset();
  setupPassingProviders();

  tradeOfferService.setCurrency(tradeId, 1, 100);

  // Character 1 (initiator) validates
  const validation = tradeValidationService.validateTrade(tradeId, 1);
  if (!validation.valid) throw new Error(`Expected participant validation to succeed: ${JSON.stringify(validation.errors)}`);
});

// ===================================================
// Summary
// ===================================================
console.log(`\n=== Trade Limits and Validation Test Results ===`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
