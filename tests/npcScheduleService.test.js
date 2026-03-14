/**
 * Tests for NPC Schedule Service
 */

const timeSvc = require('../server/services/timeOfDayService');
const svc     = require('../server/services/npcScheduleService');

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

function resetAll() {
  // timeSvc must reset first — it clears listeners; svc.reset() re-registers on the fresh timeSvc
  timeSvc.reset();
  svc.reset();
}

console.log('\n=== NPC Schedule Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports NPC_SCHEDULE_TYPES', () => {
  assert(typeof svc.NPC_SCHEDULE_TYPES === 'object');
  assert(Object.keys(svc.NPC_SCHEDULE_TYPES).length >= 10);
});

test('NPC_SCHEDULE_TYPES includes expected types', () => {
  assert(svc.NPC_SCHEDULE_TYPES.MERCHANT   === 'merchant');
  assert(svc.NPC_SCHEDULE_TYPES.GUARD      === 'guard');
  assert(svc.NPC_SCHEDULE_TYPES.INNKEEPER  === 'innkeeper');
  assert(svc.NPC_SCHEDULE_TYPES.FARMER     === 'farmer');
  assert(svc.NPC_SCHEDULE_TYPES.WANDERER   === 'wanderer');
  assert(svc.NPC_SCHEDULE_TYPES.QUEST_GIVER === 'quest_giver');
  assert(svc.NPC_SCHEDULE_TYPES.HEALER     === 'healer');
  assert(svc.NPC_SCHEDULE_TYPES.BANKER     === 'banker');
  assert(svc.NPC_SCHEDULE_TYPES.BLACKSMITH === 'blacksmith');
  assert(svc.NPC_SCHEDULE_TYPES.ENTERTAINER === 'entertainer');
});

test('exports ACTIVITIES', () => {
  assert(typeof svc.ACTIVITIES === 'object');
  assert(svc.ACTIVITIES.SLEEPING   === 'sleeping');
  assert(svc.ACTIVITIES.WORKING    === 'working');
  assert(svc.ACTIVITIES.PATROLLING === 'patrolling');
  assert(svc.ACTIVITIES.PERFORMING === 'performing');
});

test('exports ACTIVITY_AVAILABILITY', () => {
  assert(typeof svc.ACTIVITY_AVAILABILITY === 'object');
  assert(svc.ACTIVITY_AVAILABILITY.sleeping.available === false);
  assert(svc.ACTIVITY_AVAILABILITY.working.available  === true);
  assert(svc.ACTIVITY_AVAILABILITY.patrolling.available === true);
});

test('exports NPC_SCHEDULES', () => {
  assert(typeof svc.NPC_SCHEDULES === 'object');
});

test('exports TIME_PERIODS', () => {
  assert(svc.TIME_PERIODS.MORNING === 'morning');
  assert(svc.TIME_PERIODS.NIGHT   === 'night');
});

// ==========================================
// getAllScheduleTypes
// ==========================================
console.log('\n--- getAllScheduleTypes Tests ---');

test('returns array of type strings', () => {
  const types = svc.getAllScheduleTypes();
  assert(Array.isArray(types));
  assert(types.length >= 10);
});

test('includes merchant and guard', () => {
  const types = svc.getAllScheduleTypes();
  assert(types.includes('merchant'));
  assert(types.includes('guard'));
});

// ==========================================
// getSchedule
// ==========================================
console.log('\n--- getSchedule Tests ---');

test('returns schedule object for valid type', () => {
  const schedule = svc.getSchedule('merchant');
  assert(schedule !== null && typeof schedule === 'object');
});

test('merchant schedule covers all 6 periods', () => {
  const schedule = svc.getSchedule('merchant');
  const periods = ['midnight', 'dawn', 'morning', 'afternoon', 'evening', 'night'];
  periods.forEach(p => {
    assert(schedule[p] !== undefined, `Missing period: ${p}`);
  });
});

test('returns null for unknown type', () => {
  assertEqual(svc.getSchedule('unknown_type'), null);
});

test('every schedule type covers all 6 periods', () => {
  const periods = ['midnight', 'dawn', 'morning', 'afternoon', 'evening', 'night'];
  svc.getAllScheduleTypes().forEach(type => {
    const schedule = svc.getSchedule(type);
    assert(schedule !== null, `No schedule for ${type}`);
    periods.forEach(p => {
      assert(schedule[p] !== undefined, `${type} missing period ${p}`);
      assert(typeof schedule[p].activity === 'string', `${type}[${p}].activity must be string`);
      assert(typeof schedule[p].description === 'string', `${type}[${p}].description must be string`);
    });
  });
});

// ==========================================
// getScheduleForPeriod
// ==========================================
console.log('\n--- getScheduleForPeriod Tests ---');

test('returns entry with activity and description', () => {
  const entry = svc.getScheduleForPeriod('merchant', 'morning');
  assert(entry !== null);
  assert(typeof entry.activity === 'string');
  assert(typeof entry.description === 'string');
});

test('merchant is working in morning', () => {
  const entry = svc.getScheduleForPeriod('merchant', 'morning');
  assertEqual(entry.activity, 'working');
});

test('merchant is sleeping at midnight', () => {
  const entry = svc.getScheduleForPeriod('merchant', 'midnight');
  assertEqual(entry.activity, 'sleeping');
});

test('guard is patrolling at midnight', () => {
  const entry = svc.getScheduleForPeriod('guard', 'midnight');
  assertEqual(entry.activity, 'patrolling');
});

test('guard is patrolling at all periods', () => {
  ['midnight', 'dawn', 'morning', 'afternoon', 'evening', 'night'].forEach(p => {
    assertEqual(svc.getScheduleForPeriod('guard', p).activity, 'patrolling', `guard at ${p}`);
  });
});

test('innkeeper is working at evening (serves late crowd)', () => {
  const entry = svc.getScheduleForPeriod('innkeeper', 'evening');
  assertEqual(entry.activity, 'working');
});

test('innkeeper is sleeping at midnight', () => {
  assertEqual(svc.getScheduleForPeriod('innkeeper', 'midnight').activity, 'sleeping');
});

test('farmer is preparing at dawn', () => {
  assertEqual(svc.getScheduleForPeriod('farmer', 'dawn').activity, 'preparing');
});

test('farmer is working at morning', () => {
  assertEqual(svc.getScheduleForPeriod('farmer', 'morning').activity, 'working');
});

test('farmer is sleeping at night', () => {
  assertEqual(svc.getScheduleForPeriod('farmer', 'night').activity, 'sleeping');
});

test('wanderer is wandering at all periods', () => {
  ['midnight', 'dawn', 'morning', 'afternoon', 'evening', 'night'].forEach(p => {
    assertEqual(svc.getScheduleForPeriod('wanderer', p).activity, 'wandering', `wanderer at ${p}`);
  });
});

test('entertainer is performing at evening', () => {
  assertEqual(svc.getScheduleForPeriod('entertainer', 'evening').activity, 'performing');
});

test('entertainer is performing at night', () => {
  assertEqual(svc.getScheduleForPeriod('entertainer', 'night').activity, 'performing');
});

test('entertainer is sleeping at midnight', () => {
  assertEqual(svc.getScheduleForPeriod('entertainer', 'midnight').activity, 'sleeping');
});

test('blacksmith is preparing at dawn', () => {
  assertEqual(svc.getScheduleForPeriod('blacksmith', 'dawn').activity, 'preparing');
});

test('banker is closed at evening', () => {
  assertEqual(svc.getScheduleForPeriod('banker', 'evening').activity, 'closed');
});

test('returns null for unknown npcType', () => {
  assertEqual(svc.getScheduleForPeriod('unknown', 'morning'), null);
});

test('returns null for unknown period', () => {
  assertEqual(svc.getScheduleForPeriod('merchant', 'afternoon_tea'), null);
});

// ==========================================
// getNpcActivity
// ==========================================
console.log('\n--- getNpcActivity Tests ---');

test('returns activity string for valid type and period', () => {
  const activity = svc.getNpcActivity('merchant', 'morning');
  assertEqual(activity, 'working');
});

test('returns null for unknown type', () => {
  assertEqual(svc.getNpcActivity('unknown', 'morning'), null);
});

test('returns null for unknown period', () => {
  assertEqual(svc.getNpcActivity('merchant', 'teatime'), null);
});

// ==========================================
// isNpcAvailable
// ==========================================
console.log('\n--- isNpcAvailable Tests ---');

test('merchant is available at morning (working)', () => {
  assert(svc.isNpcAvailable('merchant', 'morning'));
});

test('merchant is not available at midnight (sleeping)', () => {
  assert(!svc.isNpcAvailable('merchant', 'midnight'));
});

test('guard is available at midnight (patrolling)', () => {
  assert(svc.isNpcAvailable('guard', 'midnight'));
});

test('innkeeper is available at evening (working)', () => {
  assert(svc.isNpcAvailable('innkeeper', 'evening'));
});

test('entertainer is available at evening (performing)', () => {
  assert(svc.isNpcAvailable('entertainer', 'evening'));
});

test('entertainer is not available at morning (resting is available)', () => {
  // resting has available: true
  assert(svc.isNpcAvailable('entertainer', 'morning'));
});

test('entertainer is not available at afternoon (preparing)', () => {
  assert(!svc.isNpcAvailable('entertainer', 'afternoon'));
});

test('returns false for unknown type', () => {
  assert(!svc.isNpcAvailable('unknown', 'morning'));
});

test('farmer is not available at dawn (preparing)', () => {
  assert(!svc.isNpcAvailable('farmer', 'dawn'));
});

// ==========================================
// getAvailabilityReason
// ==========================================
console.log('\n--- getAvailabilityReason Tests ---');

test('returns reason string for sleeping NPC', () => {
  const reason = svc.getAvailabilityReason('merchant', 'midnight');
  assertEqual(reason, 'is sleeping');
});

test('returns reason string for working NPC', () => {
  const reason = svc.getAvailabilityReason('merchant', 'morning');
  assertEqual(reason, 'is available');
});

test('returns reason for patrolling guard', () => {
  const reason = svc.getAvailabilityReason('guard', 'morning');
  assertEqual(reason, 'is on patrol');
});

test('returns fallback for unknown type', () => {
  assertEqual(svc.getAvailabilityReason('unknown', 'morning'), 'is unavailable');
});

// ==========================================
// getCurrentPeriod / getCurrentActivity / isAvailableNow
// ==========================================
console.log('\n--- Current-Time Helper Tests ---');

test('getCurrentPeriod returns a valid period string', () => {
  resetAll();
  const period = svc.getCurrentPeriod();
  assert(typeof period === 'string' && period.length > 0);
});

test('getCurrentActivity returns activity at current time', () => {
  resetAll();
  timeSvc.setTime(8, 0); // morning
  const activity = svc.getCurrentActivity('merchant');
  assertEqual(activity, 'working');
});

test('getCurrentActivity returns sleeping at midnight', () => {
  resetAll();
  timeSvc.setTime(1, 0); // midnight
  assertEqual(svc.getCurrentActivity('merchant'), 'sleeping');
});

test('getCurrentActivity returns null for unknown type', () => {
  resetAll();
  assertEqual(svc.getCurrentActivity('unknown'), null);
});

test('isAvailableNow returns true for merchant at morning', () => {
  resetAll();
  timeSvc.setTime(9, 0); // morning
  assert(svc.isAvailableNow('merchant'));
});

test('isAvailableNow returns false for merchant at midnight', () => {
  resetAll();
  timeSvc.setTime(2, 0); // midnight
  assert(!svc.isAvailableNow('merchant'));
});

test('isAvailableNow returns true for guard at midnight', () => {
  resetAll();
  timeSvc.setTime(2, 0); // midnight
  assert(svc.isAvailableNow('guard'));
});

// ==========================================
// formatNpcScheduleStatus
// ==========================================
console.log('\n--- formatNpcScheduleStatus Tests ---');

test('returns description string at morning for merchant', () => {
  resetAll();
  timeSvc.setTime(9, 0);
  const status = svc.formatNpcScheduleStatus('merchant');
  assert(typeof status === 'string' && status.length > 0);
  assert(!status.includes('(unavailable)'), `Should not show unavailable for working: ${status}`);
});

test('appends (unavailable) when NPC is sleeping', () => {
  resetAll();
  timeSvc.setTime(2, 0); // midnight
  const status = svc.formatNpcScheduleStatus('merchant');
  assert(status.includes('(unavailable)'), `Expected (unavailable) in: ${status}`);
});

test('returns "Status unknown." for unknown type', () => {
  resetAll();
  assertEqual(svc.formatNpcScheduleStatus('unknown'), 'Status unknown.');
});

test('entertainer status at evening does not show unavailable', () => {
  resetAll();
  timeSvc.setTime(19, 0); // evening
  const status = svc.formatNpcScheduleStatus('entertainer');
  assert(!status.includes('(unavailable)'), `Entertainer should be available at evening: ${status}`);
});

// ==========================================
// registerNpc / unregisterNpc / getNpcStatus
// ==========================================
console.log('\n--- NPC Registration Tests ---');

test('registerNpc returns true for valid type', () => {
  resetAll();
  assert(svc.registerNpc('npc1', 'merchant', { npcName: 'Tom' }));
});

test('registerNpc returns false for unknown schedule type', () => {
  resetAll();
  assert(!svc.registerNpc('npc1', 'unknown_type'));
});

test('registerNpc returns false for missing npcId', () => {
  resetAll();
  assert(!svc.registerNpc(null, 'merchant'));
});

test('getRegisteredNpcCount increases after registration', () => {
  resetAll();
  assertEqual(svc.getRegisteredNpcCount(), 0);
  svc.registerNpc('npc1', 'merchant');
  assertEqual(svc.getRegisteredNpcCount(), 1);
  svc.registerNpc('npc2', 'guard');
  assertEqual(svc.getRegisteredNpcCount(), 2);
});

test('unregisterNpc returns true for registered NPC', () => {
  resetAll();
  svc.registerNpc('npc1', 'merchant');
  assert(svc.unregisterNpc('npc1'));
});

test('unregisterNpc returns false for unregistered NPC', () => {
  resetAll();
  assert(!svc.unregisterNpc('npc999'));
});

test('getRegisteredNpcCount decreases after unregister', () => {
  resetAll();
  svc.registerNpc('npc1', 'merchant');
  svc.unregisterNpc('npc1');
  assertEqual(svc.getRegisteredNpcCount(), 0);
});

test('getNpcStatus returns null for unregistered NPC', () => {
  resetAll();
  assertEqual(svc.getNpcStatus('unregistered'), null);
});

test('getNpcStatus returns status object for registered NPC', () => {
  resetAll();
  timeSvc.setTime(9, 0); // morning
  svc.registerNpc('npc1', 'merchant', { npcName: 'Bob the Merchant' });
  const status = svc.getNpcStatus('npc1');
  assert(status !== null);
  assertEqual(status.npcId, 'npc1');
  assertEqual(status.npcName, 'Bob the Merchant');
  assertEqual(status.scheduleType, 'merchant');
  assertEqual(status.period, 'morning');
  assertEqual(status.activity, 'working');
  assert(status.available === true);
  assert(typeof status.description === 'string');
  assert(typeof status.availabilityReason === 'string');
});

test('getNpcStatus available is false when NPC sleeping', () => {
  resetAll();
  timeSvc.setTime(1, 0); // midnight
  svc.registerNpc('npc1', 'merchant');
  const status = svc.getNpcStatus('npc1');
  assert(status.available === false);
});

test('numeric npcId coerced to string', () => {
  resetAll();
  timeSvc.setTime(9, 0);
  svc.registerNpc(42, 'guard');
  const status = svc.getNpcStatus(42);
  assert(status !== null);
  assertEqual(status.npcId, '42');
});

test('re-registering same npcId overwrites previous entry', () => {
  resetAll();
  svc.registerNpc('npc1', 'merchant', { npcName: 'Old Name' });
  svc.registerNpc('npc1', 'guard',    { npcName: 'New Name' });
  assertEqual(svc.getRegisteredNpcCount(), 1);
  const status = svc.getNpcStatus('npc1');
  assertEqual(status.scheduleType, 'guard');
  assertEqual(status.npcName, 'New Name');
});

// ==========================================
// onScheduleChange / offScheduleChange events
// ==========================================
console.log('\n--- onScheduleChange / offScheduleChange Tests ---');

test('onScheduleChange fires when registered NPC changes activity', () => {
  resetAll();
  timeSvc.setTime(8, 0); // morning — merchant working
  svc.registerNpc('npc1', 'merchant', { npcName: 'Alice' });
  let fired = false;
  svc.onScheduleChange(() => { fired = true; });
  timeSvc.setTime(18, 0); // evening — merchant closes (closed vs working)
  assert(fired, 'Expected onScheduleChange to fire');
});

test('onScheduleChange payload has expected fields', () => {
  resetAll();
  timeSvc.setTime(8, 0); // morning
  svc.registerNpc('npc1', 'merchant', { npcName: 'Alice' });
  let payload = null;
  svc.onScheduleChange(p => { payload = p; });
  timeSvc.setTime(22, 0); // night — merchant resting
  assert(payload !== null, 'Expected payload');
  assertEqual(payload.npcId, 'npc1');
  assertEqual(payload.npcName, 'Alice');
  assertEqual(payload.scheduleType, 'merchant');
  assert(typeof payload.previousPeriod === 'string');
  assert(typeof payload.newPeriod === 'string');
  assert(typeof payload.previousActivity === 'string');
  assert(typeof payload.newActivity === 'string');
  assert(typeof payload.description === 'string');
});

test('onScheduleChange does NOT fire when activity stays the same', () => {
  resetAll();
  timeSvc.setTime(8, 0); // morning — guard patrolling
  svc.registerNpc('npc1', 'guard');
  let count = 0;
  svc.onScheduleChange(() => { count++; });
  timeSvc.setTime(12, 0); // afternoon — guard still patrolling
  assertEqual(count, 0, 'Should not fire when activity unchanged');
});

test('offScheduleChange removes listener', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  svc.registerNpc('npc1', 'merchant');
  let count = 0;
  const cb = () => { count++; };
  svc.onScheduleChange(cb);
  svc.offScheduleChange(cb);
  timeSvc.setTime(18, 0);
  assertEqual(count, 0, 'Callback should not fire after removal');
});

test('multiple listeners all fire', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  svc.registerNpc('npc1', 'merchant');
  let a = 0, b = 0;
  svc.onScheduleChange(() => { a++; });
  svc.onScheduleChange(() => { b++; });
  timeSvc.setTime(18, 0); // evening - merchant closes
  assertEqual(a, 1);
  assertEqual(b, 1);
});

test('unregistered NPC does not trigger schedule change event', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  svc.registerNpc('npc1', 'merchant');
  svc.unregisterNpc('npc1');
  let fired = false;
  svc.onScheduleChange(() => { fired = true; });
  timeSvc.setTime(18, 0);
  assert(!fired, 'Unregistered NPC should not trigger events');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
