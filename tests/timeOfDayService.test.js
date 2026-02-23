/**
 * Tests for Time of Day Service
 * Tests: TIME_PERIODS, PERIOD_RANGES, PERIOD_EFFECTS, getPeriodForHour,
 *        formatTime12h, formatTime24h, getCurrentTime, setTime, advanceTime,
 *        setConfig, getConfig, getCurrentPeriod, getCurrentEffects,
 *        isDaytime, areShopsOpen, isSafeHours, getHoursUntilPeriod,
 *        formatCurrentTime, formatTimeStatus
 */

const svc = require('../server/services/timeOfDayService');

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

console.log('\n=== Time of Day Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports TIME_PERIODS', () => {
  const p = svc.TIME_PERIODS;
  assertEqual(p.MIDNIGHT, 'midnight');
  assertEqual(p.DAWN, 'dawn');
  assertEqual(p.MORNING, 'morning');
  assertEqual(p.AFTERNOON, 'afternoon');
  assertEqual(p.EVENING, 'evening');
  assertEqual(p.NIGHT, 'night');
});

test('exports required functions', () => {
  const fns = [
    'getPeriodForHour', 'formatTime12h', 'formatTime24h',
    'getCurrentTime', 'setTime', 'advanceTime',
    'setConfig', 'getConfig',
    'getCurrentPeriod', 'getCurrentEffects',
    'isDaytime', 'areShopsOpen', 'isSafeHours', 'getHoursUntilPeriod',
    'formatCurrentTime', 'formatTimeStatus',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// PERIOD_EFFECTS
// ==========================================
console.log('\n--- PERIOD_EFFECTS Tests ---');

test('all periods have effects defined', () => {
  for (const period of Object.values(svc.TIME_PERIODS)) {
    const effects = svc.PERIOD_EFFECTS[period];
    assert(effects !== undefined, `Missing effects for: ${period}`);
    assert(effects.description, `Missing description for: ${period}`);
    assert(typeof effects.shopOpen === 'boolean', `Missing shopOpen for: ${period}`);
  }
});

test('shops open during morning and afternoon', () => {
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.MORNING].shopOpen);
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.AFTERNOON].shopOpen);
});

test('shops closed at night/midnight/dawn/evening', () => {
  assert(!svc.PERIOD_EFFECTS[svc.TIME_PERIODS.NIGHT].shopOpen);
  assert(!svc.PERIOD_EFFECTS[svc.TIME_PERIODS.MIDNIGHT].shopOpen);
  assert(!svc.PERIOD_EFFECTS[svc.TIME_PERIODS.DAWN].shopOpen);
  assert(!svc.PERIOD_EFFECTS[svc.TIME_PERIODS.EVENING].shopOpen);
});

test('midnight has high monster spawn rate', () => {
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.MIDNIGHT].monsterSpawnRate > 1.5);
});

test('afternoon has low monster spawn rate', () => {
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.AFTERNOON].monsterSpawnRate < 0.9);
});

test('night has low visibility', () => {
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.NIGHT].visibilityModifier < 0.5);
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.MIDNIGHT].visibilityModifier < 0.3);
});

test('night provides stealth bonus', () => {
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.NIGHT].stealthBonus > 1.0);
  assert(svc.PERIOD_EFFECTS[svc.TIME_PERIODS.MIDNIGHT].stealthBonus > 1.0);
});

// ==========================================
// getPeriodForHour
// ==========================================
console.log('\n--- getPeriodForHour Tests ---');

test('hour 0 is midnight', () => {
  assertEqual(svc.getPeriodForHour(0), 'midnight');
});

test('hour 3 is midnight', () => {
  assertEqual(svc.getPeriodForHour(3), 'midnight');
});

test('hour 4 is dawn', () => {
  assertEqual(svc.getPeriodForHour(4), 'dawn');
});

test('hour 5 is dawn', () => {
  assertEqual(svc.getPeriodForHour(5), 'dawn');
});

test('hour 6 is morning', () => {
  assertEqual(svc.getPeriodForHour(6), 'morning');
});

test('hour 11 is morning', () => {
  assertEqual(svc.getPeriodForHour(11), 'morning');
});

test('hour 12 is afternoon', () => {
  assertEqual(svc.getPeriodForHour(12), 'afternoon');
});

test('hour 17 is afternoon', () => {
  assertEqual(svc.getPeriodForHour(17), 'afternoon');
});

test('hour 18 is evening', () => {
  assertEqual(svc.getPeriodForHour(18), 'evening');
});

test('hour 21 is evening', () => {
  assertEqual(svc.getPeriodForHour(21), 'evening');
});

test('hour 22 is night', () => {
  assertEqual(svc.getPeriodForHour(22), 'night');
});

test('hour 23 is night', () => {
  assertEqual(svc.getPeriodForHour(23), 'night');
});

// ==========================================
// formatTime12h / formatTime24h
// ==========================================
console.log('\n--- Time Formatting Tests ---');

test('formatTime12h formats AM correctly', () => {
  assertEqual(svc.formatTime12h(8, 30), '8:30 AM');
});

test('formatTime12h formats noon as PM', () => {
  assertEqual(svc.formatTime12h(12, 0), '12:00 PM');
});

test('formatTime12h formats midnight', () => {
  assertEqual(svc.formatTime12h(0, 0), '12:00 AM');
});

test('formatTime12h pads minutes', () => {
  assertEqual(svc.formatTime12h(3, 5), '3:05 AM');
});

test('formatTime12h formats 1:00 PM', () => {
  assertEqual(svc.formatTime12h(13, 0), '1:00 PM');
});

test('formatTime24h formats correctly', () => {
  assertEqual(svc.formatTime24h(8, 30), '08:30');
  assertEqual(svc.formatTime24h(15, 45), '15:45');
  assertEqual(svc.formatTime24h(0, 0), '00:00');
});

// ==========================================
// getCurrentTime
// ==========================================
console.log('\n--- getCurrentTime Tests ---');

test('returns current time object', () => {
  reset();
  const time = svc.getCurrentTime();
  assert(typeof time.hour === 'number');
  assert(typeof time.minute === 'number');
  assert(typeof time.day === 'number');
  assert(typeof time.period === 'string');
  assert(time.effects !== undefined);
});

test('starts at configured default time', () => {
  reset();
  const time = svc.getCurrentTime();
  assertEqual(time.hour, svc.DEFAULT_CONFIG.startHour);
  assertEqual(time.day, 1);
});

// ==========================================
// setTime
// ==========================================
console.log('\n--- setTime Tests ---');

test('sets time correctly', () => {
  reset();
  const result = svc.setTime(15, 30);
  assert(result.success);
  assertEqual(result.time.hour, 15);
  assertEqual(result.time.minute, 30);
});

test('rejects invalid hour', () => {
  reset();
  const r1 = svc.setTime(24, 0);
  const r2 = svc.setTime(-1, 0);
  assert(!r1.success);
  assert(!r2.success);
});

test('rejects invalid minute', () => {
  reset();
  const r1 = svc.setTime(12, 60);
  const r2 = svc.setTime(12, -1);
  assert(!r1.success);
  assert(!r2.success);
});

test('sets day when provided', () => {
  reset();
  svc.setTime(10, 0, 5);
  assertEqual(svc.getCurrentTime().day, 5);
});

test('keeps current day when day not provided', () => {
  reset();
  svc.setTime(10, 0, 3);
  svc.setTime(14, 0);
  assertEqual(svc.getCurrentTime().day, 3);
});

test('period updates after setTime', () => {
  reset();
  svc.setTime(2, 0); // midnight
  assertEqual(svc.getCurrentPeriod(), 'midnight');
  svc.setTime(10, 0); // morning
  assertEqual(svc.getCurrentPeriod(), 'morning');
});

// ==========================================
// advanceTime
// ==========================================
console.log('\n--- advanceTime Tests ---');

test('advances by hours', () => {
  reset();
  svc.setTime(8, 0);
  svc.advanceTime(3);
  assertEqual(svc.getCurrentTime().hour, 11);
});

test('advances by hours and minutes', () => {
  reset();
  svc.setTime(8, 30);
  svc.advanceTime(1, 45); // 8:30 + 1h45m = 10:15
  assertEqual(svc.getCurrentTime().hour, 10);
  assertEqual(svc.getCurrentTime().minute, 15);
});

test('advances past midnight, increments day', () => {
  reset();
  svc.setTime(22, 0);
  const result = svc.advanceTime(3);
  assert(result.success);
  assertEqual(svc.getCurrentTime().hour, 1);
  assertEqual(svc.getCurrentTime().day, 2);
});

test('advances multiple days', () => {
  reset();
  svc.setTime(12, 0, 1);
  svc.advanceTime(48); // 2 full days
  assertEqual(svc.getCurrentTime().day, 3);
  assertEqual(svc.getCurrentTime().hour, 12);
});

test('rejects negative hours', () => {
  reset();
  const result = svc.advanceTime(-1);
  assert(!result.success);
});

// ==========================================
// Configuration
// ==========================================
console.log('\n--- Configuration Tests ---');

test('getConfig returns default config', () => {
  reset();
  const config = svc.getConfig();
  assert(config.realSecondsPerGameHour > 0);
  assert(config.startHour >= 0 && config.startHour <= 23);
});

test('setConfig updates realSecondsPerGameHour', () => {
  reset();
  const result = svc.setConfig({ realSecondsPerGameHour: 30 });
  assert(result.success);
  assertEqual(svc.getConfig().realSecondsPerGameHour, 30);
});

test('setConfig rejects invalid realSecondsPerGameHour', () => {
  reset();
  const r1 = svc.setConfig({ realSecondsPerGameHour: -5 });
  const r2 = svc.setConfig({ realSecondsPerGameHour: 0 });
  assert(!r1.success);
  assert(!r2.success);
});

test('setConfig updates startHour', () => {
  reset();
  svc.setConfig({ startHour: 6 });
  assertEqual(svc.getConfig().startHour, 6);
});

test('setConfig rejects invalid startHour', () => {
  reset();
  const result = svc.setConfig({ startHour: 25 });
  assert(!result.success);
});

// ==========================================
// Queries
// ==========================================
console.log('\n--- Query Tests ---');

test('getCurrentPeriod returns correct period', () => {
  reset();
  svc.setTime(14, 0);
  assertEqual(svc.getCurrentPeriod(), 'afternoon');
});

test('getCurrentEffects returns effects object', () => {
  reset();
  svc.setTime(14, 0);
  const effects = svc.getCurrentEffects();
  assert(effects.shopOpen);
  assert(effects.monsterSpawnRate < 1.0);
});

test('isDaytime returns true during morning', () => {
  reset();
  svc.setTime(9, 0);
  assert(svc.isDaytime());
});

test('isDaytime returns true during afternoon', () => {
  reset();
  svc.setTime(14, 0);
  assert(svc.isDaytime());
});

test('isDaytime returns false at night', () => {
  reset();
  svc.setTime(23, 0);
  assert(!svc.isDaytime());
});

test('isDaytime returns false at dawn', () => {
  reset();
  svc.setTime(5, 0);
  assert(!svc.isDaytime());
});

test('areShopsOpen returns true during morning', () => {
  reset();
  svc.setTime(9, 0);
  assert(svc.areShopsOpen());
});

test('areShopsOpen returns false at night', () => {
  reset();
  svc.setTime(23, 0);
  assert(!svc.areShopsOpen());
});

test('isSafeHours returns true during morning', () => {
  reset();
  svc.setTime(10, 0);
  assert(svc.isSafeHours());
});

test('isSafeHours returns false at midnight', () => {
  reset();
  svc.setTime(1, 0);
  assert(!svc.isSafeHours());
});

test('getHoursUntilPeriod returns 0 for current period', () => {
  reset();
  svc.setTime(10, 0); // morning
  assertEqual(svc.getHoursUntilPeriod('morning'), 0);
});

test('getHoursUntilPeriod calculates hours until future period', () => {
  reset();
  svc.setTime(10, 0); // morning, afternoon starts at 12
  assertEqual(svc.getHoursUntilPeriod('afternoon'), 2);
});

test('getHoursUntilPeriod wraps around midnight', () => {
  reset();
  svc.setTime(20, 0); // evening, morning starts at 6
  // 20 -> 24 = 4 hours + 6 = 10 hours... 6 - 20 + 24 = 10
  assertEqual(svc.getHoursUntilPeriod('morning'), 10);
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatCurrentTime includes day and period', () => {
  reset();
  svc.setTime(10, 30, 3);
  const formatted = svc.formatCurrentTime();
  assert(formatted.includes('Day 3'));
  assert(formatted.includes('morning'));
});

test('formatCurrentTime 12h format by default', () => {
  reset();
  svc.setTime(14, 30);
  const formatted = svc.formatCurrentTime();
  assert(formatted.includes('PM') || formatted.includes('pm'));
});

test('formatCurrentTime 24h format option', () => {
  reset();
  svc.setTime(14, 30);
  const formatted = svc.formatCurrentTime(true);
  assert(formatted.includes('14:30'));
});

test('formatTimeStatus includes period description', () => {
  reset();
  svc.setTime(2, 0); // midnight
  const formatted = svc.formatTimeStatus();
  assert(formatted.includes('midnight') || formatted.includes('darkness') || formatted.includes('night'));
});

test('formatTimeStatus warns about monsters at night', () => {
  reset();
  svc.setTime(1, 0); // midnight - high monster rate
  const formatted = svc.formatTimeStatus();
  assert(formatted.includes('Monsters') || formatted.includes('spawn'));
});

test('formatTimeStatus mentions shop closed at night', () => {
  reset();
  svc.setTime(23, 0);
  const formatted = svc.formatTimeStatus();
  assert(formatted.includes('closed'));
});

test('formatTimeStatus shows night XP bonus', () => {
  reset();
  svc.setTime(23, 0); // night has xpModifier > 1.0
  const formatted = svc.formatTimeStatus();
  assert(formatted.includes('XP') || formatted.includes('bonus'));
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits HOUR_CHANGED when hour advances', () => {
  reset();
  svc.setTime(8, 0);
  let eventData = null;
  svc.on(svc.TIME_EVENTS.HOUR_CHANGED, (data) => { eventData = data; });
  svc.setTime(9, 0);
  assert(eventData !== null);
  assertEqual(eventData.oldHour, 8);
  assertEqual(eventData.newHour, 9);
});

test('emits PERIOD_CHANGED when period changes', () => {
  reset();
  svc.setTime(11, 0); // morning
  let fired = false;
  svc.on(svc.TIME_EVENTS.PERIOD_CHANGED, () => { fired = true; });
  svc.setTime(12, 0); // afternoon
  assert(fired, 'PERIOD_CHANGED not fired');
});

test('does not emit PERIOD_CHANGED if period unchanged', () => {
  reset();
  svc.setTime(9, 0); // morning
  let fired = false;
  svc.on(svc.TIME_EVENTS.PERIOD_CHANGED, () => { fired = true; });
  svc.setTime(10, 0); // still morning
  assert(!fired, 'Should not emit PERIOD_CHANGED');
});

test('emits SUNRISE when crossing from pre-dawn to 6am+', () => {
  reset();
  svc.setTime(5, 0);
  let fired = false;
  svc.on(svc.TIME_EVENTS.SUNRISE, () => { fired = true; });
  svc.setTime(6, 0);
  assert(fired, 'SUNRISE event not fired');
});

test('emits SUNSET when crossing from morning/afternoon to 6pm', () => {
  reset();
  svc.setTime(17, 0);
  let fired = false;
  svc.on(svc.TIME_EVENTS.SUNSET, () => { fired = true; });
  svc.setTime(18, 0);
  assert(fired, 'SUNSET event not fired');
});

test('off removes event listener', () => {
  reset();
  svc.setTime(8, 0);
  let count = 0;
  const handler = () => count++;
  svc.on(svc.TIME_EVENTS.HOUR_CHANGED, handler);
  svc.setTime(9, 0);
  svc.off(svc.TIME_EVENTS.HOUR_CHANGED, handler);
  svc.setTime(10, 0);
  assertEqual(count, 1);
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('full day progression checks all periods', () => {
  reset();
  const periods = [];
  svc.on(svc.TIME_EVENTS.PERIOD_CHANGED, (data) => periods.push(data.newPeriod));

  svc.setTime(0, 0);   // midnight
  svc.setTime(4, 0);   // dawn
  svc.setTime(6, 0);   // morning
  svc.setTime(12, 0);  // afternoon
  svc.setTime(18, 0);  // evening
  svc.setTime(22, 0);  // night

  assert(periods.includes('dawn'));
  assert(periods.includes('morning'));
  assert(periods.includes('afternoon'));
  assert(periods.includes('evening'));
  assert(periods.includes('night'));
});

test('shop behavior changes with time', () => {
  reset();
  svc.setTime(9, 0);
  assert(svc.areShopsOpen(), 'Shops should be open at 9 AM');

  svc.setTime(18, 0);
  assert(!svc.areShopsOpen(), 'Shops should be closed at 6 PM');
});

test('monster danger increases at night', () => {
  reset();
  svc.setTime(12, 0);
  const daySpawn = svc.getCurrentEffects().monsterSpawnRate;

  svc.setTime(1, 0);
  const nightSpawn = svc.getCurrentEffects().monsterSpawnRate;

  assert(nightSpawn > daySpawn, `Night spawn (${nightSpawn}) should be > day spawn (${daySpawn})`);
});

test('reset restores default state', () => {
  svc.setTime(15, 30, 10);
  svc.setConfig({ realSecondsPerGameHour: 5 });
  svc.reset();
  const time = svc.getCurrentTime();
  assertEqual(time.hour, svc.DEFAULT_CONFIG.startHour);
  assertEqual(time.day, 1);
  assertEqual(svc.getConfig().realSecondsPerGameHour, svc.DEFAULT_CONFIG.realSecondsPerGameHour);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
