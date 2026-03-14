/**
 * Tests for seasonalEventService
 */

const svc = require('../server/services/seasonalEventService');
const { SEASONS, SEASONAL_EVENTS } = svc;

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
  svc.reset();
  fn();
}

// ==========================================
// normalizeDayToCycle
// ==========================================

test('normalizeDayToCycle - day 1 stays 1', () => {
  assertEqual(svc.normalizeDayToCycle(1), 1, 'day 1 = cycle 1');
});

test('normalizeDayToCycle - day 360 stays 360', () => {
  assertEqual(svc.normalizeDayToCycle(360), 360, 'day 360 = cycle 360');
});

test('normalizeDayToCycle - day 361 wraps to 1', () => {
  assertEqual(svc.normalizeDayToCycle(361), 1, 'day 361 wraps to 1');
});

test('normalizeDayToCycle - day 720 wraps to 360', () => {
  assertEqual(svc.normalizeDayToCycle(720), 360, 'day 720 wraps to 360');
});

test('normalizeDayToCycle - day 181 stays 181', () => {
  assertEqual(svc.normalizeDayToCycle(181), 181, 'day 181 stays 181');
});

// ==========================================
// getCurrentSeason
// ==========================================

test('getCurrentSeason - days 1-90 are winter', () => {
  assertEqual(svc.getCurrentSeason(1), SEASONS.WINTER, 'day 1 = winter');
  assertEqual(svc.getCurrentSeason(45), SEASONS.WINTER, 'day 45 = winter');
  assertEqual(svc.getCurrentSeason(90), SEASONS.WINTER, 'day 90 = winter');
});

test('getCurrentSeason - days 91-180 are spring', () => {
  assertEqual(svc.getCurrentSeason(91), SEASONS.SPRING, 'day 91 = spring');
  assertEqual(svc.getCurrentSeason(135), SEASONS.SPRING, 'day 135 = spring');
  assertEqual(svc.getCurrentSeason(180), SEASONS.SPRING, 'day 180 = spring');
});

test('getCurrentSeason - days 181-270 are summer', () => {
  assertEqual(svc.getCurrentSeason(181), SEASONS.SUMMER, 'day 181 = summer');
  assertEqual(svc.getCurrentSeason(225), SEASONS.SUMMER, 'day 225 = summer');
  assertEqual(svc.getCurrentSeason(270), SEASONS.SUMMER, 'day 270 = summer');
});

test('getCurrentSeason - days 271-360 are autumn', () => {
  assertEqual(svc.getCurrentSeason(271), SEASONS.AUTUMN, 'day 271 = autumn');
  assertEqual(svc.getCurrentSeason(315), SEASONS.AUTUMN, 'day 315 = autumn');
  assertEqual(svc.getCurrentSeason(360), SEASONS.AUTUMN, 'day 360 = autumn');
});

test('getCurrentSeason - day 361 wraps to winter', () => {
  assertEqual(svc.getCurrentSeason(361), SEASONS.WINTER, 'day 361 wraps to winter');
});

test('getCurrentSeason - day 451 wraps to spring', () => {
  assertEqual(svc.getCurrentSeason(451), SEASONS.SPRING, 'day 451 = spring (cycle 2)');
});

// ==========================================
// getSeasonInfo
// ==========================================

test('getSeasonInfo - winter info', () => {
  const info = svc.getSeasonInfo(SEASONS.WINTER);
  assert(info !== null, 'winter info not null');
  assertEqual(info.name, 'Winter', 'winter name is Winter');
  assert(typeof info.description === 'string', 'has description');
  assert(typeof info.icon === 'string', 'has icon');
});

test('getSeasonInfo - all four seasons have info', () => {
  for (const season of Object.values(SEASONS)) {
    const info = svc.getSeasonInfo(season);
    assert(info !== null, `${season} has info`);
    assert(info.name.length > 0, `${season} has name`);
  }
});

test('getSeasonInfo - unknown season returns null', () => {
  assert(svc.getSeasonInfo('bogus') === null, 'unknown season returns null');
});

// ==========================================
// getDayWithinSeason
// ==========================================

test('getDayWithinSeason - day 1 = day 1 of winter', () => {
  assertEqual(svc.getDayWithinSeason(1), 1, 'day 1 = season day 1');
});

test('getDayWithinSeason - day 90 = day 90 of winter', () => {
  assertEqual(svc.getDayWithinSeason(90), 90, 'day 90 = season day 90');
});

test('getDayWithinSeason - day 91 = day 1 of spring', () => {
  assertEqual(svc.getDayWithinSeason(91), 1, 'day 91 = season day 1 (spring start)');
});

test('getDayWithinSeason - day 180 = day 90 of spring', () => {
  assertEqual(svc.getDayWithinSeason(180), 90, 'day 180 = season day 90 (spring end)');
});

test('getDayWithinSeason - day 271 = day 1 of autumn', () => {
  assertEqual(svc.getDayWithinSeason(271), 1, 'day 271 = season day 1 (autumn start)');
});

// ==========================================
// getAbsoluteCycleDay
// ==========================================

test('getAbsoluteCycleDay - winter day 1 = cycle day 1', () => {
  assertEqual(svc.getAbsoluteCycleDay(SEASONS.WINTER, 1), 1, 'winter day 1 = cycle 1');
});

test('getAbsoluteCycleDay - spring day 1 = cycle day 91', () => {
  assertEqual(svc.getAbsoluteCycleDay(SEASONS.SPRING, 1), 91, 'spring day 1 = cycle 91');
});

test('getAbsoluteCycleDay - summer day 45 = cycle day 225', () => {
  assertEqual(svc.getAbsoluteCycleDay(SEASONS.SUMMER, 45), 225, 'summer day 45 = cycle 225');
});

test('getAbsoluteCycleDay - autumn day 90 = cycle day 360', () => {
  assertEqual(svc.getAbsoluteCycleDay(SEASONS.AUTUMN, 90), 360, 'autumn day 90 = cycle 360');
});

// ==========================================
// getAllSeasonalEvents
// ==========================================

test('getAllSeasonalEvents - returns all 8 events', () => {
  const events = svc.getAllSeasonalEvents();
  assertEqual(events.length, 8, 'there are 8 seasonal events');
});

test('getAllSeasonalEvents - each event has required fields', () => {
  const events = svc.getAllSeasonalEvents();
  for (const evt of events) {
    assert(typeof evt.id === 'string' && evt.id.length > 0, `${evt.id} has id`);
    assert(typeof evt.name === 'string' && evt.name.length > 0, `${evt.id} has name`);
    assert(typeof evt.description === 'string', `${evt.id} has description`);
    assert(typeof evt.durationMs === 'number' && evt.durationMs > 0, `${evt.id} has positive durationMs`);
    assert(Object.values(SEASONS).includes(evt.season), `${evt.id} has valid season`);
    assert(typeof evt.seasonDayStart === 'number', `${evt.id} has seasonDayStart`);
    assert(typeof evt.seasonDayEnd === 'number', `${evt.id} has seasonDayEnd`);
    assert(evt.seasonDayStart <= evt.seasonDayEnd, `${evt.id} start <= end`);
  }
});

test('getAllSeasonalEvents - returns a copy (not internal array)', () => {
  const a = svc.getAllSeasonalEvents();
  const b = svc.getAllSeasonalEvents();
  assert(a !== b, 'returns new array each call');
});

// ==========================================
// getSeasonalEvent
// ==========================================

test('getSeasonalEvent - finds feast_of_frost', () => {
  const evt = svc.getSeasonalEvent('feast_of_frost');
  assert(evt !== null, 'feast_of_frost found');
  assertEqual(evt.season, SEASONS.WINTER, 'feast_of_frost is winter');
});

test('getSeasonalEvent - unknown id returns null', () => {
  assert(svc.getSeasonalEvent('nonexistent') === null, 'unknown id returns null');
});

// ==========================================
// getActiveSeasonalEvents
// ==========================================

test('getActiveSeasonalEvents - feast_of_frost active on winter day 1', () => {
  // Winter starts at cycle day 1, feast_of_frost is season days 1-7
  const active = svc.getActiveSeasonalEvents(1);
  assert(active.some(e => e.id === 'feast_of_frost'), 'feast_of_frost active on day 1');
});

test('getActiveSeasonalEvents - feast_of_frost active on winter day 7', () => {
  const active = svc.getActiveSeasonalEvents(7);
  assert(active.some(e => e.id === 'feast_of_frost'), 'feast_of_frost active on day 7');
});

test('getActiveSeasonalEvents - feast_of_frost NOT active on winter day 8', () => {
  const active = svc.getActiveSeasonalEvents(8);
  assert(!active.some(e => e.id === 'feast_of_frost'), 'feast_of_frost inactive after day 7');
});

test('getActiveSeasonalEvents - spring_awakening active on day 91 (spring day 1)', () => {
  const active = svc.getActiveSeasonalEvents(91);
  assert(active.some(e => e.id === 'spring_awakening'), 'spring_awakening active on spring start');
});

test('getActiveSeasonalEvents - harvest_moon active on day 271 (autumn day 1)', () => {
  const active = svc.getActiveSeasonalEvents(271);
  assert(active.some(e => e.id === 'harvest_moon'), 'harvest_moon active on autumn start');
});

test('getActiveSeasonalEvents - no events between festivals', () => {
  // Winter day 10 (cycle day 10) - no events
  const active = svc.getActiveSeasonalEvents(10);
  assertEqual(active.length, 0, 'no events on winter day 10');
});

test('getActiveSeasonalEvents - winter_solstice active on cycle day 45', () => {
  // winter_solstice is season days 45-47 -> cycle days 45-47
  const active = svc.getActiveSeasonalEvents(45);
  assert(active.some(e => e.id === 'winter_solstice'), 'winter_solstice active cycle day 45');
});

test('getActiveSeasonalEvents - works with wrapped days (day 361 = cycle 1)', () => {
  const active = svc.getActiveSeasonalEvents(361);
  assert(active.some(e => e.id === 'feast_of_frost'), 'feast_of_frost active on day 361 (wrap)');
});

// ==========================================
// isSeasonalEventActive
// ==========================================

test('isSeasonalEventActive - true when active', () => {
  assert(svc.isSeasonalEventActive('feast_of_frost', 1), 'feast_of_frost active on day 1');
});

test('isSeasonalEventActive - false when not active', () => {
  assert(!svc.isSeasonalEventActive('feast_of_frost', 50), 'feast_of_frost not active on day 50');
});

test('isSeasonalEventActive - false for unknown event', () => {
  assert(!svc.isSeasonalEventActive('does_not_exist', 1), 'unknown event not active');
});

// ==========================================
// getUpcomingSeasonalEvents
// ==========================================

test('getUpcomingSeasonalEvents - returns up to count results', () => {
  const upcoming = svc.getUpcomingSeasonalEvents(10, 3);
  assert(upcoming.length <= 3, 'returns at most 3 results');
});

test('getUpcomingSeasonalEvents - default count is 5', () => {
  const upcoming = svc.getUpcomingSeasonalEvents(10);
  assert(upcoming.length <= 5, 'default returns at most 5');
});

test('getUpcomingSeasonalEvents - each result has startsInDays > 0', () => {
  const upcoming = svc.getUpcomingSeasonalEvents(10, 5);
  for (const u of upcoming) {
    assert(u.startsInDays > 0, `${u.eventDef.id} startsInDays > 0`);
  }
});

test('getUpcomingSeasonalEvents - sorted by soonest first', () => {
  const upcoming = svc.getUpcomingSeasonalEvents(10, 5);
  for (let i = 1; i < upcoming.length; i++) {
    assert(upcoming[i].startsInDays >= upcoming[i - 1].startsInDays, 'sorted ascending');
  }
});

test('getUpcomingSeasonalEvents - does not include currently active events', () => {
  // feast_of_frost is active on day 1
  const upcoming = svc.getUpcomingSeasonalEvents(1, 10);
  assert(!upcoming.some(u => u.eventDef.id === 'feast_of_frost'), 'active event not in upcoming');
});

// ==========================================
// scheduleSeasonalEvent
// ==========================================

test('scheduleSeasonalEvent - creates world event', () => {
  const eventsCreated = [];
  const mockWeSvc = {
    createEvent(params) {
      const event = { id: 'we_1', ...params };
      eventsCreated.push(event);
      return { success: true, event };
    }
  };
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  const result = svc.scheduleSeasonalEvent(eventDef, { worldEventService: mockWeSvc });
  assert(result.success, 'scheduleSeasonalEvent succeeds');
  assertEqual(eventsCreated.length, 1, 'one world event created');
});

test('scheduleSeasonalEvent - passes correct name and description', () => {
  let capturedParams = null;
  const mockWeSvc = {
    createEvent(params) {
      capturedParams = params;
      return { success: true, event: { id: 'we_1', ...params } };
    }
  };
  const eventDef = svc.getSeasonalEvent('spring_awakening');
  svc.scheduleSeasonalEvent(eventDef, { worldEventService: mockWeSvc });
  assertEqual(capturedParams.name, eventDef.name, 'correct name passed');
  assertEqual(capturedParams.description, eventDef.description, 'correct description passed');
});

test('scheduleSeasonalEvent - sets isSeasonal metadata', () => {
  let capturedParams = null;
  const mockWeSvc = {
    createEvent(params) {
      capturedParams = params;
      return { success: true, event: { id: 'we_1', ...params } };
    }
  };
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  svc.scheduleSeasonalEvent(eventDef, { worldEventService: mockWeSvc });
  assert(capturedParams.metadata.isSeasonal === true, 'isSeasonal metadata set');
  assertEqual(capturedParams.metadata.seasonalEventId, 'feast_of_frost', 'seasonalEventId set');
});

test('scheduleSeasonalEvent - fails with null eventDef', () => {
  const result = svc.scheduleSeasonalEvent(null, {});
  assert(!result.success, 'fails with null eventDef');
  assert(typeof result.error === 'string', 'has error message');
});

test('scheduleSeasonalEvent - emits seasonal_event_started event', () => {
  let emitted = null;
  svc.on('seasonal_event_started', (data) => { emitted = data; });
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  svc.scheduleSeasonalEvent(eventDef, { worldEventService: mockWeSvc });
  assert(emitted !== null, 'seasonal_event_started emitted');
  assertEqual(emitted.eventDef.id, 'feast_of_frost', 'emitted eventDef id correct');
});

// ==========================================
// checkAndTriggerSeasonalEvents
// ==========================================

test('checkAndTriggerSeasonalEvents - triggers feast_of_frost on day 1', () => {
  const triggered = [];
  const mockWeSvc = {
    createEvent(params) {
      const event = { id: `we_${triggered.length + 1}`, ...params };
      triggered.push(event);
      return { success: true, event };
    }
  };
  const results = svc.checkAndTriggerSeasonalEvents(1, { worldEventService: mockWeSvc });
  assert(results.length > 0, 'at least one event triggered on day 1');
  assert(results.some(r => r.eventDef.id === 'feast_of_frost'), 'feast_of_frost triggered on day 1');
});

test('checkAndTriggerSeasonalEvents - does NOT trigger feast_of_frost on day 2 (not start day)', () => {
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  const results = svc.checkAndTriggerSeasonalEvents(2, { worldEventService: mockWeSvc });
  assert(!results.some(r => r.eventDef.id === 'feast_of_frost'), 'feast_of_frost not re-triggered on day 2');
});

test('checkAndTriggerSeasonalEvents - does NOT double-trigger same event same day', () => {
  const triggered = [];
  const mockWeSvc = {
    createEvent(params) {
      const event = { id: `we_${triggered.length + 1}`, ...params };
      triggered.push(event);
      return { success: true, event };
    }
  };
  svc.checkAndTriggerSeasonalEvents(1, { worldEventService: mockWeSvc });
  const firstCount = triggered.length;
  svc.checkAndTriggerSeasonalEvents(1, { worldEventService: mockWeSvc });
  assertEqual(triggered.length, firstCount, 'no double-trigger on same day');
});

test('checkAndTriggerSeasonalEvents - no events triggered on non-event day', () => {
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  const results = svc.checkAndTriggerSeasonalEvents(10, { worldEventService: mockWeSvc });
  assertEqual(results.length, 0, 'no events triggered on non-event day 10');
});

test('checkAndTriggerSeasonalEvents - triggers spring_awakening on day 91', () => {
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  const results = svc.checkAndTriggerSeasonalEvents(91, { worldEventService: mockWeSvc });
  assert(results.some(r => r.eventDef.id === 'spring_awakening'), 'spring_awakening triggered on day 91');
});

// ==========================================
// formatSeasonalEvent
// ==========================================

test('formatSeasonalEvent - returns string', () => {
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  const output = svc.formatSeasonalEvent(eventDef);
  assert(typeof output === 'string' && output.length > 0, 'returns non-empty string');
});

test('formatSeasonalEvent - contains event name', () => {
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  const output = svc.formatSeasonalEvent(eventDef);
  assert(output.includes('Feast of Frost'), 'output contains event name');
});

test('formatSeasonalEvent - contains season info', () => {
  const eventDef = svc.getSeasonalEvent('feast_of_frost');
  const output = svc.formatSeasonalEvent(eventDef);
  assert(output.includes('Winter'), 'output contains season');
});

test('formatSeasonalEvent - null returns fallback', () => {
  const output = svc.formatSeasonalEvent(null);
  assert(typeof output === 'string', 'handles null gracefully');
});

// ==========================================
// formatCurrentSeasonStatus
// ==========================================

test('formatCurrentSeasonStatus - returns string', () => {
  const output = svc.formatCurrentSeasonStatus(1);
  assert(typeof output === 'string' && output.length > 0, 'returns non-empty string');
});

test('formatCurrentSeasonStatus - mentions current season', () => {
  const output = svc.formatCurrentSeasonStatus(1);
  assert(output.includes('Winter'), 'output mentions winter');
});

test('formatCurrentSeasonStatus - shows active events during festival', () => {
  const output = svc.formatCurrentSeasonStatus(1);
  assert(output.includes('Feast of Frost'), 'output shows active Feast of Frost');
});

test('formatCurrentSeasonStatus - shows no events when quiet', () => {
  const output = svc.formatCurrentSeasonStatus(10);
  assert(output.includes('No seasonal events'), 'shows no events message on quiet day');
});

test('formatCurrentSeasonStatus - shows season day', () => {
  const output = svc.formatCurrentSeasonStatus(1);
  assert(output.includes('Day 1'), 'shows season day 1');
});

// ==========================================
// Event listener system
// ==========================================

test('on/off - listener receives seasonal_event_started', () => {
  let received = null;
  const cb = (data) => { received = data; };
  svc.on('seasonal_event_started', cb);
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  svc.scheduleSeasonalEvent(svc.getSeasonalEvent('feast_of_frost'), { worldEventService: mockWeSvc });
  assert(received !== null, 'listener received event');
  svc.off('seasonal_event_started', cb);
});

test('off - removes listener', () => {
  let count = 0;
  const cb = () => { count++; };
  svc.on('seasonal_event_started', cb);
  svc.off('seasonal_event_started', cb);
  const mockWeSvc = {
    createEvent(params) { return { success: true, event: { id: 'we_1', ...params } }; }
  };
  svc.scheduleSeasonalEvent(svc.getSeasonalEvent('feast_of_frost'), { worldEventService: mockWeSvc });
  assertEqual(count, 0, 'listener not called after off');
});

// ==========================================
// reset
// ==========================================

test('reset - clears triggeredToday', () => {
  let triggerCount = 0;
  const mockWeSvc = {
    createEvent(params) {
      triggerCount++;
      return { success: true, event: { id: `we_${triggerCount}`, ...params } };
    }
  };
  svc.checkAndTriggerSeasonalEvents(1, { worldEventService: mockWeSvc });
  const firstCount = triggerCount;
  svc.reset();
  svc.checkAndTriggerSeasonalEvents(1, { worldEventService: mockWeSvc });
  assert(triggerCount > firstCount, 'events trigger again after reset');
});

// ==========================================
// Report
// ==========================================

console.log(`\n=== seasonalEventService test results ===`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed > 0) process.exit(1);
