/**
 * Tests for World Event Service
 * Tests: EVENT_TYPES, EVENT_STATE, createEvent, getEvent, getActiveEvents,
 *        getScheduledEvents, getActiveEventsByType, getActiveEventsForRegion,
 *        isEventTypeActive, getActiveEffects, startEvent, markEventEnding,
 *        completeEvent, cancelEvent, updateEvent, processExpiredEvents,
 *        getTimeRemaining, formatDuration, formatEventAnnouncement, formatActiveEventsList
 */

const svc = require('../server/services/worldEventService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function reset() { svc.reset(); }

const FUTURE_TIME = Date.now() + 3600000; // 1 hour from now
const PAST_TIME = Date.now() - 3600000;   // 1 hour ago
const ONE_HOUR_MS = 3600000;

console.log('\n=== World Event Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports EVENT_TYPES', () => {
  const t = svc.EVENT_TYPES;
  assertEqual(t.INVASION, 'invasion');
  assertEqual(t.WEATHER, 'weather');
  assertEqual(t.DOUBLE_XP, 'double_xp');
  assertEqual(t.FESTIVAL, 'festival');
  assertEqual(t.RAID_BOSS, 'raid_boss');
  assertEqual(t.MERCHANT, 'merchant');
  assertEqual(t.PLAGUE, 'plague');
  assertEqual(t.BLESSING, 'blessing');
  assertEqual(t.CUSTOM, 'custom');
});

test('exports EVENT_STATE', () => {
  const s = svc.EVENT_STATE;
  assertEqual(s.SCHEDULED, 'scheduled');
  assertEqual(s.ACTIVE, 'active');
  assertEqual(s.ENDING, 'ending');
  assertEqual(s.COMPLETED, 'completed');
  assertEqual(s.CANCELLED, 'cancelled');
});

test('exports required functions', () => {
  const fns = [
    'createEvent', 'getEvent', 'getActiveEvents', 'getScheduledEvents',
    'getAllEvents', 'getActiveEventsByType', 'getActiveEventsForRegion',
    'isEventTypeActive', 'getActiveEffects',
    'startEvent', 'markEventEnding', 'completeEvent', 'cancelEvent',
    'updateEvent', 'processExpiredEvents',
    'getTimeRemaining', 'formatDuration',
    'formatEventAnnouncement', 'formatActiveEventsList',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// createEvent
// ==========================================
console.log('\n--- createEvent Tests ---');

test('creates active event when startTime is now or past', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.DOUBLE_XP,
    name: 'Double XP Weekend',
    description: 'Experience is doubled!',
    durationMs: ONE_HOUR_MS
  });
  assert(result.success);
  assertEqual(result.event.type, 'double_xp');
  assertEqual(result.event.state, svc.EVENT_STATE.ACTIVE);
  assert(result.event.id !== undefined);
});

test('creates scheduled event when startTime is in future', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.FESTIVAL,
    name: 'Spring Festival',
    description: 'Celebrate spring!',
    durationMs: ONE_HOUR_MS,
    startTime: FUTURE_TIME
  });
  assert(result.success);
  assertEqual(result.event.state, svc.EVENT_STATE.SCHEDULED);
});

test('rejects invalid event type', () => {
  reset();
  const result = svc.createEvent({
    type: 'invalid_type',
    name: 'Test',
    description: 'test',
    durationMs: ONE_HOUR_MS
  });
  assert(!result.success);
  assert(result.error.includes('Invalid event type'));
});

test('rejects missing name', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.CUSTOM,
    description: 'test',
    durationMs: ONE_HOUR_MS
  });
  assert(!result.success);
  assert(result.error.includes('name'));
});

test('rejects missing description', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.CUSTOM,
    name: 'Test',
    durationMs: ONE_HOUR_MS
  });
  assert(!result.success);
  assert(result.error.includes('description'));
});

test('rejects non-positive durationMs', () => {
  reset();
  const r1 = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'T', durationMs: 0 });
  const r2 = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'T', durationMs: -100 });
  assert(!r1.success);
  assert(!r2.success);
});

test('stores effects in event', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.DOUBLE_XP,
    name: 'Double XP',
    description: 'Double XP!',
    durationMs: ONE_HOUR_MS,
    effects: { xpMultiplier: 2.0 }
  });
  assert(result.success);
  assertEqual(result.event.effects.xpMultiplier, 2.0);
});

test('stores affectedRegions in event', () => {
  reset();
  const result = svc.createEvent({
    type: svc.EVENT_TYPES.INVASION,
    name: 'Goblin Invasion',
    description: 'Goblins attack!',
    durationMs: ONE_HOUR_MS,
    affectedRegions: ['forest', 'plains']
  });
  assert(result.success);
  assert(result.event.affectedRegions.includes('forest'));
  assert(result.event.affectedRegions.includes('plains'));
});

test('event IDs are unique', () => {
  reset();
  const r1 = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'E1', description: 'E1', durationMs: ONE_HOUR_MS });
  const r2 = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'E2', description: 'E2', durationMs: ONE_HOUR_MS });
  assert(r1.event.id !== r2.event.id);
});

// ==========================================
// Event queries
// ==========================================
console.log('\n--- Event Query Tests ---');

test('getEvent returns event by ID', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Test', description: 'Test', durationMs: ONE_HOUR_MS });
  const retrieved = svc.getEvent(event.id);
  assertEqual(retrieved.id, event.id);
  assertEqual(retrieved.name, 'Test');
});

test('getEvent returns null for unknown ID', () => {
  reset();
  assertEqual(svc.getEvent('unknown_id'), null);
});

test('getActiveEvents returns only active events', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Active', description: 'D', durationMs: ONE_HOUR_MS });
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Future', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  const active = svc.getActiveEvents();
  assertEqual(active.length, 1);
  assertEqual(active[0].name, 'Active');
});

test('getScheduledEvents returns only scheduled events', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Active', description: 'D', durationMs: ONE_HOUR_MS });
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Future', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  const scheduled = svc.getScheduledEvents();
  assertEqual(scheduled.length, 1);
  assertEqual(scheduled[0].name, 'Future');
});

test('getAllEvents returns all events regardless of state', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'E1', description: 'D', durationMs: ONE_HOUR_MS });
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'E2', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  assertEqual(svc.getAllEvents().length, 2);
});

test('getActiveEventsByType filters by type', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP1', description: 'D', durationMs: ONE_HOUR_MS });
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP2', description: 'D', durationMs: ONE_HOUR_MS });
  svc.createEvent({ type: svc.EVENT_TYPES.FESTIVAL, name: 'Fest', description: 'D', durationMs: ONE_HOUR_MS });
  const xpEvents = svc.getActiveEventsByType(svc.EVENT_TYPES.DOUBLE_XP);
  assertEqual(xpEvents.length, 2);
  const festEvents = svc.getActiveEventsByType(svc.EVENT_TYPES.FESTIVAL);
  assertEqual(festEvents.length, 1);
});

test('getActiveEventsForRegion returns global events', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'Global XP', description: 'D', durationMs: ONE_HOUR_MS, affectedRegions: null });
  const events = svc.getActiveEventsForRegion('forest');
  assertEqual(events.length, 1);
});

test('getActiveEventsForRegion returns matching regional events', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.INVASION, name: 'Forest Invasion', description: 'D', durationMs: ONE_HOUR_MS, affectedRegions: ['forest', 'plains'] });
  svc.createEvent({ type: svc.EVENT_TYPES.INVASION, name: 'Desert Invasion', description: 'D', durationMs: ONE_HOUR_MS, affectedRegions: ['desert'] });
  const forestEvents = svc.getActiveEventsForRegion('forest');
  assertEqual(forestEvents.length, 1);
  assertEqual(forestEvents[0].name, 'Forest Invasion');
});

test('isEventTypeActive returns true when event is active', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.FESTIVAL, name: 'Fest', description: 'D', durationMs: ONE_HOUR_MS });
  assert(svc.isEventTypeActive(svc.EVENT_TYPES.FESTIVAL));
});

test('isEventTypeActive returns false when no active event of that type', () => {
  reset();
  assert(!svc.isEventTypeActive(svc.EVENT_TYPES.INVASION));
});

// ==========================================
// Effects
// ==========================================
console.log('\n--- Effects Tests ---');

test('getActiveEffects returns base multipliers when no events', () => {
  reset();
  const effects = svc.getActiveEffects();
  assertEqual(effects.xpMultiplier, 1.0);
  assertEqual(effects.dropRateModifier, 1.0);
  assertEqual(effects.goldModifier, 1.0);
});

test('getActiveEffects applies xpMultiplier from active event', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0 } });
  const effects = svc.getActiveEffects();
  assertEqual(effects.xpMultiplier, 2.0);
});

test('getActiveEffects stacks multipliers from multiple events', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP1', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0 } });
  svc.createEvent({ type: svc.EVENT_TYPES.BLESSING, name: 'Bless', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 1.5 } });
  const effects = svc.getActiveEffects();
  assertEqual(effects.xpMultiplier, 3.0); // 2.0 * 1.5
});

test('getActiveEffects applies dropRateModifier', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.FESTIVAL, name: 'Fest', description: 'D', durationMs: ONE_HOUR_MS, effects: { dropRateModifier: 1.5 } });
  const effects = svc.getActiveEffects();
  assertEqual(effects.dropRateModifier, 1.5);
});

test('getActiveEffects for region only includes regional and global', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'Global', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0 }, affectedRegions: null });
  svc.createEvent({ type: svc.EVENT_TYPES.BLESSING, name: 'Forest Bless', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 1.5 }, affectedRegions: ['forest'] });
  const desertEffects = svc.getActiveEffects('desert');
  assertEqual(desertEffects.xpMultiplier, 2.0); // only global
  const forestEffects = svc.getActiveEffects('forest');
  assertEqual(forestEffects.xpMultiplier, 3.0); // global * regional
});

// ==========================================
// Event lifecycle
// ==========================================
console.log('\n--- Event Lifecycle Tests ---');

test('startEvent activates a scheduled event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  assertEqual(event.state, svc.EVENT_STATE.SCHEDULED);
  const result = svc.startEvent(event.id);
  assert(result.success);
  assertEqual(result.event.state, svc.EVENT_STATE.ACTIVE);
});

test('startEvent fails for non-scheduled event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  // Already active
  const result = svc.startEvent(event.id);
  assert(!result.success);
  assert(result.error.includes('not in scheduled state'));
});

test('startEvent fails for unknown event', () => {
  reset();
  const result = svc.startEvent('unknown');
  assert(!result.success);
  assert(result.error.includes('not found'));
});

test('markEventEnding changes state to ending', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  const result = svc.markEventEnding(event.id);
  assert(result.success);
  assertEqual(result.event.state, svc.EVENT_STATE.ENDING);
});

test('markEventEnding fails for non-active event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  const result = svc.markEventEnding(event.id);
  assert(!result.success);
});

test('completeEvent marks event as completed', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  const result = svc.completeEvent(event.id);
  assert(result.success);
  assertEqual(result.event.state, svc.EVENT_STATE.COMPLETED);
  assert(result.event.completedAt > 0);
});

test('completeEvent fails for already completed event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.completeEvent(event.id);
  const result = svc.completeEvent(event.id);
  assert(!result.success);
  assert(result.error.includes('already completed'));
});

test('cancelEvent cancels active event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  const result = svc.cancelEvent(event.id, 'Server maintenance');
  assert(result.success);
  assertEqual(result.event.state, svc.EVENT_STATE.CANCELLED);
  assertEqual(result.event.cancelReason, 'Server maintenance');
});

test('cancelEvent fails for completed event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.completeEvent(event.id);
  const result = svc.cancelEvent(event.id);
  assert(!result.success);
});

test('updateEvent updates name and description', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Old Name', description: 'Old', durationMs: ONE_HOUR_MS });
  const result = svc.updateEvent(event.id, { name: 'New Name', description: 'New desc' });
  assert(result.success);
  assertEqual(result.event.name, 'New Name');
  assertEqual(result.event.description, 'New desc');
});

test('updateEvent fails for completed event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.completeEvent(event.id);
  const result = svc.updateEvent(event.id, { name: 'New' });
  assert(!result.success);
});

test('processExpiredEvents completes past-due events', () => {
  reset();
  const { event } = svc.createEvent({
    type: svc.EVENT_TYPES.CUSTOM, name: 'Past', description: 'D',
    durationMs: 1, // 1ms duration
    startTime: PAST_TIME
  });
  assertEqual(event.state, svc.EVENT_STATE.ACTIVE);
  // Wait a tick then process
  const expired = svc.processExpiredEvents();
  assert(expired.length >= 1);
  assertEqual(svc.getEvent(event.id).state, svc.EVENT_STATE.COMPLETED);
});

// ==========================================
// Time utilities
// ==========================================
console.log('\n--- Time Utility Tests ---');

test('getTimeRemaining returns 0 for completed event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.completeEvent(event.id);
  assertEqual(svc.getTimeRemaining(event.id), 0);
});

test('getTimeRemaining returns positive for active event', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  assert(svc.getTimeRemaining(event.id) > 0);
});

test('getTimeRemaining returns 0 for unknown event', () => {
  reset();
  assertEqual(svc.getTimeRemaining('unknown'), 0);
});

test('formatDuration formats seconds', () => {
  const result = svc.formatDuration(30000);
  assert(result.includes('30s'));
});

test('formatDuration formats minutes', () => {
  const result = svc.formatDuration(90000); // 1m 30s
  assert(result.includes('1m'));
  assert(result.includes('30s'));
});

test('formatDuration formats hours', () => {
  const result = svc.formatDuration(3600000);
  assert(result.includes('1h'));
});

test('formatDuration formats hours and minutes', () => {
  const result = svc.formatDuration(3660000); // 1h 1m
  assert(result.includes('1h'));
  assert(result.includes('1m'));
});

test('formatDuration handles 0ms', () => {
  const result = svc.formatDuration(0);
  assertEqual(result, '0 seconds');
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatEventAnnouncement shows event name', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'Double XP Weekend', description: 'XP is doubled!', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0 } });
  const formatted = svc.formatEventAnnouncement(event);
  assert(formatted.includes('DOUBLE XP WEEKEND'));
  assert(formatted.includes('XP is doubled!'));
  assert(formatted.includes('Time remaining'));
});

test('formatEventAnnouncement shows effects', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0, dropRateModifier: 1.5 } });
  const formatted = svc.formatEventAnnouncement(event);
  assert(formatted.includes('XP'));
  assert(formatted.includes('2'));
});

test('formatEventAnnouncement shows regions', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.INVASION, name: 'Invasion', description: 'D', durationMs: ONE_HOUR_MS, affectedRegions: ['forest', 'plains'] });
  const formatted = svc.formatEventAnnouncement(event);
  assert(formatted.includes('forest'));
  assert(formatted.includes('plains'));
});

test('formatEventAnnouncement for scheduled event shows starts in', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Future', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  const formatted = svc.formatEventAnnouncement(event);
  assert(formatted.includes('Starts in'));
});

test('formatEventAnnouncement handles null', () => {
  const formatted = svc.formatEventAnnouncement(null);
  assert(formatted.includes('No event'));
});

test('formatActiveEventsList for empty list', () => {
  reset();
  const formatted = svc.formatActiveEventsList([]);
  assert(formatted.includes('No world events'));
});

test('formatActiveEventsList shows multiple events', () => {
  reset();
  const { event: e1 } = svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'XP Event', description: 'D', durationMs: ONE_HOUR_MS });
  const { event: e2 } = svc.createEvent({ type: svc.EVENT_TYPES.FESTIVAL, name: 'Festival', description: 'D', durationMs: ONE_HOUR_MS });
  const formatted = svc.formatActiveEventsList([e1, e2]);
  assert(formatted.includes('XP Event'));
  assert(formatted.includes('Festival'));
  assert(formatted.includes('DOUBLE_XP'));
  assert(formatted.includes('FESTIVAL'));
});

test('formatActiveEventsList shows ENDING SOON for ending events', () => {
  reset();
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'Almost Done', description: 'D', durationMs: ONE_HOUR_MS });
  svc.markEventEnding(event.id);
  const formatted = svc.formatActiveEventsList([svc.getEvent(event.id)]);
  assert(formatted.includes('ENDING SOON'));
});

// ==========================================
// Event system
// ==========================================
console.log('\n--- Event System Tests ---');

test('emits EVENT_STARTED when event is created as active', () => {
  reset();
  let fired = false;
  svc.on(svc.WORLD_EVENT_EVENTS.EVENT_STARTED, () => { fired = true; });
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  assert(fired);
});

test('emits EVENT_SCHEDULED when event starts in future', () => {
  reset();
  let fired = false;
  svc.on(svc.WORLD_EVENT_EVENTS.EVENT_SCHEDULED, () => { fired = true; });
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  assert(fired);
});

test('emits EVENT_COMPLETED when event is completed', () => {
  reset();
  let eventData = null;
  svc.on(svc.WORLD_EVENT_EVENTS.EVENT_COMPLETED, (data) => { eventData = data; });
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.completeEvent(event.id);
  assert(eventData !== null);
  assertEqual(eventData.event.state, svc.EVENT_STATE.COMPLETED);
});

test('emits EVENT_CANCELLED when event is cancelled', () => {
  reset();
  let fired = false;
  svc.on(svc.WORLD_EVENT_EVENTS.EVENT_CANCELLED, () => { fired = true; });
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.cancelEvent(event.id);
  assert(fired);
});

test('off removes event listener', () => {
  reset();
  let count = 0;
  const handler = () => count++;
  svc.on(svc.WORLD_EVENT_EVENTS.EVENT_STARTED, handler);
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.off(svc.WORLD_EVENT_EVENTS.EVENT_STARTED, handler);
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T2', description: 'D', durationMs: ONE_HOUR_MS });
  assertEqual(count, 1);
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('double XP event affects experience calculation', () => {
  reset();
  svc.createEvent({ type: svc.EVENT_TYPES.DOUBLE_XP, name: 'Double XP', description: 'D', durationMs: ONE_HOUR_MS, effects: { xpMultiplier: 2.0 } });

  const effects = svc.getActiveEffects();
  const baseXp = 100;
  const bonusXp = Math.round(baseXp * effects.xpMultiplier);
  assertEqual(bonusXp, 200);
});

test('event lifecycle: schedule -> start -> ending -> complete', () => {
  reset();
  // Schedule future event
  const { event } = svc.createEvent({ type: svc.EVENT_TYPES.FESTIVAL, name: 'Town Festival', description: 'D', durationMs: ONE_HOUR_MS, startTime: FUTURE_TIME });
  assertEqual(event.state, svc.EVENT_STATE.SCHEDULED);
  assert(!svc.isEventTypeActive(svc.EVENT_TYPES.FESTIVAL));

  // Manually start it
  svc.startEvent(event.id);
  assertEqual(svc.getEvent(event.id).state, svc.EVENT_STATE.ACTIVE);
  assert(svc.isEventTypeActive(svc.EVENT_TYPES.FESTIVAL));

  // Mark as ending
  svc.markEventEnding(event.id);
  assertEqual(svc.getEvent(event.id).state, svc.EVENT_STATE.ENDING);

  // Complete it
  svc.completeEvent(event.id);
  assertEqual(svc.getEvent(event.id).state, svc.EVENT_STATE.COMPLETED);
  assert(!svc.isEventTypeActive(svc.EVENT_TYPES.FESTIVAL));
});

test('reset clears all state', () => {
  svc.createEvent({ type: svc.EVENT_TYPES.CUSTOM, name: 'T', description: 'D', durationMs: ONE_HOUR_MS });
  svc.reset();
  assertEqual(svc.getAllEvents().length, 0);
  assert(!svc.isEventTypeActive(svc.EVENT_TYPES.CUSTOM));
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
