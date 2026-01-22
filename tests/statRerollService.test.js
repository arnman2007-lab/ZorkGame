/**
 * Stat Reroll Service Tests
 */

const statRerollService = require('../server/services/statRerollService');

// Test counter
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

function asyncTest(name, fn) {
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((err) => {
      failed++;
      console.log(`✗ ${name}`);
      console.log(`  Error: ${err.message}`);
    });
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message}: Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message}: Expected truthy value, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message}: Expected falsy value, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message}: Expected defined value, got ${value}`);
  }
}

function assertType(value, type, message = '') {
  if (typeof value !== type) {
    throw new Error(`${message}: Expected type ${type}, got ${typeof value}`);
  }
}

function assertInRange(value, min, max, message = '') {
  if (value < min || value > max) {
    throw new Error(`${message}: Expected ${value} to be between ${min} and ${max}`);
  }
}

console.log('\n=== Stat Reroll Service Tests ===\n');

// Test exports
test('should export MAX_REROLLS constant', () => {
  assertDefined(statRerollService.MAX_REROLLS, 'MAX_REROLLS');
  assertEqual(statRerollService.MAX_REROLLS, 5, 'MAX_REROLLS value');
});

test('should export STAT_VARIANCE constant', () => {
  assertDefined(statRerollService.STAT_VARIANCE, 'STAT_VARIANCE');
  assertEqual(statRerollService.STAT_VARIANCE, 4, 'STAT_VARIANCE value');
});

test('should export PRIMARY_STATS array', () => {
  assertDefined(statRerollService.PRIMARY_STATS, 'PRIMARY_STATS');
  assertTrue(Array.isArray(statRerollService.PRIMARY_STATS), 'PRIMARY_STATS is array');
  assertEqual(statRerollService.PRIMARY_STATS.length, 6, 'PRIMARY_STATS length');
  assertTrue(statRerollService.PRIMARY_STATS.includes('strength'), 'has strength');
  assertTrue(statRerollService.PRIMARY_STATS.includes('agility'), 'has agility');
  assertTrue(statRerollService.PRIMARY_STATS.includes('intelligence'), 'has intelligence');
  assertTrue(statRerollService.PRIMARY_STATS.includes('wisdom'), 'has wisdom');
  assertTrue(statRerollService.PRIMARY_STATS.includes('constitution'), 'has constitution');
  assertTrue(statRerollService.PRIMARY_STATS.includes('charisma'), 'has charisma');
});

// Test randomizeStat function
test('should export randomizeStat function', () => {
  assertType(statRerollService.randomizeStat, 'function', 'randomizeStat');
});

test('randomizeStat should return a number', () => {
  const result = statRerollService.randomizeStat(10);
  assertType(result, 'number', 'randomizeStat result');
});

test('randomizeStat should return value within variance range', () => {
  const baseValue = 10;
  const variance = 4;
  // Run multiple times to check range
  for (let i = 0; i < 100; i++) {
    const result = statRerollService.randomizeStat(baseValue, variance);
    assertInRange(result, Math.max(1, baseValue - variance), baseValue + variance, 'stat value');
  }
});

test('randomizeStat should never return less than 1', () => {
  // Test with low base value
  for (let i = 0; i < 100; i++) {
    const result = statRerollService.randomizeStat(2, 4);
    assertTrue(result >= 1, 'stat value >= 1');
  }
});

test('randomizeStat should use custom variance', () => {
  const baseValue = 10;
  const smallVariance = 1;
  for (let i = 0; i < 100; i++) {
    const result = statRerollService.randomizeStat(baseValue, smallVariance);
    assertInRange(result, baseValue - smallVariance, baseValue + smallVariance, 'stat with small variance');
  }
});

// Test generateRandomStats function
test('should export generateRandomStats function', () => {
  assertType(statRerollService.generateRandomStats, 'function', 'generateRandomStats');
});

test('generateRandomStats should return object with all primary stats', () => {
  const result = statRerollService.generateRandomStats({}, {});
  assertType(result, 'object', 'result is object');
  for (const stat of statRerollService.PRIMARY_STATS) {
    assertDefined(result[stat], `result has ${stat}`);
    assertType(result[stat], 'number', `${stat} is number`);
  }
});

test('generateRandomStats should use class starting stats as base', () => {
  const classStats = {
    strength: 15,
    agility: 12,
    intelligence: 8,
    wisdom: 8,
    constitution: 14,
    charisma: 6
  };
  const variance = statRerollService.STAT_VARIANCE;

  // Run multiple times to check it respects base values
  for (let i = 0; i < 50; i++) {
    const result = statRerollService.generateRandomStats(classStats, {});
    for (const stat of statRerollService.PRIMARY_STATS) {
      const baseValue = classStats[stat];
      // Should be within variance range of base
      assertInRange(result[stat], Math.max(1, baseValue - variance), baseValue + variance,
        `${stat} within range of base ${baseValue}`);
    }
  }
});

test('generateRandomStats should apply race bonuses after randomization', () => {
  const classStats = { strength: 10, agility: 10, intelligence: 10, wisdom: 10, constitution: 10, charisma: 10 };
  const raceBonuses = { strength: 5, agility: -2 };
  const variance = statRerollService.STAT_VARIANCE;

  for (let i = 0; i < 50; i++) {
    const result = statRerollService.generateRandomStats(classStats, raceBonuses);
    // Strength should be higher due to +5 bonus
    assertTrue(result.strength >= 10 - variance + 5, 'strength has race bonus applied');
    // Final value should never be less than 1
    assertTrue(result.agility >= 1, 'agility minimum is 1');
  }
});

test('generateRandomStats should use defaults for missing class stats', () => {
  const result = statRerollService.generateRandomStats({}, {});
  const variance = statRerollService.STAT_VARIANCE;
  const defaultBase = 10;

  for (const stat of statRerollService.PRIMARY_STATS) {
    assertInRange(result[stat], defaultBase - variance, defaultBase + variance, `${stat} uses default base`);
  }
});

test('generateRandomStats should handle null inputs', () => {
  const result = statRerollService.generateRandomStats(null, null);
  assertType(result, 'object', 'handles null inputs');
  for (const stat of statRerollService.PRIMARY_STATS) {
    assertDefined(result[stat], `result has ${stat} with null inputs`);
  }
});

// Test getRerollStatus function
test('should export getRerollStatus function', () => {
  assertType(statRerollService.getRerollStatus, 'function', 'getRerollStatus');
});

// Test generateStatPreview function
test('should export generateStatPreview function', () => {
  assertType(statRerollService.generateStatPreview, 'function', 'generateStatPreview');
});

// Test applyStatReroll function
test('should export applyStatReroll function', () => {
  assertType(statRerollService.applyStatReroll, 'function', 'applyStatReroll');
});

// Test getCurrentStats function
test('should export getCurrentStats function', () => {
  assertType(statRerollService.getCurrentStats, 'function', 'getCurrentStats');
});

// Test stat generation produces varied results
test('generateRandomStats should produce varied results', () => {
  const classStats = { strength: 10, agility: 10, intelligence: 10, wisdom: 10, constitution: 10, charisma: 10 };
  const results = [];

  for (let i = 0; i < 20; i++) {
    results.push(statRerollService.generateRandomStats(classStats, {}));
  }

  // Check that we get at least some variety (not all identical)
  const strengthValues = new Set(results.map(r => r.strength));
  assertTrue(strengthValues.size > 1, 'should produce varied strength values');
});

// Test minimum values are respected
test('generateRandomStats should ensure minimum value of 1 for all stats', () => {
  // Use very negative race bonuses to test minimum enforcement
  const classStats = { strength: 1, agility: 1, intelligence: 1, wisdom: 1, constitution: 1, charisma: 1 };
  const raceBonuses = { strength: -10, agility: -10, intelligence: -10, wisdom: -10, constitution: -10, charisma: -10 };

  for (let i = 0; i < 50; i++) {
    const result = statRerollService.generateRandomStats(classStats, raceBonuses);
    for (const stat of statRerollService.PRIMARY_STATS) {
      assertTrue(result[stat] >= 1, `${stat} should never be less than 1`);
    }
  }
});

// Test that randomization is actually random (statistical test)
test('randomizeStat should produce reasonable distribution', () => {
  const baseValue = 10;
  const variance = 4;
  const counts = {};

  // Generate 1000 values
  for (let i = 0; i < 1000; i++) {
    const result = statRerollService.randomizeStat(baseValue, variance);
    counts[result] = (counts[result] || 0) + 1;
  }

  // Should have multiple different values
  const uniqueValues = Object.keys(counts).length;
  assertTrue(uniqueValues >= 5, `should have variety (got ${uniqueValues} unique values)`);

  // Middle values should appear (not just extremes)
  assertTrue(counts[10] > 0, 'should generate some values at base');
});

// Print results
console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

// Exit with appropriate code
process.exit(failed > 0 ? 1 : 0);
