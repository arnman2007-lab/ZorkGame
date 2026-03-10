/**
 * Tests for Weather Event Service
 */

const svc = require('../server/services/weatherEventService');
const { WEATHER_TYPES } = require('../server/services/weatherService');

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

console.log('\n=== Weather Event Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports WEATHER_EVENT_TYPES', () => {
  const t = svc.WEATHER_EVENT_TYPES;
  assert(t.STORM_SURGE === 'storm_surge', 'STORM_SURGE value');
  assert(t.GREAT_DROUGHT === 'great_drought', 'GREAT_DROUGHT value');
  assert(t.BLIZZARD_SIEGE === 'blizzard_siege', 'BLIZZARD_SIEGE value');
  assert(t.FLOOD_WARNING === 'flood_warning', 'FLOOD_WARNING value');
  assert(t.FOG_CURSE === 'fog_curse', 'FOG_CURSE value');
  assert(t.WINDSTORM === 'windstorm', 'WINDSTORM value');
});

test('exports WEATHER_EVENT_INFO with all event types', () => {
  const info = svc.WEATHER_EVENT_INFO;
  for (const evType of Object.values(svc.WEATHER_EVENT_TYPES)) {
    assert(info[evType], `Missing info for ${evType}`);
    assert(typeof info[evType].name === 'string', `name should be string for ${evType}`);
    assert(typeof info[evType].announcement === 'string', `announcement should be string for ${evType}`);
    assert(typeof info[evType].endAnnouncement === 'string', `endAnnouncement should be string for ${evType}`);
    assert(typeof info[evType].effects === 'object', `effects should be object for ${evType}`);
  }
});

test('exports EVENT_TRIGGER_THRESHOLDS for all event types', () => {
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS;
  for (const evType of Object.values(svc.WEATHER_EVENT_TYPES)) {
    assert(typeof thresh[evType] === 'number', `Missing threshold for ${evType}`);
    assert(thresh[evType] >= 1, `Threshold for ${evType} should be >= 1`);
  }
});

test('exports EVENT_TRIGGER_WEATHERS for all event types', () => {
  const tw = svc.EVENT_TRIGGER_WEATHERS;
  for (const evType of Object.values(svc.WEATHER_EVENT_TYPES)) {
    assert(Array.isArray(tw[evType]), `Missing trigger weathers for ${evType}`);
    assert(tw[evType].length > 0, `Trigger weathers for ${evType} should not be empty`);
  }
});

test('exports required functions', () => {
  assert(typeof svc.startEvent === 'function', 'startEvent');
  assert(typeof svc.endEvent === 'function', 'endEvent');
  assert(typeof svc.getActiveEvents === 'function', 'getActiveEvents');
  assert(typeof svc.isEventActive === 'function', 'isEventActive');
  assert(typeof svc.processTick === 'function', 'processTick');
  assert(typeof svc.getActiveEventEffects === 'function', 'getActiveEventEffects');
  assert(typeof svc.formatActiveEvents === 'function', 'formatActiveEvents');
  assert(typeof svc.formatEventStart === 'function', 'formatEventStart');
  assert(typeof svc.formatEventEnd === 'function', 'formatEventEnd');
  assert(typeof svc.reset === 'function', 'reset');
  assert(typeof svc.on === 'function', 'on');
  assert(typeof svc.off === 'function', 'off');
});

// ==========================================
// startEvent
// ==========================================
console.log('\n--- startEvent Tests ---');

test('startEvent returns success for valid event type', () => {
  reset();
  const result = svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE);
  assert(result.success === true, 'should succeed');
  assert(result.event !== undefined, 'should return event state');
  assertEqual(result.event.type, svc.WEATHER_EVENT_TYPES.STORM_SURGE, 'event type');
});

test('startEvent returns error for unknown event type', () => {
  reset();
  const result = svc.startEvent('invalid_event');
  assert(result.success === false, 'should fail');
  assert(typeof result.error === 'string', 'should have error message');
});

test('startEvent returns error if event already active', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT);
  const result = svc.startEvent(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT);
  assert(result.success === false, 'should fail on duplicate');
  assert(typeof result.error === 'string', 'should have error message');
});

test('startEvent supports per-region events', () => {
  reset();
  const r1 = svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE, 'region_a');
  const r2 = svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE, 'region_b');
  assert(r1.success === true, 'region_a start should succeed');
  assert(r2.success === true, 'region_b start should succeed');
});

test('startEvent event state includes startedAt timestamp', () => {
  reset();
  const before = Date.now();
  const result = svc.startEvent(svc.WEATHER_EVENT_TYPES.FOG_CURSE);
  assert(result.event.startedAt >= before, 'startedAt should be set');
});

// ==========================================
// endEvent
// ==========================================
console.log('\n--- endEvent Tests ---');

test('endEvent returns success for active event', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.BLIZZARD_SIEGE);
  const result = svc.endEvent(svc.WEATHER_EVENT_TYPES.BLIZZARD_SIEGE);
  assert(result.success === true, 'should succeed');
});

test('endEvent returns error if event not active', () => {
  reset();
  const result = svc.endEvent(svc.WEATHER_EVENT_TYPES.BLIZZARD_SIEGE);
  assert(result.success === false, 'should fail');
  assert(typeof result.error === 'string', 'should have error message');
});

test('endEvent removes event from active events', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.WINDSTORM);
  svc.endEvent(svc.WEATHER_EVENT_TYPES.WINDSTORM);
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.WINDSTORM), 'event should no longer be active');
});

// ==========================================
// getActiveEvents
// ==========================================
console.log('\n--- getActiveEvents Tests ---');

test('getActiveEvents returns empty array with no events', () => {
  reset();
  const events = svc.getActiveEvents();
  assert(Array.isArray(events), 'should return array');
  assertEqual(events.length, 0, 'should be empty');
});

test('getActiveEvents returns started events', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE);
  svc.startEvent(svc.WEATHER_EVENT_TYPES.FLOOD_WARNING);
  const events = svc.getActiveEvents();
  assertEqual(events.length, 2, 'should have 2 active events');
});

test('getActiveEvents is region-specific', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE, 'north');
  svc.startEvent(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT, 'south');
  assertEqual(svc.getActiveEvents('north').length, 1, 'north should have 1 event');
  assertEqual(svc.getActiveEvents('south').length, 1, 'south should have 1 event');
  assertEqual(svc.getActiveEvents().length, 0, 'global should have 0 events');
});

// ==========================================
// isEventActive
// ==========================================
console.log('\n--- isEventActive Tests ---');

test('isEventActive returns false when event not started', () => {
  reset();
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT), 'should be false');
});

test('isEventActive returns true after startEvent', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT);
  assert(svc.isEventActive(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT), 'should be true');
});

test('isEventActive returns false after endEvent', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.FOG_CURSE);
  svc.endEvent(svc.WEATHER_EVENT_TYPES.FOG_CURSE);
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.FOG_CURSE), 'should be false after end');
});

// ==========================================
// processTick
// ==========================================
console.log('\n--- processTick Tests ---');

test('processTick returns started/ended arrays', () => {
  reset();
  const result = svc.processTick(WEATHER_TYPES.CLEAR);
  assert(Array.isArray(result.started), 'started should be array');
  assert(Array.isArray(result.ended), 'ended should be array');
});

test('processTick does not trigger event before threshold', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.STORM_SURGE];
  for (let i = 0; i < thresh - 1; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'should not trigger before threshold');
});

test('processTick triggers storm_surge after threshold storm ticks', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.STORM_SURGE];
  let lastResult;
  for (let i = 0; i < thresh; i++) {
    lastResult = svc.processTick(WEATHER_TYPES.STORM);
  }
  assert(svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'storm_surge should be active');
  assert(lastResult.started.includes(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'started should include storm_surge');
});

test('processTick triggers great_drought after threshold heatwave ticks', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT];
  for (let i = 0; i < thresh; i++) {
    svc.processTick(WEATHER_TYPES.HEATWAVE);
  }
  assert(svc.isEventActive(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT), 'great_drought should be active');
});

test('processTick ends active event when triggering weather stops', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.STORM_SURGE];
  for (let i = 0; i < thresh; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  assert(svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'storm_surge should be active');
  const result = svc.processTick(WEATHER_TYPES.CLEAR);
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'storm_surge should end');
  assert(result.ended.includes(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'ended should include storm_surge');
});

test('processTick triggers flood_warning from heavy_rain', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.FLOOD_WARNING];
  for (let i = 0; i < thresh; i++) {
    svc.processTick(WEATHER_TYPES.HEAVY_RAIN);
  }
  assert(svc.isEventActive(svc.WEATHER_EVENT_TYPES.FLOOD_WARNING), 'flood_warning should trigger from heavy_rain');
});

test('processTick resets counter when weather type changes', () => {
  reset();
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.STORM_SURGE];
  for (let i = 0; i < thresh - 1; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  // Switch weather - counter should reset
  svc.processTick(WEATHER_TYPES.CLEAR);
  // Back to storm - need to reach threshold again from scratch
  for (let i = 0; i < thresh - 1; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'should not trigger when counter reset');
});

// ==========================================
// getActiveEventEffects
// ==========================================
console.log('\n--- getActiveEventEffects Tests ---');

test('getActiveEventEffects returns empty object with no events', () => {
  reset();
  const effects = svc.getActiveEventEffects();
  assertEqual(Object.keys(effects).length, 0, 'should be empty');
});

test('getActiveEventEffects returns combined effects from active events', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE);
  const effects = svc.getActiveEventEffects();
  assert(typeof effects.movementModifier === 'number', 'should have movementModifier');
});

test('getActiveEventEffects combines multiple events with most restrictive movement', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE);    // movementModifier: 0.5
  svc.startEvent(svc.WEATHER_EVENT_TYPES.FLOOD_WARNING);  // movementModifier: 0.7
  const effects = svc.getActiveEventEffects();
  // Most restrictive (lowest) modifier should win for movementModifier
  assert(effects.movementModifier <= 0.5, 'most restrictive movement modifier should apply');
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatActiveEvents returns no-events string when none active', () => {
  reset();
  const text = svc.formatActiveEvents();
  assert(typeof text === 'string', 'should return string');
  assert(text.length > 0, 'should not be empty');
});

test('formatActiveEvents includes event names when events are active', () => {
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT);
  const text = svc.formatActiveEvents();
  assert(text.includes('Great Drought'), 'should include event name');
});

test('formatEventStart returns announcement string', () => {
  const text = svc.formatEventStart(svc.WEATHER_EVENT_TYPES.STORM_SURGE);
  assert(typeof text === 'string' && text.length > 0, 'should return non-empty string');
  assert(text === svc.WEATHER_EVENT_INFO[svc.WEATHER_EVENT_TYPES.STORM_SURGE].announcement, 'should match announcement');
});

test('formatEventEnd returns end announcement string', () => {
  const text = svc.formatEventEnd(svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT);
  assert(typeof text === 'string' && text.length > 0, 'should return non-empty string');
  assert(text === svc.WEATHER_EVENT_INFO[svc.WEATHER_EVENT_TYPES.GREAT_DROUGHT].endAnnouncement, 'should match endAnnouncement');
});

test('formatEventStart returns fallback for unknown event type', () => {
  const text = svc.formatEventStart('nonexistent_event');
  assert(typeof text === 'string' && text.length > 0, 'should return fallback string');
});

// ==========================================
// Event system (on/off)
// ==========================================
console.log('\n--- Event Listener Tests ---');

test('on/off EVENT_STARTED fires when event starts', () => {
  reset();
  let fired = false;
  let firedData = null;
  const handler = (data) => { fired = true; firedData = data; };
  svc.on(svc.EVENT_NAMES.EVENT_STARTED, handler);
  svc.startEvent(svc.WEATHER_EVENT_TYPES.WINDSTORM);
  assert(fired, 'listener should fire');
  assertEqual(firedData.eventType, svc.WEATHER_EVENT_TYPES.WINDSTORM, 'should pass event type');
  svc.off(svc.EVENT_NAMES.EVENT_STARTED, handler);
});

test('EVENT_ENDED fires when event ends', () => {
  reset();
  let fired = false;
  const handler = () => { fired = true; };
  svc.on(svc.EVENT_NAMES.EVENT_ENDED, handler);
  svc.startEvent(svc.WEATHER_EVENT_TYPES.WINDSTORM);
  svc.endEvent(svc.WEATHER_EVENT_TYPES.WINDSTORM);
  assert(fired, 'ended listener should fire');
  svc.off(svc.EVENT_NAMES.EVENT_ENDED, handler);
});

test('off removes listener so it no longer fires', () => {
  reset();
  let count = 0;
  const handler = () => { count++; };
  svc.on(svc.EVENT_NAMES.EVENT_STARTED, handler);
  svc.startEvent(svc.WEATHER_EVENT_TYPES.FOG_CURSE);
  svc.off(svc.EVENT_NAMES.EVENT_STARTED, handler);
  reset();
  svc.startEvent(svc.WEATHER_EVENT_TYPES.FOG_CURSE);
  assertEqual(count, 1, 'listener should only have fired once');
});

// ==========================================
// reset
// ==========================================
console.log('\n--- Reset Tests ---');

test('reset clears all active events', () => {
  svc.startEvent(svc.WEATHER_EVENT_TYPES.STORM_SURGE);
  svc.reset();
  assertEqual(svc.getActiveEvents().length, 0, 'should have no events after reset');
});

test('reset clears tick counters', () => {
  const thresh = svc.EVENT_TRIGGER_THRESHOLDS[svc.WEATHER_EVENT_TYPES.STORM_SURGE];
  for (let i = 0; i < thresh - 1; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  svc.reset();
  // After reset, need full threshold again
  for (let i = 0; i < thresh - 1; i++) {
    svc.processTick(WEATHER_TYPES.STORM);
  }
  assert(!svc.isEventActive(svc.WEATHER_EVENT_TYPES.STORM_SURGE), 'counters should be cleared after reset');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
