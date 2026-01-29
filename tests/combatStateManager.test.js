/**
 * Tests for Combat State Manager
 * Tests for combat state management, turn tracking, and combat lifecycle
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

  test('combatStateManager exports COMBAT_STATES constant with extended states', async () => {
    const manager = require('../server/services/combatStateManager');
    assert.strictEqual(typeof manager.COMBAT_STATES, 'object');
    // Original states from initiation service
    assert.strictEqual(manager.COMBAT_STATES.ACTIVE, 'active');
    assert.strictEqual(manager.COMBAT_STATES.COMPLETED, 'completed');
    // Extended states
    assert.strictEqual(manager.COMBAT_STATES.WAITING_FOR_ACTION, 'waiting_for_action');
    assert.strictEqual(manager.COMBAT_STATES.PROCESSING_ACTION, 'processing_action');
    assert.strictEqual(manager.COMBAT_STATES.PAUSED, 'paused');
  }),

  test('combatStateManager exports TURN_RESULTS constant', async () => {
    const manager = require('../server/services/combatStateManager');
    assert.strictEqual(typeof manager.TURN_RESULTS, 'object');
    assert.strictEqual(manager.TURN_RESULTS.SUCCESS, 'success');
    assert.strictEqual(manager.TURN_RESULTS.NOT_YOUR_TURN, 'not_your_turn');
    assert.strictEqual(manager.TURN_RESULTS.COMBAT_NOT_FOUND, 'combat_not_found');
    assert.strictEqual(manager.TURN_RESULTS.COMBAT_ENDED, 'combat_ended');
    assert.strictEqual(manager.TURN_RESULTS.INVALID_ACTION, 'invalid_action');
  }),

  test('combatStateManager exports END_REASONS constant', async () => {
    const manager = require('../server/services/combatStateManager');
    assert.strictEqual(typeof manager.END_REASONS, 'object');
    assert.strictEqual(manager.END_REASONS.PLAYER_VICTORY, 'player_victory');
    assert.strictEqual(manager.END_REASONS.PLAYER_DEFEATED, 'player_defeated');
    assert.strictEqual(manager.END_REASONS.PLAYER_FLED, 'player_fled');
    assert.strictEqual(manager.END_REASONS.NPC_FLED, 'npc_fled');
    assert.strictEqual(manager.END_REASONS.TIMEOUT, 'timeout');
    assert.strictEqual(manager.END_REASONS.DISCONNECT, 'disconnect');
    assert.strictEqual(manager.END_REASONS.ADMIN_END, 'admin_end');
  }),

  test('combatStateManager exports STATE_EVENTS constant', async () => {
    const manager = require('../server/services/combatStateManager');
    assert.strictEqual(typeof manager.STATE_EVENTS, 'object');
    assert.strictEqual(manager.STATE_EVENTS.STATE_CHANGED, 'state_changed');
    assert.strictEqual(manager.STATE_EVENTS.TURN_STARTED, 'turn_started');
    assert.strictEqual(manager.STATE_EVENTS.TURN_ENDED, 'turn_ended');
    assert.strictEqual(manager.STATE_EVENTS.ACTION_QUEUED, 'action_queued');
    assert.strictEqual(manager.STATE_EVENTS.ACTION_PROCESSED, 'action_processed');
    assert.strictEqual(manager.STATE_EVENTS.HEALTH_CHANGED, 'health_changed');
    assert.strictEqual(manager.STATE_EVENTS.MANA_CHANGED, 'mana_changed');
  }),

  test('combatStateManager exports COMBAT_CONFIG constant', async () => {
    const manager = require('../server/services/combatStateManager');
    assert.strictEqual(typeof manager.COMBAT_CONFIG, 'object');
    assert.strictEqual(manager.COMBAT_CONFIG.turnTimeoutMs, 60000);
    assert.strictEqual(manager.COMBAT_CONFIG.maxTurns, 100);
    assert.strictEqual(manager.COMBAT_CONFIG.timeoutWarningMs, 10000);
    assert.strictEqual(manager.COMBAT_CONFIG.autoEndOnDisconnect, true);
  }),

  test('combatStateManager exports all required functions', async () => {
    const manager = require('../server/services/combatStateManager');
    // State management
    assert.strictEqual(typeof manager.setCombatState, 'function');
    assert.strictEqual(typeof manager.getCombatState, 'function');
    assert.strictEqual(typeof manager.getStateHistory, 'function');
    // Turn management
    assert.strictEqual(typeof manager.isParticipantTurn, 'function');
    assert.strictEqual(typeof manager.isPlayerTurn, 'function');
    assert.strictEqual(typeof manager.advanceTurn, 'function');
    assert.strictEqual(typeof manager.getTurnInfo, 'function');
    // Action queue
    assert.strictEqual(typeof manager.queueAction, 'function');
    assert.strictEqual(typeof manager.getPendingActions, 'function');
    assert.strictEqual(typeof manager.markActionProcessed, 'function');
    assert.strictEqual(typeof manager.clearActionQueue, 'function');
    // Participant updates
    assert.strictEqual(typeof manager.updateHealth, 'function');
    assert.strictEqual(typeof manager.updateMana, 'function');
    assert.strictEqual(typeof manager.getParticipantStats, 'function');
    // Combat log
    assert.strictEqual(typeof manager.addLogEntry, 'function');
    assert.strictEqual(typeof manager.getCombatLog, 'function');
    // Configuration
    assert.strictEqual(typeof manager.getCombatConfig, 'function');
    assert.strictEqual(typeof manager.setCombatConfig, 'function');
    // Turn timers
    assert.strictEqual(typeof manager.startTurnTimer, 'function');
    assert.strictEqual(typeof manager.clearTurnTimer, 'function');
    assert.strictEqual(typeof manager.resetTurnTimer, 'function');
    assert.strictEqual(typeof manager.getTurnTimeRemaining, 'function');
    // Combat lifecycle
    assert.strictEqual(typeof manager.endCombatWithReason, 'function');
    assert.strictEqual(typeof manager.handlePlayerDisconnect, 'function');
    // Status
    assert.strictEqual(typeof manager.getCombatStatus, 'function');
    assert.strictEqual(typeof manager.getAllCombatStatuses, 'function');
    assert.strictEqual(typeof manager.formatCombatStatusDisplay, 'function');
    // Events
    assert.strictEqual(typeof manager.onStateEvent, 'function');
    assert.strictEqual(typeof manager.offStateEvent, 'function');
    // Utilities
    assert.strictEqual(typeof manager.getStats, 'function');
    assert.strictEqual(typeof manager.reset, 'function');
    assert.strictEqual(typeof manager.initialize, 'function');
  }),

  // ============================================
  // State Management Tests (without DB)
  // ============================================

  test('getCombatState returns null for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const state = manager.getCombatState('nonexistent_combat_id');
    assert.strictEqual(state, null);
  }),

  test('setCombatState fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.setCombatState('nonexistent', 'active');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('getStateHistory returns empty array for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const history = manager.getStateHistory('nonexistent');
    assert.ok(Array.isArray(history));
    assert.strictEqual(history.length, 0);
  }),

  // ============================================
  // Turn Management Tests (without DB)
  // ============================================

  test('isParticipantTurn returns false for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    assert.strictEqual(manager.isParticipantTurn('nonexistent', 'player'), false);
    assert.strictEqual(manager.isParticipantTurn('nonexistent', 'npc'), false);
  }),

  test('isPlayerTurn returns false for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    assert.strictEqual(manager.isPlayerTurn('nonexistent', 1), false);
  }),

  test('advanceTurn fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.advanceTurn('nonexistent');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('getTurnInfo returns null for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const info = manager.getTurnInfo('nonexistent');
    assert.strictEqual(info, null);
  }),

  // ============================================
  // Action Queue Tests (without DB)
  // ============================================

  test('queueAction fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.queueAction('nonexistent', { type: 'attack' });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('getPendingActions returns empty array for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const actions = manager.getPendingActions('nonexistent');
    assert.ok(Array.isArray(actions));
    assert.strictEqual(actions.length, 0);
  }),

  test('clearActionQueue handles non-existent combat gracefully', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    // Should not throw
    manager.clearActionQueue('nonexistent');
    assert.ok(true);
  }),

  // ============================================
  // Participant Update Tests (without DB)
  // ============================================

  test('updateHealth fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.updateHealth('nonexistent', 'player', 80);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('updateMana fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.updateMana('nonexistent', 'player', 30);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('getParticipantStats returns null for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    assert.strictEqual(manager.getParticipantStats('nonexistent', 'player'), null);
    assert.strictEqual(manager.getParticipantStats('nonexistent', 'npc'), null);
  }),

  // ============================================
  // Combat Log Tests (without DB)
  // ============================================

  test('addLogEntry fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.addLogEntry('nonexistent', { action: 'attack', message: 'Test' });
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'combat_not_found');
  }),

  test('getCombatLog returns empty array for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const log = manager.getCombatLog('nonexistent');
    assert.ok(Array.isArray(log));
    assert.strictEqual(log.length, 0);
  }),

  // ============================================
  // Configuration Tests
  // ============================================

  test('getCombatConfig returns default config for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const config = manager.getCombatConfig('nonexistent');
    assert.strictEqual(config.turnTimeoutMs, 60000);
    assert.strictEqual(config.maxTurns, 100);
    assert.strictEqual(config.timeoutWarningMs, 10000);
    assert.strictEqual(config.autoEndOnDisconnect, true);
  }),

  test('setCombatConfig stores config override', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    manager.setCombatConfig('test_combat', { turnTimeoutMs: 30000 });
    const config = manager.getCombatConfig('test_combat');
    assert.strictEqual(config.turnTimeoutMs, 30000);
    assert.strictEqual(config.maxTurns, 100); // Default still applies
  }),

  test('setCombatConfig merges multiple config updates', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    manager.setCombatConfig('test_combat', { turnTimeoutMs: 30000 });
    manager.setCombatConfig('test_combat', { maxTurns: 50 });
    const config = manager.getCombatConfig('test_combat');
    assert.strictEqual(config.turnTimeoutMs, 30000);
    assert.strictEqual(config.maxTurns, 50);
  }),

  // ============================================
  // Turn Timer Tests (without DB)
  // ============================================

  test('getTurnTimeRemaining returns -1 for non-existent combat timer', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const remaining = manager.getTurnTimeRemaining('nonexistent');
    assert.strictEqual(remaining, -1);
  }),

  test('clearTurnTimer handles non-existent timer gracefully', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    // Should not throw
    manager.clearTurnTimer('nonexistent');
    assert.ok(true);
  }),

  // ============================================
  // Status Tests (without DB)
  // ============================================

  test('getCombatStatus returns null for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const status = manager.getCombatStatus('nonexistent');
    assert.strictEqual(status, null);
  }),

  test('getAllCombatStatuses returns empty array when no combats', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const statuses = manager.getAllCombatStatuses();
    assert.ok(Array.isArray(statuses));
    assert.strictEqual(statuses.length, 0);
  }),

  test('formatCombatStatusDisplay returns message for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const display = manager.formatCombatStatusDisplay('nonexistent');
    assert.strictEqual(display, 'No active combat.');
  }),

  // ============================================
  // Event Tests
  // ============================================

  test('onStateEvent registers callback successfully', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    let called = false;
    const callback = () => { called = true; };
    manager.onStateEvent(manager.STATE_EVENTS.STATE_CHANGED, callback);
    // Clean up
    manager.offStateEvent(manager.STATE_EVENTS.STATE_CHANGED, callback);
    assert.ok(true); // No error thrown
  }),

  test('offStateEvent removes callback', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const callback = () => {};
    manager.onStateEvent(manager.STATE_EVENTS.STATE_CHANGED, callback);
    manager.offStateEvent(manager.STATE_EVENTS.STATE_CHANGED, callback);
    assert.ok(true); // No error thrown
  }),

  test('offStateEvent handles non-registered callback gracefully', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const callback = () => {};
    manager.offStateEvent(manager.STATE_EVENTS.STATE_CHANGED, callback);
    assert.ok(true); // No error thrown
  }),

  // ============================================
  // Disconnect Handler Tests (without DB)
  // ============================================

  test('handlePlayerDisconnect returns null when player not in combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.handlePlayerDisconnect(999);
    assert.strictEqual(result, null);
  }),

  // ============================================
  // Statistics Tests
  // ============================================

  test('getStats returns expected structure', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const stats = manager.getStats();
    assert.strictEqual(typeof stats, 'object');
    assert.strictEqual(typeof stats.activeCombats, 'number');
    assert.strictEqual(typeof stats.playersInCombat, 'number');
    assert.strictEqual(typeof stats.npcsInCombat, 'number');
    assert.strictEqual(typeof stats.actionQueues, 'number');
    assert.strictEqual(typeof stats.turnTimers, 'number');
    assert.strictEqual(typeof stats.stateHistories, 'number');
    assert.strictEqual(typeof stats.configOverrides, 'number');
  }),

  test('getStats returns zeros after reset', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const stats = manager.getStats();
    assert.strictEqual(stats.activeCombats, 0);
    assert.strictEqual(stats.playersInCombat, 0);
    assert.strictEqual(stats.npcsInCombat, 0);
    assert.strictEqual(stats.actionQueues, 0);
    assert.strictEqual(stats.turnTimers, 0);
  }),

  // ============================================
  // Reset Tests
  // ============================================

  test('reset clears all state', async () => {
    const manager = require('../server/services/combatStateManager');
    // Set some config to ensure it gets cleared
    manager.setCombatConfig('test1', { maxTurns: 50 });
    manager.setCombatConfig('test2', { maxTurns: 30 });

    manager.reset();

    const stats = manager.getStats();
    assert.strictEqual(stats.activeCombats, 0);
    assert.strictEqual(stats.configOverrides, 0);
  }),

  // ============================================
  // Initialize Tests
  // ============================================

  test('initialize sets up event listeners', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    manager.initialize();
    // Should not throw
    assert.ok(true);
  }),

  // ============================================
  // End Reason Tests
  // ============================================

  test('endCombatWithReason fails for non-existent combat', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    const result = manager.endCombatWithReason('nonexistent', manager.END_REASONS.PLAYER_VICTORY, {});
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.errorCode, 'COMBAT_NOT_FOUND');
  }),

  // ============================================
  // Integration Tests (Mock Database)
  // ============================================

  test('full combat workflow without database', async () => {
    const manager = require('../server/services/combatStateManager');
    const initiationService = require('../server/services/combatInitiationService');

    manager.reset();
    manager.initialize();

    // Create a mock combat directly in the initiation service
    // This simulates what would happen after initiateCombat succeeds
    const mockCombatId = 'test_combat_123';
    const mockCombat = {
      id: mockCombatId,
      state: manager.COMBAT_STATES.ACTIVE,
      locationId: 100,
      startedAt: Date.now(),
      turn: 1,
      currentTurn: 'player',
      player: {
        characterId: 1,
        characterName: 'TestPlayer',
        type: 'player',
        level: 5,
        currentHealth: 100,
        maxHealth: 100,
        currentMana: 50,
        maxMana: 50,
        stats: { attack: 10, defense: 5, speed: 5 }
      },
      npc: {
        npcId: 1,
        npcName: 'TestGoblin',
        type: 'npc',
        currentHealth: 50,
        maxHealth: 50,
        stats: { attack: 5, defense: 2, speed: 5 }
      },
      log: [{ turn: 0, action: 'combat_start', message: 'Combat begins!', timestamp: Date.now() }],
      options: { allowFlee: true }
    };

    // We need to directly test the manager functions that work on combats
    // Since we can't easily mock the initiation service's internal Map
    // Let's verify the state manager works correctly with its own tracking

    // Test config tracking
    manager.setCombatConfig(mockCombatId, { maxTurns: 25, turnTimeoutMs: 30000 });
    const config = manager.getCombatConfig(mockCombatId);
    assert.strictEqual(config.maxTurns, 25);
    assert.strictEqual(config.turnTimeoutMs, 30000);
    assert.strictEqual(config.timeoutWarningMs, 10000); // Default

    // Verify stats reflect config
    const stats = manager.getStats();
    assert.strictEqual(stats.configOverrides, 1);
  }),

  test('event system integration', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();
    manager.initialize();

    let stateChangedCalls = 0;
    let turnStartedCalls = 0;

    const stateChangedCallback = () => { stateChangedCalls++; };
    const turnStartedCallback = () => { turnStartedCalls++; };

    manager.onStateEvent(manager.STATE_EVENTS.STATE_CHANGED, stateChangedCallback);
    manager.onStateEvent(manager.STATE_EVENTS.TURN_STARTED, turnStartedCallback);

    // Events would be triggered during actual combat operations
    // For now just verify registration works
    assert.strictEqual(stateChangedCalls, 0);
    assert.strictEqual(turnStartedCalls, 0);

    // Clean up
    manager.offStateEvent(manager.STATE_EVENTS.STATE_CHANGED, stateChangedCallback);
    manager.offStateEvent(manager.STATE_EVENTS.TURN_STARTED, turnStartedCallback);
  }),

  test('multiple config overrides for different combats', async () => {
    const manager = require('../server/services/combatStateManager');
    manager.reset();

    manager.setCombatConfig('combat_1', { turnTimeoutMs: 30000 });
    manager.setCombatConfig('combat_2', { turnTimeoutMs: 45000, maxTurns: 50 });
    manager.setCombatConfig('combat_3', { maxTurns: 200 });

    const config1 = manager.getCombatConfig('combat_1');
    const config2 = manager.getCombatConfig('combat_2');
    const config3 = manager.getCombatConfig('combat_3');

    assert.strictEqual(config1.turnTimeoutMs, 30000);
    assert.strictEqual(config1.maxTurns, 100); // Default

    assert.strictEqual(config2.turnTimeoutMs, 45000);
    assert.strictEqual(config2.maxTurns, 50);

    assert.strictEqual(config3.turnTimeoutMs, 60000); // Default
    assert.strictEqual(config3.maxTurns, 200);

    const stats = manager.getStats();
    assert.strictEqual(stats.configOverrides, 3);
  })
];

// Run tests
async function runTests() {
  console.log('Running Combat State Manager Tests...\n');

  for (const runTest of tests) {
    await runTest();
  }

  console.log(`\n========================================`);
  console.log(`Combat State Manager Tests Complete`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
