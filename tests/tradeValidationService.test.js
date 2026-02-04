/**
 * Tests for Trade Validation Service
 * Validates that both parties have items/space/currency for trade completion
 */

const assert = require('assert');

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

/**
 * Helper: create an active trade for testing
 */
function createActiveTrade(tradeInitiationService) {
  tradeInitiationService.reset();
  const tradeOptions = {
    isOnline: () => true,
    getPosition: () => ({ locationId: 1 }),
    isInCombat: () => false,
    initiatorData: { name: 'Alice' },
    targetData: { name: 'Bob' }
  };
  const result = tradeInitiationService.initiateTrade(1, 2, tradeOptions);
  const tradeId = result.tradeId;
  tradeInitiationService.acceptTrade(tradeId, 2);
  return tradeId;
}

/**
 * Helper: set up standard providers that pass everything
 */
function setupPassingProviders(service) {
  service.setProviders({
    hasItem: (characterId, itemId, quantity) => ({ hasItem: true, quantity: quantity || 99 }),
    getCurrencyBalance: (characterId) => 100000, // 10 gold
    getAvailableSlotCount: (characterId) => 20,
    getInventoryWeight: (characterId) => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
    getItemWeight: (itemId) => 1.0
  });
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports VALIDATION_RESULTS constant', async () => {
    const service = require('../server/services/tradeValidationService');
    assert.strictEqual(typeof service.VALIDATION_RESULTS, 'object');
    assert.strictEqual(service.VALIDATION_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.VALIDATION_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.VALIDATION_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.VALIDATION_RESULTS.INVALID_STATE, 'invalid_state');
    assert.strictEqual(service.VALIDATION_RESULTS.INITIATOR_MISSING_ITEMS, 'initiator_missing_items');
    assert.strictEqual(service.VALIDATION_RESULTS.TARGET_MISSING_ITEMS, 'target_missing_items');
    assert.strictEqual(service.VALIDATION_RESULTS.INITIATOR_INSUFFICIENT_CURRENCY, 'initiator_insufficient_currency');
    assert.strictEqual(service.VALIDATION_RESULTS.TARGET_INSUFFICIENT_CURRENCY, 'target_insufficient_currency');
    assert.strictEqual(service.VALIDATION_RESULTS.INITIATOR_INVENTORY_FULL, 'initiator_inventory_full');
    assert.strictEqual(service.VALIDATION_RESULTS.TARGET_INVENTORY_FULL, 'target_inventory_full');
    assert.strictEqual(service.VALIDATION_RESULTS.INITIATOR_OVERWEIGHT, 'initiator_overweight');
    assert.strictEqual(service.VALIDATION_RESULTS.TARGET_OVERWEIGHT, 'target_overweight');
    assert.strictEqual(service.VALIDATION_RESULTS.EMPTY_TRADE, 'empty_trade');
  }),

  test('exports VALIDATION_EVENTS constant', async () => {
    const service = require('../server/services/tradeValidationService');
    assert.strictEqual(typeof service.VALIDATION_EVENTS, 'object');
    assert.strictEqual(service.VALIDATION_EVENTS.VALIDATION_PASSED, 'validation_passed');
    assert.strictEqual(service.VALIDATION_EVENTS.VALIDATION_FAILED, 'validation_failed');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure updates service config', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.configure({ requireNonEmptyTrade: false, checkWeight: false });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.requireNonEmptyTrade, false);
    assert.strictEqual(cfg.checkWeight, false);
    assert.strictEqual(cfg.checkSlots, true); // unchanged
    service.reset();
  }),

  test('getConfig returns copy of config', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    const cfg1 = service.getConfig();
    cfg1.checkWeight = false;
    const cfg2 = service.getConfig();
    assert.strictEqual(cfg2.checkWeight, true); // Not affected
    service.reset();
  }),

  // ============================================
  // Provider Tests
  // ============================================

  test('setProviders sets custom providers', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    const myProvider = () => true;
    service.setProviders({ hasItem: myProvider });
    const providers = service.getProviders();
    assert.strictEqual(providers.hasItem, myProvider);
    service.reset();
  }),

  test('getProviders returns copy of providers', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    const myProvider = () => true;
    service.setProviders({ hasItem: myProvider });
    const p1 = service.getProviders();
    p1.hasItem = null;
    const p2 = service.getProviders();
    assert.strictEqual(p2.hasItem, myProvider); // Not affected
    service.reset();
  }),

  // ============================================
  // validateTrade - Basic Validation Tests
  // ============================================

  test('validateTrade returns TRADE_NOT_FOUND for invalid tradeId', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.validateTrade('nonexistent_trade');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
    service.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade returns NOT_PARTICIPANT when requesting char is not in trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.validateTrade(tradeId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    service.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade returns INVALID_STATE for pending trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInitiationService.initiateTrade(1, 2, tradeOptions);
    // Don't accept - trade stays PENDING

    const result = service.validateTrade(initResult.tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.errorCode, 'invalid_state');
    service.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade returns EMPTY_TRADE when no offers and requireNonEmptyTrade is true', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.errorCode, 'empty_trade');
    service.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade passes empty trade when requireNonEmptyTrade is false', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    service.configure({ requireNonEmptyTrade: false });
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Item Ownership Tests
  // ============================================

  test('validateTrade passes when initiator has all offered items', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    // Add items to initiator's offer
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 2, name: 'Iron Sword' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.initiator.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when initiator is missing offered items', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    // Override hasItem to fail for character 1
    service.setProviders({
      ...service.getProviders(),
      hasItem: (characterId, itemId, quantity) => {
        if (characterId === 1 && itemId === 10) {
          return { hasItem: false, quantity: 0 };
        }
        return { hasItem: true, quantity: 99 };
      }
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Lost Sword' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors.length, 1);
    assert.strictEqual(result.initiator.errors[0].type, 'initiator_missing_items');
    assert.strictEqual(result.initiator.errors[0].details.missingItems[0].itemId, 10);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when target is missing offered items', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      hasItem: (characterId, itemId, quantity) => {
        if (characterId === 2 && itemId === 20) {
          return { hasItem: false, quantity: 0 };
        }
        return { hasItem: true, quantity: 99 };
      }
    });

    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 1, name: 'Stolen Shield' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.target.errors[0].type, 'target_missing_items');
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when item quantity is insufficient', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      hasItem: (characterId, itemId, quantity) => {
        if (characterId === 1 && itemId === 10) {
          return { hasItem: true, quantity: 1 }; // has 1 but offering 5
        }
        return { hasItem: true, quantity: 99 };
      }
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 5, name: 'Health Potion' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors[0].details.missingItems[0].requiredQuantity, 5);
    assert.strictEqual(result.initiator.errors[0].details.missingItems[0].availableQuantity, 1);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Currency Tests
  // ============================================

  test('validateTrade passes when initiator has enough currency', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    tradeOfferService.setCurrency(tradeId, 1, 5000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when initiator has insufficient currency', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getCurrencyBalance: (characterId) => {
        if (characterId === 1) return 100; // Only 100 copper
        return 100000;
      }
    });

    tradeOfferService.setCurrency(tradeId, 1, 5000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors[0].type, 'initiator_insufficient_currency');
    assert.strictEqual(result.initiator.errors[0].details.shortfall, 4900);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when target has insufficient currency', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getCurrencyBalance: (characterId) => {
        if (characterId === 2) return 50; // Only 50 copper
        return 100000;
      }
    });

    tradeOfferService.setCurrency(tradeId, 2, 1000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.target.errors[0].type, 'target_insufficient_currency');
    assert.strictEqual(result.target.errors[0].details.shortfall, 950);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Inventory Space Tests
  // ============================================

  test('validateTrade passes when receiver has enough inventory slots', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    // Initiator offers 3 items, target needs slots to receive them
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    tradeOfferService.addItem(tradeId, 1, { itemId: 11, quantity: 1, name: 'Shield' });
    tradeOfferService.addItem(tradeId, 1, { itemId: 12, quantity: 1, name: 'Potion' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when target has no inventory space for incoming items', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getAvailableSlotCount: (characterId) => {
        if (characterId === 2) return 1; // Only 1 slot
        return 20;
      }
    });

    // Initiator offers 3 items -> target needs 3 slots but has 1
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    tradeOfferService.addItem(tradeId, 1, { itemId: 11, quantity: 1, name: 'Shield' });
    tradeOfferService.addItem(tradeId, 1, { itemId: 12, quantity: 1, name: 'Potion' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.target.errors[0].type, 'target_inventory_full');
    assert.strictEqual(result.target.errors[0].details.availableSlots, 1);
    assert.strictEqual(result.target.errors[0].details.requiredSlots, 3);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when initiator has no inventory space for incoming items', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getAvailableSlotCount: (characterId) => {
        if (characterId === 1) return 0; // No slots
        return 20;
      }
    });

    // Target offers 2 items -> initiator needs 2 slots but has 0
    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 1, name: 'Ring' });
    tradeOfferService.addItem(tradeId, 2, { itemId: 21, quantity: 1, name: 'Amulet' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors[0].type, 'initiator_inventory_full');
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Weight Tests
  // ============================================

  test('validateTrade passes when receiver can carry incoming item weight', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Light Sword' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when target cannot carry incoming item weight', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getInventoryWeight: (characterId) => {
        if (characterId === 2) return { totalWeight: 98, maxWeight: 100, remainingCapacity: 2 };
        return { totalWeight: 10, maxWeight: 100, remainingCapacity: 90 };
      },
      getItemWeight: (itemId) => 5.0 // Each item weighs 5
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Heavy Sword' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.target.errors[0].type, 'target_overweight');
    assert.strictEqual(result.target.errors[0].details.remainingCapacity, 2);
    assert.strictEqual(result.target.errors[0].details.requiredCapacity, 5);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade fails when initiator cannot carry incoming item weight', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getInventoryWeight: (characterId) => {
        if (characterId === 1) return { totalWeight: 99, maxWeight: 100, remainingCapacity: 1 };
        return { totalWeight: 10, maxWeight: 100, remainingCapacity: 90 };
      },
      getItemWeight: (itemId) => 10.0
    });

    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 2, name: 'Heavy Ore' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors[0].type, 'initiator_overweight');
    assert.strictEqual(result.initiator.errors[0].details.requiredCapacity, 20); // 10 * 2
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Multiple Error Tests
  // ============================================

  test('validateTrade reports multiple errors for same participant', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      hasItem: (characterId, itemId, quantity) => {
        if (characterId === 1) return { hasItem: false, quantity: 0 };
        return { hasItem: true, quantity: 99 };
      },
      getCurrencyBalance: (characterId) => {
        if (characterId === 1) return 10;
        return 100000;
      }
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Missing Item' });
    tradeOfferService.setCurrency(tradeId, 1, 5000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.initiator.errors.length, 2);
    // Should have both missing item and insufficient currency errors
    const errorTypes = result.initiator.errors.map(e => e.type);
    assert.ok(errorTypes.includes('initiator_missing_items'));
    assert.ok(errorTypes.includes('initiator_insufficient_currency'));
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade reports errors for both participants', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getCurrencyBalance: (characterId) => 10, // Both have only 10 copper
    });

    tradeOfferService.setCurrency(tradeId, 1, 5000);
    tradeOfferService.setCurrency(tradeId, 2, 3000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.initiator.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.errors.length, 2);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Successful Full Trade Tests
  // ============================================

  test('validateTrade passes for complete valid trade with items and currency', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    // Both sides offer items and currency
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 2, name: 'Iron Sword' });
    tradeOfferService.setCurrency(tradeId, 1, 500);
    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 1, name: 'Healing Potion' });
    tradeOfferService.setCurrency(tradeId, 2, 1000);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.initiator.valid, true);
    assert.strictEqual(result.target.valid, true);
    assert.strictEqual(result.errors.length, 0);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade passes for currency-only trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    tradeOfferService.setCurrency(tradeId, 1, 500);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade passes for item-only trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 1, name: 'Shield' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Config Toggling Tests
  // ============================================

  test('validateTrade skips item check when checkItems is false', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    service.configure({ checkItems: false });
    const tradeId = createActiveTrade(tradeInitiationService);
    service.setProviders({
      hasItem: () => ({ hasItem: false, quantity: 0 }),
      getCurrencyBalance: () => 100000,
      getAvailableSlotCount: () => 20,
      getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
      getItemWeight: () => 1.0
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Nonexistent' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true); // Passes because check is disabled
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade skips currency check when checkCurrency is false', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    service.configure({ checkCurrency: false });
    const tradeId = createActiveTrade(tradeInitiationService);
    service.setProviders({
      hasItem: () => ({ hasItem: true, quantity: 99 }),
      getCurrencyBalance: () => 0, // No money
      getAvailableSlotCount: () => 20,
      getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
      getItemWeight: () => 1.0
    });

    tradeOfferService.setCurrency(tradeId, 1, 99999);

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true); // Passes because check is disabled
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade skips slot check when checkSlots is false', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    service.configure({ checkSlots: false });
    const tradeId = createActiveTrade(tradeInitiationService);
    service.setProviders({
      hasItem: () => ({ hasItem: true, quantity: 99 }),
      getCurrencyBalance: () => 100000,
      getAvailableSlotCount: () => 0, // No slots
      getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
      getItemWeight: () => 1.0
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Item' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true); // Passes because check is disabled
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade skips weight check when checkWeight is false', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    service.configure({ checkWeight: false });
    const tradeId = createActiveTrade(tradeInitiationService);
    service.setProviders({
      hasItem: () => ({ hasItem: true, quantity: 99 }),
      getCurrencyBalance: () => 100000,
      getAvailableSlotCount: () => 20,
      getInventoryWeight: () => ({ totalWeight: 100, maxWeight: 100, remainingCapacity: 0 }),
      getItemWeight: () => 50.0
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Heavy' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true); // Passes because check is disabled
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateTrade - Provider Not Set Tests
  // ============================================

  test('validateTrade passes item check when hasItem provider is not set', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    // Don't set providers - all null
    // But need at least some offer to avoid empty trade error
    service.configure({ requireNonEmptyTrade: false });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // validateItemOwnership - Unit Tests
  // ============================================

  test('validateItemOwnership returns valid for empty items', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateItemOwnership(1, []);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.missingItems.length, 0);
    service.reset();
  }),

  test('validateItemOwnership returns valid when player has all items', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateItemOwnership(1, [
      { itemId: 10, quantity: 1 },
      { itemId: 11, quantity: 3 }
    ]);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.missingItems.length, 0);
    service.reset();
  }),

  test('validateItemOwnership returns invalid with missing item details', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.setProviders({
      hasItem: (characterId, itemId) => {
        if (itemId === 10) return { hasItem: false, quantity: 0 };
        return { hasItem: true, quantity: 99 };
      }
    });

    const result = service.validateItemOwnership(1, [
      { itemId: 10, quantity: 1, name: 'Lost Sword' },
      { itemId: 11, quantity: 1, name: 'Found Shield' }
    ]);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.missingItems.length, 1);
    assert.strictEqual(result.missingItems[0].itemId, 10);
    assert.strictEqual(result.missingItems[0].name, 'Lost Sword');
    service.reset();
  }),

  // ============================================
  // validateCurrencyBalance - Unit Tests
  // ============================================

  test('validateCurrencyBalance returns valid for zero currency', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateCurrencyBalance(1, 0);
    assert.strictEqual(result.valid, true);
    service.reset();
  }),

  test('validateCurrencyBalance returns valid when player has enough', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateCurrencyBalance(1, 5000);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.balance, 100000);
    assert.strictEqual(result.shortfall, 0);
    service.reset();
  }),

  test('validateCurrencyBalance returns invalid with shortfall info', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.setProviders({
      getCurrencyBalance: () => 100
    });

    const result = service.validateCurrencyBalance(1, 500);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.balance, 100);
    assert.strictEqual(result.shortfall, 400);
    service.reset();
  }),

  // ============================================
  // validateInventorySpace - Unit Tests
  // ============================================

  test('validateInventorySpace returns valid for empty items', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateInventorySpace(1, []);
    assert.strictEqual(result.valid, true);
    service.reset();
  }),

  test('validateInventorySpace returns valid with enough slots', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateInventorySpace(1, [{ itemId: 10 }, { itemId: 11 }]);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.availableSlots, 20);
    assert.strictEqual(result.requiredSlots, 2);
    service.reset();
  }),

  test('validateInventorySpace returns invalid with insufficient slots', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.setProviders({
      getAvailableSlotCount: () => 1
    });

    const result = service.validateInventorySpace(1, [{ itemId: 10 }, { itemId: 11 }, { itemId: 12 }]);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.availableSlots, 1);
    assert.strictEqual(result.requiredSlots, 3);
    service.reset();
  }),

  // ============================================
  // validateCarryWeight - Unit Tests
  // ============================================

  test('validateCarryWeight returns valid for empty items', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateCarryWeight(1, []);
    assert.strictEqual(result.valid, true);
    service.reset();
  }),

  test('validateCarryWeight returns valid when capacity is sufficient', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    setupPassingProviders(service);

    const result = service.validateCarryWeight(1, [{ itemId: 10, quantity: 5 }]);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.remainingCapacity, 90);
    assert.strictEqual(result.requiredCapacity, 5); // 5 * 1.0
    service.reset();
  }),

  test('validateCarryWeight returns invalid when too heavy', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.setProviders({
      getInventoryWeight: () => ({ totalWeight: 95, maxWeight: 100, remainingCapacity: 5 }),
      getItemWeight: () => 3.0
    });

    const result = service.validateCarryWeight(1, [{ itemId: 10, quantity: 2 }]);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.remainingCapacity, 5);
    assert.strictEqual(result.requiredCapacity, 6); // 2 * 3.0
    service.reset();
  }),

  test('validateCarryWeight handles items with no weight (null/undefined)', async () => {
    const service = require('../server/services/tradeValidationService');
    service.reset();
    service.setProviders({
      getInventoryWeight: () => ({ totalWeight: 50, maxWeight: 100, remainingCapacity: 50 }),
      getItemWeight: () => null // Unknown weight treated as 0
    });

    const result = service.validateCarryWeight(1, [{ itemId: 999, quantity: 10 }]);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.requiredCapacity, 0);
    service.reset();
  }),

  // ============================================
  // Event System Tests
  // ============================================

  test('emits VALIDATION_PASSED event on successful validation', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    let eventFired = false;
    service.on('validation_passed', (data) => {
      eventFired = true;
      assert.strictEqual(data.tradeId, tradeId);
      assert.ok(data.result);
      assert.ok(data.trade);
    });

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    service.validateTrade(tradeId);
    assert.strictEqual(eventFired, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('emits VALIDATION_FAILED event on failed validation', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getCurrencyBalance: () => 0
    });

    let eventFired = false;
    service.on('validation_failed', (data) => {
      eventFired = true;
      assert.strictEqual(data.tradeId, tradeId);
    });

    tradeOfferService.setCurrency(tradeId, 1, 5000);
    service.validateTrade(tradeId);
    assert.strictEqual(eventFired, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('off removes event listener', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();

    let callCount = 0;
    const listener = () => { callCount++; };
    service.on('validation_passed', listener);

    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    service.validateTrade(tradeId);
    assert.strictEqual(callCount, 1);

    service.off('validation_passed', listener);
    tradeOfferService.reset();
    tradeInitiationService.reset();
    const tradeId2 = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    tradeOfferService.addItem(tradeId2, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    service.validateTrade(tradeId2);
    assert.strictEqual(callCount, 1); // Not incremented

    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Trade Log Tests
  // ============================================

  test('validateTrade adds log entry on pass', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Sword' });
    service.validateTrade(tradeId);

    const trade = tradeInitiationService.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'validation_passed');
    assert.ok(lastLog.message.includes('passed'));
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade adds log entry on fail', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.setProviders({
      ...service.getProviders(),
      getCurrencyBalance: () => 0
    });

    tradeOfferService.setCurrency(tradeId, 1, 5000);
    service.validateTrade(tradeId);

    const trade = tradeInitiationService.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'validation_failed');
    assert.ok(lastLog.message.includes('failed'));
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // formatValidationResult Tests
  // ============================================

  test('formatValidationResult returns success message for valid trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const result = {
      success: true,
      valid: true,
      tradeId: 'test',
      initiator: { characterName: 'Alice', valid: true, errors: [] },
      target: { characterName: 'Bob', valid: true, errors: [] },
      errors: []
    };
    const formatted = service.formatValidationResult(result);
    assert.ok(formatted.includes('PASSED'));
    assert.ok(formatted.includes('Alice'));
    assert.ok(formatted.includes('Bob'));
    assert.ok(formatted.includes('ready to complete'));
    service.reset();
  }),

  test('formatValidationResult returns error details for failed trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const result = {
      success: true,
      valid: false,
      tradeId: 'test',
      initiator: {
        characterName: 'Alice',
        valid: false,
        errors: [{ type: 'initiator_missing_items', message: 'Alice does not have all offered items' }]
      },
      target: { characterName: 'Bob', valid: true, errors: [] },
      errors: [{ type: 'initiator_missing_items', message: 'Alice does not have all offered items' }]
    };
    const formatted = service.formatValidationResult(result);
    assert.ok(formatted.includes('FAILED'));
    assert.ok(formatted.includes('Alice does not have all offered items'));
    service.reset();
  }),

  test('formatValidationResult handles null result', async () => {
    const service = require('../server/services/tradeValidationService');
    const formatted = service.formatValidationResult(null);
    assert.strictEqual(formatted, 'No validation result.');
    service.reset();
  }),

  test('formatValidationResult handles unsuccessful result', async () => {
    const service = require('../server/services/tradeValidationService');
    const result = { success: false, error: 'Trade not found' };
    const formatted = service.formatValidationResult(result);
    assert.strictEqual(formatted, 'Trade not found');
    service.reset();
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears all state', async () => {
    const service = require('../server/services/tradeValidationService');
    service.configure({ checkWeight: false });
    service.setProviders({ hasItem: () => true });
    let eventFired = false;
    service.on('validation_passed', () => { eventFired = true; });

    service.reset();

    const cfg = service.getConfig();
    assert.strictEqual(cfg.checkWeight, true);
    const providers = service.getProviders();
    assert.strictEqual(providers.hasItem, null);
    // Event listener should be cleared (no easy way to test directly, but will be cleared)
  }),

  // ============================================
  // Participant Verification Tests
  // ============================================

  test('validateTrade works with requestingCharacterId as initiator', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.configure({ requireNonEmptyTrade: false });

    const result = service.validateTrade(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade works with requestingCharacterId as target', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);
    service.configure({ requireNonEmptyTrade: false });

    const result = service.validateTrade(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Edge Case Tests
  // ============================================

  test('validateTrade handles one-sided item trade (gift)', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    // Only initiator offers items (gift to target)
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Gift Sword' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade handles many items in trade', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    setupPassingProviders(service);

    // Add 10 items from each side
    for (let i = 1; i <= 10; i++) {
      tradeOfferService.addItem(tradeId, 1, { itemId: i, quantity: i, name: `Item ${i}` });
      tradeOfferService.addItem(tradeId, 2, { itemId: i + 100, quantity: 1, name: `Other ${i}` });
    }

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, true);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('validateTrade weight calculation accounts for item quantity', async () => {
    const service = require('../server/services/tradeValidationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);
    service.setProviders({
      hasItem: () => ({ hasItem: true, quantity: 99 }),
      getCurrencyBalance: () => 100000,
      getAvailableSlotCount: () => 20,
      getInventoryWeight: (characterId) => {
        if (characterId === 2) return { totalWeight: 90, maxWeight: 100, remainingCapacity: 10 };
        return { totalWeight: 10, maxWeight: 100, remainingCapacity: 90 };
      },
      getItemWeight: () => 2.0
    });

    // Initiator offers item with quantity 6, weight = 2 * 6 = 12 > target's remaining 10
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 6, name: 'Heavy Ore' });

    const result = service.validateTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.target.valid, false);
    assert.strictEqual(result.target.errors[0].type, 'target_overweight');
    assert.strictEqual(result.target.errors[0].details.requiredCapacity, 12);
    assert.strictEqual(result.target.errors[0].details.remainingCapacity, 10);
    service.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),
];

// Run all tests
async function runTests() {
  console.log('=== Trade Validation Service Tests ===\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
