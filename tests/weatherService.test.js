/**
 * Tests for Weather Service
 * Tests: WEATHER_TYPES, WEATHER_SEVERITY, WEATHER_EFFECTS, getEffectsForType,
 *        setWeather, getCurrentWeather, getCurrentWeatherType, getWeatherEffects,
 *        advanceWeather, getMostLikelyNext, getRegionsWithWeather, getWeatherHistory,
 *        isWeatherSevere, isFireWeakened, isRangedPenalized,
 *        formatCurrentWeather, formatWeatherChange
 */

const svc = require('../server/services/weatherService');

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

function assertApprox(a, b, tolerance, message) {
  if (Math.abs(a - b) > tolerance) throw new Error(message || `Expected ~${b}, got ${a}`);
}

function reset() { svc.reset(); }

console.log('\n=== Weather Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports WEATHER_TYPES', () => {
  const t = svc.WEATHER_TYPES;
  assertEqual(t.CLEAR, 'clear');
  assertEqual(t.CLOUDY, 'cloudy');
  assertEqual(t.RAIN, 'rain');
  assertEqual(t.HEAVY_RAIN, 'heavy_rain');
  assertEqual(t.STORM, 'storm');
  assertEqual(t.FOG, 'fog');
  assertEqual(t.SNOW, 'snow');
  assertEqual(t.BLIZZARD, 'blizzard');
  assertEqual(t.HEATWAVE, 'heatwave');
  assertEqual(t.WINDY, 'windy');
});

test('exports WEATHER_SEVERITY', () => {
  const s = svc.WEATHER_SEVERITY;
  assertEqual(s.NONE, 0);
  assertEqual(s.MILD, 1);
  assertEqual(s.MODERATE, 2);
  assertEqual(s.SEVERE, 3);
  assertEqual(s.EXTREME, 4);
});

test('exports required functions', () => {
  const fns = [
    'getEffectsForType', 'setWeather', 'getCurrentWeather',
    'getCurrentWeatherType', 'getWeatherEffects',
    'advanceWeather', 'getMostLikelyNext',
    'getRegionsWithWeather', 'getWeatherHistory',
    'isWeatherSevere', 'isFireWeakened', 'isRangedPenalized',
    'formatCurrentWeather', 'formatWeatherChange',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// WEATHER_EFFECTS
// ==========================================
console.log('\n--- WEATHER_EFFECTS Tests ---');

test('clear weather has full modifiers', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.CLEAR];
  assertEqual(effects.visibilityModifier, 1.0);
  assertEqual(effects.movementModifier, 1.0);
  assertEqual(effects.fireSpellModifier, 1.0);
  assertEqual(effects.severity, svc.WEATHER_SEVERITY.NONE);
});

test('storm has severe severity', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.STORM];
  assertEqual(effects.severity, svc.WEATHER_SEVERITY.SEVERE);
  assert(effects.movementModifier < 0.7);
  assert(effects.fireSpellModifier < 0.5);
  assert(effects.lightningSpellModifier > 1.0);
});

test('blizzard has extreme severity', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.BLIZZARD];
  assertEqual(effects.severity, svc.WEATHER_SEVERITY.EXTREME);
  assert(effects.coldDamageRate > 1.0);
});

test('rain weakens fire spells', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.RAIN];
  assert(effects.fireSpellModifier < 1.0);
  assert(effects.lightningSpellModifier > 1.0);
});

test('fog severely reduces visibility', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.FOG];
  assert(effects.visibilityModifier < 0.5);
  assertEqual(effects.movementModifier, 0.85);
});

test('heatwave boosts fire spells', () => {
  const effects = svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.HEATWAVE];
  assert(effects.fireSpellModifier > 1.3);
  assert(effects.staminaDrainRate > 1.4);
});

test('all weather types have effects defined', () => {
  for (const type of Object.values(svc.WEATHER_TYPES)) {
    const effects = svc.WEATHER_EFFECTS[type];
    assert(effects !== undefined, `Missing effects for: ${type}`);
    assert(effects.description !== undefined, `Missing description for: ${type}`);
  }
});

// ==========================================
// getEffectsForType
// ==========================================
console.log('\n--- getEffectsForType Tests ---');

test('returns correct effects for valid type', () => {
  const effects = svc.getEffectsForType(svc.WEATHER_TYPES.RAIN);
  assert(effects.fireSpellModifier < 1.0);
  assert(effects.description === 'Steady rainfall');
});

test('returns clear effects for invalid type', () => {
  const effects = svc.getEffectsForType('invalid_type');
  assertEqual(effects, svc.WEATHER_EFFECTS[svc.WEATHER_TYPES.CLEAR]);
});

// ==========================================
// setWeather
// ==========================================
console.log('\n--- setWeather Tests ---');

test('sets weather for global region', () => {
  reset();
  const result = svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assert(result.success);
  assertEqual(result.current, 'rain');
  assert(result.previous === null || result.previous === undefined);
});

test('sets weather for specific region', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'northern_mountains');
  assertEqual(svc.getCurrentWeatherType('northern_mountains'), 'snow');
});

test('returns previous weather type', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLOUDY);
  const result = svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assertEqual(result.previous, 'cloudy');
});

test('returns effects in result', () => {
  reset();
  const result = svc.setWeather(svc.WEATHER_TYPES.STORM);
  assert(result.effects !== undefined);
  assert(result.effects.severity >= svc.WEATHER_SEVERITY.SEVERE);
});

test('rejects invalid weather type', () => {
  reset();
  const result = svc.setWeather('invalid');
  assert(!result.success);
  assert(result.error.includes('Invalid weather type'));
});

test('different regions have independent weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'north');
  svc.setWeather(svc.WEATHER_TYPES.HEATWAVE, 'south');
  assertEqual(svc.getCurrentWeatherType('north'), 'snow');
  assertEqual(svc.getCurrentWeatherType('south'), 'heatwave');
});

// ==========================================
// getCurrentWeather / getCurrentWeatherType
// ==========================================
console.log('\n--- getCurrentWeather Tests ---');

test('defaults to clear for unknown region', () => {
  reset();
  const weather = svc.getCurrentWeather('unknown_region');
  assertEqual(weather.type, 'clear');
});

test('getCurrentWeatherType returns type string', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.FOG);
  assertEqual(svc.getCurrentWeatherType(), 'fog');
});

test('getCurrentWeatherType returns clear for unknown region', () => {
  reset();
  assertEqual(svc.getCurrentWeatherType('unset_region'), 'clear');
});

// ==========================================
// getWeatherEffects
// ==========================================
console.log('\n--- getWeatherEffects Tests ---');

test('returns correct effects for current weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const effects = svc.getWeatherEffects();
  assert(effects.severity >= svc.WEATHER_SEVERITY.SEVERE);
  assert(effects.lightningSpellModifier > 1.0);
});

test('returns clear effects for unset region', () => {
  reset();
  const effects = svc.getWeatherEffects('unset');
  assertEqual(effects.severity, svc.WEATHER_SEVERITY.NONE);
});

// ==========================================
// advanceWeather
// ==========================================
console.log('\n--- advanceWeather Tests ---');

test('advances weather to a valid type', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  const result = svc.advanceWeather();
  assert(result.success);
  assert(Object.values(svc.WEATHER_TYPES).includes(result.current));
});

test('keeps weather in valid transition set', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  // Run many transitions from storm — should only transition to storm, heavy_rain, or cloudy
  const validNext = new Set(['storm', 'heavy_rain', 'cloudy']);
  for (let i = 0; i < 50; i++) {
    svc.setWeather(svc.WEATHER_TYPES.STORM);
    const result = svc.advanceWeather();
    assert(validNext.has(result.current), `Invalid transition from storm to ${result.current}`);
  }
});

test('reports whether weather changed', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  // Most of the time it should advance, but could stay the same
  let changedAtLeastOnce = false;
  for (let i = 0; i < 20; i++) {
    svc.setWeather(svc.WEATHER_TYPES.CLEAR);
    const result = svc.advanceWeather();
    if (result.changed) changedAtLeastOnce = true;
  }
  // With 20 tries from clear, at least one should change (50% stay probability)
  assert(changedAtLeastOnce, 'Weather never changed in 20 attempts');
});

test('advances regional weather independently', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR, 'region1');
  svc.setWeather(svc.WEATHER_TYPES.STORM, 'region2');
  svc.advanceWeather('region1');
  // region2 should be unchanged
  assertEqual(svc.getCurrentWeatherType('region2'), 'storm');
});

// ==========================================
// getMostLikelyNext
// ==========================================
console.log('\n--- getMostLikelyNext Tests ---');

test('returns highest probability transition', () => {
  const next = svc.getMostLikelyNext(svc.WEATHER_TYPES.CLEAR);
  // Clear -> Clear has 0.5 probability, highest
  assertEqual(next, svc.WEATHER_TYPES.CLEAR);
});

test('returns current type for unknown type', () => {
  const next = svc.getMostLikelyNext('unknown');
  assertEqual(next, 'unknown');
});

test('rain most likely stays rain', () => {
  const next = svc.getMostLikelyNext(svc.WEATHER_TYPES.RAIN);
  // Rain -> Rain has 0.4 probability, highest for rain
  assertEqual(next, svc.WEATHER_TYPES.RAIN);
});

// ==========================================
// Queries
// ==========================================
console.log('\n--- Query Tests ---');

test('getRegionsWithWeather returns set regions', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.RAIN, 'forest');
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'mountains');
  const regions = svc.getRegionsWithWeather();
  assert(regions.includes('forest'));
  assert(regions.includes('mountains'));
});

test('getWeatherHistory returns change log', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const history = svc.getWeatherHistory();
  assertEqual(history.length, 3);
  assertEqual(history[0].type, 'clear');
  assertEqual(history[2].type, 'storm');
});

test('getWeatherHistory respects limit', () => {
  reset();
  for (let i = 0; i < 15; i++) {
    svc.setWeather(svc.WEATHER_TYPES.CLEAR);
    svc.setWeather(svc.WEATHER_TYPES.RAIN);
  }
  const history = svc.getWeatherHistory(svc.GLOBAL_REGION, 5);
  assertEqual(history.length, 5);
});

test('isWeatherSevere returns true for storm', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  assert(svc.isWeatherSevere());
});

test('isWeatherSevere returns false for rain', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assert(!svc.isWeatherSevere());
});

test('isWeatherSevere returns false for clear', () => {
  reset();
  assert(!svc.isWeatherSevere());
});

test('isFireWeakened returns true for rain', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assert(svc.isFireWeakened());
});

test('isFireWeakened returns false for clear', () => {
  reset();
  assert(!svc.isFireWeakened());
});

test('isRangedPenalized returns true for storm', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  assert(svc.isRangedPenalized());
});

test('isRangedPenalized returns false for clear', () => {
  reset();
  assert(!svc.isRangedPenalized());
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatCurrentWeather for clear shows description', () => {
  reset();
  const formatted = svc.formatCurrentWeather();
  assert(formatted.includes('Clear skies') || formatted.includes('clear'));
});

test('formatCurrentWeather for storm shows penalties', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const formatted = svc.formatCurrentWeather();
  assert(formatted.includes('Penalties'));
  assert(formatted.includes('Movement slowed'));
  assert(formatted.includes('Fire spells weakened'));
});

test('formatCurrentWeather for storm shows bonuses', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const formatted = svc.formatCurrentWeather();
  assert(formatted.includes('Bonuses'));
  assert(formatted.includes('Lightning spells boosted'));
});

test('formatCurrentWeather for heatwave shows fire bonus', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.HEATWAVE);
  const formatted = svc.formatCurrentWeather();
  assert(formatted.includes('Fire spells boosted'));
});

test('formatWeatherChange for new weather', () => {
  reset();
  const formatted = svc.formatWeatherChange(null, svc.WEATHER_TYPES.RAIN);
  assert(formatted.includes('rain') || formatted.includes('Steady rainfall'));
});

test('formatWeatherChange shows weather changed message', () => {
  reset();
  const formatted = svc.formatWeatherChange(svc.WEATHER_TYPES.CLEAR, svc.WEATHER_TYPES.STORM);
  assert(formatted.includes('changed'));
  assert(formatted.includes('storm') || formatted.includes('Violent'));
});

test('formatWeatherChange warns about severe weather', () => {
  reset();
  const formatted = svc.formatWeatherChange(svc.WEATHER_TYPES.RAIN, svc.WEATHER_TYPES.STORM);
  assert(formatted.includes('Warning') || formatted.includes('Severe'));
});

// ==========================================
// Events
// ==========================================
console.log('\n--- Event Tests ---');

test('emits WEATHER_CHANGED when weather changes', () => {
  reset();
  let eventData = null;
  svc.on(svc.WEATHER_EVENTS.WEATHER_CHANGED, (data) => { eventData = data; });
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assert(eventData !== null);
  assertEqual(eventData.currentType, 'rain');
});

test('does not emit WEATHER_CHANGED when same weather set again', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  let eventFired = false;
  svc.on(svc.WEATHER_EVENTS.WEATHER_CHANGED, () => { eventFired = true; });
  svc.setWeather(svc.WEATHER_TYPES.RAIN); // same weather
  assert(!eventFired, 'Should not emit event for same weather');
});

test('off removes event listener', () => {
  reset();
  let count = 0;
  const handler = () => count++;
  svc.on(svc.WEATHER_EVENTS.WEATHER_CHANGED, handler);
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  svc.off(svc.WEATHER_EVENTS.WEATHER_CHANGED, handler);
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  assertEqual(count, 1);
});

// ==========================================
// Integration
// ==========================================
console.log('\n--- Integration Tests ---');

test('complete weather progression: clear to storm chain', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  assertEqual(svc.getCurrentWeatherType(), 'clear');
  assert(!svc.isWeatherSevere());
  assert(!svc.isFireWeakened());

  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  assert(svc.isFireWeakened());

  svc.setWeather(svc.WEATHER_TYPES.STORM);
  assert(svc.isWeatherSevere());
  const effects = svc.getWeatherEffects();
  assert(effects.movementModifier < 0.7);
});

test('weather history tracks changes across regions', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR, 'r1');
  svc.setWeather(svc.WEATHER_TYPES.RAIN, 'r1');
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'r2');

  const r1History = svc.getWeatherHistory('r1');
  const r2History = svc.getWeatherHistory('r2');
  assertEqual(r1History.length, 2);
  assertEqual(r2History.length, 1);
  assertEqual(r2History[0].type, 'snow');
});

test('reset clears all weather state', () => {
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'mountains');
  svc.reset();
  assertEqual(svc.getCurrentWeatherType(), 'clear');
  assertEqual(svc.getRegionsWithWeather().length, 0);
  assertEqual(svc.getWeatherHistory().length, 0);
});

// ==========================================
// getWeatherLocationLine Tests
// ==========================================
console.log('\n--- getWeatherLocationLine Tests ---');

test('exports getWeatherLocationLine function', () => {
  assert(typeof svc.getWeatherLocationLine === 'function', 'getWeatherLocationLine should be a function');
});

test('exports WEATHER_LOCATION_LINES object', () => {
  assert(typeof svc.WEATHER_LOCATION_LINES === 'object', 'WEATHER_LOCATION_LINES should be an object');
});

test('WEATHER_LOCATION_LINES has entry for all weather types', () => {
  for (const type of Object.values(svc.WEATHER_TYPES)) {
    assert(typeof svc.WEATHER_LOCATION_LINES[type] === 'string', `Missing WEATHER_LOCATION_LINES entry for: ${type}`);
    assert(svc.WEATHER_LOCATION_LINES[type].length > 0, `Empty WEATHER_LOCATION_LINES entry for: ${type}`);
  }
});

test('getWeatherLocationLine returns a non-empty string', () => {
  reset();
  const line = svc.getWeatherLocationLine();
  assert(typeof line === 'string', 'should return a string');
  assert(line.length > 0, 'should return a non-empty string');
});

test('getWeatherLocationLine reflects clear weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  const line = svc.getWeatherLocationLine();
  assertEqual(line, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.CLEAR], 'should return clear weather line');
});

test('getWeatherLocationLine reflects rain weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.RAIN);
  const line = svc.getWeatherLocationLine();
  assertEqual(line, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.RAIN], 'should return rain weather line');
});

test('getWeatherLocationLine reflects storm weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const line = svc.getWeatherLocationLine();
  assertEqual(line, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.STORM], 'should return storm weather line');
});

test('getWeatherLocationLine reflects blizzard weather', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.BLIZZARD);
  const line = svc.getWeatherLocationLine();
  assertEqual(line, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.BLIZZARD], 'should return blizzard weather line');
});

test('getWeatherLocationLine works for named regions', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.FOG, 'mountains');
  const line = svc.getWeatherLocationLine('mountains');
  assertEqual(line, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.FOG], 'should return fog line for mountains region');
});

test('getWeatherLocationLine for global region unaffected by named region', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  svc.setWeather(svc.WEATHER_TYPES.SNOW, 'arctic');
  const globalLine = svc.getWeatherLocationLine();
  assertEqual(globalLine, svc.WEATHER_LOCATION_LINES[svc.WEATHER_TYPES.CLEAR], 'global should still be clear');
});

test('getWeatherLocationLine changes when weather changes', () => {
  reset();
  svc.setWeather(svc.WEATHER_TYPES.CLEAR);
  const clearLine = svc.getWeatherLocationLine();
  svc.setWeather(svc.WEATHER_TYPES.STORM);
  const stormLine = svc.getWeatherLocationLine();
  assert(clearLine !== stormLine, 'lines should differ between clear and storm');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
