/**
 * Tests for Trade Cancellation Service
 * Handles comprehensive trade cancellation logic including auto-cancellation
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
 * Helper: create a pending trade
 */
function createPendingTrade(tradeInitiationService, initiatorId = 1, targetId = 2) {
  const tradeOptions = {
    isOnline: () => true,
    getPosition: () => ({ locationId: 1 }),
    isInCombat: () => false,
    initiatorData: { name: 'Alice' },
    targetData: { name: 'Bob' }
  };
  const result = tradeInitiationService.initiateTrade(initiatorId, targetId, tradeOptions);
  return result.tradeId;
}

/**
 * Helper: create an active trade
 */
function createActiveTrade(tradeInitiationService, initiatorId = 1, targetId = 2) {
  const tradeId = createPendingTrade(tradeInitiationService, initiatorId, targetId);
  tradeInitiationService.acceptTrade(tradeId, targetId);
  return tradeId;
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports CANCELLATION_REASONS constant', async () => {
    const service = require('../server/services/tradeCancellationService');
    assert.strictEqual(typeof service.CANCELLATION_REASONS, 'object');
    assert.strictEqual(service.CANCELLATION_REASONS.EXPLICIT, 'explicit');
    assert.strictEqual(service.CANCELLATION_REASONS.DISCONNECT, 'disconnect');
    assert.strictEqual(service.CANCELLATION_REASONS.MOVEMENT, 'movement');
    assert.strictEqual(service.CANCELLATION_REASONS.TIMEOUT, 'timeout');
    assert.strictEqual(service.CANCELLATION_REASONS.SYSTEM, 'system');
    assert.strictEqual(service.CANCELLATION_REASONS.COMBAT, 'combat');
    assert.strictEqual(service.CANCELLATION_REASONS.LOGOUT, 'logout');
    assert.strictEqual(service.CANCELLATION_REASONS.OTHER_PARTY_DISCONNECT, 'other_party_disconnect');
  }),

  test('exports CANCELLATION_RESULTS constant', async () => {
    const service = require('../server/services/tradeCancellationService');
    assert.strictEqual(typeof service.CANCELLATION_RESULTS, 'object');
    assert.strictEqual(service.CANCELLATION_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.CANCELLATION_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.CANCELLATION_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.CANCELLATION_RESULTS.INVALID_STATE, 'invalid_state');
    assert.strictEqual(service.CANCELLATION_RESULTS.ALREADY_ENDED, 'already_ended');
  }),

  test('exports CANCELLATION_EVENTS constant', async () => {
    const service = require('../server/services/tradeCancellationService');
    assert.strictEqual(typeof service.CANCELLATION_EVENTS, 'object');
    assert.strictEqual(service.CANCELLATION_EVENTS.TRADE_CANCELLING, 'trade_cancelling');
    assert.strictEqual(service.CANCELLATION_EVENTS.TRADE_CANCELLED, 'trade_cancelled');
    assert.strictEqual(service.CANCELLATION_EVENTS.AUTO_CANCELLED, 'auto_cancelled');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('has default configuration', async () => {
    const service = require('../server/services/tradeCancellationService');
    service.reset();

    const config = service.getConfig();
    assert.strictEqual(config.cancelOnDisconnect, true);
    assert.strictEqual(config.cancelOnMovement, true);
    assert.strictEqual(config.cancelOnCombat, true);
    assert.strictEqual(config.activeTradeTimeout, 5 * 60 * 1000);
    assert.strictEqual(config.notifyBothParties, true);

    service.reset();
  }),

  test('configure() updates settings', async () => {
    const service = require('../server/services/tradeCancellationService');
    service.reset();

    service.configure({
      cancelOnDisconnect: false,
      activeTradeTimeout: 10 * 60 * 1000
    });

    const config = service.getConfig();
    assert.strictEqual(config.cancelOnDisconnect, false);
    assert.strictEqual(config.activeTradeTimeout, 10 * 60 * 1000);
    assert.strictEqual(config.cancelOnMovement, true); // unchanged

    service.reset();
  }),

  test('getConfig() returns a copy of current config', async () => {
    const service = require('../server/services/tradeCancellationService');
    service.reset();

    const cfg1 = service.getConfig();
    cfg1.cancelOnDisconnect = false;
    const cfg2 = service.getConfig();
    assert.strictEqual(cfg2.cancelOnDisconnect, true); // original unchanged

    service.reset();
  }),

  // ============================================
  // cancelTrade Tests
  // ============================================

  test('cancelTrade cancels a pending trade with explicit reason', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    const result = service.cancelTrade(tradeId, 1, service.CANCELLATION_REASONS.EXPLICIT);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.tradeId, tradeId);
    assert.strictEqual(result.cancelledBy, 1);
    assert.strictEqual(result.cancellerName, 'Alice');
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.EXPLICIT);
    assert.ok(result.reasonMessage.includes('Alice cancelled the trade'));

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelTrade cancels an active trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createActiveTrade(tradeInitiationService);

    const trade = tradeInitiationService.getTradeById(tradeId);
    assert.strictEqual(trade.state, tradeInitiationService.TRADE_STATES.ACTIVE);

    const result = service.cancelTrade(tradeId, 2, service.CANCELLATION_REASONS.EXPLICIT);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancellerName, 'Bob');

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelTrade fails if trade not found', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.cancelTrade('nonexistent_trade', 1);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.CANCELLATION_RESULTS.TRADE_NOT_FOUND);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelTrade fails if character is not a participant', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    const result = service.cancelTrade(tradeId, 999);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.CANCELLATION_RESULTS.NOT_PARTICIPANT);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelTrade fails if trade already ended', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    // Cancel once
    service.cancelTrade(tradeId, 1);

    // Try to cancel again
    const result = service.cancelTrade(tradeId, 1);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.CANCELLATION_RESULTS.TRADE_NOT_FOUND);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // cancelTradeByCharacter Tests
  // ============================================

  test('cancelTradeByCharacter cancels trade by character ID', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.cancelTradeByCharacter(1);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancellerName, 'Alice');

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelTradeByCharacter fails if character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.cancelTradeByCharacter(999);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.CANCELLATION_RESULTS.TRADE_NOT_FOUND);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // handleDisconnect Tests
  // ============================================

  test('handleDisconnect auto-cancels trade on disconnect', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.handleDisconnect(1);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.DISCONNECT);
    assert.ok(result.reasonMessage.includes('disconnected'));

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleDisconnect returns null if character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.handleDisconnect(999);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleDisconnect respects cancelOnDisconnect config', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    service.configure({ cancelOnDisconnect: false });
    createPendingTrade(tradeInitiationService);

    const result = service.handleDisconnect(1);
    assert.strictEqual(result, null);

    // Trade should still exist
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), true);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleDisconnect emits AUTO_CANCELLED event', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    let eventData = null;
    service.on(service.CANCELLATION_EVENTS.AUTO_CANCELLED, (data) => {
      eventData = data;
    });

    service.handleDisconnect(1);

    assert.ok(eventData);
    assert.strictEqual(eventData.reason, service.CANCELLATION_REASONS.DISCONNECT);
    assert.strictEqual(eventData.characterId, 1);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // handleMovement Tests
  // ============================================

  test('handleMovement auto-cancels trade on movement', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.handleMovement(1, 100, 101);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.MOVEMENT);
    assert.ok(result.reasonMessage.includes('moved away'));

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleMovement does not cancel if location unchanged', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.handleMovement(1, 100, 100);

    assert.strictEqual(result, null);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), true);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleMovement returns null if character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.handleMovement(999, 100, 101);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleMovement respects cancelOnMovement config', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    service.configure({ cancelOnMovement: false });
    createPendingTrade(tradeInitiationService);

    const result = service.handleMovement(1, 100, 101);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // handleCombatStart Tests
  // ============================================

  test('handleCombatStart auto-cancels trade on combat start', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.handleCombatStart(1);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.COMBAT);
    assert.ok(result.reasonMessage.includes('entered combat'));

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleCombatStart returns null if character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.handleCombatStart(999);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleCombatStart respects cancelOnCombat config', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    service.configure({ cancelOnCombat: false });
    createPendingTrade(tradeInitiationService);

    const result = service.handleCombatStart(1);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // handleLogout Tests
  // ============================================

  test('handleLogout auto-cancels trade on logout', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.handleLogout(1);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.LOGOUT);
    assert.ok(result.reasonMessage.includes('logged out'));

    service.reset();
    tradeInitiationService.reset();
  }),

  test('handleLogout returns null if character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.handleLogout(999);
    assert.strictEqual(result, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // systemCancel Tests
  // ============================================

  test('systemCancel cancels trade with system reason', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    const result = service.systemCancel(tradeId, 'Admin intervention');

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.reason, service.CANCELLATION_REASONS.SYSTEM);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('systemCancel fails if trade not found', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.systemCancel('nonexistent_trade');

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.CANCELLATION_RESULTS.TRADE_NOT_FOUND);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // cancelAllTrades Tests
  // ============================================

  test('cancelAllTrades cancels all active trades', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    // Create multiple trades
    createPendingTrade(tradeInitiationService, 1, 2);
    createPendingTrade(tradeInitiationService, 3, 4);

    assert.strictEqual(tradeInitiationService.getActiveTradeCount(), 2);

    const result = service.cancelAllTrades('Server shutdown');

    assert.strictEqual(result.total, 2);
    assert.strictEqual(result.cancelled, 2);
    assert.strictEqual(result.failed, 0);
    assert.strictEqual(tradeInitiationService.getActiveTradeCount(), 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('cancelAllTrades returns empty result if no trades', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.cancelAllTrades();

    assert.strictEqual(result.total, 0);
    assert.strictEqual(result.cancelled, 0);
    assert.strictEqual(result.failed, 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // canCancelTrade Tests
  // ============================================

  test('canCancelTrade returns true for character in cancellable trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    const result = service.canCancelTrade(1);

    assert.strictEqual(result.canCancel, true);
    assert.strictEqual(result.reason, null);
    assert.ok(result.trade);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('canCancelTrade returns false for character not in trade', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const result = service.canCancelTrade(999);

    assert.strictEqual(result.canCancel, false);
    assert.ok(result.reason.includes('not in a trade'));
    assert.strictEqual(result.trade, null);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Event System Tests
  // ============================================

  test('emits TRADE_CANCELLING event before cancellation', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    let eventData = null;
    service.on(service.CANCELLATION_EVENTS.TRADE_CANCELLING, (data) => {
      eventData = data;
    });

    service.cancelTrade(tradeId, 1);

    assert.ok(eventData);
    assert.strictEqual(eventData.tradeId, tradeId);
    assert.strictEqual(eventData.characterId, 1);
    assert.strictEqual(eventData.characterName, 'Alice');

    service.reset();
    tradeInitiationService.reset();
  }),

  test('emits TRADE_CANCELLED event after cancellation', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    let eventData = null;
    service.on(service.CANCELLATION_EVENTS.TRADE_CANCELLED, (data) => {
      eventData = data;
    });

    service.cancelTrade(tradeId, 1);

    assert.ok(eventData);
    assert.strictEqual(eventData.tradeId, tradeId);
    assert.strictEqual(eventData.characterId, 1);
    assert.strictEqual(eventData.otherPartyId, 2);
    assert.strictEqual(eventData.reason, service.CANCELLATION_REASONS.EXPLICIT);
    assert.strictEqual(eventData.wasAuto, false);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('marks wasAuto true for auto-cancellations', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    let eventData = null;
    service.on(service.CANCELLATION_EVENTS.TRADE_CANCELLED, (data) => {
      eventData = data;
    });

    service.handleDisconnect(1);

    assert.strictEqual(eventData.wasAuto, true);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('supports removing event listeners', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    let callCount = 0;
    const callback = () => { callCount++; };

    service.on(service.CANCELLATION_EVENTS.TRADE_CANCELLED, callback);
    service.off(service.CANCELLATION_EVENTS.TRADE_CANCELLED, callback);

    const tradeId = createPendingTrade(tradeInitiationService);
    service.cancelTrade(tradeId, 1);

    assert.strictEqual(callCount, 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Timer Tests
  // ============================================

  test('startActiveTradeTimer does not start if timeout is 0', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    service.configure({ activeTradeTimeout: 0 });
    const tradeId = createActiveTrade(tradeInitiationService);

    service.startActiveTradeTimer(tradeId);

    const stats = service.getStats();
    assert.strictEqual(stats.activeTimers, 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('clearActiveTradeTimer clears existing timer', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    service.configure({ activeTradeTimeout: 60000 });
    const tradeId = createActiveTrade(tradeInitiationService);

    service.startActiveTradeTimer(tradeId);
    assert.strictEqual(service.getStats().activeTimers, 1);

    service.clearActiveTradeTimer(tradeId);
    assert.strictEqual(service.getStats().activeTimers, 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // getReasonMessage Tests
  // ============================================

  test('getReasonMessage returns appropriate message for each reason', async () => {
    const service = require('../server/services/tradeCancellationService');
    const name = 'Alice';

    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.EXPLICIT, name).includes('cancelled the trade'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.DISCONNECT, name).includes('disconnected'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.MOVEMENT, name).includes('moved away'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.TIMEOUT, name).includes('timed out'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.SYSTEM, name).includes('system'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.COMBAT, name).includes('combat'));
    assert.ok(service.getReasonMessage(service.CANCELLATION_REASONS.LOGOUT, name).includes('logged out'));
    assert.strictEqual(service.getReasonMessage('unknown', name), 'Trade cancelled.');
  }),

  // ============================================
  // formatCancellationResult Tests
  // ============================================

  test('formatCancellationResult formats successful cancellation', async () => {
    const service = require('../server/services/tradeCancellationService');

    const result = {
      success: true,
      reasonMessage: 'Alice cancelled the trade.'
    };

    const formatted = service.formatCancellationResult(result);
    assert.strictEqual(formatted, 'Alice cancelled the trade.');
  }),

  test('formatCancellationResult formats failed cancellation', async () => {
    const service = require('../server/services/tradeCancellationService');

    const result = {
      success: false,
      error: 'Trade not found'
    };

    const formatted = service.formatCancellationResult(result);
    assert.strictEqual(formatted, 'Trade not found');
  }),

  test('formatCancellationResult handles null result', async () => {
    const service = require('../server/services/tradeCancellationService');

    const formatted = service.formatCancellationResult(null);
    assert.strictEqual(formatted, 'No cancellation result.');
  }),

  // ============================================
  // getStats Tests
  // ============================================

  test('getStats returns service stats', async () => {
    const service = require('../server/services/tradeCancellationService');
    service.reset();

    const stats = service.getStats();

    assert.ok('activeTimers' in stats);
    assert.ok('config' in stats);
    assert.strictEqual(stats.activeTimers, 0);

    service.reset();
  }),

  // ============================================
  // reset Tests
  // ============================================

  test('reset() clears all state', async () => {
    const service = require('../server/services/tradeCancellationService');
    service.reset();

    // Modify config
    service.configure({ cancelOnDisconnect: false });

    // Add event listener
    let callCount = 0;
    const callback = () => { callCount++; };
    service.on(service.CANCELLATION_EVENTS.TRADE_CANCELLED, callback);

    // Reset
    service.reset();

    // Config should be back to defaults
    const config = service.getConfig();
    assert.strictEqual(config.cancelOnDisconnect, true);

    // Event listener should be cleared (test by triggering through a new trade)
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    tradeInitiationService.reset();
    const tradeId = createPendingTrade(tradeInitiationService);
    service.cancelTrade(tradeId, 1);
    assert.strictEqual(callCount, 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  // ============================================
  // Integration Tests
  // ============================================

  test('properly cleans up trade from initiation service', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    createPendingTrade(tradeInitiationService);

    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), true);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), true);
    assert.strictEqual(tradeInitiationService.getActiveTradeCount(), 1);

    service.cancelTradeByCharacter(1);

    assert.strictEqual(tradeInitiationService.isCharacterInTrade(1), false);
    assert.strictEqual(tradeInitiationService.isCharacterInTrade(2), false);
    assert.strictEqual(tradeInitiationService.getActiveTradeCount(), 0);

    service.reset();
    tradeInitiationService.reset();
  }),

  test('emits initiation service events as well', async () => {
    const service = require('../server/services/tradeCancellationService');
    const tradeInitiationService = require('../server/services/tradeInitiationService');
    service.reset();
    tradeInitiationService.reset();

    const tradeId = createPendingTrade(tradeInitiationService);

    let initServiceEventFired = false;
    tradeInitiationService.on(tradeInitiationService.TRADE_EVENTS.TRADE_CANCELLED, () => {
      initServiceEventFired = true;
    });

    service.cancelTrade(tradeId, 1);

    assert.strictEqual(initServiceEventFired, true);

    service.reset();
    tradeInitiationService.reset();
  }),
];

// Run all tests
async function runTests() {
  console.log('=== Trade Cancellation Service Tests ===\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
