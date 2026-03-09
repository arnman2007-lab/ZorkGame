/**
 * Tests for Weather Forecast Service
 */

const svc = require('../server/services/weatherForecastService');
const weatherService = require('../server/services/weatherService');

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

console.log('\n=== Weather Forecast Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports DEFAULT_STEPS', () => {
  assert(typeof svc.DEFAULT_STEPS === 'number');
  assert(svc.DEFAULT_STEPS > 0);
});

test('exports computeForecastDistribution', () => {
  assert(typeof svc.computeForecastDistribution === 'function');
});

test('exports getNextPeriodProbabilities', () => {
  assert(typeof svc.getNextPeriodProbabilities === 'function');
});

test('exports generateForecast', () => {
  assert(typeof svc.generateForecast === 'function');
});

test('exports formatForecast', () => {
  assert(typeof svc.formatForecast === 'function');
});

// ==========================================
// computeForecastDistribution
// ==========================================
console.log('\n--- computeForecastDistribution Tests ---');

test('returns object with all weather types as keys', () => {
  const dist = svc.computeForecastDistribution('clear', 1);
  const types = Object.values(weatherService.WEATHER_TYPES);
  for (const t of types) {
    assert(t in dist, `Missing key: ${t}`);
  }
});

test('probabilities sum to ~1.0 after one step', () => {
  const dist = svc.computeForecastDistribution('clear', 1);
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  assertApprox(total, 1.0, 0.01, `Sum should be ~1.0, got ${total}`);
});

test('probabilities sum to ~1.0 after multiple steps', () => {
  const dist = svc.computeForecastDistribution('storm', 3);
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  assertApprox(total, 1.0, 0.01, `Sum should be ~1.0, got ${total}`);
});

test('all probabilities are non-negative', () => {
  const dist = svc.computeForecastDistribution('rain', 2);
  for (const [type, prob] of Object.entries(dist)) {
    assert(prob >= 0, `Negative probability for ${type}: ${prob}`);
  }
});

test('0 steps returns 1.0 at start weather', () => {
  const dist = svc.computeForecastDistribution('fog', 0);
  assertApprox(dist['fog'], 1.0, 0.001);
});

test('handles invalid start weather by defaulting to clear', () => {
  const dist = svc.computeForecastDistribution('INVALID', 1);
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  assertApprox(total, 1.0, 0.01);
});

test('storm after 1 step: heavy_rain or storm still dominant', () => {
  const dist = svc.computeForecastDistribution('storm', 1);
  // Storm transitions to heavy_rain(0.4) and storm(0.3) primarily
  assert(dist['heavy_rain'] + dist['storm'] >= 0.6, 'Heavy rain + storm should dominate storm forecast');
});

// ==========================================
// getNextPeriodProbabilities
// ==========================================
console.log('\n--- getNextPeriodProbabilities Tests ---');

test('returns array for clear weather', () => {
  const probs = svc.getNextPeriodProbabilities('clear');
  assert(Array.isArray(probs), 'Should return array');
  assert(probs.length > 0, 'Should have entries');
});

test('entries have type and probability fields', () => {
  const probs = svc.getNextPeriodProbabilities('rain');
  for (const p of probs) {
    assert('type' in p, 'Missing type field');
    assert('probability' in p, 'Missing probability field');
    assert(typeof p.type === 'string', 'type should be string');
    assert(typeof p.probability === 'number', 'probability should be number');
  }
});

test('probabilities sum to ~1.0 for any weather', () => {
  const types = Object.values(weatherService.WEATHER_TYPES);
  for (const t of types) {
    const probs = svc.getNextPeriodProbabilities(t);
    const total = probs.reduce((a, b) => a + b.probability, 0);
    assertApprox(total, 1.0, 0.01, `${t}: probabilities should sum to ~1.0, got ${total}`);
  }
});

test('sorted in descending order by probability', () => {
  const probs = svc.getNextPeriodProbabilities('cloudy');
  for (let i = 1; i < probs.length; i++) {
    assert(probs[i - 1].probability >= probs[i].probability,
      `Not sorted at index ${i}: ${probs[i-1].probability} >= ${probs[i].probability}`);
  }
});

test('returns empty array for unknown weather type', () => {
  const probs = svc.getNextPeriodProbabilities('UNKNOWN_TYPE');
  assertEqual(probs.length, 0, 'Unknown type should return empty array');
});

// ==========================================
// generateForecast
// ==========================================
console.log('\n--- generateForecast Tests ---');

// Reset weather for tests
weatherService.reset();

test('returns array with DEFAULT_STEPS entries by default', () => {
  const forecast = svc.generateForecast();
  assertEqual(forecast.length, svc.DEFAULT_STEPS);
});

test('returns requested number of steps', () => {
  const forecast = svc.generateForecast(weatherService.GLOBAL_REGION, 3);
  assertEqual(forecast.length, 3);
});

test('each period has required fields', () => {
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    assert('period' in f, 'Missing period');
    assert('mostLikely' in f, 'Missing mostLikely');
    assert('probability' in f, 'Missing probability');
    assert('confidence' in f, 'Missing confidence');
    assert('alternatives' in f, 'Missing alternatives');
    assert('effects' in f, 'Missing effects');
  }
});

test('period numbers are sequential starting at 1', () => {
  const forecast = svc.generateForecast(weatherService.GLOBAL_REGION, 5);
  for (let i = 0; i < 5; i++) {
    assertEqual(forecast[i].period, i + 1);
  }
});

test('confidence is high for period 1', () => {
  const forecast = svc.generateForecast();
  assertEqual(forecast[0].confidence, 'high');
});

test('confidence is moderate for period 2', () => {
  const forecast = svc.generateForecast(weatherService.GLOBAL_REGION, 3);
  assertEqual(forecast[1].confidence, 'moderate');
});

test('confidence is low for period 3+', () => {
  const forecast = svc.generateForecast(weatherService.GLOBAL_REGION, 4);
  assertEqual(forecast[2].confidence, 'low');
  assertEqual(forecast[3].confidence, 'low');
});

test('mostLikely is a valid WEATHER_TYPE', () => {
  const types = Object.values(weatherService.WEATHER_TYPES);
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    assert(types.includes(f.mostLikely), `Invalid weather type: ${f.mostLikely}`);
  }
});

test('probability is between 0 and 1', () => {
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    assert(f.probability >= 0 && f.probability <= 1,
      `Probability out of range: ${f.probability}`);
  }
});

test('alternatives is an array', () => {
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    assert(Array.isArray(f.alternatives), 'alternatives should be array');
  }
});

test('alternatives probabilities >= 0.10', () => {
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    for (const alt of f.alternatives) {
      assert(alt.probability >= 0.10,
        `Alternative probability too low: ${alt.probability}`);
    }
  }
});

test('effects object has description field', () => {
  const forecast = svc.generateForecast();
  for (const f of forecast) {
    assert(f.effects && typeof f.effects.description === 'string',
      'effects.description should be string');
  }
});

test('works for a specific region with set weather', () => {
  weatherService.reset();
  weatherService.setWeather('storm', 'region_A');
  const forecast = svc.generateForecast('region_A', 2);
  assertEqual(forecast.length, 2);
  // After storm, we expect heavy_rain or storm to be likely
  const types = Object.values(weatherService.WEATHER_TYPES);
  assert(types.includes(forecast[0].mostLikely), 'Valid weather type for period 1');
});

test('returns 1 step forecast with steps=1', () => {
  const forecast = svc.generateForecast(weatherService.GLOBAL_REGION, 1);
  assertEqual(forecast.length, 1);
  assertEqual(forecast[0].period, 1);
  assertEqual(forecast[0].confidence, 'high');
});

// ==========================================
// formatForecast
// ==========================================
console.log('\n--- formatForecast Tests ---');

test('returns a non-empty string', () => {
  weatherService.reset();
  const result = svc.formatForecast();
  assert(typeof result === 'string' && result.length > 0, 'Should return non-empty string');
});

test('starts with === Weather Forecast ===', () => {
  const result = svc.formatForecast();
  assert(result.startsWith('=== Weather Forecast ==='), `Should start with header, got: ${result.slice(0, 30)}`);
});

test('contains Period 1 with high confidence', () => {
  const result = svc.formatForecast();
  assert(result.includes('Period 1'), 'Should include Period 1');
  assert(result.includes('high confidence'), 'Should include high confidence');
});

test('contains expected number of period lines', () => {
  const steps = 3;
  const result = svc.formatForecast(weatherService.GLOBAL_REGION, steps);
  const periodMatches = result.match(/Period \d/g) || [];
  assert(periodMatches.length >= steps, `Should have at least ${steps} period lines, got ${periodMatches.length}`);
});

test('percentage is included in output', () => {
  const result = svc.formatForecast();
  assert(result.includes('%'), 'Should include percentage symbol');
});

test('works for custom region', () => {
  weatherService.reset();
  weatherService.setWeather('blizzard', 'arctic_region');
  const result = svc.formatForecast('arctic_region', 2);
  assert(result.includes('Period 1') && result.includes('Period 2'));
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
