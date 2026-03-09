/**
 * Tests for Weather Season Service
 */

const svc = require('../server/services/weatherSeasonService');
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

console.log('\n=== Weather Season Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports SEASONS', () => {
  const s = svc.SEASONS;
  assertEqual(s.SPRING, 'spring');
  assertEqual(s.SUMMER, 'summer');
  assertEqual(s.AUTUMN, 'autumn');
  assertEqual(s.WINTER, 'winter');
});

test('exports SEASON_ORDER with 4 seasons', () => {
  const order = svc.SEASON_ORDER;
  assert(Array.isArray(order), 'SEASON_ORDER should be array');
  assertEqual(order.length, 4);
  assertEqual(order[0], svc.SEASONS.SPRING);
  assertEqual(order[1], svc.SEASONS.SUMMER);
  assertEqual(order[2], svc.SEASONS.AUTUMN);
  assertEqual(order[3], svc.SEASONS.WINTER);
});

test('exports SEASON_INFO for all seasons', () => {
  for (const season of Object.values(svc.SEASONS)) {
    const info = svc.SEASON_INFO[season];
    assert(info, `Missing SEASON_INFO for ${season}`);
    assert(typeof info.name === 'string', `${season} info.name should be string`);
    assert(typeof info.description === 'string', `${season} info.description should be string`);
    assert(typeof info.durationDays === 'number', `${season} info.durationDays should be number`);
  }
});

test('exports SEASONAL_TRANSITIONS for all seasons', () => {
  for (const season of Object.values(svc.SEASONS)) {
    const table = svc.SEASONAL_TRANSITIONS[season];
    assert(table, `Missing SEASONAL_TRANSITIONS for ${season}`);
    // Check all weather types are covered
    for (const wType of Object.values(WEATHER_TYPES)) {
      const transitions = table[wType];
      assert(Array.isArray(transitions), `${season} missing transitions for ${wType}`);
      assert(transitions.length > 0, `${season} transitions for ${wType} is empty`);
    }
  }
});

test('seasonal transition probabilities sum to ~1.0', () => {
  for (const season of Object.values(svc.SEASONS)) {
    const table = svc.SEASONAL_TRANSITIONS[season];
    for (const [wType, transitions] of Object.entries(table)) {
      const total = transitions.reduce((sum, t) => sum + t.prob, 0);
      assert(
        Math.abs(total - 1.0) < 0.001,
        `${season}/${wType} probabilities sum to ${total}, expected 1.0`
      );
    }
  }
});

test('exports SEASON_EVENTS', () => {
  assert(svc.SEASON_EVENTS.SEASON_CHANGED, 'should have SEASON_CHANGED event');
});

// ==========================================
// getCurrentSeason
// ==========================================
console.log('\n--- getCurrentSeason Tests ---');

test('defaults to spring when no season set', () => {
  reset();
  assertEqual(svc.getCurrentSeason(), svc.SEASONS.SPRING);
});

test('defaults to spring for unknown region', () => {
  reset();
  assertEqual(svc.getCurrentSeason('region_xyz'), svc.SEASONS.SPRING);
});

// ==========================================
// setSeason
// ==========================================
console.log('\n--- setSeason Tests ---');

test('setSeason returns success for valid season', () => {
  reset();
  const result = svc.setSeason(svc.SEASONS.WINTER);
  assert(result.success, 'should succeed');
  assertEqual(result.current, svc.SEASONS.WINTER);
});

test('setSeason updates getCurrentSeason', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER);
  assertEqual(svc.getCurrentSeason(), svc.SEASONS.SUMMER);
});

test('setSeason returns previous season', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const result = svc.setSeason(svc.SEASONS.AUTUMN);
  assertEqual(result.previous, svc.SEASONS.SPRING);
  assertEqual(result.current, svc.SEASONS.AUTUMN);
});

test('setSeason returns error for invalid season', () => {
  reset();
  const result = svc.setSeason('monsoon');
  assert(!result.success, 'should fail');
  assert(result.error, 'should have error message');
});

test('setSeason returns error for null season', () => {
  reset();
  const result = svc.setSeason(null);
  assert(!result.success, 'should fail');
});

test('setSeason works per region', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER, 'region_a');
  svc.setSeason(svc.SEASONS.WINTER, 'region_b');
  assertEqual(svc.getCurrentSeason('region_a'), svc.SEASONS.SUMMER);
  assertEqual(svc.getCurrentSeason('region_b'), svc.SEASONS.WINTER);
});

// ==========================================
// advanceSeason
// ==========================================
console.log('\n--- advanceSeason Tests ---');

test('advanceSeason from spring goes to summer', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const result = svc.advanceSeason();
  assertEqual(result.current, svc.SEASONS.SUMMER);
  assertEqual(result.previous, svc.SEASONS.SPRING);
  assert(result.changed, 'should be changed');
});

test('advanceSeason from summer goes to autumn', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER);
  const result = svc.advanceSeason();
  assertEqual(result.current, svc.SEASONS.AUTUMN);
});

test('advanceSeason from autumn goes to winter', () => {
  reset();
  svc.setSeason(svc.SEASONS.AUTUMN);
  const result = svc.advanceSeason();
  assertEqual(result.current, svc.SEASONS.WINTER);
});

test('advanceSeason from winter wraps to spring', () => {
  reset();
  svc.setSeason(svc.SEASONS.WINTER);
  const result = svc.advanceSeason();
  assertEqual(result.current, svc.SEASONS.SPRING);
  assertEqual(result.previous, svc.SEASONS.WINTER);
});

test('advanceSeason cycles through all 4 seasons', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const seasons = [svc.getCurrentSeason()];
  for (let i = 0; i < 4; i++) {
    const r = svc.advanceSeason();
    seasons.push(r.current);
  }
  assertEqual(seasons[0], svc.SEASONS.SPRING);
  assertEqual(seasons[1], svc.SEASONS.SUMMER);
  assertEqual(seasons[2], svc.SEASONS.AUTUMN);
  assertEqual(seasons[3], svc.SEASONS.WINTER);
  assertEqual(seasons[4], svc.SEASONS.SPRING);
});

// ==========================================
// getSeasonInfo
// ==========================================
console.log('\n--- getSeasonInfo Tests ---');

test('getSeasonInfo returns info for spring', () => {
  const info = svc.getSeasonInfo(svc.SEASONS.SPRING);
  assertEqual(info.name, 'Spring');
  assert(info.description.length > 0, 'should have description');
});

test('getSeasonInfo returns info for winter', () => {
  const info = svc.getSeasonInfo(svc.SEASONS.WINTER);
  assertEqual(info.name, 'Winter');
});

test('getSeasonInfo returns fallback for unknown season', () => {
  const info = svc.getSeasonInfo('void');
  assert(info, 'should return fallback');
});

// ==========================================
// getAllSeasons
// ==========================================
console.log('\n--- getAllSeasons Tests ---');

test('getAllSeasons returns 4 seasons', () => {
  const all = svc.getAllSeasons();
  assertEqual(all.length, 4);
});

test('getAllSeasons does not mutate internal state', () => {
  const all = svc.getAllSeasons();
  all.push('bogus');
  assertEqual(svc.getAllSeasons().length, 4);
});

// ==========================================
// getSeasonalTransitionTable
// ==========================================
console.log('\n--- getSeasonalTransitionTable Tests ---');

test('getSeasonalTransitionTable returns table for each season', () => {
  for (const season of Object.values(svc.SEASONS)) {
    const table = svc.getSeasonalTransitionTable(season);
    assert(typeof table === 'object', `${season} should return object`);
    assert(Object.keys(table).length > 0, `${season} table should not be empty`);
  }
});

test('winter table has snow-heavy transitions from clear', () => {
  const table = svc.getSeasonalTransitionTable(svc.SEASONS.WINTER);
  const clearTransitions = table[WEATHER_TYPES.CLEAR];
  const snowEntry = clearTransitions.find(t => t.next === WEATHER_TYPES.SNOW);
  assert(snowEntry, 'winter clear should have snow transition');
  assert(snowEntry.prob >= 0.2, 'winter snow probability should be significant');
});

test('summer table has high clear probability from clear', () => {
  const table = svc.getSeasonalTransitionTable(svc.SEASONS.SUMMER);
  const clearTransitions = table[WEATHER_TYPES.CLEAR];
  const clearEntry = clearTransitions.find(t => t.next === WEATHER_TYPES.CLEAR);
  assert(clearEntry, 'summer clear should have clear->clear transition');
  assert(clearEntry.prob >= 0.5, 'summer clear->clear should be dominant');
});

// ==========================================
// getSeasonalTransitions
// ==========================================
console.log('\n--- getSeasonalTransitions Tests ---');

test('getSeasonalTransitions returns transitions for current season', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const transitions = svc.getSeasonalTransitions(WEATHER_TYPES.CLEAR);
  assert(Array.isArray(transitions), 'should return array');
  assert(transitions.length > 0, 'should have transitions');
});

test('getSeasonalTransitions differ between winter and summer', () => {
  reset();
  svc.setSeason(svc.SEASONS.WINTER, 'r_w');
  svc.setSeason(svc.SEASONS.SUMMER, 'r_s');
  const winterT = svc.getSeasonalTransitions(WEATHER_TYPES.CLEAR, 'r_w');
  const summerT = svc.getSeasonalTransitions(WEATHER_TYPES.CLEAR, 'r_s');
  // Winter should have snow transition, summer should have heatwave
  const winterSnow = winterT.find(t => t.next === WEATHER_TYPES.SNOW);
  const summerHeat = summerT.find(t => t.next === WEATHER_TYPES.HEATWAVE);
  assert(winterSnow, 'winter should have snow from clear');
  assert(summerHeat, 'summer should have heatwave from clear');
});

// ==========================================
// pickNextWeatherForSeason
// ==========================================
console.log('\n--- pickNextWeatherForSeason Tests ---');

test('pickNextWeatherForSeason returns valid weather type', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const validTypes = Object.values(WEATHER_TYPES);
  for (let i = 0; i < 20; i++) {
    const next = svc.pickNextWeatherForSeason(WEATHER_TYPES.CLEAR);
    assert(validTypes.includes(next), `got invalid weather type: ${next}`);
  }
});

test('pickNextWeatherForSeason returns string', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER);
  const next = svc.pickNextWeatherForSeason(WEATHER_TYPES.RAIN);
  assert(typeof next === 'string', 'should return string');
});

// ==========================================
// getMostLikelySeasonalNext
// ==========================================
console.log('\n--- getMostLikelySeasonalNext Tests ---');

test('getMostLikelySeasonalNext returns most probable next weather', () => {
  reset();
  svc.setSeason(svc.SEASONS.WINTER);
  const next = svc.getMostLikelySeasonalNext(WEATHER_TYPES.SNOW);
  // In winter, snow -> snow has highest probability (0.50)
  assertEqual(next, WEATHER_TYPES.SNOW);
});

test('getMostLikelySeasonalNext for summer clear returns clear', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER);
  const next = svc.getMostLikelySeasonalNext(WEATHER_TYPES.CLEAR);
  assertEqual(next, WEATHER_TYPES.CLEAR);
});

// ==========================================
// formatCurrentSeason
// ==========================================
console.log('\n--- formatCurrentSeason Tests ---');

test('formatCurrentSeason returns string containing season name', () => {
  reset();
  svc.setSeason(svc.SEASONS.WINTER);
  const text = svc.formatCurrentSeason();
  assert(typeof text === 'string', 'should return string');
  assert(text.includes('Winter'), 'should contain season name');
});

test('formatCurrentSeason includes season description', () => {
  reset();
  svc.setSeason(svc.SEASONS.SPRING);
  const text = svc.formatCurrentSeason();
  assert(text.length > 10, 'should have meaningful content');
});

// ==========================================
// formatSeasonChange
// ==========================================
console.log('\n--- formatSeasonChange Tests ---');

test('formatSeasonChange with previous season mentions both', () => {
  const text = svc.formatSeasonChange(svc.SEASONS.SUMMER, svc.SEASONS.AUTUMN);
  assert(text.includes('Summer'), 'should mention previous season');
  assert(text.includes('Autumn'), 'should mention new season');
});

test('formatSeasonChange with null previous omits "from"', () => {
  const text = svc.formatSeasonChange(null, svc.SEASONS.SPRING);
  assert(text.includes('Spring'), 'should mention current season');
  assert(!text.includes('from'), 'should not say "from" when no previous');
});

// ==========================================
// Event system
// ==========================================
console.log('\n--- Event System Tests ---');

test('on() fires SEASON_CHANGED when season changes', () => {
  reset();
  let fired = false;
  let eventData = null;
  svc.on(svc.SEASON_EVENTS.SEASON_CHANGED, (data) => {
    fired = true;
    eventData = data;
  });
  svc.setSeason(svc.SEASONS.WINTER);
  assert(fired, 'SEASON_CHANGED should have fired');
  assertEqual(eventData.currentSeason, svc.SEASONS.WINTER);
});

test('on() does not fire if season unchanged', () => {
  reset();
  svc.setSeason(svc.SEASONS.SUMMER);
  let count = 0;
  svc.on(svc.SEASON_EVENTS.SEASON_CHANGED, () => { count++; });
  svc.setSeason(svc.SEASONS.SUMMER); // same season
  assertEqual(count, 0, 'should not fire for same season');
});

test('off() removes listener', () => {
  reset();
  let count = 0;
  const listener = () => { count++; };
  svc.on(svc.SEASON_EVENTS.SEASON_CHANGED, listener);
  svc.setSeason(svc.SEASONS.WINTER);
  svc.off(svc.SEASON_EVENTS.SEASON_CHANGED, listener);
  svc.setSeason(svc.SEASONS.SPRING);
  assertEqual(count, 1, 'should only have fired once');
});

// ==========================================
// Reset
// ==========================================
console.log('\n--- Reset Tests ---');

test('reset clears season state', () => {
  svc.setSeason(svc.SEASONS.WINTER);
  svc.reset();
  assertEqual(svc.getCurrentSeason(), svc.SEASONS.SPRING, 'should default back to spring');
});

test('reset clears event listeners', () => {
  let count = 0;
  svc.on(svc.SEASON_EVENTS.SEASON_CHANGED, () => { count++; });
  svc.reset();
  svc.setSeason(svc.SEASONS.WINTER);
  assertEqual(count, 0, 'listener should have been cleared');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
