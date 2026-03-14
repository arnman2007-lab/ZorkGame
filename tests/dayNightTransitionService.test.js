/**
 * Tests for Day/Night Transition Service
 */

const timeSvc  = require('../server/services/timeOfDayService');
const svc      = require('../server/services/dayNightTransitionService');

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
  // timeSvc must reset first — it clears all listeners.
  // svc.reset() then re-registers _handlePeriodChanged on the fresh timeSvc.
  timeSvc.reset();
  svc.reset();
}

console.log('\n=== Day/Night Transition Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports TRANSITION_MESSAGES', () => {
  assert(typeof svc.TRANSITION_MESSAGES === 'object');
  // Should have entries for all 6 period transitions
  assert(Object.keys(svc.TRANSITION_MESSAGES).length >= 6);
});

test('exports TRANSITION_TYPES', () => {
  const t = svc.TRANSITION_TYPES;
  assert(t.DAY_TO_NIGHT);
  assert(t.NIGHT_TO_DAY);
  assert(t.DAY_PROGRESSION);
  assert(t.NIGHT_PROGRESSION);
});

test('exports DARK_PERIODS, DIM_PERIODS, BRIGHT_PERIODS as Sets', () => {
  assert(svc.DARK_PERIODS instanceof Set);
  assert(svc.DIM_PERIODS instanceof Set);
  assert(svc.BRIGHT_PERIODS instanceof Set);
});

test('DARK_PERIODS contains night and midnight', () => {
  assert(svc.DARK_PERIODS.has('night'));
  assert(svc.DARK_PERIODS.has('midnight'));
});

test('DIM_PERIODS contains dawn and evening', () => {
  assert(svc.DIM_PERIODS.has('dawn'));
  assert(svc.DIM_PERIODS.has('evening'));
});

test('BRIGHT_PERIODS contains morning and afternoon', () => {
  assert(svc.BRIGHT_PERIODS.has('morning'));
  assert(svc.BRIGHT_PERIODS.has('afternoon'));
});

// ==========================================
// classifyTransition
// ==========================================
console.log('\n--- classifyTransition Tests ---');

test('morning->afternoon is DAY_PROGRESSION', () => {
  assertEqual(
    svc.classifyTransition('morning', 'afternoon'),
    svc.TRANSITION_TYPES.DAY_PROGRESSION
  );
});

test('afternoon->evening is DAY_TO_NIGHT', () => {
  assertEqual(
    svc.classifyTransition('afternoon', 'evening'),
    svc.TRANSITION_TYPES.DAY_TO_NIGHT
  );
});

test('evening->night is NIGHT_PROGRESSION', () => {
  assertEqual(
    svc.classifyTransition('evening', 'night'),
    svc.TRANSITION_TYPES.NIGHT_PROGRESSION
  );
});

test('night->midnight is NIGHT_PROGRESSION', () => {
  assertEqual(
    svc.classifyTransition('night', 'midnight'),
    svc.TRANSITION_TYPES.NIGHT_PROGRESSION
  );
});

test('midnight->dawn is NIGHT_PROGRESSION', () => {
  // dawn is dim, midnight is dark
  assertEqual(
    svc.classifyTransition('midnight', 'dawn'),
    svc.TRANSITION_TYPES.NIGHT_PROGRESSION
  );
});

test('dawn->morning is NIGHT_TO_DAY', () => {
  assertEqual(
    svc.classifyTransition('dawn', 'morning'),
    svc.TRANSITION_TYPES.NIGHT_TO_DAY
  );
});

// ==========================================
// Mechanics helpers (time-state dependent)
// ==========================================
console.log('\n--- Mechanics Helpers Tests ---');

test('getVisibilityMultiplier returns 1.0 at morning', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  assertEqual(svc.getVisibilityMultiplier(), 1.0);
});

test('getVisibilityMultiplier returns reduced value at night', () => {
  resetAll();
  timeSvc.setTime(22, 0);
  assert(svc.getVisibilityMultiplier() < 1.0,
    `Expected < 1.0, got ${svc.getVisibilityMultiplier()}`);
});

test('getMonsterSpawnMultiplier returns <= 1.0 at morning', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  assert(svc.getMonsterSpawnMultiplier() <= 1.0);
});

test('getMonsterSpawnMultiplier returns > 1.0 at midnight', () => {
  resetAll();
  timeSvc.setTime(1, 0);
  assert(svc.getMonsterSpawnMultiplier() > 1.0);
});

test('getXpMultiplier returns 1.0 at morning', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  assertEqual(svc.getXpMultiplier(), 1.0);
});

test('getXpMultiplier returns > 1.0 at night', () => {
  resetAll();
  timeSvc.setTime(22, 0);
  assert(svc.getXpMultiplier() > 1.0);
});

test('getStealthBonus returns high value at midnight', () => {
  resetAll();
  timeSvc.setTime(1, 0);
  assert(svc.getStealthBonus() >= 1.4);
});

test('getStealthBonus returns low value at afternoon', () => {
  resetAll();
  timeSvc.setTime(14, 0);
  assert(svc.getStealthBonus() < 1.0);
});

// ==========================================
// isNighttime / isDimLight / isBrightDay
// ==========================================
console.log('\n--- Time State Tests ---');

test('isNighttime returns true at hour 22', () => {
  resetAll();
  timeSvc.setTime(22, 0);
  assert(svc.isNighttime());
});

test('isNighttime returns true at hour 1 (midnight)', () => {
  resetAll();
  timeSvc.setTime(1, 0);
  assert(svc.isNighttime());
});

test('isNighttime returns false at hour 8 (morning)', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  assert(!svc.isNighttime());
});

test('isDimLight returns true at hour 4 (dawn)', () => {
  resetAll();
  timeSvc.setTime(4, 0);
  assert(svc.isDimLight());
});

test('isDimLight returns true at hour 19 (evening)', () => {
  resetAll();
  timeSvc.setTime(19, 0);
  assert(svc.isDimLight());
});

test('isDimLight returns false at noon', () => {
  resetAll();
  timeSvc.setTime(12, 0);
  assert(!svc.isDimLight());
});

test('isBrightDay returns true at morning', () => {
  resetAll();
  timeSvc.setTime(8, 0);
  assert(svc.isBrightDay());
});

test('isBrightDay returns true at afternoon', () => {
  resetAll();
  timeSvc.setTime(14, 0);
  assert(svc.isBrightDay());
});

test('isBrightDay returns false at night', () => {
  resetAll();
  timeSvc.setTime(22, 0);
  assert(!svc.isBrightDay());
});

// ==========================================
// getTransitionMessage
// ==========================================
console.log('\n--- getTransitionMessage Tests ---');

test('returns message for dawn->morning', () => {
  const msg = svc.getTransitionMessage('dawn', 'morning');
  assert(typeof msg === 'string' && msg.length > 0, 'Expected a non-empty string');
});

test('returns message for evening->night', () => {
  const msg = svc.getTransitionMessage('evening', 'night');
  assert(typeof msg === 'string' && msg.length > 0);
});

test('returns null for unknown transition', () => {
  const msg = svc.getTransitionMessage('morning', 'midnight');
  assertEqual(msg, null);
});

test('all 6 sequential transitions have messages', () => {
  const transitions = [
    ['midnight', 'dawn'],
    ['dawn', 'morning'],
    ['morning', 'afternoon'],
    ['afternoon', 'evening'],
    ['evening', 'night'],
    ['night', 'midnight'],
  ];
  for (const [from, to] of transitions) {
    const msg = svc.getTransitionMessage(from, to);
    assert(msg !== null, `Missing message for ${from}->${to}`);
  }
});

// ==========================================
// getTransitionGameplayNotes
// ==========================================
console.log('\n--- getTransitionGameplayNotes Tests ---');

test('evening->night has gameplay notes', () => {
  const notes = svc.getTransitionGameplayNotes('evening', 'night');
  assert(Array.isArray(notes) && notes.length > 0);
});

test('dawn->morning has gameplay notes', () => {
  const notes = svc.getTransitionGameplayNotes('dawn', 'morning');
  assert(Array.isArray(notes) && notes.length > 0);
});

test('morning->afternoon returns array (may be empty)', () => {
  const notes = svc.getTransitionGameplayNotes('morning', 'afternoon');
  assert(Array.isArray(notes));
});

test('unknown transition returns empty array', () => {
  const notes = svc.getTransitionGameplayNotes('morning', 'midnight');
  assert(Array.isArray(notes) && notes.length === 0);
});

// ==========================================
// buildTransitionAnnouncement
// ==========================================
console.log('\n--- buildTransitionAnnouncement Tests ---');

test('returns object with message, notes, type, effects', () => {
  const ann = svc.buildTransitionAnnouncement('evening', 'night');
  assert(typeof ann.message === 'string');
  assert(Array.isArray(ann.notes));
  assert(typeof ann.type === 'string');
  assert(typeof ann.effects === 'object');
});

test('type is DAY_TO_NIGHT for afternoon->evening', () => {
  const ann = svc.buildTransitionAnnouncement('afternoon', 'evening');
  assertEqual(ann.type, svc.TRANSITION_TYPES.DAY_TO_NIGHT);
});

test('type is NIGHT_TO_DAY for dawn->morning', () => {
  const ann = svc.buildTransitionAnnouncement('dawn', 'morning');
  assertEqual(ann.type, svc.TRANSITION_TYPES.NIGHT_TO_DAY);
});

test('effects.shopOpen is false for night period', () => {
  const ann = svc.buildTransitionAnnouncement('evening', 'night');
  assert(ann.effects.shopOpen === false);
});

test('effects.shopOpen is true for morning period', () => {
  const ann = svc.buildTransitionAnnouncement('dawn', 'morning');
  assert(ann.effects.shopOpen === true);
});

// ==========================================
// formatTransitionAnnouncement
// ==========================================
console.log('\n--- formatTransitionAnnouncement Tests ---');

test('returns non-empty string for known transition', () => {
  const str = svc.formatTransitionAnnouncement('evening', 'night');
  assert(typeof str === 'string' && str.length > 0);
});

test('includes bullet notes when they exist', () => {
  const str = svc.formatTransitionAnnouncement('evening', 'night');
  assert(str.includes('•'), `Expected bullet point in: ${str}`);
});

test('returns empty string for unknown transition', () => {
  const str = svc.formatTransitionAnnouncement('morning', 'midnight');
  assertEqual(str, '');
});

// ==========================================
// onTransition / offTransition (event listener)
// ==========================================
console.log('\n--- onTransition / offTransition Tests ---');

test('onTransition fires when period changes', () => {
  resetAll();
  let fired = false;
  svc.onTransition(() => { fired = true; });
  timeSvc.setTime(8, 0);  // morning
  timeSvc.setTime(12, 0); // afternoon -> triggers PERIOD_CHANGED
  assert(fired, 'Expected onTransition to fire');
});

test('onTransition payload has fromPeriod and toPeriod', () => {
  resetAll();
  let payload = null;
  svc.onTransition((p) => { payload = p; });
  timeSvc.setTime(6, 0);  // morning
  timeSvc.setTime(12, 0); // afternoon
  assert(payload !== null, 'Expected payload');
  assertEqual(payload.fromPeriod, 'morning');
  assertEqual(payload.toPeriod, 'afternoon');
});

test('onTransition payload has announcement and effects', () => {
  resetAll();
  let payload = null;
  svc.onTransition((p) => { payload = p; });
  timeSvc.setTime(18, 0); // evening
  timeSvc.setTime(22, 0); // night
  assert(payload !== null);
  assert(typeof payload.announcement === 'object');
  assert(typeof payload.effects === 'object');
});

test('offTransition removes callback', () => {
  resetAll();
  let count = 0;
  const cb = () => { count++; };
  svc.onTransition(cb);
  svc.offTransition(cb);
  timeSvc.setTime(6, 0);
  timeSvc.setTime(12, 0);
  assertEqual(count, 0, 'Callback should not have fired after removal');
});

test('multiple callbacks all fire', () => {
  resetAll();
  let a = 0, b = 0;
  svc.onTransition(() => a++);
  svc.onTransition(() => b++);
  timeSvc.setTime(6, 0);
  timeSvc.setTime(12, 0);
  assertEqual(a, 1);
  assertEqual(b, 1);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
