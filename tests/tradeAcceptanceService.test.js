/**
 * Tests for Trade Acceptance/Rejection Service
 * Tests for accepting and rejecting trade offers during active trades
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

  test('exports ACCEPTANCE_RESULTS constant', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    assert.strictEqual(typeof service.ACCEPTANCE_RESULTS, 'object');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.INVALID_STATE, 'invalid_state');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.ALREADY_ACCEPTED, 'already_accepted');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.NOT_ACCEPTED, 'not_accepted');
    assert.strictEqual(service.ACCEPTANCE_RESULTS.EMPTY_OFFER, 'empty_offer');
  }),

  test('exports ACCEPTANCE_EVENTS constant', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    assert.strictEqual(typeof service.ACCEPTANCE_EVENTS, 'object');
    assert.strictEqual(service.ACCEPTANCE_EVENTS.OFFER_ACCEPTED, 'offer_accepted');
    assert.strictEqual(service.ACCEPTANCE_EVENTS.OFFER_UNACCEPTED, 'offer_unaccepted');
    assert.strictEqual(service.ACCEPTANCE_EVENTS.BOTH_ACCEPTED, 'both_accepted');
    assert.strictEqual(service.ACCEPTANCE_EVENTS.OFFER_REJECTED, 'offer_rejected');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure updates config', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    service.configure({ requireNonEmptyOffer: true });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.requireNonEmptyOffer, true);
    service.reset();
  }),

  test('getConfig returns copy of config', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const cfg = service.getConfig();
    cfg.requireNonEmptyOffer = true;
    assert.strictEqual(service.getConfig().requireNonEmptyOffer, false);
  }),

  test('reset restores default config', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.configure({ requireNonEmptyOffer: true });
    service.reset();
    assert.strictEqual(service.getConfig().requireNonEmptyOffer, false);
  }),

  // ============================================
  // acceptOffer Tests
  // ============================================

  test('acceptOffer succeeds for initiator', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.acceptOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.tradeId, tradeId);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.characterName, 'Alice');
    assert.strictEqual(result.bothAccepted, false);
    assert.ok(result.message.includes('Waiting for Bob'));

    tradeInitiationService.reset();
  }),

  test('acceptOffer succeeds for target', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.acceptOffer(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.characterId, 2);
    assert.strictEqual(result.characterName, 'Bob');
    assert.strictEqual(result.bothAccepted, false);
    assert.ok(result.message.includes('Waiting for Alice'));

    tradeInitiationService.reset();
  }),

  test('acceptOffer detects both accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const result = service.acceptOffer(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.bothAccepted, true);
    assert.ok(result.message.includes('Both players have accepted'));

    tradeInitiationService.reset();
  }),

  test('acceptOffer fails for already accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const result = service.acceptOffer(tradeId, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'already_accepted');

    tradeInitiationService.reset();
  }),

  test('acceptOffer fails for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const result = service.acceptOffer('fake_trade', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('acceptOffer fails for non-participant', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.acceptOffer(tradeId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');

    tradeInitiationService.reset();
  }),

  test('acceptOffer fails for non-active trade (pending)', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    tradeInitiationService.reset();

    // Create a PENDING trade (don't accept it)
    const tradeOptions = {
      isOnline: () => true,
      getPosition: () => ({ locationId: 1 }),
      isInCombat: () => false,
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' }
    };
    const initResult = tradeInitiationService.initiateTrade(1, 2, tradeOptions);
    const tradeId = initResult.tradeId;

    const result = service.acceptOffer(tradeId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'invalid_state');

    tradeInitiationService.reset();
  }),

  test('acceptOffer adds log entry', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const trade = tradeInitiationService.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'offer_accepted');
    assert.ok(lastLog.message.includes('Alice'));
    assert.ok(lastLog.timestamp > 0);

    tradeInitiationService.reset();
  }),

  test('acceptOffer with both accepted adds both_accepted log', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);

    const trade = tradeInitiationService.getTradeById(tradeId);
    const bothLog = trade.log.find(l => l.action === 'both_accepted');
    assert.ok(bothLog, 'Should have both_accepted log entry');
    assert.ok(bothLog.message.includes('Alice'));
    assert.ok(bothLog.message.includes('Bob'));

    tradeInitiationService.reset();
  }),

  test('acceptOffer fails when requireNonEmptyOffer and no offers', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    service.configure({ requireNonEmptyOffer: true });
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.acceptOffer(tradeId, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'empty_offer');

    tradeInitiationService.reset();
    service.reset();
  }),

  test('acceptOffer succeeds when requireNonEmptyOffer and offers exist', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    tradeOfferService.reset();
    service.configure({ requireNonEmptyOffer: true });
    const tradeId = createActiveTrade(tradeInitiationService);

    // Add an item to make offer non-empty
    tradeOfferService.addItem(tradeId, 1, { itemId: 100, name: 'Sword', quantity: 1 });

    const result = service.acceptOffer(tradeId, 1);
    assert.strictEqual(result.success, true);

    tradeInitiationService.reset();
    tradeOfferService.reset();
    service.reset();
  }),

  // ============================================
  // unacceptOffer Tests
  // ============================================

  test('unacceptOffer succeeds after accepting', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const result = service.unacceptOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.characterName, 'Alice');

    tradeInitiationService.reset();
  }),

  test('unacceptOffer fails if not accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.unacceptOffer(tradeId, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_accepted');

    tradeInitiationService.reset();
  }),

  test('unacceptOffer fails for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const result = service.unacceptOffer('fake_trade', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('unacceptOffer fails for non-participant', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.unacceptOffer(tradeId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');

    tradeInitiationService.reset();
  }),

  test('unacceptOffer adds log entry', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.unacceptOffer(tradeId, 1);

    const trade = tradeInitiationService.getTradeById(tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'offer_unaccepted');
    assert.ok(lastLog.message.includes('Alice'));

    tradeInitiationService.reset();
  }),

  test('unacceptOffer allows re-accepting', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.unacceptOffer(tradeId, 1);
    const result = service.acceptOffer(tradeId, 1);
    assert.strictEqual(result.success, true);

    tradeInitiationService.reset();
  }),

  // ============================================
  // rejectOffer Tests
  // ============================================

  test('rejectOffer succeeds and cancels trade', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.rejectOffer(tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancelled, true);
    assert.strictEqual(result.characterId, 1);
    assert.strictEqual(result.characterName, 'Alice');
    assert.ok(result.message.includes('rejected'));

    // Trade should be removed
    const trade = tradeInitiationService.getTradeById(tradeId);
    assert.strictEqual(trade, null);

    tradeInitiationService.reset();
  }),

  test('rejectOffer works for target', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.rejectOffer(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.characterName, 'Bob');

    tradeInitiationService.reset();
  }),

  test('rejectOffer fails for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const result = service.rejectOffer('fake_trade', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'trade_not_found');
  }),

  test('rejectOffer fails for non-participant', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const result = service.rejectOffer(tradeId, 999);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'not_participant');

    tradeInitiationService.reset();
  }),

  test('rejectOffer removes characters from trade', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.rejectOffer(tradeId, 1);

    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), false);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), false);

    tradeInitiationService.reset();
  }),

  // ============================================
  // getAcceptanceStatus Tests
  // ============================================

  test('getAcceptanceStatus returns correct status when neither accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const status = service.getAcceptanceStatus(tradeId, 1);
    assert.strictEqual(status.success, true);
    assert.strictEqual(status.yourAccepted, false);
    assert.strictEqual(status.otherAccepted, false);
    assert.strictEqual(status.bothAccepted, false);
    assert.strictEqual(status.yourName, 'Alice');
    assert.strictEqual(status.otherName, 'Bob');

    tradeInitiationService.reset();
  }),

  test('getAcceptanceStatus returns correct status when one accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);

    const status1 = service.getAcceptanceStatus(tradeId, 1);
    assert.strictEqual(status1.yourAccepted, true);
    assert.strictEqual(status1.otherAccepted, false);
    assert.strictEqual(status1.bothAccepted, false);

    const status2 = service.getAcceptanceStatus(tradeId, 2);
    assert.strictEqual(status2.yourAccepted, false);
    assert.strictEqual(status2.otherAccepted, true);
    assert.strictEqual(status2.bothAccepted, false);

    tradeInitiationService.reset();
  }),

  test('getAcceptanceStatus returns correct status when both accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);

    const status = service.getAcceptanceStatus(tradeId, 1);
    assert.strictEqual(status.yourAccepted, true);
    assert.strictEqual(status.otherAccepted, true);
    assert.strictEqual(status.bothAccepted, true);

    tradeInitiationService.reset();
  }),

  test('getAcceptanceStatus fails for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const status = service.getAcceptanceStatus('fake_trade', 1);
    assert.strictEqual(status.success, false);
    assert.strictEqual(status.errorCode, 'trade_not_found');
  }),

  test('getAcceptanceStatus fails for non-participant', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const status = service.getAcceptanceStatus(tradeId, 999);
    assert.strictEqual(status.success, false);
    assert.strictEqual(status.errorCode, 'not_participant');

    tradeInitiationService.reset();
  }),

  test('getAcceptanceStatus includes trade state', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const status = service.getAcceptanceStatus(tradeId, 1);
    assert.strictEqual(status.state, 'active');

    tradeInitiationService.reset();
  }),

  // ============================================
  // areBothAccepted Tests
  // ============================================

  test('areBothAccepted returns false when neither accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    assert.strictEqual(service.areBothAccepted(tradeId), false);

    tradeInitiationService.reset();
  }),

  test('areBothAccepted returns false when one accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    assert.strictEqual(service.areBothAccepted(tradeId), false);

    tradeInitiationService.reset();
  }),

  test('areBothAccepted returns true when both accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);
    assert.strictEqual(service.areBothAccepted(tradeId), true);

    tradeInitiationService.reset();
  }),

  test('areBothAccepted returns false for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    assert.strictEqual(service.areBothAccepted('fake_trade'), false);
  }),

  // ============================================
  // Event Tests
  // ============================================

  test('emits offer_accepted event on accept', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    let eventData = null;
    service.on('offer_accepted', (data) => { eventData = data; });

    service.acceptOffer(tradeId, 1);
    assert.ok(eventData, 'Event should have fired');
    assert.strictEqual(eventData.tradeId, tradeId);
    assert.strictEqual(eventData.characterId, 1);
    assert.strictEqual(eventData.characterName, 'Alice');
    assert.strictEqual(eventData.bothAccepted, false);

    tradeInitiationService.reset();
    service.reset();
  }),

  test('emits both_accepted event when both accept', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    let bothEvent = null;
    service.on('both_accepted', (data) => { bothEvent = data; });

    service.acceptOffer(tradeId, 1);
    assert.strictEqual(bothEvent, null, 'Should not fire yet');

    service.acceptOffer(tradeId, 2);
    assert.ok(bothEvent, 'Both accepted event should have fired');
    assert.strictEqual(bothEvent.tradeId, tradeId);
    assert.strictEqual(bothEvent.initiatorId, 1);
    assert.strictEqual(bothEvent.targetId, 2);
    assert.ok(bothEvent.initiatorOffer, 'Should have initiator offer');
    assert.ok(bothEvent.targetOffer, 'Should have target offer');

    tradeInitiationService.reset();
    service.reset();
  }),

  test('emits offer_unaccepted event on unaccept', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    let eventData = null;
    service.on('offer_unaccepted', (data) => { eventData = data; });

    service.acceptOffer(tradeId, 1);
    service.unacceptOffer(tradeId, 1);
    assert.ok(eventData, 'Event should have fired');
    assert.strictEqual(eventData.tradeId, tradeId);
    assert.strictEqual(eventData.characterId, 1);

    tradeInitiationService.reset();
    service.reset();
  }),

  test('emits offer_rejected event on reject', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    let eventData = null;
    service.on('offer_rejected', (data) => { eventData = data; });

    service.rejectOffer(tradeId, 1);
    assert.ok(eventData, 'Event should have fired');
    assert.strictEqual(eventData.tradeId, tradeId);
    assert.strictEqual(eventData.characterId, 1);

    tradeInitiationService.reset();
    service.reset();
  }),

  test('on/off manages event listeners', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    let count = 0;
    const listener = () => { count++; };
    service.on('offer_accepted', listener);

    service.acceptOffer(tradeId, 1);
    assert.strictEqual(count, 1);

    service.off('offer_accepted', listener);

    // Need a new trade for second accept
    tradeInitiationService.reset();
    const tradeId2 = createActiveTrade(tradeInitiationService);
    service.acceptOffer(tradeId2, 1);
    assert.strictEqual(count, 1, 'Listener should not fire after off()');

    tradeInitiationService.reset();
    service.reset();
  }),

  // ============================================
  // formatAcceptanceStatus Tests
  // ============================================

  test('formatAcceptanceStatus displays neither accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    const display = service.formatAcceptanceStatus(tradeId, 1);
    assert.ok(display.includes('TRADE ACCEPTANCE STATUS'));
    assert.ok(display.includes('Alice: Not accepted'));
    assert.ok(display.includes('Bob: Not accepted'));
    assert.ok(display.includes('Neither player'));

    tradeInitiationService.reset();
  }),

  test('formatAcceptanceStatus displays one accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const display = service.formatAcceptanceStatus(tradeId, 1);
    assert.ok(display.includes('Alice: ACCEPTED'));
    assert.ok(display.includes('Bob: Not accepted'));
    assert.ok(display.includes('Waiting for Bob'));

    tradeInitiationService.reset();
  }),

  test('formatAcceptanceStatus displays other accepted (from your perspective)', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 2);
    const display = service.formatAcceptanceStatus(tradeId, 1);
    assert.ok(display.includes('Alice: Not accepted'));
    assert.ok(display.includes('Bob: ACCEPTED'));
    assert.ok(display.includes('Bob has accepted'));
    assert.ok(display.includes("'accept'"));

    tradeInitiationService.reset();
  }),

  test('formatAcceptanceStatus displays both accepted', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);
    const display = service.formatAcceptanceStatus(tradeId, 1);
    assert.ok(display.includes('Alice: ACCEPTED'));
    assert.ok(display.includes('Bob: ACCEPTED'));
    assert.ok(display.includes('Both players have accepted'));

    tradeInitiationService.reset();
  }),

  test('formatAcceptanceStatus returns error for non-existent trade', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const display = service.formatAcceptanceStatus('fake_trade', 1);
    assert.strictEqual(display, 'Trade not found');
  }),

  // ============================================
  // Integration Tests
  // ============================================

  test('acceptance resets when offer changes via tradeOfferService', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    // Both accept
    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);
    assert.strictEqual(service.areBothAccepted(tradeId), true);

    // Add an item - should reset acceptance
    tradeOfferService.addItem(tradeId, 1, { itemId: 100, name: 'Sword', quantity: 1 });

    // Acceptance should be reset
    const status = service.getAcceptanceStatus(tradeId, 1);
    assert.strictEqual(status.yourAccepted, false);
    assert.strictEqual(status.otherAccepted, false);

    tradeInitiationService.reset();
    tradeOfferService.reset();
    service.reset();
  }),

  test('full trade acceptance flow: accept, modify, re-accept', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    // Add offers
    tradeOfferService.addItem(tradeId, 1, { itemId: 100, name: 'Sword', quantity: 1 });
    tradeOfferService.setCurrency(tradeId, 2, 500);

    // Both accept
    const accept1 = service.acceptOffer(tradeId, 1);
    assert.strictEqual(accept1.success, true);
    assert.strictEqual(accept1.bothAccepted, false);

    const accept2 = service.acceptOffer(tradeId, 2);
    assert.strictEqual(accept2.success, true);
    assert.strictEqual(accept2.bothAccepted, true);

    // Modify offer - resets acceptance
    tradeOfferService.setCurrency(tradeId, 2, 600);
    assert.strictEqual(service.areBothAccepted(tradeId), false);

    // Re-accept
    const reaccept1 = service.acceptOffer(tradeId, 1);
    assert.strictEqual(reaccept1.success, true);
    const reaccept2 = service.acceptOffer(tradeId, 2);
    assert.strictEqual(reaccept2.success, true);
    assert.strictEqual(reaccept2.bothAccepted, true);

    tradeInitiationService.reset();
    tradeOfferService.reset();
    service.reset();
  }),

  test('reject after accept ends the trade', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    service.acceptOffer(tradeId, 1);
    const result = service.rejectOffer(tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancelled, true);

    // Trade should be gone
    assert.strictEqual(tradeInitiationService.getTradeById(tradeId), null);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), false);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), false);

    tradeInitiationService.reset();
  }),

  test('both_accepted event includes correct offer data', async () => {
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    const tradeOfferService = require('../server/services/tradeOfferService');
    const service = require('../server/services/tradeAcceptanceService');
    service.reset();
    tradeOfferService.reset();
    const tradeId = createActiveTrade(tradeInitiationService);

    tradeOfferService.addItem(tradeId, 1, { itemId: 10, name: 'Shield', quantity: 1 });
    tradeOfferService.setCurrency(tradeId, 2, 1000);

    let bothEvent = null;
    service.on('both_accepted', (data) => { bothEvent = data; });

    service.acceptOffer(tradeId, 1);
    service.acceptOffer(tradeId, 2);

    assert.ok(bothEvent);
    assert.strictEqual(bothEvent.initiatorOffer.items.length, 1);
    assert.strictEqual(bothEvent.initiatorOffer.items[0].itemId, 10);
    assert.strictEqual(bothEvent.initiatorOffer.currency, 0);
    assert.strictEqual(bothEvent.targetOffer.items.length, 0);
    assert.strictEqual(bothEvent.targetOffer.currency, 1000);

    tradeInitiationService.reset();
    tradeOfferService.reset();
    service.reset();
  }),

  // ============================================
  // Exported Functions Tests
  // ============================================

  test('exports all expected functions', async () => {
    const service = require('../server/services/tradeAcceptanceService');
    assert.strictEqual(typeof service.acceptOffer, 'function');
    assert.strictEqual(typeof service.unacceptOffer, 'function');
    assert.strictEqual(typeof service.rejectOffer, 'function');
    assert.strictEqual(typeof service.getAcceptanceStatus, 'function');
    assert.strictEqual(typeof service.areBothAccepted, 'function');
    assert.strictEqual(typeof service.formatAcceptanceStatus, 'function');
    assert.strictEqual(typeof service.configure, 'function');
    assert.strictEqual(typeof service.getConfig, 'function');
    assert.strictEqual(typeof service.on, 'function');
    assert.strictEqual(typeof service.off, 'function');
    assert.strictEqual(typeof service.reset, 'function');
  }),
];

// Run tests
async function runTests() {
  console.log('=== Trade Acceptance Service Tests ===\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests ===`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
