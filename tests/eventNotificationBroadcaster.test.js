/**
 * Tests for eventNotificationBroadcaster.js
 * Verifies that world event lifecycle changes are broadcast to all players.
 */

const assert = require('assert');

// ===== Captured broadcasts =====
let capturedBroadcasts = [];

// ===== Mock globalBroadcastService =====
const mockGlobalBroadcastSvc = {
  broadcastToAll: (message) => {
    capturedBroadcasts.push(message);
    return { broadcasted: true, delivered: 1 };
  }
};

// ===== Mock worldEventService =====
const mockWorldEventListeners = {};
const mockWorldEventSvc = {
  WORLD_EVENT_EVENTS: {
    EVENT_SCHEDULED:  'world_event_scheduled',
    EVENT_STARTED:    'world_event_started',
    EVENT_UPDATED:    'world_event_updated',
    EVENT_ENDING:     'world_event_ending',
    EVENT_COMPLETED:  'world_event_completed',
    EVENT_CANCELLED:  'world_event_cancelled'
  },
  on: (event, cb) => {
    if (!mockWorldEventListeners[event]) mockWorldEventListeners[event] = [];
    mockWorldEventListeners[event].push(cb);
  },
  off: (event, cb) => {
    if (mockWorldEventListeners[event]) {
      mockWorldEventListeners[event] = mockWorldEventListeners[event].filter(l => l !== cb);
    }
  },
  emit: (event, data) => {
    (mockWorldEventListeners[event] || []).forEach(cb => cb(data));
  }
};

// ===== Inject mocks via require cache =====
const path = require('path');

const worldEventKey = path.resolve(__dirname, '../server/services/worldEventService.js');
const globalBroadcastKey = path.resolve(__dirname, '../server/services/globalBroadcastService.js');

// Stub dependencies before requiring the broadcaster
require.cache[worldEventKey] = { id: worldEventKey, filename: worldEventKey, loaded: true, exports: mockWorldEventSvc };
require.cache[globalBroadcastKey] = { id: globalBroadcastKey, filename: globalBroadcastKey, loaded: true, exports: mockGlobalBroadcastSvc };

const broadcaster = require('../server/services/eventNotificationBroadcaster');

// ===== Simple test helpers =====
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

function assertEqual(actual, expected, msg = '') {
  if (actual !== expected) {
    throw new Error(`${msg} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, msg = '') {
  if (!actual) throw new Error(`${msg} Expected truthy, got ${actual}`);
}

function assertFalse(actual, msg = '') {
  if (actual) throw new Error(`${msg} Expected falsy, got ${actual}`);
}

// ===== Helper =====
function makeSampleEvent(overrides = {}) {
  return {
    id: 'evt_1',
    type: 'invasion',
    name: 'Goblin Invasion',
    description: 'Goblins attack the town!',
    durationMs: 600000,
    effects: { enemyDamageMultiplier: 1.5 },
    affectedRegions: ['town_square'],
    endsAt: Date.now() + 600000,
    ...overrides
  };
}

function reset() {
  capturedBroadcasts = [];
  broadcaster.reset();
  // Clear mock listeners for each event key
  for (const key of Object.keys(mockWorldEventListeners)) {
    mockWorldEventListeners[key] = [];
  }
}

// ==========================================
// Tests
// ==========================================

console.log('\nEvent Notification Broadcaster Tests\n');

// -- start / stop / isActive --

test('isActive() returns false before start()', () => {
  reset();
  assertFalse(broadcaster.isActive(), 'should be inactive initially');
});

test('start() makes broadcaster active', () => {
  reset();
  broadcaster.start();
  assertTrue(broadcaster.isActive(), 'should be active after start');
});

test('start() is idempotent - calling twice does not throw', () => {
  reset();
  broadcaster.start();
  broadcaster.start(); // should not throw or double-register
  assertTrue(broadcaster.isActive());
});

test('stop() deactivates the broadcaster', () => {
  reset();
  broadcaster.start();
  broadcaster.stop();
  assertFalse(broadcaster.isActive(), 'should be inactive after stop');
});

test('stop() is idempotent - calling twice does not throw', () => {
  reset();
  broadcaster.stop();
  broadcaster.stop(); // should not throw
  assertFalse(broadcaster.isActive());
});

// -- buildNotification --

test('buildNotification includes base fields for EVENT_STARTED', () => {
  const event = makeSampleEvent();
  const msg = broadcaster.buildNotification(broadcaster.NOTIFICATION_TYPES.EVENT_STARTED, event);
  assertEqual(msg.type, broadcaster.NOTIFICATION_TYPES.EVENT_STARTED);
  assertEqual(msg.eventId, event.id);
  assertEqual(msg.eventType, event.type);
  assertEqual(msg.name, event.name);
  assertEqual(msg.description, event.description);
  assertTrue(typeof msg.timestamp === 'number');
});

test('buildNotification includes durationMs and effects for EVENT_STARTED', () => {
  const event = makeSampleEvent();
  const msg = broadcaster.buildNotification(broadcaster.NOTIFICATION_TYPES.EVENT_STARTED, event);
  assertEqual(msg.durationMs, event.durationMs);
  assertTrue(msg.effects !== undefined);
});

test('buildNotification includes endsAt for EVENT_ENDING', () => {
  const event = makeSampleEvent();
  const msg = broadcaster.buildNotification(broadcaster.NOTIFICATION_TYPES.EVENT_ENDING, event);
  assertEqual(msg.type, broadcaster.NOTIFICATION_TYPES.EVENT_ENDING);
  assertTrue('endsAt' in msg);
});

test('buildNotification for EVENT_COMPLETED has no durationMs extra field', () => {
  const event = makeSampleEvent();
  const msg = broadcaster.buildNotification(broadcaster.NOTIFICATION_TYPES.EVENT_COMPLETED, event);
  assertEqual(msg.type, broadcaster.NOTIFICATION_TYPES.EVENT_COMPLETED);
  assertEqual(msg.eventId, event.id);
  // durationMs should not be added for completed
  assertEqual(msg.durationMs, undefined);
});

// -- Broadcast on event_started --

test('broadcasts when world_event_started fires', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_started', { event });
  assertEqual(capturedBroadcasts.length, 1, 'should have 1 broadcast');
  assertEqual(capturedBroadcasts[0].type, broadcaster.NOTIFICATION_TYPES.EVENT_STARTED);
});

// -- Broadcast on event_ending --

test('broadcasts when world_event_ending fires', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_ending', { event });
  assertEqual(capturedBroadcasts.length, 1);
  assertEqual(capturedBroadcasts[0].type, broadcaster.NOTIFICATION_TYPES.EVENT_ENDING);
});

// -- Broadcast on event_completed --

test('broadcasts when world_event_completed fires', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_completed', { event });
  assertEqual(capturedBroadcasts.length, 1);
  assertEqual(capturedBroadcasts[0].type, broadcaster.NOTIFICATION_TYPES.EVENT_COMPLETED);
});

// -- Broadcast on event_cancelled --

test('broadcasts when world_event_cancelled fires', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_cancelled', { event });
  assertEqual(capturedBroadcasts.length, 1);
  assertEqual(capturedBroadcasts[0].type, broadcaster.NOTIFICATION_TYPES.EVENT_CANCELLED);
});

// -- No broadcast when stopped --

test('does not broadcast after stop()', () => {
  reset();
  broadcaster.start();
  broadcaster.stop();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_started', { event });
  assertEqual(capturedBroadcasts.length, 0, 'should not broadcast after stop');
});

// -- Statistics --

test('getStats() returns notificationsSent count', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_started', { event });
  mockWorldEventSvc.emit('world_event_completed', { event });
  const s = broadcaster.getStats();
  assertEqual(s.notificationsSent, 2);
});

test('getStats() tracks byType breakdown', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_started', { event });
  mockWorldEventSvc.emit('world_event_started', { event });
  mockWorldEventSvc.emit('world_event_completed', { event });
  const s = broadcaster.getStats();
  assertEqual(s.byType[broadcaster.NOTIFICATION_TYPES.EVENT_STARTED], 2);
  assertEqual(s.byType[broadcaster.NOTIFICATION_TYPES.EVENT_COMPLETED], 1);
});

test('reset() clears stats', () => {
  reset();
  broadcaster.start();
  const event = makeSampleEvent();
  mockWorldEventSvc.emit('world_event_started', { event });
  broadcaster.reset();
  const s = broadcaster.getStats();
  assertEqual(s.notificationsSent, 0);
});

// -- Edge cases --

test('handles missing event in listener data gracefully', () => {
  reset();
  broadcaster.start();
  // emit with no event field - should not throw
  mockWorldEventSvc.emit('world_event_started', {});
  assertEqual(capturedBroadcasts.length, 0, 'no broadcast without event data');
});

test('handles null listener data gracefully', () => {
  reset();
  broadcaster.start();
  mockWorldEventSvc.emit('world_event_started', null);
  assertEqual(capturedBroadcasts.length, 0, 'no broadcast for null data');
});

// ==========================================
// Summary
// ==========================================

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
