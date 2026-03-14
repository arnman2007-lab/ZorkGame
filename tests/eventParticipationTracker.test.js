/**
 * Tests for eventParticipationTracker
 */

const tracker = require('../server/services/eventParticipationTracker');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  const ok = actual === expected;
  if (ok) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
    failed++;
  }
}

function test(name, fn) {
  console.log(`\n${name}`);
  tracker.reset();
  fn();
}

// ==========================================
// joinEvent
// ==========================================

test('joinEvent - basic join', () => {
  const result = tracker.joinEvent('evt1', 'char1');
  assert(result.success, 'returns success');
  assert(result.participation !== undefined, 'returns participation record');
  assertEqual(result.participation.eventId, 'evt1', 'participation.eventId');
  assertEqual(result.participation.characterId, 'char1', 'participation.characterId');
  assertEqual(result.participation.actionCount, 0, 'actionCount starts at 0');
  assert(result.participation.lastActionAt === null, 'lastActionAt starts null');
  assertEqual(result.alreadyJoined, false, 'alreadyJoined is false on first join');
});

test('joinEvent - idempotent on re-join', () => {
  tracker.joinEvent('evt1', 'char1');
  const result = tracker.joinEvent('evt1', 'char1');
  assert(result.success, 'returns success on re-join');
  assertEqual(result.alreadyJoined, true, 'alreadyJoined is true');
  assertEqual(tracker.getParticipantCount('evt1'), 1, 'still only 1 participant');
});

test('joinEvent - coerces numeric characterId to string', () => {
  const result = tracker.joinEvent('evt1', 42);
  assert(result.success, 'accepts numeric characterId');
  assertEqual(result.participation.characterId, '42', 'stores as string');
});

test('joinEvent - missing eventId returns error', () => {
  const result = tracker.joinEvent(null, 'char1');
  assert(!result.success, 'fails without eventId');
  assert(result.error, 'provides error message');
});

test('joinEvent - missing characterId returns error', () => {
  const result = tracker.joinEvent('evt1', null);
  assert(!result.success, 'fails without characterId');
  assert(result.error, 'provides error message');
});

// ==========================================
// recordAction
// ==========================================

test('recordAction - auto-joins and records', () => {
  const result = tracker.recordAction('evt1', 'char1', 'kill');
  assert(result.success, 'returns success');
  assertEqual(result.participation.actionCount, 1, 'actionCount is 1');
  assertEqual(result.participation.actions.kill, 1, 'kill action count is 1');
  assert(result.participation.lastActionAt !== null, 'lastActionAt is set');
  assert(tracker.isParticipant('evt1', 'char1'), 'character is now a participant');
});

test('recordAction - accumulates multiple actions', () => {
  tracker.recordAction('evt1', 'char1', 'kill');
  tracker.recordAction('evt1', 'char1', 'kill');
  tracker.recordAction('evt1', 'char1', 'collect');
  const p = tracker.getParticipation('evt1', 'char1');
  assertEqual(p.actionCount, 3, 'total actionCount is 3');
  assertEqual(p.actions.kill, 2, 'kill count is 2');
  assertEqual(p.actions.collect, 1, 'collect count is 1');
});

test('recordAction - defaults actionType to generic', () => {
  tracker.recordAction('evt1', 'char1');
  const p = tracker.getParticipation('evt1', 'char1');
  assertEqual(p.actions.generic, 1, 'defaults to generic action type');
});

test('recordAction - different characters tracked separately', () => {
  tracker.recordAction('evt1', 'char1', 'kill');
  tracker.recordAction('evt1', 'char2', 'kill');
  tracker.recordAction('evt1', 'char2', 'kill');
  const p1 = tracker.getParticipation('evt1', 'char1');
  const p2 = tracker.getParticipation('evt1', 'char2');
  assertEqual(p1.actionCount, 1, 'char1 has 1 action');
  assertEqual(p2.actionCount, 2, 'char2 has 2 actions');
});

test('recordAction - missing eventId returns error', () => {
  const result = tracker.recordAction(null, 'char1', 'kill');
  assert(!result.success, 'fails without eventId');
});

test('recordAction - missing characterId returns error', () => {
  const result = tracker.recordAction('evt1', null, 'kill');
  assert(!result.success, 'fails without characterId');
});

// ==========================================
// getParticipants
// ==========================================

test('getParticipants - returns all participants', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt1', 'char2');
  tracker.joinEvent('evt1', 'char3');
  const list = tracker.getParticipants('evt1');
  assertEqual(list.length, 3, 'returns 3 participants');
});

test('getParticipants - returns empty array for unknown event', () => {
  const list = tracker.getParticipants('unknown_event');
  assertEqual(list.length, 0, 'returns empty array');
  assert(Array.isArray(list), 'returns array type');
});

// ==========================================
// getParticipation
// ==========================================

test('getParticipation - returns record for known participant', () => {
  tracker.joinEvent('evt1', 'char1');
  const p = tracker.getParticipation('evt1', 'char1');
  assert(p !== null, 'returns record');
  assertEqual(p.characterId, 'char1', 'correct characterId');
});

test('getParticipation - returns null for non-participant', () => {
  const p = tracker.getParticipation('evt1', 'char99');
  assert(p === null, 'returns null for non-participant');
});

test('getParticipation - returns null for unknown event', () => {
  const p = tracker.getParticipation('unknown', 'char1');
  assert(p === null, 'returns null for unknown event');
});

// ==========================================
// isParticipant
// ==========================================

test('isParticipant - true after joining', () => {
  tracker.joinEvent('evt1', 'char1');
  assert(tracker.isParticipant('evt1', 'char1'), 'returns true');
});

test('isParticipant - false before joining', () => {
  assert(!tracker.isParticipant('evt1', 'char99'), 'returns false');
});

// ==========================================
// getParticipantCount
// ==========================================

test('getParticipantCount - counts correctly', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt1', 'char2');
  assertEqual(tracker.getParticipantCount('evt1'), 2, 'count is 2');
});

test('getParticipantCount - 0 for unknown event', () => {
  assertEqual(tracker.getParticipantCount('unknown'), 0, 'count is 0');
});

// ==========================================
// getCharacterEvents
// ==========================================

test('getCharacterEvents - returns all events for character', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt2', 'char1');
  tracker.joinEvent('evt3', 'char1');
  const events = tracker.getCharacterEvents('char1');
  assertEqual(events.length, 3, 'returns 3 events');
  assert(events.includes('evt1'), 'includes evt1');
  assert(events.includes('evt2'), 'includes evt2');
  assert(events.includes('evt3'), 'includes evt3');
});

test('getCharacterEvents - returns empty array for non-participant', () => {
  const events = tracker.getCharacterEvents('char99');
  assertEqual(events.length, 0, 'returns empty array');
});

test('getCharacterEvents - only includes events where character participated', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt2', 'char2'); // different character
  const events = tracker.getCharacterEvents('char1');
  assertEqual(events.length, 1, 'only 1 event');
  assertEqual(events[0], 'evt1', 'correct event');
});

// ==========================================
// clearEvent
// ==========================================

test('clearEvent - removes event participation', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt1', 'char2');
  const count = tracker.clearEvent('evt1');
  assertEqual(count, 2, 'returns 2 cleared records');
  assertEqual(tracker.getParticipantCount('evt1'), 0, 'no participants remain');
  assertEqual(tracker.getParticipants('evt1').length, 0, 'empty participant list');
});

test('clearEvent - returns 0 for unknown event', () => {
  const count = tracker.clearEvent('unknown');
  assertEqual(count, 0, 'returns 0');
});

test('clearEvent - does not affect other events', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt2', 'char1');
  tracker.clearEvent('evt1');
  assert(tracker.isParticipant('evt2', 'char1'), 'evt2 participation still exists');
});

// ==========================================
// getStats
// ==========================================

test('getStats - returns aggregate counts', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.joinEvent('evt1', 'char2');
  tracker.joinEvent('evt2', 'char1');
  const stats = tracker.getStats();
  assertEqual(stats.totalEvents, 2, 'totalEvents is 2');
  assertEqual(stats.totalParticipations, 3, 'totalParticipations is 3');
});

test('getStats - empty after reset', () => {
  tracker.joinEvent('evt1', 'char1');
  tracker.reset();
  const stats = tracker.getStats();
  assertEqual(stats.totalEvents, 0, 'totalEvents is 0');
  assertEqual(stats.totalParticipations, 0, 'totalParticipations is 0');
});

// ==========================================
// Results
// ==========================================

console.log(`\n${'='.repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
