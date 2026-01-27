/**
 * Tests for Player Action Queue System
 */

const playerActionQueue = require('../server/services/playerActionQueue');
const {
  ACTION_TYPES,
  ACTION_PRIORITIES,
  ACTION_STATES,
  QUEUE_EVENTS
} = playerActionQueue;

// Test counters
let passed = 0;
let failed = 0;

// Test helper
function test(description, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Async test helper
async function asyncTest(description, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${description}`);
  } catch (error) {
    failed++;
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
  }
}

// Assert helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Reset service before each test group
function resetService() {
  playerActionQueue.reset();
}

console.log('\n=== Player Action Queue Tests ===\n');

// ============================================
// Module Structure Tests
// ============================================
console.log('--- Module Structure Tests ---');

test('exports ACTION_TYPES constant', () => {
  assert(typeof ACTION_TYPES === 'object', 'ACTION_TYPES should be an object');
  assert(ACTION_TYPES.MOVEMENT === 'movement', 'Should have MOVEMENT type');
  assert(ACTION_TYPES.COMBAT === 'combat', 'Should have COMBAT type');
  assert(ACTION_TYPES.ITEM === 'item', 'Should have ITEM type');
  assert(ACTION_TYPES.CHAT === 'chat', 'Should have CHAT type');
  assert(ACTION_TYPES.SKILL === 'skill', 'Should have SKILL type');
  assert(ACTION_TYPES.INTERACTION === 'interaction', 'Should have INTERACTION type');
  assert(ACTION_TYPES.TRADE === 'trade', 'Should have TRADE type');
  assert(ACTION_TYPES.CRAFT === 'craft', 'Should have CRAFT type');
  assert(ACTION_TYPES.QUEST === 'quest', 'Should have QUEST type');
  assert(ACTION_TYPES.SYSTEM === 'system', 'Should have SYSTEM type');
});

test('exports ACTION_PRIORITIES constant', () => {
  assert(typeof ACTION_PRIORITIES === 'object', 'ACTION_PRIORITIES should be an object');
  assert(ACTION_PRIORITIES.CRITICAL === 100, 'CRITICAL should be 100');
  assert(ACTION_PRIORITIES.HIGH === 75, 'HIGH should be 75');
  assert(ACTION_PRIORITIES.NORMAL === 50, 'NORMAL should be 50');
  assert(ACTION_PRIORITIES.LOW === 25, 'LOW should be 25');
  assert(ACTION_PRIORITIES.BACKGROUND === 0, 'BACKGROUND should be 0');
});

test('exports ACTION_STATES constant', () => {
  assert(typeof ACTION_STATES === 'object', 'ACTION_STATES should be an object');
  assert(ACTION_STATES.PENDING === 'pending', 'Should have PENDING state');
  assert(ACTION_STATES.PROCESSING === 'processing', 'Should have PROCESSING state');
  assert(ACTION_STATES.COMPLETED === 'completed', 'Should have COMPLETED state');
  assert(ACTION_STATES.FAILED === 'failed', 'Should have FAILED state');
  assert(ACTION_STATES.CANCELLED === 'cancelled', 'Should have CANCELLED state');
  assert(ACTION_STATES.EXPIRED === 'expired', 'Should have EXPIRED state');
});

test('exports QUEUE_EVENTS constant', () => {
  assert(typeof QUEUE_EVENTS === 'object', 'QUEUE_EVENTS should be an object');
  assert(QUEUE_EVENTS.ACTION_QUEUED === 'action_queued', 'Should have ACTION_QUEUED event');
  assert(QUEUE_EVENTS.ACTION_STARTED === 'action_started', 'Should have ACTION_STARTED event');
  assert(QUEUE_EVENTS.ACTION_COMPLETED === 'action_completed', 'Should have ACTION_COMPLETED event');
  assert(QUEUE_EVENTS.ACTION_FAILED === 'action_failed', 'Should have ACTION_FAILED event');
  assert(QUEUE_EVENTS.ACTION_CANCELLED === 'action_cancelled', 'Should have ACTION_CANCELLED event');
  assert(QUEUE_EVENTS.ACTION_EXPIRED === 'action_expired', 'Should have ACTION_EXPIRED event');
  assert(QUEUE_EVENTS.QUEUE_CLEARED === 'queue_cleared', 'Should have QUEUE_CLEARED event');
  assert(QUEUE_EVENTS.RATE_LIMITED === 'rate_limited', 'Should have RATE_LIMITED event');
  assert(QUEUE_EVENTS.QUEUE_PAUSED === 'queue_paused', 'Should have QUEUE_PAUSED event');
  assert(QUEUE_EVENTS.QUEUE_RESUMED === 'queue_resumed', 'Should have QUEUE_RESUMED event');
});

test('exports configure function', () => {
  assert(typeof playerActionQueue.configure === 'function', 'configure should be a function');
});

test('exports reset function', () => {
  assert(typeof playerActionQueue.reset === 'function', 'reset should be a function');
});

test('exports getConfig function', () => {
  assert(typeof playerActionQueue.getConfig === 'function', 'getConfig should be a function');
});

test('exports queueAction function', () => {
  assert(typeof playerActionQueue.queueAction === 'function', 'queueAction should be a function');
});

test('exports getNextAction function', () => {
  assert(typeof playerActionQueue.getNextAction === 'function', 'getNextAction should be a function');
});

test('exports completeAction function', () => {
  assert(typeof playerActionQueue.completeAction === 'function', 'completeAction should be a function');
});

test('exports failAction function', () => {
  assert(typeof playerActionQueue.failAction === 'function', 'failAction should be a function');
});

test('exports cancelAction function', () => {
  assert(typeof playerActionQueue.cancelAction === 'function', 'cancelAction should be a function');
});

test('exports getQueueInfo function', () => {
  assert(typeof playerActionQueue.getQueueInfo === 'function', 'getQueueInfo should be a function');
});

test('exports clearQueue function', () => {
  assert(typeof playerActionQueue.clearQueue === 'function', 'clearQueue should be a function');
});

test('exports pauseQueue function', () => {
  assert(typeof playerActionQueue.pauseQueue === 'function', 'pauseQueue should be a function');
});

test('exports resumeQueue function', () => {
  assert(typeof playerActionQueue.resumeQueue === 'function', 'resumeQueue should be a function');
});

test('exports checkRateLimit function', () => {
  assert(typeof playerActionQueue.checkRateLimit === 'function', 'checkRateLimit should be a function');
});

test('exports getStats function', () => {
  assert(typeof playerActionQueue.getStats === 'function', 'getStats should be a function');
});

// ============================================
// Configuration Tests
// ============================================
console.log('\n--- Configuration Tests ---');
resetService();

test('getConfig returns default configuration', () => {
  const config = playerActionQueue.getConfig();
  assert(config.maxQueueSize === 50, 'Default maxQueueSize should be 50');
  assert(config.defaultTimeout === 30000, 'Default timeout should be 30000');
  assert(config.rateLimitWindow === 1000, 'Default rateLimitWindow should be 1000');
  assert(config.rateLimitActions === 10, 'Default rateLimitActions should be 10');
  assert(config.enableRateLimit === true, 'Rate limiting should be enabled by default');
  assert(config.autoProcessQueue === true, 'Auto processing should be enabled by default');
});

test('configure updates configuration', () => {
  resetService();
  playerActionQueue.configure({ maxQueueSize: 100, enableRateLimit: false });
  const config = playerActionQueue.getConfig();
  assert(config.maxQueueSize === 100, 'maxQueueSize should be updated');
  assert(config.enableRateLimit === false, 'enableRateLimit should be updated');
});

test('reset restores default configuration', () => {
  playerActionQueue.configure({ maxQueueSize: 100 });
  playerActionQueue.reset();
  const config = playerActionQueue.getConfig();
  assert(config.maxQueueSize === 50, 'maxQueueSize should be reset to default');
});

// ============================================
// Queue Action Tests
// ============================================
console.log('\n--- Queue Action Tests ---');
resetService();
playerActionQueue.configure({ autoProcessQueue: false }); // Disable auto-process for controlled testing

test('queueAction creates a new action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false });
  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, { direction: 'north' });
  assert(result.success === true, 'Should succeed');
  assert(result.action !== null, 'Should return action');
  assert(result.action.type === ACTION_TYPES.MOVEMENT, 'Action type should be MOVEMENT');
  assert(result.action.state === ACTION_STATES.PENDING, 'Action state should be PENDING');
  assert(result.action.data.direction === 'north', 'Action data should be preserved');
});

test('queueAction rejects invalid character ID', () => {
  resetService();
  const result1 = playerActionQueue.queueAction(null, ACTION_TYPES.MOVEMENT, {});
  assert(result1.success === false, 'Should fail for null');
  assert(result1.errorCode === 'INVALID_CHARACTER', 'Should have correct error code');

  const result2 = playerActionQueue.queueAction('abc', ACTION_TYPES.MOVEMENT, {});
  assert(result2.success === false, 'Should fail for string');

  const result3 = playerActionQueue.queueAction(0, ACTION_TYPES.MOVEMENT, {});
  assert(result3.success === false, 'Should fail for zero');

  const result4 = playerActionQueue.queueAction(-1, ACTION_TYPES.MOVEMENT, {});
  assert(result4.success === false, 'Should fail for negative');
});

test('queueAction rejects invalid action type', () => {
  resetService();
  const result = playerActionQueue.queueAction(1, 'invalid_type', {});
  assert(result.success === false, 'Should fail for invalid type');
  assert(result.errorCode === 'INVALID_ACTION_TYPE', 'Should have correct error code');
});

test('queueAction accepts null/undefined type (defaults to SYSTEM)', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false });
  const result1 = playerActionQueue.queueAction(1, null, {});
  assert(result1.success === true, 'Should accept null type');
  assert(result1.action.type === ACTION_TYPES.SYSTEM, 'Should default to SYSTEM');

  const result2 = playerActionQueue.queueAction(1, undefined, {});
  assert(result2.success === true, 'Should accept undefined type');
});

test('queueAction generates unique action IDs', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false });
  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  assert(result1.action.id !== result2.action.id, 'Action IDs should be unique');
  assert(result1.action.id.startsWith('action_'), 'Action ID should start with action_');
});

test('queueAction sets correct priority', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false });

  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  assert(result1.action.priority === ACTION_PRIORITIES.NORMAL, 'Default priority should be NORMAL');

  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.COMBAT, {}, { priority: ACTION_PRIORITIES.HIGH });
  assert(result2.action.priority === ACTION_PRIORITIES.HIGH, 'Should use specified priority');
});

test('queueAction enforces queue size limit', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, maxQueueSize: 3, enableRateLimit: false });

  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result3 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result4 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(result1.success === true, 'First action should succeed');
  assert(result2.success === true, 'Second action should succeed');
  assert(result3.success === true, 'Third action should succeed');
  assert(result4.success === false, 'Fourth action should fail');
  assert(result4.errorCode === 'QUEUE_FULL', 'Should have QUEUE_FULL error');
});

test('queueAction returns queue position and length', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  assert(result1.queuePosition === 1, 'First action should be position 1');
  assert(result1.queueLength === 1, 'Queue length should be 1');

  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  assert(result2.queueLength === 2, 'Queue length should be 2');
});

test('queueAction maintains separate queues per character', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, { char: 1 });
  playerActionQueue.queueAction(2, ACTION_TYPES.MOVEMENT, { char: 2 });

  const info1 = playerActionQueue.getQueueInfo(1);
  const info2 = playerActionQueue.getQueueInfo(2);

  assert(info1.queueLength === 1, 'Character 1 queue should have 1 action');
  assert(info2.queueLength === 1, 'Character 2 queue should have 1 action');
});

// ============================================
// Priority Sorting Tests
// ============================================
console.log('\n--- Priority Sorting Tests ---');
resetService();

test('queue sorts actions by priority (higher first)', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {}, { priority: ACTION_PRIORITIES.LOW });
  playerActionQueue.queueAction(1, ACTION_TYPES.COMBAT, {}, { priority: ACTION_PRIORITIES.HIGH });
  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {}, { priority: ACTION_PRIORITIES.NORMAL });

  const actions = playerActionQueue.getQueuedActions(1);
  assert(actions[0].type === ACTION_TYPES.COMBAT, 'First should be HIGH priority (combat)');
  assert(actions[1].type === ACTION_TYPES.MOVEMENT, 'Second should be NORMAL priority (movement)');
  assert(actions[2].type === ACTION_TYPES.CHAT, 'Third should be LOW priority (chat)');
});

test('getNextAction returns highest priority pending action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, { msg: 'low' }, { priority: ACTION_PRIORITIES.LOW });
  playerActionQueue.queueAction(1, ACTION_TYPES.COMBAT, { msg: 'high' }, { priority: ACTION_PRIORITIES.HIGH });

  const nextAction = playerActionQueue.getNextAction(1);
  assert(nextAction.type === ACTION_TYPES.COMBAT, 'Should return highest priority action');
  assert(nextAction.data.msg === 'high', 'Should be the high priority action');
});

// ============================================
// Action Lifecycle Tests
// ============================================
console.log('\n--- Action Lifecycle Tests ---');
resetService();

test('startAction transitions action to PROCESSING', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const started = playerActionQueue.startAction(1, result.action.id);

  assert(started !== null, 'Should return the action');
  assert(started.state === ACTION_STATES.PROCESSING, 'State should be PROCESSING');
  assert(started.startedAt !== null, 'startedAt should be set');
});

test('completeAction transitions action to COMPLETED and removes from queue', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);
  const completed = playerActionQueue.completeAction(1, result.action.id, { success: true });

  assert(completed === true, 'Should return true');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
  assert(info.processing === false, 'Should not be processing');
});

test('failAction transitions action to FAILED and removes from queue', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);
  const failed = playerActionQueue.failAction(1, result.action.id, 'Test error');

  assert(failed === true, 'Should return true');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
  assert(info.processing === false, 'Should not be processing');
});

test('cancelAction transitions action to CANCELLED and removes from queue', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const cancelled = playerActionQueue.cancelAction(1, result.action.id, 'User cancelled');

  assert(cancelled === true, 'Should return true');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
});

test('cancelAction can cancel processing action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);
  const cancelled = playerActionQueue.cancelAction(1, result.action.id);

  assert(cancelled === true, 'Should return true');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.processing === false, 'Should not be processing');
});

test('cannot cancel completed action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);
  playerActionQueue.completeAction(1, result.action.id);

  // Try to cancel after completion - action is removed so should fail
  const cancelled = playerActionQueue.cancelAction(1, result.action.id);
  assert(cancelled === false, 'Should return false for non-existent action');
});

// ============================================
// Rate Limiting Tests
// ============================================
console.log('\n--- Rate Limiting Tests ---');
resetService();

test('checkRateLimit returns correct info when not limited', () => {
  resetService();
  playerActionQueue.configure({ rateLimitActions: 10, rateLimitWindow: 1000 });

  const info = playerActionQueue.checkRateLimit(1);
  assert(info.limited === false, 'Should not be limited');
  assert(info.remaining === 10, 'Should have 10 remaining');
});

test('rate limiting blocks actions after limit reached', () => {
  resetService();
  playerActionQueue.configure({
    autoProcessQueue: false,
    rateLimitActions: 3,
    rateLimitWindow: 10000 // 10 second window for testing
  });

  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result3 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result4 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(result1.success === true, 'First should succeed');
  assert(result2.success === true, 'Second should succeed');
  assert(result3.success === true, 'Third should succeed');
  assert(result4.success === false, 'Fourth should fail due to rate limit');
  assert(result4.errorCode === 'RATE_LIMITED', 'Should have RATE_LIMITED error');
  assert(result4.rateLimitInfo !== undefined, 'Should include rate limit info');
  assert(result4.rateLimitInfo.limited === true, 'Should be limited');
});

test('rate limiting can be disabled', () => {
  resetService();
  playerActionQueue.configure({
    autoProcessQueue: false,
    enableRateLimit: false,
    rateLimitActions: 1
  });

  const result1 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const result2 = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(result1.success === true, 'First should succeed');
  assert(result2.success === true, 'Second should succeed (rate limit disabled)');
});

// ============================================
// Queue Control Tests
// ============================================
console.log('\n--- Queue Control Tests ---');
resetService();

test('pauseQueue pauses queue processing', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const paused = playerActionQueue.pauseQueue(1);

  assert(paused === true, 'Should return true');
  assert(playerActionQueue.isQueuePaused(1) === true, 'Queue should be paused');
});

test('cannot queue actions when paused', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.pauseQueue(1);
  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'QUEUE_PAUSED', 'Should have QUEUE_PAUSED error');
});

test('resumeQueue resumes queue processing', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.pauseQueue(1);
  const resumed = playerActionQueue.resumeQueue(1);

  assert(resumed === true, 'Should return true');
  assert(playerActionQueue.isQueuePaused(1) === false, 'Queue should not be paused');
});

test('clearQueue removes all pending actions', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.COMBAT, {});

  const cleared = playerActionQueue.clearQueue(1);

  assert(cleared === 3, 'Should clear 3 actions');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
});

test('clearQueue can filter by type', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});

  const cleared = playerActionQueue.clearQueue(1, { type: ACTION_TYPES.MOVEMENT });

  assert(cleared === 2, 'Should clear 2 movement actions');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 1, 'Should have 1 action remaining');
});

test('clearQueue does not clear processing action by default', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});
  playerActionQueue.startAction(1, result.action.id);

  const cleared = playerActionQueue.clearQueue(1);

  assert(cleared === 1, 'Should clear 1 pending action');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.processing === true, 'Should still be processing');
});

test('clearQueue can cancel processing action with option', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);

  const cleared = playerActionQueue.clearQueue(1, { cancelProcessing: true });

  assert(cleared === 1, 'Should clear 1 action');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.processing === false, 'Should not be processing');
});

// ============================================
// Action Expiration Tests
// ============================================
console.log('\n--- Action Expiration Tests ---');
resetService();

test('expireOldActions expires timed out actions', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  // Queue action with very short timeout
  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {}, { timeout: 1 });

  // Wait a bit
  const now = Date.now();
  while (Date.now() - now < 10) { /* busy wait */ }

  const expired = playerActionQueue.expireOldActions(1);

  assert(expired === 1, 'Should expire 1 action');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
});

test('expireOldActions does not expire actions without timeout', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false, defaultTimeout: 0 });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  // Wait a bit
  const now = Date.now();
  while (Date.now() - now < 10) { /* busy wait */ }

  const expired = playerActionQueue.expireOldActions(1);

  assert(expired === 0, 'Should not expire any actions');
});

// ============================================
// Queue Info Tests
// ============================================
console.log('\n--- Queue Info Tests ---');
resetService();

test('getQueueInfo returns correct information', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});
  playerActionQueue.startAction(1, result.action.id);

  const info = playerActionQueue.getQueueInfo(1);

  assert(info.characterId === 1, 'Should have correct character ID');
  assert(info.queueLength === 2, 'Should have 2 total actions');
  assert(info.pendingCount === 1, 'Should have 1 pending');
  assert(info.processing === true, 'Should be processing');
  assert(info.paused === false, 'Should not be paused');
  assert(info.currentAction !== null, 'Should have current action');
  assert(info.currentAction.type === ACTION_TYPES.MOVEMENT, 'Current action should be MOVEMENT');
});

test('getQueueInfo returns null for non-existent queue', () => {
  resetService();
  const info = playerActionQueue.getQueueInfo(999);
  assert(info === null, 'Should return null');
});

test('getQueuedActions returns filtered actions', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  const allActions = playerActionQueue.getQueuedActions(1);
  assert(allActions.length === 3, 'Should have 3 total actions');

  const movementActions = playerActionQueue.getQueuedActions(1, { type: ACTION_TYPES.MOVEMENT });
  assert(movementActions.length === 2, 'Should have 2 movement actions');

  const pendingActions = playerActionQueue.getQueuedActions(1, { state: ACTION_STATES.PENDING });
  assert(pendingActions.length === 3, 'Should have 3 pending actions');
});

test('getAction returns specific action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, { test: 'data' });

  const action = playerActionQueue.getAction(1, result.action.id);

  assert(action !== null, 'Should return action');
  assert(action.id === result.action.id, 'Should have correct ID');
  assert(action.data.test === 'data', 'Should have correct data');
});

test('getAction returns null for non-existent action', () => {
  resetService();
  const action = playerActionQueue.getAction(1, 'non-existent');
  assert(action === null, 'Should return null');
});

// ============================================
// Queue Management Tests
// ============================================
console.log('\n--- Queue Management Tests ---');
resetService();

test('hasQueue returns correct status', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  assert(playerActionQueue.hasQueue(1) === false, 'Should not have queue initially');

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(playerActionQueue.hasQueue(1) === true, 'Should have queue after adding action');
});

test('removeQueue removes queue entirely', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const removed = playerActionQueue.removeQueue(1);

  assert(removed === true, 'Should return true');
  assert(playerActionQueue.hasQueue(1) === false, 'Should not have queue');
});

test('getAllQueuedCharacters returns character IDs with queues', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(2, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(3, ACTION_TYPES.MOVEMENT, {});

  const characters = playerActionQueue.getAllQueuedCharacters();

  assert(Array.isArray(characters), 'Should return array');
  assert(characters.length === 3, 'Should have 3 characters');
  assert(characters.includes(1), 'Should include character 1');
  assert(characters.includes(2), 'Should include character 2');
  assert(characters.includes(3), 'Should include character 3');
});

// ============================================
// Event System Tests
// ============================================
console.log('\n--- Event System Tests ---');
resetService();

test('on registers event listener', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  let eventReceived = false;
  let eventData = null;

  playerActionQueue.on(QUEUE_EVENTS.ACTION_QUEUED, (data) => {
    eventReceived = true;
    eventData = data;
  });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, { test: 'value' });

  assert(eventReceived === true, 'Should receive event');
  assert(eventData.characterId === 1, 'Event should have character ID');
  assert(eventData.action.type === ACTION_TYPES.MOVEMENT, 'Event should have action');
});

test('off removes event listener', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  let callCount = 0;
  const listener = () => { callCount++; };

  playerActionQueue.on(QUEUE_EVENTS.ACTION_QUEUED, listener);
  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  playerActionQueue.off(QUEUE_EVENTS.ACTION_QUEUED, listener);
  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  assert(callCount === 1, 'Listener should only be called once');
});

test('events are emitted for action lifecycle', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const events = [];

  playerActionQueue.on(QUEUE_EVENTS.ACTION_QUEUED, (data) => events.push({ event: 'queued', data }));
  playerActionQueue.on(QUEUE_EVENTS.ACTION_STARTED, (data) => events.push({ event: 'started', data }));
  playerActionQueue.on(QUEUE_EVENTS.ACTION_COMPLETED, (data) => events.push({ event: 'completed', data }));

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);
  playerActionQueue.completeAction(1, result.action.id, { success: true });

  assert(events.length === 3, 'Should have 3 events');
  assert(events[0].event === 'queued', 'First event should be queued');
  assert(events[1].event === 'started', 'Second event should be started');
  assert(events[2].event === 'completed', 'Third event should be completed');
});

// ============================================
// Statistics Tests
// ============================================
console.log('\n--- Statistics Tests ---');
resetService();

test('getStats returns correct statistics', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.queueAction(1, ACTION_TYPES.CHAT, {});
  playerActionQueue.queueAction(2, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.pauseQueue(2);

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.COMBAT, {});
  playerActionQueue.startAction(1, result.action.id);

  const stats = playerActionQueue.getStats();

  assert(stats.totalQueues === 2, 'Should have 2 queues');
  assert(stats.activeQueues === 2, 'Should have 2 active queues');
  assert(stats.pausedQueues === 1, 'Should have 1 paused queue');
  assert(stats.totalActions === 4, 'Should have 4 total actions');
  assert(stats.pendingActions === 3, 'Should have 3 pending actions');
  assert(stats.processingActions === 1, 'Should have 1 processing action');
  assert(stats.config !== undefined, 'Should include config');
});

// ============================================
// Auto-Processing Tests
// ============================================
console.log('\n--- Auto-Processing Tests ---');
resetService();

test('auto-process starts action immediately when enabled', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: true, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  // With auto-process, action should start immediately
  const info = playerActionQueue.getQueueInfo(1);
  assert(info.processing === true, 'Should be processing');
  assert(info.currentAction.id === result.action.id, 'Current action should be the queued action');
});

test('processQueue manually starts next action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  const action = playerActionQueue.processQueue(1);

  assert(action !== null, 'Should return the action');
  assert(action.state === ACTION_STATES.PROCESSING, 'Action should be processing');
});

test('processQueue returns null if already processing', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);

  const action = playerActionQueue.processQueue(1);

  assert(action === null, 'Should return null when already processing');
});

test('processQueue returns null if queue is paused', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.pauseQueue(1);

  const action = playerActionQueue.processQueue(1);

  assert(action === null, 'Should return null when paused');
});

// ============================================
// Edge Cases
// ============================================
console.log('\n--- Edge Cases ---');
resetService();

test('operations on non-existent queue return appropriate values', () => {
  resetService();

  assert(playerActionQueue.getQueueInfo(999) === null, 'getQueueInfo should return null');
  assert(playerActionQueue.getQueuedActions(999).length === 0, 'getQueuedActions should return empty array');
  assert(playerActionQueue.getAction(999, 'any') === null, 'getAction should return null');
  assert(playerActionQueue.getNextAction(999) === null, 'getNextAction should return null');
  assert(playerActionQueue.clearQueue(999) === 0, 'clearQueue should return 0');
  assert(playerActionQueue.resumeQueue(999) === false, 'resumeQueue should return false');
});

test('startAction returns null for non-existent action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  const result = playerActionQueue.startAction(1, 'non-existent');
  assert(result === null, 'Should return null');
});

test('startAction returns null for non-pending action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  playerActionQueue.startAction(1, result.action.id);

  // Try to start already processing action
  const secondStart = playerActionQueue.startAction(1, result.action.id);
  assert(secondStart === null, 'Should return null for non-pending action');
});

test('completeAction returns false for non-processing action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  // Try to complete without starting
  const completed = playerActionQueue.completeAction(1, result.action.id);
  assert(completed === false, 'Should return false');
});

test('failAction can fail pending action', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});

  // Fail without starting
  const failed = playerActionQueue.failAction(1, result.action.id, 'Test failure');
  assert(failed === true, 'Should return true');

  const info = playerActionQueue.getQueueInfo(1);
  assert(info.queueLength === 0, 'Queue should be empty');
});

// ============================================
// Metadata Tests
// ============================================
console.log('\n--- Metadata Tests ---');
resetService();

test('action metadata is preserved', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {}, {
    metadata: {
      source: 'test',
      custom: { foo: 'bar' }
    }
  });

  assert(result.action.metadata.source === 'test', 'Metadata should be preserved');
  assert(result.action.metadata.custom.foo === 'bar', 'Custom metadata should be preserved');
});

test('action timestamps are set correctly', () => {
  resetService();
  playerActionQueue.configure({ autoProcessQueue: false, enableRateLimit: false });

  const before = Date.now();
  const result = playerActionQueue.queueAction(1, ACTION_TYPES.MOVEMENT, {});
  const after = Date.now();

  assert(result.action.createdAt >= before, 'createdAt should be >= before');
  assert(result.action.createdAt <= after, 'createdAt should be <= after');
  assert(result.action.startedAt === null, 'startedAt should be null initially');
  assert(result.action.completedAt === null, 'completedAt should be null initially');

  playerActionQueue.startAction(1, result.action.id);
  const action = playerActionQueue.getAction(1, result.action.id);
  assert(action.startedAt !== null, 'startedAt should be set after starting');
});

// Print results
console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
