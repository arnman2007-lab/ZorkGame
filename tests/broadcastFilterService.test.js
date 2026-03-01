/**
 * Broadcast Filter Service Tests
 */

const broadcastFilterService = require('../server/services/broadcastFilterService');

// Simple test framework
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
    throw new Error(`${message} Expected truthy value, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy value, got ${actual}`);
  }
}

function assertDeepEqual(actual, expected, message = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${message} Expected ${e}, got ${a}`);
  }
}

// Reset before each test
function setup() {
  broadcastFilterService.clearAllMutes();
}

// Tests
console.log('\nBroadcast Filter Service Tests\n');

console.log('Module Structure:');

test('exports all required functions', () => {
  const fns = [
    'mutePlayer', 'unmutePlayer', 'isPlayerMuted',
    'getMutedPlayers', 'filterRecipients', 'clearAllMutes', 'getMutedCount'
  ];
  for (const fn of fns) {
    assertEqual(typeof broadcastFilterService[fn], 'function', `${fn} should be a function`);
  }
});

console.log('\nmutePlayer:');

test('returns true when a player is newly muted', () => {
  setup();
  const result = broadcastFilterService.mutePlayer(1);
  assertTrue(result, 'should return true for newly muted player');
});

test('returns false when player is already muted', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  const result = broadcastFilterService.mutePlayer(1);
  assertFalse(result, 'should return false for already muted player');
});

test('returns false for invalid characterId (null)', () => {
  setup();
  assertFalse(broadcastFilterService.mutePlayer(null));
});

test('returns false for invalid characterId (string)', () => {
  setup();
  assertFalse(broadcastFilterService.mutePlayer('abc'));
});

test('returns false for invalid characterId (zero)', () => {
  setup();
  assertFalse(broadcastFilterService.mutePlayer(0));
});

test('can mute multiple different players', () => {
  setup();
  assertTrue(broadcastFilterService.mutePlayer(1));
  assertTrue(broadcastFilterService.mutePlayer(2));
  assertTrue(broadcastFilterService.mutePlayer(3));
  assertEqual(broadcastFilterService.getMutedCount(), 3);
});

console.log('\nunmutePlayer:');

test('returns true when a muted player is unmuted', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  const result = broadcastFilterService.unmutePlayer(1);
  assertTrue(result, 'should return true when unmuting a muted player');
});

test('returns false when player was not muted', () => {
  setup();
  const result = broadcastFilterService.unmutePlayer(99);
  assertFalse(result, 'should return false for player who was not muted');
});

test('returns false for invalid characterId (null)', () => {
  setup();
  assertFalse(broadcastFilterService.unmutePlayer(null));
});

test('returns false for invalid characterId (string)', () => {
  setup();
  assertFalse(broadcastFilterService.unmutePlayer('1'));
});

test('player is no longer muted after unmuting', () => {
  setup();
  broadcastFilterService.mutePlayer(5);
  broadcastFilterService.unmutePlayer(5);
  assertFalse(broadcastFilterService.isPlayerMuted(5), 'player should not be muted after unmuting');
});

console.log('\nisPlayerMuted:');

test('returns true for a muted player', () => {
  setup();
  broadcastFilterService.mutePlayer(10);
  assertTrue(broadcastFilterService.isPlayerMuted(10));
});

test('returns false for an unmuted player', () => {
  setup();
  assertFalse(broadcastFilterService.isPlayerMuted(10));
});

test('returns false for null characterId', () => {
  setup();
  assertFalse(broadcastFilterService.isPlayerMuted(null));
});

test('returns false for string characterId', () => {
  setup();
  broadcastFilterService.mutePlayer(5);
  // String '5' should not match number 5
  assertFalse(broadcastFilterService.isPlayerMuted('5'));
});

test('returns false for zero', () => {
  setup();
  assertFalse(broadcastFilterService.isPlayerMuted(0));
});

console.log('\ngetMutedPlayers:');

test('returns empty array when no players are muted', () => {
  setup();
  const result = broadcastFilterService.getMutedPlayers();
  assertTrue(Array.isArray(result));
  assertEqual(result.length, 0);
});

test('returns array of muted character IDs', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(2);
  const result = broadcastFilterService.getMutedPlayers();
  assertEqual(result.length, 2);
  assertTrue(result.includes(1));
  assertTrue(result.includes(2));
});

test('does not include unmuted players', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(2);
  broadcastFilterService.unmutePlayer(1);
  const result = broadcastFilterService.getMutedPlayers();
  assertEqual(result.length, 1);
  assertTrue(result.includes(2));
  assertFalse(result.includes(1));
});

console.log('\nfilterRecipients:');

test('returns same array when no players are muted', () => {
  setup();
  const result = broadcastFilterService.filterRecipients([1, 2, 3]);
  assertEqual(result.length, 3);
});

test('removes muted player from array', () => {
  setup();
  broadcastFilterService.mutePlayer(2);
  const result = broadcastFilterService.filterRecipients([1, 2, 3]);
  assertEqual(result.length, 2);
  assertFalse(result.includes(2));
  assertTrue(result.includes(1));
  assertTrue(result.includes(3));
});

test('removes multiple muted players', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(3);
  const result = broadcastFilterService.filterRecipients([1, 2, 3, 4]);
  assertEqual(result.length, 2);
  assertTrue(result.includes(2));
  assertTrue(result.includes(4));
  assertFalse(result.includes(1));
  assertFalse(result.includes(3));
});

test('returns empty array when all recipients are muted', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(2);
  const result = broadcastFilterService.filterRecipients([1, 2]);
  assertEqual(result.length, 0);
});

test('returns empty array for empty input', () => {
  setup();
  const result = broadcastFilterService.filterRecipients([]);
  assertEqual(result.length, 0);
});

test('returns empty array for non-array input', () => {
  setup();
  const result = broadcastFilterService.filterRecipients(null);
  assertEqual(result.length, 0);
});

console.log('\nclearAllMutes:');

test('removes all muted players', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(2);
  broadcastFilterService.mutePlayer(3);
  broadcastFilterService.clearAllMutes();
  assertEqual(broadcastFilterService.getMutedCount(), 0);
  assertFalse(broadcastFilterService.isPlayerMuted(1));
  assertFalse(broadcastFilterService.isPlayerMuted(2));
  assertFalse(broadcastFilterService.isPlayerMuted(3));
});

test('works on an already empty set', () => {
  setup();
  broadcastFilterService.clearAllMutes(); // Should not throw
  assertEqual(broadcastFilterService.getMutedCount(), 0);
});

console.log('\ngetMutedCount:');

test('returns 0 initially', () => {
  setup();
  assertEqual(broadcastFilterService.getMutedCount(), 0);
});

test('increments as players are muted', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  assertEqual(broadcastFilterService.getMutedCount(), 1);
  broadcastFilterService.mutePlayer(2);
  assertEqual(broadcastFilterService.getMutedCount(), 2);
});

test('decrements when player is unmuted', () => {
  setup();
  broadcastFilterService.mutePlayer(1);
  broadcastFilterService.mutePlayer(2);
  broadcastFilterService.unmutePlayer(1);
  assertEqual(broadcastFilterService.getMutedCount(), 1);
});

// Summary
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
