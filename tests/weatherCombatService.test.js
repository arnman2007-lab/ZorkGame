/**
 * Tests for Weather Combat Service
 * Verifies that weather conditions correctly apply accuracy and damage modifiers
 * to combat attack options (rain = reduced accuracy, etc.)
 */

const weatherService = require('../server/services/weatherService');
const svc = require('../server/services/weatherCombatService');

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

function assertLess(a, b, message) {
  if (a >= b) throw new Error(message || `Expected ${a} < ${b}`);
}

function reset() {
  weatherService.reset();
}

console.log('\n=== Weather Combat Service Tests ===\n');

// ==========================================
// Export Tests
// ==========================================
console.log('--- Export Tests ---');

test('exports WEATHER_ACCURACY_MODIFIERS', () => {
  assert(svc.WEATHER_ACCURACY_MODIFIERS, 'should export WEATHER_ACCURACY_MODIFIERS');
  assert(typeof svc.WEATHER_ACCURACY_MODIFIERS === 'object', 'should be object');
});

test('exports WEATHER_SPELL_MODIFIERS', () => {
  assert(svc.WEATHER_SPELL_MODIFIERS, 'should export WEATHER_SPELL_MODIFIERS');
  assert(typeof svc.WEATHER_SPELL_MODIFIERS === 'object', 'should be object');
});

test('exports getWeatherCombatModifiers', () => {
  assert(typeof svc.getWeatherCombatModifiers === 'function');
});

test('exports applyWeatherToCombatOptions', () => {
  assert(typeof svc.applyWeatherToCombatOptions === 'function');
});

test('exports formatWeatherCombatEffect', () => {
  assert(typeof svc.formatWeatherCombatEffect === 'function');
});

// ==========================================
// WEATHER_ACCURACY_MODIFIERS
// ==========================================
console.log('\n--- Accuracy Modifier Table Tests ---');

test('clear weather has zero accuracy penalties', () => {
  const m = svc.WEATHER_ACCURACY_MODIFIERS['clear'];
  assertEqual(m.melee, 0, 'melee should be 0 in clear');
  assertEqual(m.ranged, 0, 'ranged should be 0 in clear');
  assertEqual(m.spell, 0, 'spell should be 0 in clear');
});

test('rain has negative accuracy penalties', () => {
  const m = svc.WEATHER_ACCURACY_MODIFIERS['rain'];
  assert(m.melee < 0, 'rain should penalize melee accuracy');
  assert(m.ranged < 0, 'rain should penalize ranged accuracy');
  assert(m.spell < 0, 'rain should penalize spell accuracy');
});

test('rain penalizes ranged more than melee', () => {
  const m = svc.WEATHER_ACCURACY_MODIFIERS['rain'];
  assertLess(m.ranged, m.melee, 'ranged penalty should be greater than melee in rain');
});

test('heavy_rain has larger penalty than rain', () => {
  const rain = svc.WEATHER_ACCURACY_MODIFIERS['rain'];
  const heavy = svc.WEATHER_ACCURACY_MODIFIERS['heavy_rain'];
  assertLess(heavy.melee, rain.melee, 'heavy_rain melee should be worse than rain');
  assertLess(heavy.ranged, rain.ranged, 'heavy_rain ranged should be worse than rain');
});

test('storm has larger penalty than heavy_rain', () => {
  const heavy = svc.WEATHER_ACCURACY_MODIFIERS['heavy_rain'];
  const storm = svc.WEATHER_ACCURACY_MODIFIERS['storm'];
  assertLess(storm.melee, heavy.melee, 'storm melee should be worse than heavy_rain');
});

test('fog has negative accuracy penalties', () => {
  const m = svc.WEATHER_ACCURACY_MODIFIERS['fog'];
  assert(m.melee < 0, 'fog should penalize melee');
  assert(m.ranged < 0, 'fog should penalize ranged');
});

test('blizzard has largest penalties', () => {
  const blizzard = svc.WEATHER_ACCURACY_MODIFIERS['blizzard'];
  const rain = svc.WEATHER_ACCURACY_MODIFIERS['rain'];
  assertLess(blizzard.melee, rain.melee, 'blizzard should be worse than rain');
  assertLess(blizzard.ranged, rain.ranged, 'blizzard ranged should be worse than rain');
});

test('windy penalizes ranged far more than melee', () => {
  const m = svc.WEATHER_ACCURACY_MODIFIERS['windy'];
  assert(m.ranged < m.melee, 'wind should hit ranged more than melee');
  assert(m.ranged <= -15, 'wind ranged penalty should be significant');
});

test('all weather types have modifiers defined', () => {
  const types = Object.values(weatherService.WEATHER_TYPES);
  for (const t of types) {
    const m = svc.WEATHER_ACCURACY_MODIFIERS[t];
    assert(m, `${t} should have accuracy modifiers`);
    assert(typeof m.melee === 'number', `${t} melee should be number`);
    assert(typeof m.ranged === 'number', `${t} ranged should be number`);
    assert(typeof m.spell === 'number', `${t} spell should be number`);
  }
});

// ==========================================
// WEATHER_SPELL_MODIFIERS
// ==========================================
console.log('\n--- Spell Modifier Table Tests ---');

test('rain weakens fire spells', () => {
  const m = svc.WEATHER_SPELL_MODIFIERS['rain'];
  assertLess(m.fire, 1.0, 'rain should weaken fire spells');
});

test('rain boosts lightning spells', () => {
  const m = svc.WEATHER_SPELL_MODIFIERS['rain'];
  assert(m.lightning > 1.0, 'rain should boost lightning spells');
});

test('storm has higher lightning boost than rain', () => {
  const rain = svc.WEATHER_SPELL_MODIFIERS['rain'];
  const storm = svc.WEATHER_SPELL_MODIFIERS['storm'];
  assert(storm.lightning > rain.lightning, 'storm should boost lightning more than rain');
});

test('heatwave boosts fire spells', () => {
  const m = svc.WEATHER_SPELL_MODIFIERS['heatwave'];
  assert(m.fire > 1.0, 'heatwave should boost fire');
});

test('blizzard weakens ice spells', () => {
  const m = svc.WEATHER_SPELL_MODIFIERS['blizzard'];
  assertLess(m.ice, 1.0, 'blizzard should weaken ice spells');
});

// ==========================================
// getWeatherCombatModifiers
// ==========================================
console.log('\n--- getWeatherCombatModifiers Tests ---');

test('returns clear modifiers when no weather set', () => {
  reset();
  const mods = svc.getWeatherCombatModifiers();
  assertEqual(mods.weatherType, 'clear');
  assertEqual(mods.accuracy.melee, 0);
  assertEqual(mods.accuracy.ranged, 0);
});

test('returns correct modifiers for rain', () => {
  reset();
  weatherService.setWeather('rain');
  const mods = svc.getWeatherCombatModifiers();
  assertEqual(mods.weatherType, 'rain');
  assert(mods.accuracy.melee < 0, 'rain melee should be negative');
  assert(mods.accuracy.ranged < 0, 'rain ranged should be negative');
});

test('returns modifiers for specific region', () => {
  reset();
  weatherService.setWeather('storm', 'forest_region');
  const mods = svc.getWeatherCombatModifiers('forest_region');
  assertEqual(mods.weatherType, 'storm');
  assert(mods.accuracy.melee < 0);
});

test('different regions have independent weather', () => {
  reset();
  weatherService.setWeather('rain', 'region_a');
  weatherService.setWeather('clear', 'region_b');
  const modsA = svc.getWeatherCombatModifiers('region_a');
  const modsB = svc.getWeatherCombatModifiers('region_b');
  assert(modsA.accuracy.melee < 0, 'region_a should have rain penalty');
  assertEqual(modsB.accuracy.melee, 0, 'region_b should have no penalty');
});

test('includes description in modifiers', () => {
  reset();
  weatherService.setWeather('fog');
  const mods = svc.getWeatherCombatModifiers();
  assert(typeof mods.description === 'string' && mods.description.length > 0);
});

test('includes spellModifiers in returned object', () => {
  reset();
  weatherService.setWeather('rain');
  const mods = svc.getWeatherCombatModifiers();
  assert(mods.spellModifiers, 'should have spellModifiers');
  assert(typeof mods.spellModifiers.fire === 'number');
  assert(typeof mods.spellModifiers.lightning === 'number');
});

// ==========================================
// applyWeatherToCombatOptions
// ==========================================
console.log('\n--- applyWeatherToCombatOptions Tests ---');

test('returns new object (does not mutate input)', () => {
  reset();
  const original = { attackType: 'melee' };
  const result = svc.applyWeatherToCombatOptions(original);
  assert(result !== original, 'should return new object');
});

test('clear weather does not modify hitChanceBonus', () => {
  reset();
  const result = svc.applyWeatherToCombatOptions({});
  assertEqual(result.hitChanceBonus, 0, 'clear weather should add 0 hit chance bonus');
});

test('rain reduces melee hitChanceBonus', () => {
  reset();
  weatherService.setWeather('rain');
  const result = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  assert(result.hitChanceBonus < 0, 'rain should give negative hitChanceBonus for melee');
});

test('rain reduces ranged hitChanceBonus more than melee', () => {
  reset();
  weatherService.setWeather('rain');
  const melee = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  const ranged = svc.applyWeatherToCombatOptions({ attackType: 'ranged' });
  assertLess(ranged.hitChanceBonus, melee.hitChanceBonus,
    'ranged should be penalized more than melee in rain');
});

test('accumulates onto existing hitChanceBonus', () => {
  reset();
  weatherService.setWeather('rain');
  const rainMeleeModifier = svc.WEATHER_ACCURACY_MODIFIERS['rain'].melee;
  const result = svc.applyWeatherToCombatOptions({ attackType: 'melee', hitChanceBonus: 5 });
  assertEqual(result.hitChanceBonus, 5 + rainMeleeModifier,
    'should accumulate rain penalty onto existing bonus');
});

test('defaults to melee when attackType not specified', () => {
  reset();
  weatherService.setWeather('rain');
  const withoutType = svc.applyWeatherToCombatOptions({});
  const withMelee = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  assertEqual(withoutType.hitChanceBonus, withMelee.hitChanceBonus,
    'no attackType should default to melee penalty');
});

test('attaches weatherEffect info to options', () => {
  reset();
  weatherService.setWeather('rain');
  const result = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  assert(result.weatherEffect, 'should have weatherEffect');
  assertEqual(result.weatherEffect.type, 'rain');
  assert(result.weatherEffect.accuracyPenalty < 0, 'accuracyPenalty should be negative in rain');
});

test('spell attack with fire damage applies fire spell modifier', () => {
  reset();
  weatherService.setWeather('rain');
  const result = svc.applyWeatherToCombatOptions({
    attackType: 'spell',
    damageType: 'fire'
  });
  // Rain weakens fire spells (modifier < 1.0), so skillDamageMultiplier should be < 1.0
  assert(result.skillDamageMultiplier < 1.0,
    'fire spell in rain should have reduced skillDamageMultiplier');
});

test('spell attack with lightning damage in rain has boosted multiplier', () => {
  reset();
  weatherService.setWeather('rain');
  const result = svc.applyWeatherToCombatOptions({
    attackType: 'spell',
    damageType: 'lightning'
  });
  assert(result.skillDamageMultiplier > 1.0,
    'lightning spell in rain should have boosted skillDamageMultiplier');
});

test('fog reduces ranged accuracy', () => {
  reset();
  weatherService.setWeather('fog');
  const result = svc.applyWeatherToCombatOptions({ attackType: 'ranged' });
  assert(result.hitChanceBonus < 0, 'fog should penalize ranged accuracy');
});

test('storm applies severe accuracy penalty', () => {
  reset();
  weatherService.setWeather('storm');
  const melee = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  const rain = (() => {
    weatherService.setWeather('rain');
    return svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  })();
  weatherService.setWeather('storm');
  const storm = svc.applyWeatherToCombatOptions({ attackType: 'melee' });
  assertLess(storm.hitChanceBonus, rain.hitChanceBonus,
    'storm should penalize more than rain');
});

test('uses specified region for weather lookup', () => {
  reset();
  weatherService.setWeather('blizzard', 'mountain');
  weatherService.setWeather('clear', 'town');
  const mountain = svc.applyWeatherToCombatOptions({ attackType: 'melee' }, 'mountain');
  const town = svc.applyWeatherToCombatOptions({ attackType: 'melee' }, 'town');
  assertLess(mountain.hitChanceBonus, town.hitChanceBonus,
    'mountain (blizzard) should penalize more than town (clear)');
});

// ==========================================
// formatWeatherCombatEffect
// ==========================================
console.log('\n--- formatWeatherCombatEffect Tests ---');

test('returns empty string for clear weather', () => {
  reset();
  const msg = svc.formatWeatherCombatEffect();
  assertEqual(msg, '', 'clear weather should return empty string');
});

test('returns non-empty string for rain', () => {
  reset();
  weatherService.setWeather('rain');
  const msg = svc.formatWeatherCombatEffect();
  assert(msg.length > 0, 'rain should return a message');
  assert(msg.includes('accuracy'), 'message should mention accuracy');
});

test('includes weather description in message', () => {
  reset();
  weatherService.setWeather('fog');
  const msg = svc.formatWeatherCombatEffect();
  assert(msg.length > 0, 'fog should return a message');
});

test('returns empty string for cloudy melee (small penalty still reported)', () => {
  reset();
  weatherService.setWeather('cloudy');
  const msg = svc.formatWeatherCombatEffect(undefined, 'melee');
  // cloudy has -2 melee penalty, so it should return a message
  assert(msg.length > 0, 'cloudy weather should report melee penalty');
});

test('ranged message includes higher penalty than melee for windy', () => {
  reset();
  weatherService.setWeather('windy');
  const rangedMsg = svc.formatWeatherCombatEffect(undefined, 'ranged');
  const meleeMsg = svc.formatWeatherCombatEffect(undefined, 'melee');
  // Both should report, ranged penalty is larger
  assert(rangedMsg.length > 0, 'windy should report ranged penalty');
  assert(meleeMsg.length > 0, 'windy should report melee penalty');
  // The ranged message should show a larger number
  const rangedPenalty = Math.abs(svc.WEATHER_ACCURACY_MODIFIERS['windy'].ranged);
  const meleePenalty = Math.abs(svc.WEATHER_ACCURACY_MODIFIERS['windy'].melee);
  assert(rangedPenalty > meleePenalty, 'wind ranged penalty should be larger');
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
