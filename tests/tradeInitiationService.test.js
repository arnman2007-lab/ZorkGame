/**
 * Tests for Trade Initiation Service
 * Tests for trade initiation between players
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

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports TRADE_STATES constant', async () => {
    const service = require('../server/services/tradeInitiationService');
    assert.strictEqual(typeof service.TRADE_STATES, 'object');
    assert.strictEqual(service.TRADE_STATES.PENDING, 'pending');
    assert.strictEqual(service.TRADE_STATES.ACTIVE, 'active');
    assert.strictEqual(service.TRADE_STATES.COMPLETED, 'completed');
    assert.strictEqual(service.TRADE_STATES.CANCELLED, 'cancelled');
    assert.strictEqual(service.TRADE_STATES.REJECTED, 'rejected');
    assert.strictEqual(service.TRADE_STATES.EXPIRED, 'expired');
  }),

  test('exports TRADE_RESULTS constant', async () => {
    const service = require('../server/services/tradeInitiationService');
    assert.strictEqual(typeof service.TRADE_RESULTS, 'object');
    assert.strictEqual(service.TRADE_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.TRADE_RESULTS.INVALID_INITIATOR, 'invalid_initiator');
    assert.strictEqual(service.TRADE_RESULTS.INVALID_TARGET, 'invalid_target');
    assert.strictEqual(service.TRADE_RESULTS.SELF_TRADE, 'self_trade');
    assert.strictEqual(service.TRADE_RESULTS.TARGET_NOT_ONLINE, 'target_not_online');
    assert.strictEqual(service.TRADE_RESULTS.NOT_SAME_LOCATION, 'not_same_location');
    assert.strictEqual(service.TRADE_RESULTS.ALREADY_IN_TRADE, 'already_in_trade');
    assert.strictEqual(service.TRADE_RESULTS.TARGET_IN_TRADE, 'target_in_trade');
    assert.strictEqual(service.TRADE_RESULTS.INITIATOR_IN_COMBAT, 'initiator_in_combat');
    assert.strictEqual(service.TRADE_RESULTS.TARGET_IN_COMBAT, 'target_in_combat');
    assert.strictEqual(service.TRADE_RESULTS.TRADE_NOT_FOUND, 'trade_not_found');
    assert.strictEqual(service.TRADE_RESULTS.NOT_PARTICIPANT, 'not_participant');
    assert.strictEqual(service.TRADE_RESULTS.INVALID_STATE, 'invalid_state');
  }),

  test('exports TRADE_EVENTS constant', async () => {
    const service = require('../server/services/tradeInitiationService');
    assert.strictEqual(typeof service.TRADE_EVENTS, 'object');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_REQUESTED, 'trade_requested');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_ACCEPTED, 'trade_accepted');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_REJECTED, 'trade_rejected');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_CANCELLED, 'trade_cancelled');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_COMPLETED, 'trade_completed');
    assert.strictEqual(service.TRADE_EVENTS.TRADE_EXPIRED, 'trade_expired');
  }),

  test('exports DEFAULT_TRADE_TIMEOUT constant', async () => {
    const service = require('../server/services/tradeInitiationService');
    assert.strictEqual(typeof service.DEFAULT_TRADE_TIMEOUT, 'number');
    assert.strictEqual(service.DEFAULT_TRADE_TIMEOUT, 30000);
  }),

  // ============================================
  // Function Export Tests
  // ============================================

  test('exports all required functions', async () => {
    const service = require('../server/services/tradeInitiationService');
    assert.strictEqual(typeof service.initiateTrade, 'function');
    assert.strictEqual(typeof service.acceptTrade, 'function');
    assert.strictEqual(typeof service.rejectTrade, 'function');
    assert.strictEqual(typeof service.cancelTrade, 'function');
    assert.strictEqual(typeof service.expireTrade, 'function');
    assert.strictEqual(typeof service.validateTradeInitiation, 'function');
    assert.strictEqual(typeof service.isCharacterInTrade, 'function');
    assert.strictEqual(typeof service.getCharacterTrade, 'function');
    assert.strictEqual(typeof service.getTradeById, 'function');
    assert.strictEqual(typeof service.getActiveTrades, 'function');
    assert.strictEqual(typeof service.getActiveTradeCount, 'function');
    assert.strictEqual(typeof service.on, 'function');
    assert.strictEqual(typeof service.off, 'function');
    assert.strictEqual(typeof service.getStats, 'function');
    assert.strictEqual(typeof service.reset, 'function');
    assert.strictEqual(typeof service.formatTradeStatus, 'function');
    assert.strictEqual(typeof service.formatTradeInitiationMessage, 'function');
    assert.strictEqual(typeof service.generateTradeId, 'function');
    assert.strictEqual(typeof service._registerTestTrade, 'function');
    assert.strictEqual(typeof service.configure, 'function');
    assert.strictEqual(typeof service.getConfig, 'function');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure updates config', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.configure({ tradeTimeout: 60000 });
    const cfg = service.getConfig();
    assert.strictEqual(cfg.tradeTimeout, 60000);
    service.reset();
  }),

  test('getConfig returns copy of config', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const cfg1 = service.getConfig();
    cfg1.tradeTimeout = 99999;
    const cfg2 = service.getConfig();
    assert.strictEqual(cfg2.tradeTimeout, 30000);
    service.reset();
  }),

  // ============================================
  // Validation Tests
  // ============================================

  test('validateTradeInitiation rejects invalid initiator ID (null)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(null, 2);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_INITIATOR);
  }),

  test('validateTradeInitiation rejects invalid initiator ID (string)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation('abc', 2);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_INITIATOR);
  }),

  test('validateTradeInitiation rejects invalid initiator ID (zero)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(0, 2);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_INITIATOR);
  }),

  test('validateTradeInitiation rejects invalid initiator ID (negative)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(-1, 2);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_INITIATOR);
  }),

  test('validateTradeInitiation rejects invalid initiator ID (float)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1.5, 2);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_INITIATOR);
  }),

  test('validateTradeInitiation rejects invalid target ID (null)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, null);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_TARGET);
  }),

  test('validateTradeInitiation rejects invalid target ID (zero)', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 0);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INVALID_TARGET);
  }),

  test('validateTradeInitiation rejects self-trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 1, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.SELF_TRADE);
  }),

  test('validateTradeInitiation rejects when initiator already in trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service._registerTestTrade({
      id: 'test_trade_1',
      state: 'active',
      initiator: { characterId: 1, characterName: 'Alice' },
      target: { characterId: 3, characterName: 'Charlie' }
    });
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.ALREADY_IN_TRADE);
    service.reset();
  }),

  test('validateTradeInitiation rejects when target already in trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service._registerTestTrade({
      id: 'test_trade_2',
      state: 'active',
      initiator: { characterId: 3, characterName: 'Charlie' },
      target: { characterId: 2, characterName: 'Bob' }
    });
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.TARGET_IN_TRADE);
    service.reset();
  }),

  test('validateTradeInitiation rejects when initiator not online', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: (id) => id === 2,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INITIATOR_NOT_ONLINE);
  }),

  test('validateTradeInitiation rejects when target not online', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: (id) => id === 1,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.TARGET_NOT_ONLINE);
  }),

  test('validateTradeInitiation rejects when initiator in combat', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      isInCombat: (id) => id === 1
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.INITIATOR_IN_COMBAT);
  }),

  test('validateTradeInitiation rejects when target in combat', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      isInCombat: (id) => id === 2
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.TARGET_IN_COMBAT);
  }),

  test('validateTradeInitiation allows combat trades when configured', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.configure({ allowInCombat: true });
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      isInCombat: () => true
    });
    assert.strictEqual(result.valid, true);
    service.reset();
  }),

  test('validateTradeInitiation rejects different locations', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: (id) => id === 1 ? { locationId: 10 } : { locationId: 20 }
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.NOT_SAME_LOCATION);
  }),

  test('validateTradeInitiation rejects when position unknown', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => null
    });
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.result, service.TRADE_RESULTS.NOT_SAME_LOCATION);
  }),

  test('validateTradeInitiation skips location check when not required', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.configure({ requireSameLocation: false });
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true
    });
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.result, service.TRADE_RESULTS.SUCCESS);
    service.reset();
  }),

  test('validateTradeInitiation succeeds with valid params', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.validateTradeInitiation(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.result, service.TRADE_RESULTS.SUCCESS);
    assert.strictEqual(result.initiatorId, 1);
    assert.strictEqual(result.targetId, 2);
  }),

  // ============================================
  // initiateTrade Tests
  // ============================================

  test('initiateTrade creates a pending trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    assert.strictEqual(result.success, true);
    assert.ok(result.tradeId);
    assert.strictEqual(result.trade.state, service.TRADE_STATES.PENDING);
    assert.strictEqual(result.trade.initiator.characterId, 1);
    assert.strictEqual(result.trade.initiator.characterName, 'Alice');
    assert.strictEqual(result.trade.target.characterId, 2);
    assert.strictEqual(result.trade.target.characterName, 'Bob');
    assert.strictEqual(result.trade.locationId, 10);
    assert.ok(result.message.includes('Bob'));
    service.reset();
  }),

  test('initiateTrade registers both characters in trade map', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    assert.strictEqual(service.isCharacterInTrade(1), true);
    assert.strictEqual(service.isCharacterInTrade(2), true);
    assert.strictEqual(service.isCharacterInTrade(3), false);
    service.reset();
  }),

  test('initiateTrade fails validation errors', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.initiateTrade(1, 1, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.SELF_TRADE);
    service.reset();
  }),

  test('initiateTrade uses default character names when no data provided', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.trade.initiator.characterName, 'Character #1');
    assert.strictEqual(result.trade.target.characterName, 'Character #2');
    service.reset();
  }),

  test('initiateTrade emits TRADE_REQUESTED event', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let eventData = null;
    service.on(service.TRADE_EVENTS.TRADE_REQUESTED, (data) => {
      eventData = data;
    });
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    assert.ok(eventData);
    assert.strictEqual(eventData.initiatorId, 1);
    assert.strictEqual(eventData.targetId, 2);
    assert.strictEqual(eventData.initiatorName, 'Alice');
    assert.strictEqual(eventData.targetName, 'Bob');
    assert.ok(eventData.tradeId);
    service.reset();
  }),

  test('initiateTrade increments stats', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    assert.strictEqual(service.getStats().activeTrades, 0);
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    assert.strictEqual(service.getStats().activeTrades, 1);
    assert.strictEqual(service.getStats().playersInTrade, 2);
    service.reset();
  }),

  test('initiateTrade adds log entry', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    const trade = service.getTradeById(result.tradeId);
    assert.ok(trade.log.length > 0);
    assert.strictEqual(trade.log[0].action, 'trade_requested');
    assert.ok(trade.log[0].message.includes('Alice'));
    assert.ok(trade.log[0].message.includes('Bob'));
    service.reset();
  }),

  // ============================================
  // acceptTrade Tests
  // ============================================

  test('acceptTrade transitions trade to ACTIVE', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    const result = service.acceptTrade(initResult.tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.trade.state, service.TRADE_STATES.ACTIVE);
    assert.ok(result.message.includes('Alice'));
    service.reset();
  }),

  test('acceptTrade fails when trade not found', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.acceptTrade('nonexistent', 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.TRADE_NOT_FOUND);
  }),

  test('acceptTrade fails when non-target tries to accept', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const result = service.acceptTrade(initResult.tradeId, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.NOT_PARTICIPANT);
    service.reset();
  }),

  test('acceptTrade fails when trade not pending', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    // Accept first
    service.acceptTrade(initResult.tradeId, 2);
    // Try to accept again
    const result = service.acceptTrade(initResult.tradeId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.INVALID_STATE);
    service.reset();
  }),

  test('acceptTrade emits TRADE_ACCEPTED event', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let eventData = null;
    service.on(service.TRADE_EVENTS.TRADE_ACCEPTED, (data) => {
      eventData = data;
    });
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.acceptTrade(initResult.tradeId, 2);
    assert.ok(eventData);
    assert.strictEqual(eventData.initiatorId, 1);
    assert.strictEqual(eventData.targetId, 2);
    service.reset();
  }),

  test('acceptTrade adds log entry', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    service.acceptTrade(initResult.tradeId, 2);
    const trade = service.getTradeById(initResult.tradeId);
    const lastLog = trade.log[trade.log.length - 1];
    assert.strictEqual(lastLog.action, 'trade_accepted');
    assert.ok(lastLog.message.includes('Bob'));
    service.reset();
  }),

  // ============================================
  // rejectTrade Tests
  // ============================================

  test('rejectTrade removes trade and cleans up', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const result = service.rejectTrade(initResult.tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(service.isCharacterInTrade(1), false);
    assert.strictEqual(service.isCharacterInTrade(2), false);
    assert.strictEqual(service.getTradeById(initResult.tradeId), null);
    assert.strictEqual(service.getActiveTradeCount(), 0);
    service.reset();
  }),

  test('rejectTrade fails when trade not found', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.rejectTrade('nonexistent', 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.TRADE_NOT_FOUND);
  }),

  test('rejectTrade fails when non-target tries to reject', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const result = service.rejectTrade(initResult.tradeId, 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.NOT_PARTICIPANT);
    service.reset();
  }),

  test('rejectTrade fails when trade not pending', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.acceptTrade(initResult.tradeId, 2);
    const result = service.rejectTrade(initResult.tradeId, 2);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.INVALID_STATE);
    service.reset();
  }),

  test('rejectTrade emits TRADE_REJECTED event', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let eventData = null;
    service.on(service.TRADE_EVENTS.TRADE_REJECTED, (data) => {
      eventData = data;
    });
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.rejectTrade(initResult.tradeId, 2);
    assert.ok(eventData);
    assert.strictEqual(eventData.rejectedBy, 2);
    service.reset();
  }),

  // ============================================
  // cancelTrade Tests
  // ============================================

  test('cancelTrade removes pending trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const result = service.cancelTrade(initResult.tradeId, 1);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancelledBy, 1);
    assert.strictEqual(service.isCharacterInTrade(1), false);
    assert.strictEqual(service.isCharacterInTrade(2), false);
    service.reset();
  }),

  test('cancelTrade works for active trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    service.acceptTrade(initResult.tradeId, 2);
    const result = service.cancelTrade(initResult.tradeId, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.cancelledBy, 2);
    assert.strictEqual(result.cancellerName, 'Bob');
    service.reset();
  }),

  test('cancelTrade fails when not a participant', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const result = service.cancelTrade(initResult.tradeId, 3);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.NOT_PARTICIPANT);
    service.reset();
  }),

  test('cancelTrade fails for nonexistent trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.cancelTrade('nonexistent', 1);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.TRADE_RESULTS.TRADE_NOT_FOUND);
  }),

  test('cancelTrade emits TRADE_CANCELLED event', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let eventData = null;
    service.on(service.TRADE_EVENTS.TRADE_CANCELLED, (data) => {
      eventData = data;
    });
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      timeout: 60000
    });
    service.cancelTrade(initResult.tradeId, 1);
    assert.ok(eventData);
    assert.strictEqual(eventData.cancelledBy, 1);
    assert.strictEqual(eventData.cancellerName, 'Alice');
    service.reset();
  }),

  // ============================================
  // expireTrade Tests
  // ============================================

  test('expireTrade removes pending trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.expireTrade(initResult.tradeId);
    assert.strictEqual(service.isCharacterInTrade(1), false);
    assert.strictEqual(service.isCharacterInTrade(2), false);
    assert.strictEqual(service.getTradeById(initResult.tradeId), null);
    service.reset();
  }),

  test('expireTrade ignores non-pending trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.acceptTrade(initResult.tradeId, 2);
    service.expireTrade(initResult.tradeId);
    // Should still be active (not expired)
    assert.strictEqual(service.isCharacterInTrade(1), true);
    assert.strictEqual(service.isCharacterInTrade(2), true);
    service.reset();
  }),

  test('expireTrade emits TRADE_EXPIRED event', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let eventData = null;
    service.on(service.TRADE_EVENTS.TRADE_EXPIRED, (data) => {
      eventData = data;
    });
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.expireTrade(initResult.tradeId);
    assert.ok(eventData);
    assert.strictEqual(eventData.initiatorId, 1);
    assert.strictEqual(eventData.targetId, 2);
    service.reset();
  }),

  test('expireTrade does nothing for nonexistent trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    // Should not throw
    service.expireTrade('nonexistent');
    assert.strictEqual(service.getActiveTradeCount(), 0);
  }),

  // ============================================
  // Trade Lookup Tests
  // ============================================

  test('getCharacterTrade returns trade for participant', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const trade = service.getCharacterTrade(1);
    assert.ok(trade);
    assert.strictEqual(trade.id, initResult.tradeId);
    const trade2 = service.getCharacterTrade(2);
    assert.ok(trade2);
    assert.strictEqual(trade2.id, initResult.tradeId);
    service.reset();
  }),

  test('getCharacterTrade returns null for non-participant', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const trade = service.getCharacterTrade(99);
    assert.strictEqual(trade, null);
  }),

  test('getTradeById returns trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    const trade = service.getTradeById(initResult.tradeId);
    assert.ok(trade);
    assert.strictEqual(trade.id, initResult.tradeId);
    service.reset();
  }),

  test('getTradeById returns null for nonexistent', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const trade = service.getTradeById('nonexistent');
    assert.strictEqual(trade, null);
  }),

  test('getActiveTrades returns summary list', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    const trades = service.getActiveTrades();
    assert.strictEqual(trades.length, 1);
    assert.strictEqual(trades[0].initiator.characterName, 'Alice');
    assert.strictEqual(trades[0].target.characterName, 'Bob');
    assert.strictEqual(trades[0].locationId, 10);
    service.reset();
  }),

  test('getActiveTradeCount returns correct count', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    assert.strictEqual(service.getActiveTradeCount(), 0);
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    assert.strictEqual(service.getActiveTradeCount(), 1);
    service.reset();
  }),

  // ============================================
  // Event System Tests
  // ============================================

  test('on/off manage event listeners', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let called = false;
    const handler = () => { called = true; };
    service.on('test_event', handler);
    // Trigger through trade initiation
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    // The test_event won't fire from initiateTrade, but we can test off
    service.off('test_event', handler);
    service.reset();
  }),

  // ============================================
  // Format Tests
  // ============================================

  test('formatTradeStatus returns info for active trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    const status = service.formatTradeStatus(initResult.tradeId);
    assert.ok(status.includes('TRADE'));
    assert.ok(status.includes('Alice'));
    assert.ok(status.includes('Bob'));
    assert.ok(status.includes('pending'));
    service.reset();
  }),

  test('formatTradeStatus returns message for nonexistent trade', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const status = service.formatTradeStatus('nonexistent');
    assert.strictEqual(status, 'No active trade.');
  }),

  test('formatTradeInitiationMessage formats success message', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const initResult = service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      initiatorData: { name: 'Alice' },
      targetData: { name: 'Bob' },
      timeout: 60000
    });
    const msg = service.formatTradeInitiationMessage(initResult);
    assert.ok(msg.includes('Bob'));
    service.reset();
  }),

  test('formatTradeInitiationMessage formats error message', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const result = service.initiateTrade(1, 1, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 })
    });
    const msg = service.formatTradeInitiationMessage(result);
    assert.ok(msg.includes('yourself'));
    service.reset();
  }),

  test('formatTradeInitiationMessage handles null', async () => {
    const service = require('../server/services/tradeInitiationService');
    const msg = service.formatTradeInitiationMessage(null);
    assert.strictEqual(msg, 'Invalid trade result.');
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears all state', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    assert.strictEqual(service.getActiveTradeCount(), 1);
    service.reset();
    assert.strictEqual(service.getActiveTradeCount(), 0);
    assert.strictEqual(service.isCharacterInTrade(1), false);
    assert.strictEqual(service.isCharacterInTrade(2), false);
    const stats = service.getStats();
    assert.strictEqual(stats.activeTrades, 0);
    assert.strictEqual(stats.playersInTrade, 0);
    assert.strictEqual(stats.pendingTimers, 0);
  }),

  // ============================================
  // _registerTestTrade Tests
  // ============================================

  test('_registerTestTrade registers trade and participants', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service._registerTestTrade({
      id: 'test_trade_1',
      state: 'active',
      initiator: { characterId: 10, characterName: 'TestA' },
      target: { characterId: 20, characterName: 'TestB' }
    });
    assert.strictEqual(service.isCharacterInTrade(10), true);
    assert.strictEqual(service.isCharacterInTrade(20), true);
    const trade = service.getTradeById('test_trade_1');
    assert.ok(trade);
    assert.strictEqual(trade.state, 'active');
    service.reset();
  }),

  test('_registerTestTrade throws without id', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    let threw = false;
    try {
      service._registerTestTrade({ state: 'active' });
    } catch (e) {
      threw = true;
      assert.ok(e.message.includes('id'));
    }
    assert.strictEqual(threw, true);
  }),

  // ============================================
  // generateTradeId Tests
  // ============================================

  test('generateTradeId returns unique IDs', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const id1 = service.generateTradeId();
    const id2 = service.generateTradeId();
    assert.ok(id1.startsWith('trade_'));
    assert.ok(id2.startsWith('trade_'));
    assert.notStrictEqual(id1, id2);
    service.reset();
  }),

  // ============================================
  // getStats Tests
  // ============================================

  test('getStats returns correct stats', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    const stats = service.getStats();
    assert.strictEqual(stats.activeTrades, 0);
    assert.strictEqual(stats.playersInTrade, 0);
    assert.strictEqual(stats.pendingTimers, 0);
  }),

  // ============================================
  // Multiple concurrent trades test
  // ============================================

  test('multiple trades can coexist', async () => {
    const service = require('../server/services/tradeInitiationService');
    service.reset();
    service.initiateTrade(1, 2, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 10 }),
      timeout: 60000
    });
    service.initiateTrade(3, 4, {
      isOnline: () => true,
      getPosition: () => ({ locationId: 20 }),
      timeout: 60000
    });
    assert.strictEqual(service.getActiveTradeCount(), 2);
    assert.strictEqual(service.isCharacterInTrade(1), true);
    assert.strictEqual(service.isCharacterInTrade(2), true);
    assert.strictEqual(service.isCharacterInTrade(3), true);
    assert.strictEqual(service.isCharacterInTrade(4), true);
    service.reset();
  }),
];

// Run all tests
async function runTests() {
  console.log('\n=== Trade Initiation Service Tests ===\n');

  for (const testFn of tests) {
    await testFn();
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed out of ${passed + failed} tests\n`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests();
