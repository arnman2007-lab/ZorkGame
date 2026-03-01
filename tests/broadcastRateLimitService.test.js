/**
 * Broadcast Rate Limit Service Tests
 */

const service = require('../server/services/broadcastRateLimitService');

// ─── Simple test framework ────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, message = '') {
  if (!actual) {
    throw new Error(`${message} Expected truthy, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy, got ${actual}`);
  }
}

// Reset state before each test
function setup() {
  service.clearAllRateLimitData();
}

// ─── Tests ────────────────────────────────────────────────────────────────────

console.log('\nBroadcast Rate Limit Service Tests\n');

console.log('Module Structure:');

test('exports all required functions and constants', () => {
  const fns = [
    'isRateLimited', 'recordBroadcast', 'getBroadcastCount',
    'getRemainingLimit', 'clearRateLimitData', 'clearAllRateLimitData',
    'getTrackedCount'
  ];
  for (const fn of fns) {
    assertEqual(typeof service[fn], 'function', `${fn} should be a function`);
  }
  assertEqual(typeof service.DEFAULT_LIMIT, 'number', 'DEFAULT_LIMIT should be a number');
  assertEqual(typeof service.DEFAULT_WINDOW_MS, 'number', 'DEFAULT_WINDOW_MS should be a number');
});

test('DEFAULT_LIMIT is a positive number', () => {
  assertTrue(service.DEFAULT_LIMIT > 0, 'DEFAULT_LIMIT must be positive');
});

test('DEFAULT_WINDOW_MS is a positive number', () => {
  assertTrue(service.DEFAULT_WINDOW_MS > 0, 'DEFAULT_WINDOW_MS must be positive');
});

// ─── isRateLimited ────────────────────────────────────────────────────────────
console.log('\nisRateLimited:');

test('returns false for a fresh character (no history)', () => {
  setup();
  assertFalse(service.isRateLimited(1));
});

test('returns false for null characterId', () => {
  setup();
  assertFalse(service.isRateLimited(null));
});

test('returns false for string characterId', () => {
  setup();
  assertFalse(service.isRateLimited('1'));
});

test('returns false for zero characterId', () => {
  setup();
  assertFalse(service.isRateLimited(0));
});

test('returns false when broadcasts are under the limit', () => {
  setup();
  // Send limit-1 messages
  for (let i = 0; i < service.DEFAULT_LIMIT - 1; i++) {
    service.recordBroadcast(1);
  }
  assertFalse(service.isRateLimited(1), 'should not be limited when under limit');
});

test('returns true when broadcasts have hit the limit', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(1);
  }
  assertTrue(service.isRateLimited(1), 'should be limited after hitting limit');
});

// ─── recordBroadcast ──────────────────────────────────────────────────────────
console.log('\nrecordBroadcast:');

test('returns allowed=true for first message', () => {
  setup();
  const result = service.recordBroadcast(1);
  assertTrue(result.allowed);
});

test('returns allowed=false for invalid characterId (null)', () => {
  setup();
  const result = service.recordBroadcast(null);
  assertFalse(result.allowed);
});

test('returns allowed=false for invalid characterId (string)', () => {
  setup();
  const result = service.recordBroadcast('abc');
  assertFalse(result.allowed);
});

test('returns allowed=false when rate limit exceeded', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(1);
  }
  const result = service.recordBroadcast(1);
  assertFalse(result.allowed, 'should be denied once limit is exceeded');
});

test('returns remaining count that decrements with each broadcast', () => {
  setup();
  const r1 = service.recordBroadcast(2);
  const r2 = service.recordBroadcast(2);
  assertEqual(r2.remaining, r1.remaining - 1, 'remaining should decrement by 1');
});

test('remaining is 0 when rate limit is reached', () => {
  setup();
  let last;
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    last = service.recordBroadcast(3);
  }
  assertEqual(last.remaining, 0, 'remaining should be 0 at limit');
});

test('returns resetAt as a future timestamp when limit reached', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(4);
  }
  const result = service.recordBroadcast(4);
  assertTrue(result.resetAt !== null, 'resetAt should be set when denied');
  assertTrue(result.resetAt > Date.now(), 'resetAt should be in the future');
});

test('does not count denied broadcasts against the window', () => {
  setup();
  // Fill the limit
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(5);
  }
  const before = service.getBroadcastCount(5);
  // Attempt 3 more (should all be denied)
  service.recordBroadcast(5);
  service.recordBroadcast(5);
  service.recordBroadcast(5);
  const after = service.getBroadcastCount(5);
  assertEqual(after, before, 'denied broadcasts should not increment the count');
});

test('different characters have independent rate limits', () => {
  setup();
  // Exhaust limit for character 10
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(10);
  }
  assertTrue(service.isRateLimited(10), 'character 10 should be limited');
  assertFalse(service.isRateLimited(11), 'character 11 should not be affected');
  const result = service.recordBroadcast(11);
  assertTrue(result.allowed, 'character 11 should still be able to send');
});

test('uses custom limit parameter', () => {
  setup();
  const CUSTOM_LIMIT = 3;
  service.recordBroadcast(20, CUSTOM_LIMIT);
  service.recordBroadcast(20, CUSTOM_LIMIT);
  service.recordBroadcast(20, CUSTOM_LIMIT);
  const result = service.recordBroadcast(20, CUSTOM_LIMIT);
  assertFalse(result.allowed, 'should respect custom limit of 3');
});

// ─── getBroadcastCount ────────────────────────────────────────────────────────
console.log('\ngetBroadcastCount:');

test('returns 0 for unknown character', () => {
  setup();
  assertEqual(service.getBroadcastCount(99), 0);
});

test('returns 0 for invalid characterId', () => {
  setup();
  assertEqual(service.getBroadcastCount(null), 0);
  assertEqual(service.getBroadcastCount('5'), 0);
});

test('increments with each allowed broadcast', () => {
  setup();
  service.recordBroadcast(30);
  service.recordBroadcast(30);
  service.recordBroadcast(30);
  assertEqual(service.getBroadcastCount(30), 3);
});

// ─── getRemainingLimit ────────────────────────────────────────────────────────
console.log('\ngetRemainingLimit:');

test('returns DEFAULT_LIMIT for a fresh character', () => {
  setup();
  assertEqual(service.getRemainingLimit(40), service.DEFAULT_LIMIT);
});

test('returns 0 for invalid characterId', () => {
  setup();
  assertEqual(service.getRemainingLimit(null), 0);
});

test('decrements as broadcasts are made', () => {
  setup();
  service.recordBroadcast(41);
  service.recordBroadcast(41);
  assertEqual(service.getRemainingLimit(41), service.DEFAULT_LIMIT - 2);
});

test('returns 0 when limit is exhausted', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(42);
  }
  assertEqual(service.getRemainingLimit(42), 0);
});

// ─── clearRateLimitData ───────────────────────────────────────────────────────
console.log('\nclearRateLimitData:');

test('clears history for the specified character', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(50);
  }
  assertTrue(service.isRateLimited(50), 'should be limited before clear');
  service.clearRateLimitData(50);
  assertFalse(service.isRateLimited(50), 'should not be limited after clear');
});

test('does not affect other characters', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(51);
    service.recordBroadcast(52);
  }
  service.clearRateLimitData(51);
  assertFalse(service.isRateLimited(51), 'character 51 cleared');
  assertTrue(service.isRateLimited(52), 'character 52 still limited');
});

test('handles invalid characterId gracefully', () => {
  setup();
  // Should not throw
  service.clearRateLimitData(null);
  service.clearRateLimitData('bad');
});

// ─── clearAllRateLimitData ────────────────────────────────────────────────────
console.log('\nclearAllRateLimitData:');

test('clears all tracked characters', () => {
  setup();
  service.recordBroadcast(60);
  service.recordBroadcast(61);
  service.recordBroadcast(62);
  service.clearAllRateLimitData();
  assertEqual(service.getTrackedCount(), 0);
});

test('previously limited characters are allowed after clear', () => {
  setup();
  for (let i = 0; i < service.DEFAULT_LIMIT; i++) {
    service.recordBroadcast(63);
  }
  service.clearAllRateLimitData();
  const result = service.recordBroadcast(63);
  assertTrue(result.allowed, 'should allow broadcast after full reset');
});

test('works on an already empty store', () => {
  setup();
  service.clearAllRateLimitData(); // Should not throw
  assertEqual(service.getTrackedCount(), 0);
});

// ─── getTrackedCount ──────────────────────────────────────────────────────────
console.log('\ngetTrackedCount:');

test('returns 0 initially', () => {
  setup();
  assertEqual(service.getTrackedCount(), 0);
});

test('increments as new characters send broadcasts', () => {
  setup();
  service.recordBroadcast(70);
  assertEqual(service.getTrackedCount(), 1);
  service.recordBroadcast(71);
  assertEqual(service.getTrackedCount(), 2);
});

test('decrements when character data is cleared', () => {
  setup();
  service.recordBroadcast(80);
  service.recordBroadcast(81);
  service.clearRateLimitData(80);
  assertEqual(service.getTrackedCount(), 1);
});

// ─── Summary ──────────────────────────────────────────────────────────────────
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
