'use strict';

/**
 * Tests for teleportHackPreventionService
 */

const assert = require('assert');
const {
  setServerLocation,
  getServerLocation,
  validateMovementRequest,
  confirmMovement,
  resetCharacterState,
  clearAll,
  getTrackingInfo,
  config
} = require('../server/services/teleportHackPreventionService');

const {
  isFlagged,
  clearAll: clearFlags
} = require('../server/middleware/suspiciousActivityDetector');

const { MIN_MOVE_INTERVAL_MS, SPEED_HACK_THRESHOLD, SPEED_HACK_WINDOW_MS } = config;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    clearAll();
    clearFlags();
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// setServerLocation / getServerLocation
// ---------------------------------------------------------------------------

console.log('\nsetServerLocation / getServerLocation');

test('returns null for unknown character', () => {
  assert.strictEqual(getServerLocation(999), null);
});

test('stores and retrieves location', () => {
  setServerLocation(1, 42);
  assert.strictEqual(getServerLocation(1), 42);
});

test('updates location on second call', () => {
  setServerLocation(1, 10);
  setServerLocation(1, 20);
  assert.strictEqual(getServerLocation(1), 20);
});

// ---------------------------------------------------------------------------
// validateMovementRequest – input validation
// ---------------------------------------------------------------------------

console.log('\nvalidateMovementRequest - input validation');

test('rejects missing characterId', () => {
  const result = validateMovementRequest({ characterId: null, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2 });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
});

test('rejects non-number characterId', () => {
  const result = validateMovementRequest({ characterId: 'abc', claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2 });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'INVALID_CHARACTER');
});

// ---------------------------------------------------------------------------
// validateMovementRequest – rate limiting
// ---------------------------------------------------------------------------

console.log('\nvalidateMovementRequest - rate limiting');

test('allows first move (no last move timestamp)', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

test('blocks move that arrives too fast', () => {
  confirmMovement(1, 1, 1000);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2,
    nowMs: 1000 + MIN_MOVE_INTERVAL_MS - 1
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'MOVE_TOO_FAST');
  assert.ok(isFlagged(`character:1`), 'should flag as suspicious');
});

test('allows move exactly at min interval', () => {
  confirmMovement(1, 1, 1000);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2,
    nowMs: 1000 + MIN_MOVE_INTERVAL_MS
  });
  assert.strictEqual(result.valid, true);
});

test('allows move after min interval', () => {
  confirmMovement(1, 1, 1000);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2,
    nowMs: 1000 + MIN_MOVE_INTERVAL_MS + 100
  });
  assert.strictEqual(result.valid, true);
});

// ---------------------------------------------------------------------------
// validateMovementRequest – speed hack burst detection
// ---------------------------------------------------------------------------

console.log('\nvalidateMovementRequest - speed hack burst detection');

test('blocks after threshold moves within window', () => {
  // Confirm SPEED_HACK_THRESHOLD moves packed tightly (200ms apart) so all fit inside SPEED_HACK_WINDOW_MS.
  // confirmMovement itself does not enforce the rate limit – only validateMovementRequest does.
  const base = 100000;
  const tightInterval = 200; // ms between each confirmed move
  for (let i = 0; i < SPEED_HACK_THRESHOLD; i++) {
    confirmMovement(1, i + 1, base + i * tightInterval);
  }
  // Validate MIN_MOVE_INTERVAL_MS after the last confirm so the rate check passes,
  // but all SPEED_HACK_THRESHOLD entries are still inside the window.
  const lastConfirmT = base + (SPEED_HACK_THRESHOLD - 1) * tightInterval;
  const nextT = lastConfirmT + MIN_MOVE_INTERVAL_MS;
  const result = validateMovementRequest({
    characterId: 1,
    claimedLocationId: SPEED_HACK_THRESHOLD,   // matches last serverLocationId
    intendedDestination: SPEED_HACK_THRESHOLD + 1,
    exitTargetLocationId: SPEED_HACK_THRESHOLD + 1,
    nowMs: nextT
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'SPEED_HACK_DETECTED');
});

test('allows moves once old entries fall outside window', () => {
  // Make SPEED_HACK_THRESHOLD moves far in the past (outside window)
  for (let i = 0; i < SPEED_HACK_THRESHOLD; i++) {
    confirmMovement(1, i + 1, i * MIN_MOVE_INTERVAL_MS);
  }
  // Move well outside the window
  // claimedLocationId must match last confirmed server location (SPEED_HACK_THRESHOLD)
  const futureTime = SPEED_HACK_WINDOW_MS + MIN_MOVE_INTERVAL_MS * 20;
  const result = validateMovementRequest({
    characterId: 1,
    claimedLocationId: SPEED_HACK_THRESHOLD,
    intendedDestination: SPEED_HACK_THRESHOLD + 1,
    exitTargetLocationId: SPEED_HACK_THRESHOLD + 1,
    nowMs: futureTime
  });
  assert.strictEqual(result.valid, true);
});

// ---------------------------------------------------------------------------
// validateMovementRequest – position authority
// ---------------------------------------------------------------------------

console.log('\nvalidateMovementRequest - position authority');

test('allows when no server location set yet', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 5, intendedDestination: 6, exitTargetLocationId: 6, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

test('allows when claimed location matches server location', () => {
  setServerLocation(1, 5);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 5, intendedDestination: 6, exitTargetLocationId: 6, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

test('blocks when claimed location differs from server location', () => {
  setServerLocation(1, 5);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 99, intendedDestination: 100, exitTargetLocationId: 100, nowMs: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'POSITION_MISMATCH');
  assert.ok(isFlagged(`character:1`), 'should flag as suspicious');
});

test('allows when claimedLocationId is undefined', () => {
  setServerLocation(1, 5);
  const result = validateMovementRequest({
    characterId: 1, intendedDestination: 6, exitTargetLocationId: 6, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

// ---------------------------------------------------------------------------
// validateMovementRequest – destination integrity
// ---------------------------------------------------------------------------

console.log('\nvalidateMovementRequest - destination integrity');

test('allows when intended destination matches exit target', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 7, exitTargetLocationId: 7, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

test('blocks when intended destination does not match exit target', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 999, exitTargetLocationId: 7, nowMs: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'DESTINATION_MISMATCH');
  assert.ok(isFlagged(`character:1`), 'should flag as suspicious');
});

test('allows when intendedDestination is undefined', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, exitTargetLocationId: 7, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

test('allows when exitTargetLocationId is undefined', () => {
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 7, nowMs: 1000
  });
  assert.strictEqual(result.valid, true);
});

// ---------------------------------------------------------------------------
// confirmMovement
// ---------------------------------------------------------------------------

console.log('\nconfirmMovement');

test('updates server location', () => {
  confirmMovement(1, 42, 5000);
  assert.strictEqual(getServerLocation(1), 42);
});

test('updates lastMoveAt so immediate follow-up is blocked', () => {
  confirmMovement(1, 1, 5000);
  const result = validateMovementRequest({
    characterId: 1, claimedLocationId: 1, intendedDestination: 2, exitTargetLocationId: 2, nowMs: 5000 + 1
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errorCode, 'MOVE_TOO_FAST');
});

test('consecutive valid confirms advance the location', () => {
  confirmMovement(1, 10, 0);
  confirmMovement(1, 20, MIN_MOVE_INTERVAL_MS);
  assert.strictEqual(getServerLocation(1), 20);
});

// ---------------------------------------------------------------------------
// resetCharacterState
// ---------------------------------------------------------------------------

console.log('\nresetCharacterState');

test('clears all tracking for character', () => {
  setServerLocation(1, 5);
  confirmMovement(1, 5, 1000);
  resetCharacterState(1);
  assert.strictEqual(getServerLocation(1), null);
  assert.strictEqual(getTrackingInfo(1), null);
});

test('does not affect other characters', () => {
  setServerLocation(1, 5);
  setServerLocation(2, 10);
  resetCharacterState(1);
  assert.strictEqual(getServerLocation(2), 10);
});

// ---------------------------------------------------------------------------
// getTrackingInfo
// ---------------------------------------------------------------------------

console.log('\ngetTrackingInfo');

test('returns null for unknown character', () => {
  assert.strictEqual(getTrackingInfo(999), null);
});

test('returns tracking info after activity', () => {
  setServerLocation(1, 7);
  confirmMovement(1, 7, 2000);
  const info = getTrackingInfo(1);
  assert.ok(info !== null);
  assert.strictEqual(info.characterId, 1);
  assert.strictEqual(info.serverLocationId, 7);
  assert.strictEqual(info.lastMoveAt, 2000);
  assert.strictEqual(typeof info.recentMoveCount, 'number');
});

// ---------------------------------------------------------------------------
// clearAll
// ---------------------------------------------------------------------------

console.log('\nclearAll');

test('removes all character state', () => {
  setServerLocation(1, 1);
  setServerLocation(2, 2);
  clearAll();
  assert.strictEqual(getServerLocation(1), null);
  assert.strictEqual(getServerLocation(2), null);
});

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
