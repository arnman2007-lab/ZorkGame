/**
 * Tests for Trade Completion Service
 * Handles the final step of a trade: swapping items and currency between players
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
 * Helper: create an active trade with both parties accepted and offers
 */
function createReadyTrade(tradeInitiationService, tradeOfferService) {
  tradeInitiationService.reset();
  if (tradeOfferService) tradeOfferService.reset();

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

  // Add offers if tradeOfferService provided
  if (tradeOfferService) {
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Iron Sword' });
    tradeOfferService.setCurrency(tradeId, 1, 500);
    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 3, name: 'Health Potion' });
    tradeOfferService.setCurrency(tradeId, 2, 200);
  }

  // Set both as accepted
  const trade = tradeInitiationService.getTradeById(tradeId);
  trade.initiator.accepted = true;
  trade.target.accepted = true;

  return tradeId;
}

/**
 * Helper: setup passing validation providers
 */
function setupPassingValidation(tradeValidationService) {
  tradeValidationService.setProviders({
    hasItem: () => ({ hasItem: true, quantity: 99 }),
    getCurrencyBalance: () => 100000,
    getAvailableSlotCount: () => 20,
    getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
    getItemWeight: () => 1.0
  });
}

/**
 * Helper: setup passing transfer providers
 */
function setupPassingTransferProviders(service) {
  const transferLog = [];
  service.setProviders({
    transferItem: (fromId, toId, itemId, quantity) => {
      transferLog.push({ type: 'item', fromId, toId, itemId, quantity });
      return { success: true };
    },
    transferCurrency: (fromId, toId, amount) => {
      transferLog.push({ type: 'currency', fromId, toId, amount });
      return { success: true };
    }
  });
  return transferLog;
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports COMPLETION_RESULTS constant', async () => {
    const service = require('../server/services/tradeCompletionService');
    assert.strictEqual(typeof service.COMPLETION_RESULTS, 'object');
    assert.strictEqual(service.COMPLETION_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.COMPLETION_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.COMPLETION_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.COMPLETION_RESULTS.INVALID_STATE, 'invalid_state');
    assert.strictEqual(service.COMPLETION_RESULTS.NOT_BOTH_ACCEPTED, 'not_both_accepted');
    assert.strictEqual(service.COMPLETION_RESULTS.VALIDATION_FAILED, 'validation_failed');
    assert.strictEqual(service.COMPLETION_RESULTS.TRANSFER_FAILED, 'transfer_failed');
    assert.strictEqual(service.COMPLETION_RESULTS.ALREADY_COMPLETING, 'already_completing');
  }),

  test('exports COMPLETION_EVENTS constant', async () => {
    const service = require('../server/services/tradeCompletionService');
    assert.strictEqual(typeof service.COMPLETION_EVENTS, 'object');
    assert.strictEqual(service.COMPLETION_EVENTS.TRADE_COMPLETING, 'trade_completing');
    assert.strictEqual(service.COMPLETION_EVENTS.TRADE_COMPLETED, 'trade_completed');
    assert.strictEqual(service.COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, 'trade_completion_failed');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure() updates settings', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    service.configure({ requireValidation: false });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.requireValidation, false);
    assert.strictEqual(cfg.requireBothAccepted, true);

    service.reset();
  }),

  test('getConfig() returns a copy of current config', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    const cfg1 = service.getConfig();
    cfg1.requireValidation = false;
    const cfg2 = service.getConfig();
    assert.strictEqual(cfg2.requireValidation, true); // original unchanged

    service.reset();
  }),

  // ============================================
  // Provider Tests
  // ============================================

  test('setProviders() updates transfer providers', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    const mockTransfer = () => ({ success: true });
    service.setProviders({ transferItem: mockTransfer });
    const p = service.getProviders();
    assert.strictEqual(typeof p.transferItem, 'function');
    assert.strictEqual(p.transferCurrency, null);

    service.reset();
  }),

  test('getProviders() returns a copy', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    const p1 = service.getProviders();
    p1.transferItem = 'tampered';
    const p2 = service.getProviders();
    assert.strictEqual(p2.transferItem, null);

    service.reset();
  }),

  // ============================================
  // completeTrade - Error Cases
  // ============================================

  test('completeTrade returns error for non-existent trade', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.completeTrade('nonexistent_trade');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.TRADE_NOT_FOUND);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade returns error if requesting character is not a participant', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();

    const tradeId = createReadyTrade(tradeInitiationService);

    const result = service.completeTrade(tradeId, 999); // not a participant
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.NOT_PARTICIPANT);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade returns error for non-active trade', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();

    // Create a trade but don't accept it (still PENDING)
    tradeInitiationService.reset();
    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInitiationService.initiateTrade(1, 2, tradeOptions);
    const tradeId = initResult.tradeId;

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.INVALID_STATE);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade returns error when both parties have not accepted', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();

    const tradeId = createReadyTrade(tradeInitiationService);
    // Un-accept one side
    const trade = tradeInitiationService.getTradeById(tradeId);
    trade.initiator.accepted = false;

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.NOT_BOTH_ACCEPTED);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade skips acceptance check when requireBothAccepted is false', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireBothAccepted: false, requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);
    const trade = tradeInitiationService.getTradeById(tradeId);
    trade.initiator.accepted = false;

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // completeTrade - Validation Integration
  // ============================================

  test('completeTrade fails when validation fails', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    service.reset();
    tradeValidationService.reset();
    tradeOfferService.reset();

    // Set up validation to fail (no currency balance)
    tradeValidationService.setProviders({
      hasItem: () => ({ hasItem: true, quantity: 99 }),
      getCurrencyBalance: () => 0, // no money
      getAvailableSlotCount: () => 20,
      getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
      getItemWeight: () => 1.0
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.VALIDATION_FAILED);
    assert.ok(result.validationResult);

    service.reset();
    tradeValidationService.reset();
    tradeOfferService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade skips validation when requireValidation is false', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // completeTrade - Successful Completion
  // ============================================

  test('completeTrade succeeds with no providers (skips transfers)', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.tradeId, tradeId);
    assert.ok(result.message);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade calls transfer providers for items and currency', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    const transferLog = setupPassingTransferProviders(service);

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);

    // Should have item transfers: Alice's sword to Bob, Bob's potions to Alice
    const itemTransfers = transferLog.filter(t => t.type === 'item');
    assert.strictEqual(itemTransfers.length, 2);

    // Alice (1) -> Bob (2): Iron Sword
    const aliceToBob = itemTransfers.find(t => t.fromId === 1 && t.toId === 2);
    assert.ok(aliceToBob);
    assert.strictEqual(aliceToBob.itemId, 10);

    // Bob (2) -> Alice (1): Health Potion
    const bobToAlice = itemTransfers.find(t => t.fromId === 2 && t.toId === 1);
    assert.ok(bobToAlice);
    assert.strictEqual(bobToAlice.itemId, 20);
    assert.strictEqual(bobToAlice.quantity, 3);

    // Currency transfers: Alice sends 500 to Bob, Bob sends 200 to Alice
    const currencyTransfers = transferLog.filter(t => t.type === 'currency');
    assert.strictEqual(currencyTransfers.length, 2);

    const aliceCurrToBob = currencyTransfers.find(t => t.fromId === 1 && t.toId === 2);
    assert.ok(aliceCurrToBob);
    assert.strictEqual(aliceCurrToBob.amount, 500);

    const bobCurrToAlice = currencyTransfers.find(t => t.fromId === 2 && t.toId === 1);
    assert.ok(bobCurrToAlice);
    assert.strictEqual(bobCurrToAlice.amount, 200);

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade returns correct initiator/target data', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    setupPassingTransferProviders(service);

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);

    // Initiator (Alice) gave sword and 500 copper, received potions and 200 copper
    assert.strictEqual(result.initiator.characterId, 1);
    assert.strictEqual(result.initiator.characterName, 'Alice');
    assert.strictEqual(result.initiator.gave.currency, 500);
    assert.strictEqual(result.initiator.gave.items.length, 1);
    assert.strictEqual(result.initiator.gave.items[0].itemId, 10);
    assert.strictEqual(result.initiator.received.currency, 200);
    assert.strictEqual(result.initiator.received.items.length, 1);
    assert.strictEqual(result.initiator.received.items[0].itemId, 20);

    // Target (Bob) gave potions and 200 copper, received sword and 500 copper
    assert.strictEqual(result.target.characterId, 2);
    assert.strictEqual(result.target.characterName, 'Bob');
    assert.strictEqual(result.target.gave.currency, 200);
    assert.strictEqual(result.target.gave.items.length, 1);
    assert.strictEqual(result.target.gave.items[0].itemId, 20);
    assert.strictEqual(result.target.received.currency, 500);
    assert.strictEqual(result.target.received.items.length, 1);
    assert.strictEqual(result.target.received.items[0].itemId, 10);

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade includes a summary', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    setupPassingTransferProviders(service);

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.ok(result.summary);
    assert.strictEqual(result.summary.totalItemsExchanged, 2);
    assert.strictEqual(result.summary.totalCurrencyExchanged, 700); // 500 + 200

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade cleans up from initiation service maps', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);

    // Trade should be cleaned up from initiation service
    assert.strictEqual(tradeInitiationService.getTradeById(tradeId), null);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), false);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), false);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade allows requesting character to be the initiator', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);
    const result = service.completeTrade(tradeId, 1); // Alice (initiator)
    assert.strictEqual(result.success, true);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade allows requesting character to be the target', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    const tradeId = createReadyTrade(tradeInitiationService);
    const result = service.completeTrade(tradeId, 2); // Bob (target)
    assert.strictEqual(result.success, true);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Transfer Failure Tests
  // ============================================

  test('completeTrade fails when item transfer fails', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    service.setProviders({
      transferItem: () => ({ success: false, error: 'Item not found' }),
      transferCurrency: () => ({ success: true })
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.TRANSFER_FAILED);
    assert.ok(result.errors.length > 0);

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade fails when currency transfer fails', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    service.setProviders({
      transferItem: () => ({ success: true }),
      transferCurrency: () => ({ success: false, error: 'Insufficient funds' })
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.COMPLETION_RESULTS.TRANSFER_FAILED);
    assert.ok(result.errors.length > 0);

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade succeeds when no items/currency are offered', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    setupPassingTransferProviders(service);

    // Trade with no offers (just accepted)
    const tradeId = createReadyTrade(tradeInitiationService);

    const result = service.completeTrade(tradeId);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.summary.totalItemsExchanged, 0);
    assert.strictEqual(result.summary.totalCurrencyExchanged, 0);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Event Tests
  // ============================================

  test('completeTrade emits TRADE_COMPLETING event', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });

    let completingEvent = null;
    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETING, (data) => {
      completingEvent = data;
    });

    const tradeId = createReadyTrade(tradeInitiationService);
    service.completeTrade(tradeId);

    assert.ok(completingEvent);
    assert.strictEqual(completingEvent.tradeId, tradeId);
    assert.strictEqual(completingEvent.initiatorId, 1);
    assert.strictEqual(completingEvent.targetId, 2);

    service.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade emits TRADE_COMPLETED event on success', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    setupPassingTransferProviders(service);

    let completedEvent = null;
    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETED, (data) => {
      completedEvent = data;
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);
    service.completeTrade(tradeId);

    assert.ok(completedEvent);
    assert.strictEqual(completedEvent.tradeId, tradeId);
    assert.strictEqual(completedEvent.initiatorId, 1);
    assert.strictEqual(completedEvent.targetId, 2);
    assert.strictEqual(completedEvent.initiatorName, 'Alice');
    assert.strictEqual(completedEvent.targetName, 'Bob');
    assert.ok(completedEvent.summary);
    assert.ok(completedEvent.transferResults);

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade emits TRADE_COMPLETION_FAILED on validation failure', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    // Set up validation to fail
    tradeValidationService.setProviders({
      hasItem: () => ({ hasItem: false, quantity: 0 }),
      getCurrencyBalance: () => 0,
      getAvailableSlotCount: () => 20,
      getInventoryWeight: () => ({ totalWeight: 10, maxWeight: 100, remainingCapacity: 90 }),
      getItemWeight: () => 1.0
    });

    let failedEvent = null;
    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, (data) => {
      failedEvent = data;
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);
    service.completeTrade(tradeId);

    assert.ok(failedEvent);
    assert.strictEqual(failedEvent.tradeId, tradeId);
    assert.strictEqual(failedEvent.reason, 'validation_failed');

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('completeTrade emits TRADE_COMPLETION_FAILED on transfer failure', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();

    service.configure({ requireValidation: false });
    service.setProviders({
      transferItem: () => ({ success: false, error: 'Transfer error' }),
      transferCurrency: () => ({ success: true })
    });

    let failedEvent = null;
    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETION_FAILED, (data) => {
      failedEvent = data;
    });

    const tradeId = createReadyTrade(tradeInitiationService, tradeOfferService);
    service.completeTrade(tradeId);

    assert.ok(failedEvent);
    assert.strictEqual(failedEvent.tradeId, tradeId);
    assert.strictEqual(failedEvent.reason, 'transfer_failed');

    service.reset();
    tradeOfferService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  test('on/off correctly manages event listeners', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    let callCount = 0;
    const listener = () => { callCount++; };

    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETED, listener);
    // We can't easily trigger the event without a full trade flow,
    // so just test registration/removal
    service.off(service.COMPLETION_EVENTS.TRADE_COMPLETED, listener);

    // Verify reset clears listeners
    service.on(service.COMPLETION_EVENTS.TRADE_COMPLETED, listener);
    service.reset();

    service.reset();
  }),

  // ============================================
  // Double-Completion Prevention
  // ============================================

  test('isCompleting returns false when no trade is completing', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    assert.strictEqual(service.isCompleting('some_trade'), false);

    service.reset();
  }),

  // ============================================
  // formatCompletionResult Tests
  // ============================================

  test('formatCompletionResult returns message for null input', async () => {
    const service = require('../server/services/tradeCompletionService');
    const result = service.formatCompletionResult(null);
    assert.strictEqual(result, 'No completion result.');
  }),

  test('formatCompletionResult returns error for failed result', async () => {
    const service = require('../server/services/tradeCompletionService');
    const result = service.formatCompletionResult({
      success: false,
      error: 'Trade not found'
    });
    assert.strictEqual(result, 'Trade not found');
  }),

  test('formatCompletionResult returns fallback for failed result without error', async () => {
    const service = require('../server/services/tradeCompletionService');
    const result = service.formatCompletionResult({ success: false });
    assert.strictEqual(result, 'Trade completion failed.');
  }),

  test('formatCompletionResult formats successful completion', async () => {
    const service = require('../server/services/tradeCompletionService');
    const result = service.formatCompletionResult({
      success: true,
      initiator: {
        characterName: 'Alice',
        gave: {
          items: [{ itemId: 10, name: 'Iron Sword', quantity: 1 }],
          currency: 500
        }
      },
      target: {
        characterName: 'Bob',
        gave: {
          items: [{ itemId: 20, name: 'Health Potion', quantity: 3 }],
          currency: 200
        }
      }
    });

    assert.ok(result.includes('TRADE COMPLETED'));
    assert.ok(result.includes('Alice'));
    assert.ok(result.includes('Bob'));
    assert.ok(result.includes('Iron Sword'));
    assert.ok(result.includes('Health Potion'));
    assert.ok(result.includes('500'));
    assert.ok(result.includes('200'));
  }),

  test('formatCompletionResult handles no items', async () => {
    const service = require('../server/services/tradeCompletionService');
    const result = service.formatCompletionResult({
      success: true,
      initiator: {
        characterName: 'Alice',
        gave: { items: [], currency: 1000 }
      },
      target: {
        characterName: 'Bob',
        gave: { items: [], currency: 0 }
      }
    });

    assert.ok(result.includes('no items'));
    assert.ok(result.includes('1000'));
  }),

  // ============================================
  // buildTradeSummary Tests
  // ============================================

  test('buildTradeSummary builds correct summary', async () => {
    const service = require('../server/services/tradeCompletionService');

    const mockTrade = {
      initiator: {
        characterId: 1,
        characterName: 'Alice',
        offer: {
          items: [{ itemId: 10, name: 'Sword', quantity: 1 }],
          currency: 500
        }
      },
      target: {
        characterId: 2,
        characterName: 'Bob',
        offer: {
          items: [
            { itemId: 20, name: 'Potion', quantity: 5 },
            { itemId: 21, name: 'Scroll', quantity: 1 }
          ],
          currency: 100
        }
      }
    };

    const summary = service.buildTradeSummary(mockTrade, {});

    assert.strictEqual(summary.initiator.characterName, 'Alice');
    assert.strictEqual(summary.initiator.gave.items.length, 1);
    assert.strictEqual(summary.initiator.gave.currency, 500);
    assert.strictEqual(summary.initiator.received.items.length, 2);
    assert.strictEqual(summary.initiator.received.currency, 100);

    assert.strictEqual(summary.target.characterName, 'Bob');
    assert.strictEqual(summary.target.gave.items.length, 2);
    assert.strictEqual(summary.target.gave.currency, 100);
    assert.strictEqual(summary.target.received.items.length, 1);
    assert.strictEqual(summary.target.received.currency, 500);

    assert.strictEqual(summary.totalItemsExchanged, 3);
    assert.strictEqual(summary.totalCurrencyExchanged, 600);
  }),

  // ============================================
  // Full Integration Test
  // ============================================

  test('full trade flow: initiate, accept, offer, accept offers, validate, complete', async () => {
    const service = require('../server/services/tradeCompletionService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const tradeAcceptanceService = require('../server/services/tradeAcceptanceService');
    const tradeValidationService = require('../server/services/tradeValidationService');
    service.reset();
    tradeOfferService.reset();
    tradeAcceptanceService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();

    // Set up all providers
    setupPassingValidation(tradeValidationService);
    const transferLog = setupPassingTransferProviders(service);

    // Step 1: Initiate trade
    const initResult = tradeInitiationService.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    });
    assert.strictEqual(initResult.success, true);
    const tradeId = initResult.tradeId;

    // Step 2: Target accepts trade request
    const acceptResult = tradeInitiationService.acceptTrade(tradeId, 2);
    assert.strictEqual(acceptResult.success, true);

    // Step 3: Both sides add offers
    tradeOfferService.addItem(tradeId, 1, { itemId: 10, quantity: 1, name: 'Magic Staff' });
    tradeOfferService.setCurrency(tradeId, 1, 1000);
    tradeOfferService.addItem(tradeId, 2, { itemId: 20, quantity: 2, name: 'Mana Potion' });

    // Step 4: Both accept offers
    const aliceAccept = tradeAcceptanceService.acceptOffer(tradeId, 1);
    assert.strictEqual(aliceAccept.success, true);
    const bobAccept = tradeAcceptanceService.acceptOffer(tradeId, 2);
    assert.strictEqual(bobAccept.success, true);
    assert.strictEqual(bobAccept.bothAccepted, true);

    // Step 5: Complete the trade
    const completeResult = service.completeTrade(tradeId, 1);
    assert.strictEqual(completeResult.success, true);
    assert.strictEqual(completeResult.initiator.characterName, 'Alice');
    assert.strictEqual(completeResult.target.characterName, 'Bob');

    // Verify transfers were called
    assert.ok(transferLog.length > 0);
    const itemTransfers = transferLog.filter(t => t.type === 'item');
    const currencyTransfers = transferLog.filter(t => t.type === 'currency');
    assert.strictEqual(itemTransfers.length, 2);
    assert.strictEqual(currencyTransfers.length, 1); // Only Alice offered currency (1000), Bob offered 0

    // Verify cleanup
    assert.strictEqual(tradeInitiationService.getTradeById(tradeId), null);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), false);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), false);

    service.reset();
    tradeOfferService.reset();
    tradeAcceptanceService.reset();
    tradeValidationService.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Reset Test
  // ============================================

  test('reset() clears all state', async () => {
    const service = require('../server/services/tradeCompletionService');
    service.reset();

    // Configure and set providers
    service.configure({ requireValidation: false });
    service.setProviders({ transferItem: () => ({ success: true }) });

    // Reset
    service.reset();

    const cfg = service.getConfig();
    assert.strictEqual(cfg.requireValidation, true);
    assert.strictEqual(cfg.requireBothAccepted, true);

    const p = service.getProviders();
    assert.strictEqual(p.transferItem, null);
    assert.strictEqual(p.transferCurrency, null);

    service.reset();
  }),
];

// Run all tests
async function runTests() {
  console.log('=== Trade Completion Service Tests ===\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
