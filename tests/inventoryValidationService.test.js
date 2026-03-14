/**
 * Tests for inventoryValidationService
 * Verifies item duplication prevention logic.
 */

const assert = require('assert');

// ── Stub suspiciousActivityDetector before requiring the service ──────────────
const reported = [];
require.cache[require.resolve('../server/middleware/suspiciousActivityDetector')] = {
  id: require.resolve('../server/middleware/suspiciousActivityDetector'),
  filename: require.resolve('../server/middleware/suspiciousActivityDetector'),
  loaded: true,
  exports: {
    reportSuspiciousActivity: (key, reason, severity) => reported.push({ key, reason, severity })
  }
};

const {
  acquireOperationLock,
  releaseOperationLock,
  validateInventoryOperation,
  recordCompletedOperation,
  isInventoryLocked,
  getTrackingInfo,
  resetCharacterState,
  clearAll,
  config
} = require('../server/services/inventoryValidationService');

// ── Helpers ───────────────────────────────────────────────────────────────────
function clearReported() { reported.length = 0; }
function setup() { clearAll(); clearReported(); }

// ─────────────────────────────────────────────────────────────────────────────
// acquireOperationLock
// ─────────────────────────────────────────────────────────────────────────────

setup();

// Invalid characterId
let r = acquireOperationLock(null);
assert.strictEqual(r.acquired, false);
assert.strictEqual(r.errorCode, 'INVALID_CHARACTER');

r = acquireOperationLock('abc');
assert.strictEqual(r.acquired, false);
assert.strictEqual(r.errorCode, 'INVALID_CHARACTER');

// Successful lock
setup();
r = acquireOperationLock(1, 'drop');
assert.strictEqual(r.acquired, true);
assert.strictEqual(r.errorCode, null);
assert.strictEqual(isInventoryLocked(1), true);

// Second lock attempt is rejected
r = acquireOperationLock(1, 'sell');
assert.strictEqual(r.acquired, false);
assert.strictEqual(r.errorCode, 'INVENTORY_LOCKED');
assert.ok(reported.length > 0, 'should report suspicious activity on concurrent lock');

// Release and re-acquire
releaseOperationLock(1);
assert.strictEqual(isInventoryLocked(1), false);
r = acquireOperationLock(1, 'drop2');
assert.strictEqual(r.acquired, true);

// ─────────────────────────────────────────────────────────────────────────────
// Lock expiry (stale lock auto-release)
// ─────────────────────────────────────────────────────────────────────────────

setup();
const farPast = Date.now() - config.LOCK_EXPIRY_MS - 1;
// Acquire with a past timestamp
acquireOperationLock(2, 'old-op', farPast);
// New acquire with current time should succeed (stale lock expired)
r = acquireOperationLock(2, 'new-op', Date.now());
assert.strictEqual(r.acquired, true, 'should auto-release expired lock');

// ─────────────────────────────────────────────────────────────────────────────
// validateInventoryOperation - type validation
// ─────────────────────────────────────────────────────────────────────────────

setup();

r = validateInventoryOperation({ characterId: null, requestedQuantity: 1 });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INVALID_CHARACTER');

r = validateInventoryOperation({ characterId: 1, requestedQuantity: 1.5 });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INVALID_QUANTITY');

r = validateInventoryOperation({ characterId: 1, requestedQuantity: 'five' });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INVALID_QUANTITY');

r = validateInventoryOperation({ characterId: 1, requestedQuantity: NaN });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INVALID_QUANTITY');

// ─────────────────────────────────────────────────────────────────────────────
// validateInventoryOperation - quantity bounds
// ─────────────────────────────────────────────────────────────────────────────

setup();

r = validateInventoryOperation({ characterId: 1, requestedQuantity: 0 });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'QUANTITY_OUT_OF_BOUNDS');
assert.ok(reported.find(x => x.key === 'character:1'), 'should report for zero quantity');

clearReported();
r = validateInventoryOperation({ characterId: 1, requestedQuantity: -1 });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'QUANTITY_OUT_OF_BOUNDS');
assert.ok(reported.find(x => x.severity === 'medium'));

clearReported();
r = validateInventoryOperation({ characterId: 1, requestedQuantity: config.MAX_QUANTITY + 1 });
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'QUANTITY_OUT_OF_BOUNDS');
assert.ok(reported.find(x => x.severity === 'high'));

r = validateInventoryOperation({ characterId: 1, requestedQuantity: config.MAX_QUANTITY });
assert.strictEqual(r.valid, true);

r = validateInventoryOperation({ characterId: 1, requestedQuantity: 1 });
assert.strictEqual(r.valid, true);

// ─────────────────────────────────────────────────────────────────────────────
// validateInventoryOperation - claimed-vs-available (duplication prevention)
// ─────────────────────────────────────────────────────────────────────────────

setup();

// Requesting more than claimed — classic duplication attempt
r = validateInventoryOperation({
  characterId: 3,
  requestedQuantity: 10,
  claimedAvailableQuantity: 5
});
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INSUFFICIENT_QUANTITY');
assert.ok(reported.find(x => x.key === 'character:3' && x.severity === 'high'));

clearReported();
// Negative claimed quantity — suspicious
r = validateInventoryOperation({
  characterId: 3,
  requestedQuantity: 1,
  claimedAvailableQuantity: -1
});
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'NEGATIVE_CLAIMED_QUANTITY');
assert.ok(reported.find(x => x.severity === 'high'));

clearReported();
// Invalid type for claimedAvailableQuantity
r = validateInventoryOperation({
  characterId: 3,
  requestedQuantity: 1,
  claimedAvailableQuantity: 'lots'
});
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'INVALID_QUANTITY');

// Exact match — valid
r = validateInventoryOperation({
  characterId: 3,
  requestedQuantity: 5,
  claimedAvailableQuantity: 5
});
assert.strictEqual(r.valid, true);

// Requested < available — valid
r = validateInventoryOperation({
  characterId: 3,
  requestedQuantity: 3,
  claimedAvailableQuantity: 5
});
assert.strictEqual(r.valid, true);

// Omitting claimedAvailableQuantity skips the check
r = validateInventoryOperation({ characterId: 3, requestedQuantity: 1 });
assert.strictEqual(r.valid, true);

// ─────────────────────────────────────────────────────────────────────────────
// validateInventoryOperation - rapid operation detection
// ─────────────────────────────────────────────────────────────────────────────

setup();
const now = Date.now();

// Saturate the op window with recordCompletedOperation
for (let i = 0; i < config.MAX_OPS_PER_WINDOW; i++) {
  recordCompletedOperation(4, now - 100);
}

clearReported();
r = validateInventoryOperation({
  characterId: 4,
  requestedQuantity: 1,
  claimedAvailableQuantity: 10,
  nowMs: now
});
assert.strictEqual(r.valid, false);
assert.strictEqual(r.errorCode, 'TOO_MANY_OPERATIONS');
assert.ok(reported.find(x => x.key === 'character:4' && x.severity === 'high'));

// After window expires ops should pass
r = validateInventoryOperation({
  characterId: 4,
  requestedQuantity: 1,
  claimedAvailableQuantity: 10,
  nowMs: now + config.OP_WINDOW_MS + 1
});
assert.strictEqual(r.valid, true, 'should pass after op window expires');

// ─────────────────────────────────────────────────────────────────────────────
// recordCompletedOperation
// ─────────────────────────────────────────────────────────────────────────────

setup();
assert.strictEqual(getTrackingInfo(5), null, 'no state before first op');
recordCompletedOperation(5, now);
recordCompletedOperation(5, now);
const info = getTrackingInfo(5);
assert.strictEqual(info.recentOpCount, 2);

// ─────────────────────────────────────────────────────────────────────────────
// isInventoryLocked
// ─────────────────────────────────────────────────────────────────────────────

setup();
assert.strictEqual(isInventoryLocked(6), false, 'unlocked character returns false');
acquireOperationLock(6, 'test');
assert.strictEqual(isInventoryLocked(6), true);
releaseOperationLock(6);
assert.strictEqual(isInventoryLocked(6), false);

// ─────────────────────────────────────────────────────────────────────────────
// resetCharacterState / clearAll
// ─────────────────────────────────────────────────────────────────────────────

setup();
acquireOperationLock(7, 'test');
assert.strictEqual(isInventoryLocked(7), true);
resetCharacterState(7);
assert.strictEqual(isInventoryLocked(7), false);
assert.strictEqual(getTrackingInfo(7), null);

acquireOperationLock(8, 'test');
acquireOperationLock(9, 'test');
clearAll();
assert.strictEqual(getTrackingInfo(8), null);
assert.strictEqual(getTrackingInfo(9), null);

// ─────────────────────────────────────────────────────────────────────────────
// getTrackingInfo
// ─────────────────────────────────────────────────────────────────────────────

setup();
assert.strictEqual(getTrackingInfo(99), null, 'returns null for unknown character');
acquireOperationLock(10, 'examine');
const tinfo = getTrackingInfo(10);
assert.strictEqual(tinfo.characterId, 10);
assert.strictEqual(tinfo.locked, true);
assert.strictEqual(tinfo.lockedBy, 'examine');
assert.strictEqual(typeof tinfo.lockedAt, 'number');
assert.strictEqual(tinfo.recentOpCount, 0);

// ─────────────────────────────────────────────────────────────────────────────
// config export
// ─────────────────────────────────────────────────────────────────────────────

assert.strictEqual(typeof config.MAX_QUANTITY, 'number');
assert.strictEqual(typeof config.LOCK_EXPIRY_MS, 'number');
assert.strictEqual(typeof config.MAX_OPS_PER_WINDOW, 'number');
assert.strictEqual(typeof config.OP_WINDOW_MS, 'number');

// ─────────────────────────────────────────────────────────────────────────────

console.log('All inventoryValidationService tests passed.');
