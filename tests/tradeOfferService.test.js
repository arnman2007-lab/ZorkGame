/**
 * Tests for Trade Offer Service
 * Tests for proposing items and currency in active trades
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

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports OFFER_RESULTS constant', async () => {
    const service = require('../server/services/tradeOfferService');
    assert.strictEqual(typeof service.OFFER_RESULTS, 'object');
    assert.strictEqual(service.OFFER_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.OFFER_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.OFFER_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.OFFER_RESULTS.INVALID_STATE, 'invalid_state');
    assert.strictEqual(service.OFFER_RESULTS.INVALID_ITEM, 'invalid_item');
    assert.strictEqual(service.OFFER_RESULTS.INVALID_CURRENCY, 'invalid_currency');
    assert.strictEqual(service.OFFER_RESULTS.ITEM_NOT_IN_OFFER, 'item_not_in_offer');
    assert.strictEqual(service.OFFER_RESULTS.ITEM_ALREADY_IN_OFFER, 'item_already_in_offer');
    assert.strictEqual(service.OFFER_RESULTS.MAX_ITEMS_EXCEEDED, 'max_items_exceeded');
  }),

  test('exports OFFER_EVENTS constant', async () => {
    const service = require('../server/services/tradeOfferService');
    assert.strictEqual(typeof service.OFFER_EVENTS, 'object');
    assert.strictEqual(service.OFFER_EVENTS.ITEM_ADDED, 'offer_item_added');
    assert.strictEqual(service.OFFER_EVENTS.ITEM_REMOVED, 'offer_item_removed');
    assert.strictEqual(service.OFFER_EVENTS.CURRENCY_SET, 'offer_currency_set');
    assert.strictEqual(service.OFFER_EVENTS.OFFER_UPDATED, 'offer_updated');
    assert.strictEqual(service.OFFER_EVENTS.OFFER_CLEARED, 'offer_cleared');
  }),

  test('exports DEFAULT_MAX_ITEMS constant', async () => {
    const service = require('../server/services/tradeOfferService');
    assert.strictEqual(service.DEFAULT_MAX_ITEMS, 20);
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure updates maxItemsPerOffer', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    service.configure({ maxItemsPerOffer: 10 });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.maxItemsPerOffer, 10);
    service.reset();
  }),

  test('getConfig returns a copy of config', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const cfg1 = service.getConfig();
    cfg1.maxItemsPerOffer = 999;
    const cfg2 = service.getConfig();
    assert.strictEqual(cfg2.maxItemsPerOffer, 20);
  }),

  // ============================================
  // addItem Tests
  // ============================================

  test('addItem succeeds for initiator on active trade', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Iron Sword' });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.itemId, 100);
    assert.strictEqual(result.item.quantity, 1);
    assert.strictEqual(result.item.name, 'Iron Sword');
    assert.strictEqual(result.offerItemCount, 1);
    tradeInit.reset();
  }),

  test('addItem succeeds for target on active trade', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 2, { itemId: 200, quantity: 3, name: 'Health Potion' });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.itemId, 200);
    assert.strictEqual(result.item.quantity, 3);
    tradeInit.reset();
  }),

  test('addItem defaults quantity to 1', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 100 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.quantity, 1);
    tradeInit.reset();
  }),

  test('addItem stores inventorySlot when provided', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 100, quantity: 1, inventorySlot: 5 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.inventorySlot, 5);
    tradeInit.reset();
  }),

  test('addItem fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.addItem('nonexistent', 1, { itemId: 100, quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('addItem fails for non-participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 99, { itemId: 100, quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    tradeInit.reset();
  }),

  test('addItem fails for pending trade (not active)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    tradeInit.reset();
    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInit.initiateTrade(1, 2, tradeOptions);
    // Do NOT accept - trade stays PENDING

    const result = service.addItem(initResult.tradeId, 1, { itemId: 100, quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_state');
    tradeInit.reset();
  }),

  test('addItem fails for invalid item (null)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for invalid item (no itemId)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { name: 'Sword' });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for invalid item (negative itemId)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: -1, quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for invalid item (non-integer itemId)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 1.5, quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for invalid quantity (0)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 100, quantity: 0 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for invalid quantity (negative)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: 100, quantity: -5 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('addItem fails for duplicate item in offer', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    const result = service.addItem(tradeId, 1, { itemId: 100, quantity: 2 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'item_already_in_offer');
    tradeInit.reset();
  }),

  test('addItem allows same itemId with different inventorySlot', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const r1 = service.addItem(tradeId, 1, { itemId: 100, quantity: 1, inventorySlot: 0 });
    const r2 = service.addItem(tradeId, 1, { itemId: 100, quantity: 1, inventorySlot: 1 });
    assert.strictEqual(r1.success, true);
    assert.strictEqual(r2.success, true);
    assert.strictEqual(r2.offerItemCount, 2);
    tradeInit.reset();
  }),

  test('addItem fails when max items exceeded', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    service.configure({ maxItemsPerOffer: 3 });
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 1, quantity: 1, inventorySlot: 0 });
    service.addItem(tradeId, 1, { itemId: 2, quantity: 1, inventorySlot: 1 });
    service.addItem(tradeId, 1, { itemId: 3, quantity: 1, inventorySlot: 2 });
    const result = service.addItem(tradeId, 1, { itemId: 4, quantity: 1, inventorySlot: 3 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'max_items_exceeded');
    tradeInit.reset();
    service.reset();
  }),

  test('addItem resets accepted status for both sides', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    // Manually set both accepted
    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    assert.strictEqual(trade.initiator.accepted, false);
    assert.strictEqual(trade.target.accepted, false);
    tradeInit.reset();
  }),

  test('addItem emits ITEM_ADDED and OFFER_UPDATED events', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    let addedEvent = null;
    let updatedEvent = null;
    service.on(service.OFFER_EVENTS.ITEM_ADDED, (data) => { addedEvent = data; });
    service.on(service.OFFER_EVENTS.OFFER_UPDATED, (data) => { updatedEvent = data; });

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });

    assert.notStrictEqual(addedEvent, null);
    assert.strictEqual(addedEvent.tradeId, tradeId);
    assert.strictEqual(addedEvent.characterId, 1);
    assert.strictEqual(addedEvent.item.itemId, 100);
    assert.notStrictEqual(updatedEvent, null);
    tradeInit.reset();
    service.reset();
  }),

  test('addItem adds log entry to trade', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Iron Sword' });
    const trade = tradeInit.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'item_added');
    assert.strictEqual(lastLog.characterId, 1);
    assert.ok(lastLog.message.includes('Iron Sword'));
    tradeInit.reset();
  }),

  // ============================================
  // removeItem Tests
  // ============================================

  test('removeItem succeeds for existing item', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
    const result = service.removeItem(tradeId, 1, 100);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.itemId, 100);
    assert.strictEqual(result.offerItemCount, 0);
    tradeInit.reset();
  }),

  test('removeItem fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.removeItem('nonexistent', 1, 100);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('removeItem fails for non-participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    const result = service.removeItem(tradeId, 99, 100);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    tradeInit.reset();
  }),

  test('removeItem fails for item not in offer', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.removeItem(tradeId, 1, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'item_not_in_offer');
    tradeInit.reset();
  }),

  test('removeItem fails for invalid itemId', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.removeItem(tradeId, 1, -1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('removeItem resets accepted status', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.removeItem(tradeId, 1, 100);
    assert.strictEqual(trade.initiator.accepted, false);
    assert.strictEqual(trade.target.accepted, false);
    tradeInit.reset();
  }),

  test('removeItem emits ITEM_REMOVED and OFFER_UPDATED events', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });

    let removedEvent = null;
    let updatedEvent = null;
    service.on(service.OFFER_EVENTS.ITEM_REMOVED, (data) => { removedEvent = data; });
    service.on(service.OFFER_EVENTS.OFFER_UPDATED, (data) => { updatedEvent = data; });

    service.removeItem(tradeId, 1, 100);

    assert.notStrictEqual(removedEvent, null);
    assert.strictEqual(removedEvent.item.itemId, 100);
    assert.notStrictEqual(updatedEvent, null);
    tradeInit.reset();
    service.reset();
  }),

  test('removeItem with inventorySlot removes correct item', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, inventorySlot: 0, name: 'Sword A' });
    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, inventorySlot: 1, name: 'Sword B' });

    const result = service.removeItem(tradeId, 1, 100, { inventorySlot: 0 });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.item.name, 'Sword A');
    assert.strictEqual(result.offerItemCount, 1);
    tradeInit.reset();
  }),

  test('removeItem adds log entry to trade', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Axe' });
    service.removeItem(tradeId, 1, 100);
    const trade = tradeInit.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'item_removed');
    assert.ok(lastLog.message.includes('Axe'));
    tradeInit.reset();
  }),

  // ============================================
  // setCurrency Tests
  // ============================================

  test('setCurrency succeeds with valid amount', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.setCurrency(tradeId, 1, 5000);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.previousAmount, 0);
    assert.strictEqual(result.newAmount, 5000);
    tradeInit.reset();
  }),

  test('setCurrency allows zero amount', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.setCurrency(tradeId, 1, 5000);
    const result = service.setCurrency(tradeId, 1, 0);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.previousAmount, 5000);
    assert.strictEqual(result.newAmount, 0);
    tradeInit.reset();
  }),

  test('setCurrency fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.setCurrency('nonexistent', 1, 100);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('setCurrency fails for non-participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.setCurrency(tradeId, 99, 100);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    tradeInit.reset();
  }),

  test('setCurrency fails for negative amount', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.setCurrency(tradeId, 1, -100);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_currency');
    tradeInit.reset();
  }),

  test('setCurrency fails for non-integer amount', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.setCurrency(tradeId, 1, 10.5);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_currency');
    tradeInit.reset();
  }),

  test('setCurrency fails for string amount', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.setCurrency(tradeId, 1, '100');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_currency');
    tradeInit.reset();
  }),

  test('setCurrency resets accepted status when amount changes', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.setCurrency(tradeId, 1, 5000);
    assert.strictEqual(trade.initiator.accepted, false);
    assert.strictEqual(trade.target.accepted, false);
    tradeInit.reset();
  }),

  test('setCurrency does not reset accepted if amount unchanged', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.setCurrency(tradeId, 1, 5000);
    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.setCurrency(tradeId, 1, 5000); // Same amount
    assert.strictEqual(trade.initiator.accepted, true);
    assert.strictEqual(trade.target.accepted, true);
    tradeInit.reset();
  }),

  test('setCurrency emits CURRENCY_SET and OFFER_UPDATED events', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    let currencyEvent = null;
    let updatedEvent = null;
    service.on(service.OFFER_EVENTS.CURRENCY_SET, (data) => { currencyEvent = data; });
    service.on(service.OFFER_EVENTS.OFFER_UPDATED, (data) => { updatedEvent = data; });

    service.setCurrency(tradeId, 1, 5000);

    assert.notStrictEqual(currencyEvent, null);
    assert.strictEqual(currencyEvent.newAmount, 5000);
    assert.strictEqual(currencyEvent.previousAmount, 0);
    assert.notStrictEqual(updatedEvent, null);
    tradeInit.reset();
    service.reset();
  }),

  test('setCurrency adds log entry to trade', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.setCurrency(tradeId, 1, 5000);
    const trade = tradeInit.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'currency_set');
    assert.ok(lastLog.message.includes('5000'));
    tradeInit.reset();
  }),

  // ============================================
  // clearOffer Tests
  // ============================================

  test('clearOffer clears items and currency', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    service.addItem(tradeId, 1, { itemId: 200, quantity: 2, inventorySlot: 1 });
    service.setCurrency(tradeId, 1, 5000);

    const result = service.clearOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.clearedItems, 2);
    assert.strictEqual(result.clearedCurrency, 5000);

    const offer = service.getOffer(tradeId, 1);
    assert.strictEqual(offer.offer.items.length, 0);
    assert.strictEqual(offer.offer.currency, 0);
    tradeInit.reset();
  }),

  test('clearOffer succeeds even with empty offer', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.clearOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.clearedItems, 0);
    assert.strictEqual(result.clearedCurrency, 0);
    tradeInit.reset();
  }),

  test('clearOffer fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.clearOffer('nonexistent', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('clearOffer resets accepted status when items existed', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.clearOffer(tradeId, 1);
    assert.strictEqual(trade.initiator.accepted, false);
    assert.strictEqual(trade.target.accepted, false);
    tradeInit.reset();
  }),

  test('clearOffer does not reset accepted if already empty', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const trade = tradeInit.getTradeById(tradeId);
    trade.initiator.accepted = true;
    trade.target.accepted = true;

    service.clearOffer(tradeId, 1); // Already empty
    assert.strictEqual(trade.initiator.accepted, true);
    assert.strictEqual(trade.target.accepted, true);
    tradeInit.reset();
  }),

  test('clearOffer emits OFFER_CLEARED and OFFER_UPDATED events', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });

    let clearedEvent = null;
    let updatedEvent = null;
    service.on(service.OFFER_EVENTS.OFFER_CLEARED, (data) => { clearedEvent = data; });
    service.on(service.OFFER_EVENTS.OFFER_UPDATED, (data) => { updatedEvent = data; });

    service.clearOffer(tradeId, 1);
    assert.notStrictEqual(clearedEvent, null);
    assert.strictEqual(clearedEvent.previousItems.length, 1);
    assert.notStrictEqual(updatedEvent, null);
    tradeInit.reset();
    service.reset();
  }),

  // ============================================
  // getOffer Tests
  // ============================================

  test('getOffer returns offer for participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 2, name: 'Sword' });
    service.setCurrency(tradeId, 1, 1000);

    const result = service.getOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.offer.items.length, 1);
    assert.strictEqual(result.offer.items[0].itemId, 100);
    assert.strictEqual(result.offer.currency, 1000);
    assert.strictEqual(result.characterName, 'Alice');
    tradeInit.reset();
  }),

  test('getOffer fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.getOffer('nonexistent', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('getOffer fails for non-participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.getOffer(tradeId, 99);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    tradeInit.reset();
  }),

  test('getOffer returns a copy of items (not reference)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });
    const result = service.getOffer(tradeId, 1);
    result.offer.items.push({ itemId: 999, quantity: 1 });

    const result2 = service.getOffer(tradeId, 1);
    assert.strictEqual(result2.offer.items.length, 1); // Still 1, not 2
    tradeInit.reset();
  }),

  // ============================================
  // getTradeOffers Tests
  // ============================================

  test('getTradeOffers returns both sides', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
    service.setCurrency(tradeId, 1, 500);
    service.addItem(tradeId, 2, { itemId: 200, quantity: 3, name: 'Potion' });
    service.setCurrency(tradeId, 2, 1000);

    const result = service.getTradeOffers(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.initiator.offer.items.length, 1);
    assert.strictEqual(result.initiator.offer.currency, 500);
    assert.strictEqual(result.target.offer.items.length, 1);
    assert.strictEqual(result.target.offer.currency, 1000);
    tradeInit.reset();
  }),

  test('getTradeOffers viewable by target too', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1 });

    const result = service.getTradeOffers(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.initiator.offer.items.length, 1);
    tradeInit.reset();
  }),

  test('getTradeOffers fails for non-existent trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const result = service.getTradeOffers('nonexistent', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('getTradeOffers fails for non-participant', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.getTradeOffers(tradeId, 99);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');
    tradeInit.reset();
  }),

  // ============================================
  // formatTradeOffers Tests
  // ============================================

  test('formatTradeOffers returns formatted string', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Iron Sword' });
    service.setCurrency(tradeId, 1, 500);

    const formatted = service.formatTradeOffers(tradeId, 1);
    assert.ok(formatted.includes('TRADE OFFERS'));
    assert.ok(formatted.includes('Alice'));
    assert.ok(formatted.includes('Bob'));
    assert.ok(formatted.includes('Iron Sword'));
    assert.ok(formatted.includes('500 copper'));
    tradeInit.reset();
  }),

  test('formatTradeOffers returns error for invalid trade', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const formatted = service.formatTradeOffers('nonexistent', 1);
    assert.ok(formatted.includes('Trade not found'));
  }),

  // ============================================
  // Multiple operations integration tests
  // ============================================

  test('both players can add items independently', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
    service.addItem(tradeId, 1, { itemId: 101, quantity: 5, name: 'Arrow', inventorySlot: 2 });
    service.addItem(tradeId, 2, { itemId: 200, quantity: 1, name: 'Shield' });

    const offers = service.getTradeOffers(tradeId, 1);
    assert.strictEqual(offers.initiator.offer.items.length, 2);
    assert.strictEqual(offers.target.offer.items.length, 1);
    tradeInit.reset();
  }),

  test('full trade offer workflow: add, modify, remove, set currency', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    // Alice adds items and currency
    service.addItem(tradeId, 1, { itemId: 100, quantity: 1, name: 'Sword' });
    service.addItem(tradeId, 1, { itemId: 101, quantity: 3, name: 'Potion', inventorySlot: 1 });
    service.setCurrency(tradeId, 1, 1000);

    // Bob adds items
    service.addItem(tradeId, 2, { itemId: 200, quantity: 1, name: 'Shield' });
    service.setCurrency(tradeId, 2, 500);

    // Alice removes an item
    service.removeItem(tradeId, 1, 101, { inventorySlot: 1 });

    // Alice changes currency
    service.setCurrency(tradeId, 1, 2000);

    // Verify final state
    const offers = service.getTradeOffers(tradeId, 1);
    assert.strictEqual(offers.initiator.offer.items.length, 1);
    assert.strictEqual(offers.initiator.offer.items[0].name, 'Sword');
    assert.strictEqual(offers.initiator.offer.currency, 2000);
    assert.strictEqual(offers.target.offer.items.length, 1);
    assert.strictEqual(offers.target.offer.currency, 500);

    // Clear Bob's offer
    service.clearOffer(tradeId, 2);
    const offersAfterClear = service.getTradeOffers(tradeId, 1);
    assert.strictEqual(offersAfterClear.target.offer.items.length, 0);
    assert.strictEqual(offersAfterClear.target.offer.currency, 0);

    tradeInit.reset();
  }),

  // ============================================
  // Event listener management tests
  // ============================================

  test('on/off manages event listeners', async () => {
    const service = require('../server/services/tradeOfferService');
    service.reset();

    let callCount = 0;
    const listener = () => { callCount++; };

    service.on('test_event', listener);
    // Can't easily trigger events without active trade, just verify no crash
    service.off('test_event', listener);
    service.reset();
  }),

  test('reset clears event listeners and config', async () => {
    const service = require('../server/services/tradeOfferService');
    service.configure({ maxItemsPerOffer: 5 });
    service.reset();
    const cfg = service.getConfig();
    assert.strictEqual(cfg.maxItemsPerOffer, 20); // Back to default
  }),

  // ============================================
  // Edge case tests
  // ============================================

  test('addItem with string itemId fails', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    const tradeId = createActiveTrade(tradeInit);

    const result = service.addItem(tradeId, 1, { itemId: '100', quantity: 1 });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_item');
    tradeInit.reset();
  }),

  test('operations on pending trade all fail with invalid_state', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    tradeInit.reset();
    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInit.initiateTrade(1, 2, tradeOptions);
    const tradeId = initResult.tradeId;

    assert.strictEqual(service.addItem(tradeId, 1, { itemId: 1, quantity: 1 }).errorCode, 'invalid_state');
    assert.strictEqual(service.removeItem(tradeId, 1, 1).errorCode, 'invalid_state');
    assert.strictEqual(service.setCurrency(tradeId, 1, 100).errorCode, 'invalid_state');
    assert.strictEqual(service.clearOffer(tradeId, 1).errorCode, 'invalid_state');
    tradeInit.reset();
  }),

  test('getOffer works on pending trade (read-only)', async () => {
    const tradeInit = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeOfferService');
    service.reset();
    tradeInit.reset();
    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInit.initiateTrade(1, 2, tradeOptions);

    // getOffer should work even on pending trade (it's read-only)
    const result = service.getOffer(initResult.tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.offer.items.length, 0);
    assert.strictEqual(result.offer.currency, 0);
    tradeInit.reset();
  }),
];

// Run all tests
async function runTests() {
  console.log('Trade Offer Service Tests');
  console.log('========================\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed, ${passed + failed} total`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
