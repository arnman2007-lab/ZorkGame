'use strict';

const path = require('path');
const fs = require('fs');

// Load the module (IIFE assigns to global in browser; in Node we use module.exports)
const StatRoller = require(path.join(__dirname, '..', 'public', 'js', 'statRoller.js'));

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${description}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

console.log('StatRoller Tests');
console.log('================');

test('statRoller.js file exists', () => {
  const filePath = path.join(__dirname, '..', 'public', 'js', 'statRoller.js');
  assert(fs.existsSync(filePath), 'statRoller.js not found');
});

test('StatRoller exports an object', () => {
  assert(StatRoller && typeof StatRoller === 'object', 'StatRoller should be an object');
});

test('StatRoller has generateStats function', () => {
  assert(typeof StatRoller.generateStats === 'function', 'generateStats should be a function');
});

test('StatRoller has PRIMARY_STATS array', () => {
  assert(Array.isArray(StatRoller.PRIMARY_STATS), 'PRIMARY_STATS should be an array');
  assert(StatRoller.PRIMARY_STATS.length === 6, 'PRIMARY_STATS should have 6 stats');
});

test('PRIMARY_STATS contains expected stats', () => {
  const expected = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];
  expected.forEach(stat => {
    assert(StatRoller.PRIMARY_STATS.includes(stat), `PRIMARY_STATS should include ${stat}`);
  });
});

test('MAX_REROLLS is 5', () => {
  assert(StatRoller.MAX_REROLLS === 5, 'MAX_REROLLS should be 5');
});

test('generateStats returns object with all PRIMARY_STATS keys', () => {
  const stats = StatRoller.generateStats({}, {});
  StatRoller.PRIMARY_STATS.forEach(stat => {
    assert(stat in stats, `Result should include ${stat}`);
    assert(typeof stats[stat] === 'number', `${stat} should be a number`);
  });
});

test('generateStats with no args uses defaults (all 10 base)', () => {
  // Use fixed random = 0.5 so result is deterministic: randomized = floor(0.5 * 9) + 6 = 4 + 6 = 10
  const fixedRandom = () => 0.5;
  const stats = StatRoller.generateStats(undefined, undefined, { randomFn: fixedRandom });
  StatRoller.PRIMARY_STATS.forEach(stat => {
    assert(typeof stats[stat] === 'number', `${stat} should be a number`);
    assert(stats[stat] >= 1, `${stat} should be at least 1`);
  });
});

test('generateStats applies class starting stats as base', () => {
  // With randomFn returning 0 (minimum), stat = max(1, base - 4)
  // For strength=20: min=16, max=24, floor(0 * 9) + 16 = 16
  const fixedRandom = () => 0;
  const classStats = { strength: 20 };
  const stats = StatRoller.generateStats(classStats, {}, { randomFn: fixedRandom });
  assert(stats.strength === 16, `strength should be 16, got ${stats.strength}`);
});

test('generateStats applies race bonuses', () => {
  // With randomFn returning 0 and agility base 10: min=6, max=14, value=6. +3 bonus = 9
  const fixedRandom = () => 0;
  const classStats = { agility: 10 };
  const raceBonuses = { agility: 3 };
  const stats = StatRoller.generateStats(classStats, raceBonuses, { randomFn: fixedRandom });
  assert(stats.agility === 9, `agility should be 9 (6+3), got ${stats.agility}`);
});

test('generateStats minimum stat value is 1', () => {
  // With a very low base stat and randomFn=0, result should still be at least 1
  const fixedRandom = () => 0;
  const classStats = { strength: 1 };
  const raceBonuses = { strength: -10 };
  const stats = StatRoller.generateStats(classStats, raceBonuses, { randomFn: fixedRandom });
  assert(stats.strength >= 1, `strength should be at least 1, got ${stats.strength}`);
});

test('generateStats produces values within expected range', () => {
  // Run many times and verify range
  const classStats = { strength: 10, agility: 10, intelligence: 10, wisdom: 10, constitution: 10, charisma: 10 };
  for (let i = 0; i < 50; i++) {
    const stats = StatRoller.generateStats(classStats, {});
    StatRoller.PRIMARY_STATS.forEach(stat => {
      assert(stats[stat] >= 1, `${stat} should be >= 1`);
      assert(stats[stat] <= 14, `${stat} should be <= 14 (base 10 + variance 4)`);
    });
  }
});

test('generateStats results vary (random outcomes)', () => {
  const classStats = { strength: 10 };
  const results = new Set();
  for (let i = 0; i < 20; i++) {
    const stats = StatRoller.generateStats(classStats, {});
    results.add(stats.strength);
  }
  // With 9 possible values and 20 rolls, expect at least 2 different results
  assert(results.size >= 2, 'generateStats should produce varying results');
});

test('generateStats with deterministic random is consistent', () => {
  let callCount = 0;
  const deterministicRandom = () => {
    callCount++;
    return callCount % 2 === 0 ? 0.2 : 0.8;
  };
  const stats1 = StatRoller.generateStats({ strength: 12 }, { strength: 1 }, { randomFn: deterministicRandom });
  callCount = 0;
  const stats2 = StatRoller.generateStats({ strength: 12 }, { strength: 1 }, { randomFn: deterministicRandom });
  assert(stats1.strength === stats2.strength, 'Same random seed should produce same results');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
