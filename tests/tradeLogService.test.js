/**
 * Tests for Trade Log Service
 * Persists trade records for dispute resolution and auditing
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
 * Helper: create a mock completed trade object
 */
function createMockTrade(overrides = {}) {
  const baseTime = Date.now() - 60000; // 1 minute ago
  return {
    id: overrides.id || `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    state: overrides.state || 'completed',
    locationId: overrides.locationId || 1,
    startedAt: overrides.startedAt || baseTime,
    acceptedAt: overrides.acceptedAt || baseTime + 5000,
    endedAt: overrides.endedAt || baseTime + 30000,
    endReason: overrides.endReason || 'completed',
    initiator: {
      characterId: overrides.initiatorId || 1,
      characterName: overrides.initiatorName || 'Alice',
      accepted: overrides.initiatorAccepted !== undefined ? overrides.initiatorAccepted : true,
      offer: {
        items: overrides.initiatorItems || [{ itemId: 10, name: 'Iron Sword', quantity: 1 }],
        currency: overrides.initiatorCurrency !== undefined ? overrides.initiatorCurrency : 500
      }
    },
    target: {
      characterId: overrides.targetId || 2,
      characterName: overrides.targetName || 'Bob',
      accepted: overrides.targetAccepted !== undefined ? overrides.targetAccepted : true,
      offer: {
        items: overrides.targetItems || [{ itemId: 20, name: 'Health Potion', quantity: 3 }],
        currency: overrides.targetCurrency !== undefined ? overrides.targetCurrency : 200
      }
    },
    log: overrides.log || [
      { action: 'trade_requested', message: 'Alice has requested to trade with Bob.', timestamp: baseTime },
      { action: 'trade_accepted', message: 'Bob accepted the trade request.', timestamp: baseTime + 5000 },
      { action: 'trade_completed', message: 'Trade completed successfully.', timestamp: baseTime + 30000 }
    ],
    ...overrides
  };
}

// Test suite
const tests = [
  // ============================================
  // Constants Export Tests
  // ============================================

  test('exports LOG_RESULTS constant', async () => {
    const service = require('../server/services/tradeLogService');
    assert.strictEqual(typeof service.LOG_RESULTS, 'object');
    assert.strictEqual(service.LOG_RESULTS.SUCCESS, 'success');
    assert.strictEqual(service.LOG_RESULTS.LOG_NOT_FOUND, 'log_not_found');
    assert.strictEqual(service.LOG_RESULTS.ALREADY_LOGGED, 'already_logged');
  }),

  test('exports LOG_EVENTS constant', async () => {
    const service = require('../server/services/tradeLogService');
    assert.strictEqual(typeof service.LOG_EVENTS, 'object');
    assert.strictEqual(service.LOG_EVENTS.TRADE_LOGGED, 'trade_logged');
    assert.strictEqual(service.LOG_EVENTS.LOG_PURGED, 'log_purged');
  }),

  test('exports LOG_STATUS constant', async () => {
    const service = require('../server/services/tradeLogService');
    assert.strictEqual(typeof service.LOG_STATUS, 'object');
    assert.strictEqual(service.LOG_STATUS.COMPLETED, 'completed');
    assert.strictEqual(service.LOG_STATUS.CANCELLED, 'cancelled');
    assert.strictEqual(service.LOG_STATUS.REJECTED, 'rejected');
    assert.strictEqual(service.LOG_STATUS.EXPIRED, 'expired');
    assert.strictEqual(service.LOG_STATUS.FAILED, 'failed');
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('configure() updates configuration', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.configure({ maxLogsPerCharacter: 500 });
    const config = service.getConfig();
    assert.strictEqual(config.maxLogsPerCharacter, 500);
  }),

  test('getConfig() returns configuration copy', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const config1 = service.getConfig();
    config1.maxLogsPerCharacter = 9999;
    const config2 = service.getConfig();
    assert.notStrictEqual(config2.maxLogsPerCharacter, 9999);
  }),

  // ============================================
  // logTrade() Tests
  // ============================================

  test('logTrade() creates a log entry for completed trade', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    const result = service.logTrade(trade);

    assert.strictEqual(result.success, true);
    assert.ok(result.logId);
    assert.strictEqual(result.tradeId, trade.id);
    assert.strictEqual(result.status, 'completed');
  }),

  test('logTrade() stores full trade details', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ initiatorCurrency: 1000, targetCurrency: 500 });
    service.logTrade(trade);

    const log = service.getLogByTradeId(trade.id);
    assert.ok(log);
    assert.strictEqual(log.initiator.characterId, 1);
    assert.strictEqual(log.initiator.characterName, 'Alice');
    assert.strictEqual(log.initiator.offer.currency, 1000);
    assert.strictEqual(log.target.characterId, 2);
    assert.strictEqual(log.target.offer.currency, 500);
  }),

  test('logTrade() rejects invalid trade object', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const result = service.logTrade(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOG_RESULTS.INVALID_TRADE_ID);
  }),

  test('logTrade() rejects trade without id', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    delete trade.id;
    const result = service.logTrade(trade);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOG_RESULTS.INVALID_TRADE_ID);
  }),

  test('logTrade() prevents duplicate logging', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade);
    const result = service.logTrade(trade);

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOG_RESULTS.ALREADY_LOGGED);
  }),

  test('logTrade() logs cancelled trade with correct status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ state: 'cancelled', endReason: 'cancelled' });
    const result = service.logTrade(trade);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, 'cancelled');
  }),

  test('logTrade() logs rejected trade with correct status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ state: 'rejected', endReason: 'rejected' });
    const result = service.logTrade(trade);

    assert.strictEqual(result.status, 'rejected');
  }),

  test('logTrade() logs expired trade with correct status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ state: 'expired', endReason: 'expired' });
    const result = service.logTrade(trade);

    assert.strictEqual(result.status, 'expired');
  }),

  test('logTrade() logs failed trade with failReason', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ state: 'active' }); // Still active when failed
    const result = service.logTrade(trade, { failReason: 'validation_failed' });

    assert.strictEqual(result.status, 'failed');
    const log = service.getLogByTradeId(trade.id);
    assert.strictEqual(log.failReason, 'validation_failed');
  }),

  test('logTrade() stores transfer results', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    const transferResults = {
      initiatorToTarget: { items: { success: true }, currency: { success: true } },
      targetToInitiator: { items: { success: true }, currency: { success: true } }
    };
    service.logTrade(trade, { transferResults });

    const log = service.getLogByTradeId(trade.id);
    assert.deepStrictEqual(log.transferResults, transferResults);
  }),

  test('logTrade() stores summary', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    const summary = { totalItemsExchanged: 4, totalCurrencyExchanged: 700 };
    service.logTrade(trade, { summary });

    const log = service.getLogByTradeId(trade.id);
    assert.deepStrictEqual(log.summary, summary);
  }),

  test('logTrade() stores activity log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade);

    const log = service.getLogByTradeId(trade.id);
    assert.ok(log.activityLog);
    assert.strictEqual(log.activityLog.length, 3);
    assert.strictEqual(log.activityLog[0].action, 'trade_requested');
  }),

  test('logTrade() emits TRADE_LOGGED event', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    let eventData = null;
    service.on(service.LOG_EVENTS.TRADE_LOGGED, (data) => {
      eventData = data;
    });

    const trade = createMockTrade();
    service.logTrade(trade);

    assert.ok(eventData);
    assert.strictEqual(eventData.tradeId, trade.id);
    assert.strictEqual(eventData.status, 'completed');
  }),

  // ============================================
  // Query Functions Tests
  // ============================================

  test('getLogByTradeId() returns null for non-existent log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const log = service.getLogByTradeId('nonexistent');
    assert.strictEqual(log, null);
  }),

  test('getLogByTradeId() returns log entry', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade);

    const log = service.getLogByTradeId(trade.id);
    assert.ok(log);
    assert.strictEqual(log.tradeId, trade.id);
  }),

  test('getLogById() returns log by log ID', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    const result = service.logTrade(trade);

    const log = service.getLogById(result.logId);
    assert.ok(log);
    assert.strictEqual(log.id, result.logId);
  }),

  test('getLogsForCharacter() returns empty for unknown character', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const result = service.getLogsForCharacter(999);
    assert.strictEqual(result.success, true);
    assert.deepStrictEqual(result.logs, []);
    assert.strictEqual(result.total, 0);
  }),

  test('getLogsForCharacter() returns error for invalid character ID', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const result = service.getLogsForCharacter(null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOG_RESULTS.INVALID_CHARACTER_ID);
  }),

  test('getLogsForCharacter() returns logs for initiator', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ initiatorId: 5 });
    service.logTrade(trade);

    const result = service.getLogsForCharacter(5);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.logs.length, 1);
    assert.strictEqual(result.total, 1);
  }),

  test('getLogsForCharacter() returns logs for target', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ targetId: 6 });
    service.logTrade(trade);

    const result = service.getLogsForCharacter(6);
    assert.strictEqual(result.logs.length, 1);
  }),

  test('getLogsForCharacter() filters by status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', initiatorId: 10, state: 'completed' }));
    service.logTrade(createMockTrade({ id: 'trade2', initiatorId: 10, state: 'cancelled' }));
    service.logTrade(createMockTrade({ id: 'trade3', initiatorId: 10, state: 'completed' }));

    const result = service.getLogsForCharacter(10, { status: 'completed' });
    assert.strictEqual(result.logs.length, 2);
  }),

  test('getLogsForCharacter() supports pagination', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    for (let i = 0; i < 5; i++) {
      service.logTrade(createMockTrade({
        id: `trade_${i}`,
        initiatorId: 20,
        endedAt: Date.now() - (i * 1000) // Stagger times
      }));
    }

    const result = service.getLogsForCharacter(20, { limit: 2, offset: 1 });
    assert.strictEqual(result.logs.length, 2);
    assert.strictEqual(result.total, 5);
    assert.strictEqual(result.hasMore, true);
  }),

  test('getLogsForCharacter() sorts by endedAt desc by default', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const now = Date.now();
    service.logTrade(createMockTrade({ id: 'old', initiatorId: 30, endedAt: now - 10000 }));
    service.logTrade(createMockTrade({ id: 'new', initiatorId: 30, endedAt: now }));

    const result = service.getLogsForCharacter(30);
    assert.strictEqual(result.logs[0].tradeId, 'new');
  }),

  // ============================================
  // searchLogs() Tests
  // ============================================

  test('searchLogs() returns all logs with no criteria', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1' }));
    service.logTrade(createMockTrade({ id: 'trade2' }));

    const result = service.searchLogs();
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.logs.length, 2);
  }),

  test('searchLogs() filters by characterId (as participant)', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', initiatorId: 100, targetId: 200 }));
    service.logTrade(createMockTrade({ id: 'trade2', initiatorId: 300, targetId: 100 }));
    service.logTrade(createMockTrade({ id: 'trade3', initiatorId: 400, targetId: 500 }));

    const result = service.searchLogs({ characterId: 100 });
    assert.strictEqual(result.logs.length, 2);
  }),

  test('searchLogs() filters by status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', state: 'completed' }));
    service.logTrade(createMockTrade({ id: 'trade2', state: 'cancelled' }));

    const result = service.searchLogs({ status: 'cancelled' });
    assert.strictEqual(result.logs.length, 1);
  }),

  test('searchLogs() filters by date range', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const now = Date.now();
    service.logTrade(createMockTrade({ id: 'old', endedAt: now - 100000 }));
    service.logTrade(createMockTrade({ id: 'new', endedAt: now }));

    const result = service.searchLogs({ startDate: now - 50000 });
    assert.strictEqual(result.logs.length, 1);
    assert.strictEqual(result.logs[0].tradeId, 'new');
  }),

  test('searchLogs() filters by minimum currency', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'small', initiatorCurrency: 100, targetCurrency: 50 }));
    service.logTrade(createMockTrade({ id: 'large', initiatorCurrency: 5000, targetCurrency: 3000 }));

    const result = service.searchLogs({ minCurrency: 1000 });
    assert.strictEqual(result.logs.length, 1);
    assert.strictEqual(result.logs[0].tradeId, 'large');
  }),

  test('searchLogs() filters by location', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', locationId: 10 }));
    service.logTrade(createMockTrade({ id: 'trade2', locationId: 20 }));

    const result = service.searchLogs({ locationId: 10 });
    assert.strictEqual(result.logs.length, 1);
  }),

  test('searchLogs() supports pagination', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    for (let i = 0; i < 10; i++) {
      service.logTrade(createMockTrade({ id: `trade_${i}` }));
    }

    const result = service.searchLogs({ limit: 3, offset: 2 });
    assert.strictEqual(result.logs.length, 3);
    assert.strictEqual(result.total, 10);
    assert.strictEqual(result.hasMore, true);
  }),

  // ============================================
  // getLogsBetweenCharacters() Tests
  // ============================================

  test('getLogsBetweenCharacters() returns empty for no trades', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const result = service.getLogsBetweenCharacters(1, 2);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.logs.length, 0);
  }),

  test('getLogsBetweenCharacters() returns error for missing IDs', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const result = service.getLogsBetweenCharacters(1, null);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, service.LOG_RESULTS.INVALID_CHARACTER_ID);
  }),

  test('getLogsBetweenCharacters() finds trades between two characters', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', initiatorId: 50, targetId: 60 }));
    service.logTrade(createMockTrade({ id: 'trade2', initiatorId: 60, targetId: 50 })); // Reversed
    service.logTrade(createMockTrade({ id: 'trade3', initiatorId: 50, targetId: 70 })); // Different

    const result = service.getLogsBetweenCharacters(50, 60);
    assert.strictEqual(result.logs.length, 2);
  }),

  test('getLogsBetweenCharacters() filters by status', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', initiatorId: 80, targetId: 90, state: 'completed' }));
    service.logTrade(createMockTrade({ id: 'trade2', initiatorId: 80, targetId: 90, state: 'cancelled' }));

    const result = service.getLogsBetweenCharacters(80, 90, { status: 'completed' });
    assert.strictEqual(result.logs.length, 1);
  }),

  // ============================================
  // Format Functions Tests
  // ============================================

  test('formatLogReport() returns detailed report', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade, { summary: { totalItemsExchanged: 4, totalCurrencyExchanged: 700 } });

    const report = service.formatLogReport(trade.id);
    assert.ok(report.includes('TRADE LOG REPORT'));
    assert.ok(report.includes('Alice'));
    assert.ok(report.includes('Bob'));
    assert.ok(report.includes('Iron Sword'));
    assert.ok(report.includes('Health Potion'));
    assert.ok(report.includes('500 copper'));
    assert.ok(report.includes('COMPLETED'));
    assert.ok(report.includes('ACTIVITY LOG'));
  }),

  test('formatLogReport() returns not found message for missing log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const report = service.formatLogReport('nonexistent');
    assert.strictEqual(report, 'Trade log not found.');
  }),

  test('formatLogSummary() returns brief summary', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade);

    const log = service.getLogByTradeId(trade.id);
    const summary = service.formatLogSummary(log);

    assert.ok(summary.includes('Alice'));
    assert.ok(summary.includes('Bob'));
    assert.ok(summary.includes('COMPLETED'));
    assert.ok(summary.includes('items'));
    assert.ok(summary.includes('copper'));
  }),

  test('formatLogSummary() handles invalid log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const summary = service.formatLogSummary(null);
    assert.strictEqual(summary, 'Invalid log entry.');
  }),

  // ============================================
  // Maintenance Functions Tests
  // ============================================

  test('deleteLog() removes log entry', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    service.logTrade(trade);

    const deleted = service.deleteLog(trade.id);
    assert.strictEqual(deleted, true);

    const log = service.getLogByTradeId(trade.id);
    assert.strictEqual(log, null);
  }),

  test('deleteLog() removes from character index', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ initiatorId: 100, targetId: 200 });
    service.logTrade(trade);
    service.deleteLog(trade.id);

    const initiatorLogs = service.getLogsForCharacter(100);
    const targetLogs = service.getLogsForCharacter(200);

    assert.strictEqual(initiatorLogs.logs.length, 0);
    assert.strictEqual(targetLogs.logs.length, 0);
  }),

  test('deleteLog() returns false for non-existent log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const deleted = service.deleteLog('nonexistent');
    assert.strictEqual(deleted, false);
  }),

  test('purgeOldLogs() removes logs older than retention period', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    // Set short retention for testing
    service.configure({ logRetentionDays: 1 });

    // Create an old log (manually set loggedAt)
    const trade = createMockTrade({ id: 'old_trade' });
    service.logTrade(trade);

    // Manually backdate the log
    const log = service.getLogByTradeId(trade.id);
    log.loggedAt = Date.now() - (2 * 24 * 60 * 60 * 1000); // 2 days ago

    // Create a new log
    service.logTrade(createMockTrade({ id: 'new_trade' }));

    const result = service.purgeOldLogs();
    assert.strictEqual(result.purged, 1);
    assert.strictEqual(result.remaining, 1);
  }),

  test('purgeOldLogs() does nothing when retention is 0', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.configure({ logRetentionDays: 0 });
    service.logTrade(createMockTrade({ id: 'trade1' }));

    const result = service.purgeOldLogs();
    assert.strictEqual(result.purged, 0);
    assert.strictEqual(result.remaining, 1);
  }),

  test('enforces maxLogsPerCharacter', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.configure({ maxLogsPerCharacter: 3 });

    // Create 5 trades for same initiator
    for (let i = 0; i < 5; i++) {
      const endedAt = Date.now() - ((5 - i) * 1000); // Older first
      service.logTrade(createMockTrade({
        id: `trade_${i}`,
        initiatorId: 999,
        endedAt
      }));
    }

    const result = service.getLogsForCharacter(999);
    assert.strictEqual(result.logs.length, 3);
    // Should keep the 3 most recent
    assert.ok(result.logs.some(l => l.tradeId === 'trade_4'));
    assert.ok(result.logs.some(l => l.tradeId === 'trade_3'));
    assert.ok(result.logs.some(l => l.tradeId === 'trade_2'));
  }),

  // ============================================
  // Stats Tests
  // ============================================

  test('getStats() returns statistics', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1', state: 'completed' }));
    service.logTrade(createMockTrade({ id: 'trade2', state: 'cancelled' }));
    service.logTrade(createMockTrade({ id: 'trade3', state: 'completed', initiatorId: 100 }));

    const stats = service.getStats();
    assert.strictEqual(stats.totalLogs, 3);
    assert.strictEqual(stats.byStatus.completed, 2);
    assert.strictEqual(stats.byStatus.cancelled, 1);
  }),

  // ============================================
  // Event Tests
  // ============================================

  test('on() and off() manage event listeners', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    let callCount = 0;
    const listener = () => { callCount++; };

    service.on(service.LOG_EVENTS.TRADE_LOGGED, listener);
    service.logTrade(createMockTrade({ id: 'trade1' }));
    assert.strictEqual(callCount, 1);

    service.off(service.LOG_EVENTS.TRADE_LOGGED, listener);
    service.logTrade(createMockTrade({ id: 'trade2' }));
    assert.strictEqual(callCount, 1); // Should not have increased
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset() clears all state', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    service.logTrade(createMockTrade({ id: 'trade1' }));
    service.configure({ maxLogsPerCharacter: 999 });

    service.reset();

    const stats = service.getStats();
    assert.strictEqual(stats.totalLogs, 0);

    const config = service.getConfig();
    assert.strictEqual(config.maxLogsPerCharacter, 1000); // Default
  }),

  // ============================================
  // Edge Cases
  // ============================================

  test('handles trade with empty offers', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({
      initiatorItems: [],
      initiatorCurrency: 0,
      targetItems: [],
      targetCurrency: 0
    });

    const result = service.logTrade(trade);
    assert.strictEqual(result.success, true);

    const log = service.getLogByTradeId(trade.id);
    assert.strictEqual(log.initiator.offer.items.length, 0);
    assert.strictEqual(log.initiator.offer.currency, 0);
  }),

  test('handles trade with no activity log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ log: [] });
    const result = service.logTrade(trade);

    assert.strictEqual(result.success, true);
    const log = service.getLogByTradeId(trade.id);
    assert.deepStrictEqual(log.activityLog, []);
  }),

  test('handles trade with undefined offer', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade();
    trade.initiator.offer = undefined;
    trade.target.offer = undefined;

    const result = service.logTrade(trade);
    assert.strictEqual(result.success, true);

    const log = service.getLogByTradeId(trade.id);
    assert.deepStrictEqual(log.initiator.offer.items, []);
    assert.strictEqual(log.initiator.offer.currency, 0);
  }),

  test('stores cancelledBy information', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({
      state: 'cancelled',
      cancelledBy: 1,
      endReason: 'cancelled'
    });

    service.logTrade(trade);
    const log = service.getLogByTradeId(trade.id);
    assert.strictEqual(log.cancelledBy, 1);
  }),

  test('preserves locationId in log', async () => {
    const service = require('../server/services/tradeLogService');
    service.reset();

    const trade = createMockTrade({ locationId: 42 });
    service.logTrade(trade);

    const log = service.getLogByTradeId(trade.id);
    assert.strictEqual(log.locationId, 42);
  }),
];

// Run tests
async function runTests() {
  console.log('Trade Log Service Tests\n');

  for (const runTest of tests) {
    await runTest();
  }

  console.log(`\n${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
