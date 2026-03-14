/**
 * Tests for eventTriggerService.js
 * Event trigger system: time-based and player-count-based triggers for world events.
 */

const assert = require('assert');

// ===== Mock dependencies =====

// Mock timeOfDayService
const mockTimeSvcListeners = {};
const mockTimeSvc = {
  on: (event, cb) => {
    if (!mockTimeSvcListeners[event]) mockTimeSvcListeners[event] = [];
    mockTimeSvcListeners[event].push(cb);
  },
  off: (event, cb) => {
    if (mockTimeSvcListeners[event]) {
      mockTimeSvcListeners[event] = mockTimeSvcListeners[event].filter(l => l !== cb);
    }
  },
  emit: (event, data) => {
    (mockTimeSvcListeners[event] || []).forEach(cb => cb(data));
  }
};

// Mock worldEventService
let mockCreatedEvents = [];
let mockActiveEventsByType = {};
const mockWorldEventSvc = {
  createEvent: (params) => {
    const event = {
      id: `mock_event_${mockCreatedEvents.length + 1}`,
      type: params.type,
      name: params.name,
      description: params.description,
      durationMs: params.durationMs,
      effects: params.effects || {},
      affectedRegions: params.affectedRegions || null,
      metadata: params.metadata || {},
      state: 'active'
    };
    mockCreatedEvents.push(event);
    return { success: true, event };
  },
  getActiveEventsByType: (type) => {
    return mockActiveEventsByType[type] || [];
  }
};

// Inject mocks before requiring the service
const Module = require('module');
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './timeOfDayService') return mockTimeSvc;
  if (request === './worldEventService') return mockWorldEventSvc;
  return originalLoad.apply(this, arguments);
};

const svc = require('../server/services/eventTriggerService');

// Restore original loader
Module._load = originalLoad;

// ===== Helpers =====

function makeTimeTrigger(overrides = {}) {
  return {
    hour: 8,
    period: null,
    eventTemplate: {
      type: 'festival',
      name: 'Morning Festival',
      description: 'A festival begins at dawn.',
      durationMs: 3600000
    },
    cooldownMs: 0,
    minPlayerCount: 0,
    maxConcurrent: 1,
    ...overrides
  };
}

function makePlayerCountTrigger(overrides = {}) {
  return {
    threshold: 5,
    direction: 'above',
    eventTemplate: {
      type: 'double_xp',
      name: 'Population Boom',
      description: 'Server is busy!',
      durationMs: 1800000
    },
    cooldownMs: 0,
    maxConcurrent: 1,
    ...overrides
  };
}

function reset() {
  svc.reset();
  mockCreatedEvents = [];
  mockActiveEventsByType = {};
}

// ===== Tests =====

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    reset();
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (e) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${e.message}`);
    failed++;
  }
}

console.log('\neventTriggerService.js tests\n');

// ── Constants ──────────────────────────────────────────────────────────────

console.log('Constants:');

test('TRIGGER_TYPES has TIME_BASED and PLAYER_COUNT', () => {
  assert.strictEqual(svc.TRIGGER_TYPES.TIME_BASED, 'time_based');
  assert.strictEqual(svc.TRIGGER_TYPES.PLAYER_COUNT, 'player_count');
});

test('COUNT_DIRECTION has ABOVE and BELOW', () => {
  assert.strictEqual(svc.COUNT_DIRECTION.ABOVE, 'above');
  assert.strictEqual(svc.COUNT_DIRECTION.BELOW, 'below');
});

test('TRIGGER_EVENTS has TRIGGER_FIRED and TRIGGER_SKIPPED', () => {
  assert.strictEqual(svc.TRIGGER_EVENTS.TRIGGER_FIRED, 'trigger_fired');
  assert.strictEqual(svc.TRIGGER_EVENTS.TRIGGER_SKIPPED, 'trigger_skipped');
});

// ── registerTimeTrigger ────────────────────────────────────────────────────

console.log('\nregisterTimeTrigger:');

test('registers a valid hour-based trigger', () => {
  const result = svc.registerTimeTrigger(makeTimeTrigger({ hour: 8, period: null }));
  assert.strictEqual(result.success, true);
  assert.ok(result.trigger.id);
  assert.strictEqual(result.trigger.type, 'time_based');
  assert.strictEqual(result.trigger.hour, 8);
  assert.strictEqual(result.trigger.enabled, true);
});

test('registers a valid period-based trigger', () => {
  const result = svc.registerTimeTrigger(makeTimeTrigger({ hour: null, period: 'morning' }));
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.trigger.period, 'morning');
});

test('rejects trigger with neither hour nor period', () => {
  const result = svc.registerTimeTrigger(makeTimeTrigger({ hour: null, period: null }));
  assert.strictEqual(result.success, false);
  assert.ok(result.error);
});

test('rejects trigger with invalid hour', () => {
  const result = svc.registerTimeTrigger(makeTimeTrigger({ hour: 25 }));
  assert.strictEqual(result.success, false);
});

test('rejects trigger with missing eventTemplate', () => {
  const params = makeTimeTrigger();
  delete params.eventTemplate;
  const result = svc.registerTimeTrigger(params);
  assert.strictEqual(result.success, false);
});

test('rejects trigger with non-positive durationMs', () => {
  const result = svc.registerTimeTrigger(makeTimeTrigger({
    eventTemplate: { type: 'festival', name: 'X', description: 'Y', durationMs: 0 }
  }));
  assert.strictEqual(result.success, false);
});

test('rejects duplicate trigger IDs', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'dup' });
  const result = svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'dup' });
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('dup'));
});

test('accepts custom trigger ID', () => {
  const result = svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'custom_id' });
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.trigger.id, 'custom_id');
});

// ── registerPlayerCountTrigger ─────────────────────────────────────────────

console.log('\nregisterPlayerCountTrigger:');

test('registers a valid player-count trigger', () => {
  const result = svc.registerPlayerCountTrigger(makePlayerCountTrigger());
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.trigger.type, 'player_count');
  assert.strictEqual(result.trigger.threshold, 5);
  assert.strictEqual(result.trigger.direction, 'above');
});

test('registers a below-direction trigger', () => {
  const result = svc.registerPlayerCountTrigger(makePlayerCountTrigger({ direction: 'below' }));
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.trigger.direction, 'below');
});

test('rejects trigger with invalid threshold', () => {
  const result = svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: -1 }));
  assert.strictEqual(result.success, false);
});

test('rejects trigger with invalid direction', () => {
  const result = svc.registerPlayerCountTrigger(makePlayerCountTrigger({ direction: 'sideways' }));
  assert.strictEqual(result.success, false);
});

test('rejects trigger with missing eventTemplate', () => {
  const params = makePlayerCountTrigger();
  delete params.eventTemplate;
  const result = svc.registerPlayerCountTrigger(params);
  assert.strictEqual(result.success, false);
});

// ── Queries ────────────────────────────────────────────────────────────────

console.log('\nQueries:');

test('getTrigger returns trigger by ID', () => {
  const { trigger } = svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'q1' });
  const found = svc.getTrigger('q1');
  assert.strictEqual(found.id, 'q1');
});

test('getTrigger returns null for unknown ID', () => {
  assert.strictEqual(svc.getTrigger('nope'), null);
});

test('getAllTriggers returns all registered triggers', () => {
  svc.registerTimeTrigger(makeTimeTrigger());
  svc.registerPlayerCountTrigger(makePlayerCountTrigger());
  assert.strictEqual(svc.getAllTriggers().length, 2);
});

test('getEnabledTriggers excludes disabled triggers', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'on' });
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'off', enabled: false });
  const enabled = svc.getEnabledTriggers();
  assert.strictEqual(enabled.length, 1);
  assert.strictEqual(enabled[0].id, 'on');
});

test('getTriggersByType filters by type', () => {
  svc.registerTimeTrigger(makeTimeTrigger());
  svc.registerPlayerCountTrigger(makePlayerCountTrigger());
  assert.strictEqual(svc.getTriggersByType('time_based').length, 1);
  assert.strictEqual(svc.getTriggersByType('player_count').length, 1);
});

// ── Enable / disable ───────────────────────────────────────────────────────

console.log('\nEnable / disable:');

test('disableTrigger sets enabled to false', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'dis' });
  const ok = svc.disableTrigger('dis');
  assert.strictEqual(ok, true);
  assert.strictEqual(svc.getTrigger('dis').enabled, false);
});

test('enableTrigger sets enabled to true', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'en', enabled: false });
  svc.enableTrigger('en');
  assert.strictEqual(svc.getTrigger('en').enabled, true);
});

test('disableTrigger returns false for unknown trigger', () => {
  assert.strictEqual(svc.disableTrigger('ghost'), false);
});

test('unregisterTrigger removes trigger', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'del' });
  assert.strictEqual(svc.unregisterTrigger('del'), true);
  assert.strictEqual(svc.getTrigger('del'), null);
});

test('unregisterTrigger returns false for unknown trigger', () => {
  assert.strictEqual(svc.unregisterTrigger('ghost'), false);
});

// ── checkEligibility ───────────────────────────────────────────────────────

console.log('\ncheckEligibility:');

test('eligible when no cooldown and no min players', () => {
  const { trigger } = svc.registerTimeTrigger(makeTimeTrigger({ cooldownMs: 0, minPlayerCount: 0 }));
  const result = svc.checkEligibility(trigger, 10);
  assert.strictEqual(result.eligible, true);
});

test('ineligible when within cooldown period', () => {
  const { trigger } = svc.registerTimeTrigger(makeTimeTrigger({ cooldownMs: 60000 }));
  trigger.lastFiredAt = Date.now() - 1000; // fired 1s ago, cooldown = 60s
  const result = svc.checkEligibility(trigger, 10);
  assert.strictEqual(result.eligible, false);
  assert.ok(result.reason.includes('cooldown'));
});

test('ineligible when player count below minPlayerCount', () => {
  const { trigger } = svc.registerTimeTrigger(makeTimeTrigger({ minPlayerCount: 10 }));
  const result = svc.checkEligibility(trigger, 3);
  assert.strictEqual(result.eligible, false);
  assert.ok(result.reason.includes('insufficient players'));
});

test('ineligible when maxConcurrent already reached', () => {
  const { trigger } = svc.registerTimeTrigger(makeTimeTrigger({ maxConcurrent: 1 }));
  mockActiveEventsByType['festival'] = [{ id: 'existing' }];
  const result = svc.checkEligibility(trigger, 10);
  assert.strictEqual(result.eligible, false);
  assert.ok(result.reason.includes('max concurrent'));
});

test('eligible after cooldown expires', () => {
  const { trigger } = svc.registerTimeTrigger(makeTimeTrigger({ cooldownMs: 1000 }));
  trigger.lastFiredAt = Date.now() - 2000; // fired 2s ago, cooldown = 1s
  const result = svc.checkEligibility(trigger, 10);
  assert.strictEqual(result.eligible, true);
});

// ── fireTrigger (manual) ───────────────────────────────────────────────────

console.log('\nfireTrigger (manual):');

test('fireTrigger creates world event and emits trigger_fired', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'ft1' });
  let fired = null;
  svc.on('trigger_fired', (data) => { fired = data; });

  const result = svc.fireTrigger('ft1', 5);
  assert.strictEqual(result.success, true);
  assert.ok(result.event);
  assert.strictEqual(result.event.type, 'festival');
  assert.strictEqual(mockCreatedEvents.length, 1);
  assert.ok(fired);
  assert.strictEqual(fired.trigger.id, 'ft1');
});

test('fireTrigger returns error for unknown trigger', () => {
  const result = svc.fireTrigger('nope');
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('not found'));
});

test('fireTrigger returns error for disabled trigger', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'dis2', enabled: false });
  const result = svc.fireTrigger('dis2');
  assert.strictEqual(result.success, false);
  assert.ok(result.error.includes('disabled'));
});

test('fireTrigger updates lastFiredAt', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'lf1' });
  const before = Date.now();
  svc.fireTrigger('lf1', 5);
  const trigger = svc.getTrigger('lf1');
  assert.ok(trigger.lastFiredAt >= before);
});

test('fireTrigger emits trigger_skipped when cooldown not met', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger({ cooldownMs: 60000 }), id: 'cd1' });
  const trigger = svc.getTrigger('cd1');
  trigger.lastFiredAt = Date.now(); // just fired
  let skipped = null;
  svc.on('trigger_skipped', (data) => { skipped = data; });
  const result = svc.fireTrigger('cd1', 5);
  assert.strictEqual(result.success, false);
  assert.ok(skipped);
});

// ── processTimeTriggers ────────────────────────────────────────────────────

console.log('\nprocessTimeTriggers:');

test('fires trigger matching specific hour', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: 12, period: null }));
  svc.processTimeTriggers({ hour: 12, period: 'afternoon', oldPeriod: 'morning' });
  assert.strictEqual(mockCreatedEvents.length, 1);
});

test('fires trigger matching period transition', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: null, period: 'evening' }));
  svc.processTimeTriggers({ hour: 18, period: 'evening', oldPeriod: 'afternoon' });
  assert.strictEqual(mockCreatedEvents.length, 1);
});

test('does not fire period trigger when period did not change', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: null, period: 'morning' }));
  svc.processTimeTriggers({ hour: 10, period: 'morning', oldPeriod: 'morning' });
  assert.strictEqual(mockCreatedEvents.length, 0);
});

test('does not fire trigger when hour does not match', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: 8, period: null }));
  svc.processTimeTriggers({ hour: 14, period: 'afternoon', oldPeriod: 'morning' });
  assert.strictEqual(mockCreatedEvents.length, 0);
});

test('fires both hour and period triggers when both match', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: 18, period: null }));
  svc.registerTimeTrigger(makeTimeTrigger({ hour: null, period: 'evening', eventTemplate: {
    type: 'invasion', name: 'Invasion', description: 'desc', durationMs: 1000
  }}));
  svc.processTimeTriggers({ hour: 18, period: 'evening', oldPeriod: 'afternoon' });
  assert.strictEqual(mockCreatedEvents.length, 2);
});

test('time-of-day hour_changed integration: listens via mockTimeSvc', () => {
  svc.registerTimeTrigger(makeTimeTrigger({ hour: 6, period: null }));
  mockTimeSvc.emit('hour_changed', { hour: 6, period: 'dawn', oldPeriod: 'midnight' });
  assert.strictEqual(mockCreatedEvents.length, 1);
});

// ── checkPlayerCountTriggers ───────────────────────────────────────────────

console.log('\ncheckPlayerCountTriggers:');

test('fires above-direction trigger when count crosses threshold upward', () => {
  svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: 5, direction: 'above' }));
  svc.checkPlayerCountTriggers(3); // set baseline: 3 players
  svc.checkPlayerCountTriggers(5); // crosses: 3→5 (≥5)
  assert.strictEqual(mockCreatedEvents.length, 1);
});

test('does not fire above-direction trigger if already above threshold', () => {
  svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: 5, direction: 'above' }));
  svc.checkPlayerCountTriggers(6); // crosses 0→6: fires once
  const afterFirst = mockCreatedEvents.length; // = 1
  svc.checkPlayerCountTriggers(8); // already above threshold, no re-crossing
  assert.strictEqual(mockCreatedEvents.length, afterFirst); // no additional fire
});

test('fires below-direction trigger when count crosses threshold downward', () => {
  svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: 5, direction: 'below' }));
  svc.checkPlayerCountTriggers(6); // set baseline above threshold
  svc.checkPlayerCountTriggers(4); // crosses: 6→4 (<5)
  assert.strictEqual(mockCreatedEvents.length, 1);
});

test('does not fire below-direction trigger if count stays below threshold', () => {
  svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: 5, direction: 'below' }));
  svc.checkPlayerCountTriggers(2); // set baseline below threshold
  svc.checkPlayerCountTriggers(3); // still below, no crossing
  assert.strictEqual(mockCreatedEvents.length, 0);
});

test('threshold: exactly at threshold counts as above', () => {
  svc.registerPlayerCountTrigger(makePlayerCountTrigger({ threshold: 5, direction: 'above' }));
  svc.checkPlayerCountTriggers(0);  // baseline: 0
  svc.checkPlayerCountTriggers(5);  // exactly 5 = at/above
  assert.strictEqual(mockCreatedEvents.length, 1);
});

test('tracks previousPlayerCount correctly', () => {
  svc.checkPlayerCountTriggers(7);
  assert.strictEqual(svc.getPreviousPlayerCount(), 7);
  svc.checkPlayerCountTriggers(3);
  assert.strictEqual(svc.getPreviousPlayerCount(), 3);
});

test('disabled player-count trigger is not fired', () => {
  svc.registerPlayerCountTrigger({ ...makePlayerCountTrigger(), id: 'dis_pc', enabled: false });
  svc.checkPlayerCountTriggers(3);
  svc.checkPlayerCountTriggers(10);
  assert.strictEqual(mockCreatedEvents.length, 0);
});

test('respects cooldown for player-count triggers', () => {
  svc.registerPlayerCountTrigger({ ...makePlayerCountTrigger({ cooldownMs: 60000 }), id: 'cd_pc' });
  svc.checkPlayerCountTriggers(3);
  svc.checkPlayerCountTriggers(6); // fires
  assert.strictEqual(mockCreatedEvents.length, 1);
  svc.checkPlayerCountTriggers(3);
  svc.checkPlayerCountTriggers(6); // in cooldown, skipped
  assert.strictEqual(mockCreatedEvents.length, 1);
});

// ── Event system ───────────────────────────────────────────────────────────

console.log('\nEvent system:');

test('on/off: can add and remove listeners', () => {
  let count = 0;
  const cb = () => { count++; };
  svc.on('trigger_fired', cb);
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'ev1' });
  svc.fireTrigger('ev1');
  assert.strictEqual(count, 1);
  svc.off('trigger_fired', cb);
  svc.registerTimeTrigger({ ...makeTimeTrigger(), id: 'ev2' });
  svc.fireTrigger('ev2');
  assert.strictEqual(count, 1); // still 1
});

test('trigger_skipped is emitted when minPlayerCount not met', () => {
  svc.registerTimeTrigger({ ...makeTimeTrigger({ minPlayerCount: 100 }), id: 'skip1' });
  let skipped = null;
  svc.on('trigger_skipped', (d) => { skipped = d; });
  svc.fireTrigger('skip1', 5);
  assert.ok(skipped);
  assert.strictEqual(skipped.trigger.id, 'skip1');
});

// ── reset ──────────────────────────────────────────────────────────────────

console.log('\nReset:');

test('reset clears all triggers, listeners, and previousPlayerCount', () => {
  svc.registerTimeTrigger(makeTimeTrigger());
  svc.registerPlayerCountTrigger(makePlayerCountTrigger());
  svc.checkPlayerCountTriggers(10);
  svc.reset();
  assert.strictEqual(svc.getAllTriggers().length, 0);
  assert.strictEqual(svc.getPreviousPlayerCount(), 0);
});

// ── Summary ────────────────────────────────────────────────────────────────

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
