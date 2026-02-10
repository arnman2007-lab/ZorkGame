/**
 * Tests for Level Requirement Curve Service
 * Tests exponential experience curve calculations
 */

const assert = require('assert');

// Mock for testing without database dependencies
const levelRequirementCurve = require('../server/services/levelRequirementCurve');

// ============================================
// Test Suite
// ============================================

const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  console.log('\n=== Level Requirement Curve Service Tests ===\n');

  // Reset to standard curve before each test suite
  levelRequirementCurve.resetToStandard();

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`✓ ${t.name}`);
      passed++;
    } catch (error) {
      console.log(`✗ ${t.name}`);
      console.log(`  Error: ${error.message}`);
      failed++;
    }
  }

  console.log(`\n--- Results: ${passed} passed, ${failed} failed ---\n`);
  process.exit(failed > 0 ? 1 : 0);
}

// ============================================
// Module Export Tests
// ============================================

test('exports core curve functions', () => {
  assert(typeof levelRequirementCurve.getExpForLevelTransition === 'function',
    'getExpForLevelTransition should be a function');
  assert(typeof levelRequirementCurve.getTotalExpForLevel === 'function',
    'getTotalExpForLevel should be a function');
  assert(typeof levelRequirementCurve.getLevelFromExp === 'function',
    'getLevelFromExp should be a function');
  assert(typeof levelRequirementCurve.getProgressDetails === 'function',
    'getProgressDetails should be a function');
});

test('exports lookup table functions', () => {
  assert(typeof levelRequirementCurve.generateLookupTable === 'function',
    'generateLookupTable should be a function');
  assert(typeof levelRequirementCurve.getLookupTable === 'function',
    'getLookupTable should be a function');
  assert(typeof levelRequirementCurve.getFromLookupTable === 'function',
    'getFromLookupTable should be a function');
});

test('exports preset management functions', () => {
  assert(typeof levelRequirementCurve.getPresets === 'function',
    'getPresets should be a function');
  assert(typeof levelRequirementCurve.getPreset === 'function',
    'getPreset should be a function');
  assert(typeof levelRequirementCurve.getActiveCurve === 'function',
    'getActiveCurve should be a function');
  assert(typeof levelRequirementCurve.setActiveCurve === 'function',
    'setActiveCurve should be a function');
  assert(typeof levelRequirementCurve.resetToStandard === 'function',
    'resetToStandard should be a function');
});

test('exports formatting functions', () => {
  assert(typeof levelRequirementCurve.formatExp === 'function',
    'formatExp should be a function');
  assert(typeof levelRequirementCurve.formatProgressBar === 'function',
    'formatProgressBar should be a function');
  assert(typeof levelRequirementCurve.formatLevelRequirement === 'function',
    'formatLevelRequirement should be a function');
  assert(typeof levelRequirementCurve.formatCurveTable === 'function',
    'formatCurveTable should be a function');
});

test('exports CURVE_PRESETS constant', () => {
  assert(levelRequirementCurve.CURVE_PRESETS !== undefined,
    'CURVE_PRESETS should be defined');
  assert(typeof levelRequirementCurve.CURVE_PRESETS === 'object',
    'CURVE_PRESETS should be an object');
});

// ============================================
// Core Curve Function Tests
// ============================================

test('getExpForLevelTransition returns base exp at level 1', () => {
  levelRequirementCurve.resetToStandard();
  const exp = levelRequirementCurve.getExpForLevelTransition(1);
  assert(exp === 100, `Level 1→2 should require 100 exp, got ${exp}`);
});

test('getExpForLevelTransition returns base exp for level 0', () => {
  const exp = levelRequirementCurve.getExpForLevelTransition(0);
  assert(exp === 100, `Level 0 should return base exp 100, got ${exp}`);
});

test('getExpForLevelTransition returns Infinity at max level', () => {
  const exp = levelRequirementCurve.getExpForLevelTransition(100);
  assert(exp === Infinity, `Max level should return Infinity, got ${exp}`);
});

test('getExpForLevelTransition grows exponentially', () => {
  const exp1 = levelRequirementCurve.getExpForLevelTransition(1);  // 100
  const exp2 = levelRequirementCurve.getExpForLevelTransition(2);  // 100 * 1.15 = 115
  const exp5 = levelRequirementCurve.getExpForLevelTransition(5);  // 100 * 1.15^4 ≈ 175

  assert(exp2 > exp1, 'Level 2→3 should require more than 1→2');
  assert(exp5 > exp2, 'Level 5→6 should require more than 2→3');

  // Check growth factor (allow for floor rounding: 100 * 1.15 = 115, floor = 115, ratio = 1.15)
  // But could be 114 due to float precision, giving ratio of 1.14
  const ratio = exp2 / exp1;
  assert(Math.abs(ratio - 1.15) < 0.02, `Growth ratio should be ~1.15, got ${ratio}`);
});

test('getTotalExpForLevel returns 0 for level 1', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(1);
  assert(exp === 0, `Level 1 should require 0 exp, got ${exp}`);
});

test('getTotalExpForLevel returns 0 for level 0 and negative', () => {
  assert(levelRequirementCurve.getTotalExpForLevel(0) === 0, 'Level 0 should be 0');
  assert(levelRequirementCurve.getTotalExpForLevel(-5) === 0, 'Negative level should be 0');
});

test('getTotalExpForLevel returns base exp for level 2', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(2);
  assert(exp === 100, `Level 2 should require 100 exp, got ${exp}`);
});

test('getTotalExpForLevel accumulates correctly', () => {
  // Level 2: 100 (base)
  // Level 3: 100 + 115 = 215
  // Level 4: 100 + 115 + 132 = 347
  const exp2 = levelRequirementCurve.getTotalExpForLevel(2);
  const exp3 = levelRequirementCurve.getTotalExpForLevel(3);
  const exp4 = levelRequirementCurve.getTotalExpForLevel(4);

  assert(exp3 > exp2, 'Level 3 should require more than level 2');
  assert(exp4 > exp3, 'Level 4 should require more than level 3');
});

test('getTotalExpForLevel caps at max level', () => {
  const exp100 = levelRequirementCurve.getTotalExpForLevel(100);
  const exp150 = levelRequirementCurve.getTotalExpForLevel(150);

  assert(exp100 === exp150, 'Experience beyond max level should cap');
});

test('getLevelFromExp returns 1 for 0 exp', () => {
  const level = levelRequirementCurve.getLevelFromExp(0);
  assert(level === 1, `0 exp should be level 1, got ${level}`);
});

test('getLevelFromExp returns 1 for exp below threshold', () => {
  const level = levelRequirementCurve.getLevelFromExp(50);
  assert(level === 1, `50 exp should still be level 1, got ${level}`);
});

test('getLevelFromExp returns 2 for exactly base exp', () => {
  const level = levelRequirementCurve.getLevelFromExp(100);
  assert(level === 2, `100 exp should be level 2, got ${level}`);
});

test('getLevelFromExp returns correct level for accumulated exp', () => {
  // Get exp needed for level 5
  const expForLevel5 = levelRequirementCurve.getTotalExpForLevel(5);
  const level = levelRequirementCurve.getLevelFromExp(expForLevel5);
  assert(level === 5, `${expForLevel5} exp should be level 5, got ${level}`);
});

test('getLevelFromExp handles edge cases between levels', () => {
  const expForLevel3 = levelRequirementCurve.getTotalExpForLevel(3);
  const expForLevel4 = levelRequirementCurve.getTotalExpForLevel(4);

  // Just below level 4 should still be level 3
  const levelJustBelow = levelRequirementCurve.getLevelFromExp(expForLevel4 - 1);
  assert(levelJustBelow === 3, `Should be level 3 just below level 4 threshold`);

  // Exactly at level 4 should be level 4
  const levelAtThreshold = levelRequirementCurve.getLevelFromExp(expForLevel4);
  assert(levelAtThreshold === 4, `Should be level 4 at threshold`);
});

test('getLevelFromExp and getTotalExpForLevel are inverses', () => {
  for (let level = 1; level <= 50; level++) {
    const exp = levelRequirementCurve.getTotalExpForLevel(level);
    const calculatedLevel = levelRequirementCurve.getLevelFromExp(exp);
    assert(calculatedLevel === level,
      `Level ${level} -> ${exp} exp -> level ${calculatedLevel}`);
  }
});

// ============================================
// Progress Details Tests
// ============================================

test('getProgressDetails returns correct info for level 1', () => {
  const progress = levelRequirementCurve.getProgressDetails(1, 0);

  assert(progress.level === 1, 'Level should be 1');
  assert(progress.totalExp === 0, 'Total exp should be 0');
  assert(progress.expInCurrentLevel === 0, 'Exp in current level should be 0');
  assert(progress.expForNextLevel === 100, 'Exp for next level should be 100');
  assert(progress.percentage === 0, 'Percentage should be 0');
  assert(progress.isMaxLevel === false, 'Should not be max level');
});

test('getProgressDetails shows partial progress', () => {
  const progress = levelRequirementCurve.getProgressDetails(1, 50);

  assert(progress.expInCurrentLevel === 50, 'Should have 50 exp in current level');
  assert(progress.percentage === 50, 'Should be 50% progress');
  assert(progress.expRemaining === 50, 'Should have 50 exp remaining');
});

test('getProgressDetails shows max level correctly', () => {
  const totalExpForMax = levelRequirementCurve.getTotalExpForLevel(100);
  const progress = levelRequirementCurve.getProgressDetails(100, totalExpForMax);

  assert(progress.isMaxLevel === true, 'Should be max level');
  assert(progress.percentage === 100, 'Percentage should be 100');
  assert(progress.expRemaining === 0, 'No exp remaining');
  assert(progress.nextLevel === null, 'No next level');
});

test('getProgressDetails handles overflow gracefully', () => {
  // More exp than needed for level 1 but not level 2
  const progress = levelRequirementCurve.getProgressDetails(1, 200);

  // With 200 exp at level 1, should show 100% (capped)
  assert(progress.percentage <= 100, 'Percentage should not exceed 100');
});

// ============================================
// Lookup Table Tests
// ============================================

test('generateLookupTable creates table with all levels', () => {
  const table = levelRequirementCurve.generateLookupTable();

  assert(Array.isArray(table), 'Should return an array');
  assert(table.length === 101, 'Should have 101 entries (0-100)');
});

test('lookup table entries have correct structure', () => {
  const table = levelRequirementCurve.generateLookupTable();
  const entry = table[5];

  assert(entry.level === 5, 'Level should match index');
  assert(typeof entry.totalExpRequired === 'number', 'Should have totalExpRequired');
  assert(typeof entry.expToNextLevel === 'number', 'Should have expToNextLevel');
});

test('getLookupTable caches the table', () => {
  const table1 = levelRequirementCurve.getLookupTable();
  const table2 = levelRequirementCurve.getLookupTable();

  assert(table1 === table2, 'Should return same cached table');
});

test('getLookupTable regenerates when forced', () => {
  const table1 = levelRequirementCurve.getLookupTable();
  const table2 = levelRequirementCurve.getLookupTable(true);

  assert(table1 !== table2, 'Should return new table when forced');
});

test('getFromLookupTable returns correct entry', () => {
  const entry = levelRequirementCurve.getFromLookupTable(10);
  const expected = levelRequirementCurve.getTotalExpForLevel(10);

  assert(entry !== null, 'Should return an entry');
  assert(entry.level === 10, 'Level should be 10');
  assert(entry.totalExpRequired === expected, 'Total exp should match');
});

test('getFromLookupTable returns null for invalid levels', () => {
  assert(levelRequirementCurve.getFromLookupTable(-1) === null, 'Negative level should be null');
  assert(levelRequirementCurve.getFromLookupTable(101) === null, 'Over max should be null');
});

// ============================================
// Curve Analysis Tests
// ============================================

test('getExpRange returns correct range', () => {
  const range = levelRequirementCurve.getExpRange(5, 10);

  assert(Array.isArray(range), 'Should return an array');
  assert(range.length === 6, 'Should have 6 entries (5-10 inclusive)');
  assert(range[0].level === 5, 'First entry should be level 5');
  assert(range[5].level === 10, 'Last entry should be level 10');
});

test('getExpRange includes cumulative from start', () => {
  const range = levelRequirementCurve.getExpRange(5, 10);

  assert(range[0].cumulativeFromStart === 0, 'First entry should have 0 cumulative');
  assert(range[1].cumulativeFromStart > 0, 'Second entry should have positive cumulative');
});

test('getExpBetweenLevels returns correct difference', () => {
  const exp5 = levelRequirementCurve.getTotalExpForLevel(5);
  const exp10 = levelRequirementCurve.getTotalExpForLevel(10);
  const between = levelRequirementCurve.getExpBetweenLevels(5, 10);

  assert(between === exp10 - exp5, 'Should be difference between total exp');
});

test('getExpBetweenLevels returns 0 for same or lower level', () => {
  assert(levelRequirementCurve.getExpBetweenLevels(5, 5) === 0, 'Same level should be 0');
  assert(levelRequirementCurve.getExpBetweenLevels(10, 5) === 0, 'Lower target should be 0');
});

test('estimateLevelGain predicts correctly', () => {
  const currentExp = levelRequirementCurve.getTotalExpForLevel(5);
  const expToGain = levelRequirementCurve.getExpBetweenLevels(5, 8);

  const result = levelRequirementCurve.estimateLevelGain(5, currentExp, expToGain);

  assert(result.currentLevel === 5, 'Current level should be 5');
  assert(result.newLevel === 8, 'New level should be 8');
  assert(result.levelsGained === 3, 'Should gain 3 levels');
  assert(result.willLevelUp === true, 'Should indicate level up');
});

test('estimateLevelGain handles no level up', () => {
  const result = levelRequirementCurve.estimateLevelGain(5, 600, 10);

  assert(result.levelsGained === 0, 'Should gain 0 levels');
  assert(result.willLevelUp === false, 'Should not level up');
});

test('getCurveStatistics returns comprehensive stats', () => {
  const stats = levelRequirementCurve.getCurveStatistics();

  assert(stats.curveName === 'Standard', 'Curve name should be Standard');
  assert(stats.baseExp === 100, 'Base exp should be 100');
  assert(stats.growthFactor === 1.15, 'Growth factor should be 1.15');
  assert(stats.maxLevel === 100, 'Max level should be 100');
  assert(stats.totalExpToMax > 0, 'Total exp to max should be positive');
  assert(Array.isArray(stats.milestones), 'Should have milestones array');
});

// ============================================
// Preset Management Tests
// ============================================

test('getPresets returns all presets', () => {
  const presets = levelRequirementCurve.getPresets();

  assert(presets.standard !== undefined, 'Should have standard preset');
  assert(presets.casual !== undefined, 'Should have casual preset');
  assert(presets.hardcore !== undefined, 'Should have hardcore preset');
  assert(presets.accelerated !== undefined, 'Should have accelerated preset');
});

test('getPreset returns specific preset', () => {
  const standard = levelRequirementCurve.getPreset('standard');
  const casual = levelRequirementCurve.getPreset('casual');

  assert(standard.baseExp === 100, 'Standard base exp should be 100');
  assert(casual.baseExp === 75, 'Casual base exp should be 75');
});

test('getPreset returns null for unknown preset', () => {
  const unknown = levelRequirementCurve.getPreset('nonexistent');
  assert(unknown === null, 'Unknown preset should return null');
});

test('getActiveCurve returns current curve', () => {
  levelRequirementCurve.resetToStandard();
  const curve = levelRequirementCurve.getActiveCurve();

  assert(curve.name === 'Standard', 'Active curve should be Standard');
  assert(curve.baseExp === 100, 'Base exp should be 100');
});

test('setActiveCurve changes curve by preset name', () => {
  levelRequirementCurve.setActiveCurve('casual');
  const curve = levelRequirementCurve.getActiveCurve();

  assert(curve.name === 'Casual', 'Should switch to Casual curve');
  assert(curve.baseExp === 75, 'Base exp should be 75');

  // Reset for other tests
  levelRequirementCurve.resetToStandard();
});

test('setActiveCurve accepts custom curve config', () => {
  levelRequirementCurve.setActiveCurve({
    name: 'Custom',
    baseExp: 200,
    growthFactor: 1.25,
    maxLevel: 50
  });

  const curve = levelRequirementCurve.getActiveCurve();
  assert(curve.name === 'Custom', 'Should be Custom curve');
  assert(curve.baseExp === 200, 'Base exp should be 200');
  assert(curve.maxLevel === 50, 'Max level should be 50');

  // Reset for other tests
  levelRequirementCurve.resetToStandard();
});

test('setActiveCurve throws on invalid config', () => {
  let threw = false;
  try {
    levelRequirementCurve.setActiveCurve({ baseExp: -100 });
  } catch (e) {
    threw = true;
  }
  assert(threw, 'Should throw on invalid baseExp');

  threw = false;
  try {
    levelRequirementCurve.setActiveCurve({ baseExp: 100, growthFactor: 0.5 });
  } catch (e) {
    threw = true;
  }
  assert(threw, 'Should throw on growthFactor < 1');
});

test('resetToStandard restores default curve', () => {
  levelRequirementCurve.setActiveCurve('hardcore');
  levelRequirementCurve.resetToStandard();

  const curve = levelRequirementCurve.getActiveCurve();
  assert(curve.name === 'Standard', 'Should reset to Standard');
});

// ============================================
// Comparison Tests
// ============================================

test('compareCurves returns comparison data', () => {
  const comparison = levelRequirementCurve.compareCurves('standard', 'casual', 10);

  assert(Array.isArray(comparison), 'Should return an array');
  assert(comparison.length === 10, 'Should have 10 entries');
  assert(comparison[0].level === 1, 'First entry should be level 1');
});

test('compareCurves shows different requirements', () => {
  const comparison = levelRequirementCurve.compareCurves('standard', 'hardcore', 10);

  // Hardcore should require more exp at level 10
  const entry = comparison[9]; // Level 10
  assert(entry.Hardcore > entry.Standard, 'Hardcore should require more exp');
  assert(entry.difference > 0, 'Difference should be positive');
});

// ============================================
// Formatting Tests
// ============================================

test('formatExp formats numbers with separators', () => {
  const formatted = levelRequirementCurve.formatExp(1234567);
  assert(formatted.includes('1'), 'Should contain the number');
  assert(formatted.length > 7, 'Should have separators (longer than raw number)');
});

test('formatExp handles Infinity', () => {
  const formatted = levelRequirementCurve.formatExp(Infinity);
  assert(formatted === '∞', 'Should display infinity symbol');
});

test('formatProgressBar creates ASCII bar', () => {
  const progress = { level: 5, percentage: 50, isMaxLevel: false };
  const bar = levelRequirementCurve.formatProgressBar(progress);

  assert(bar.includes('[Lv.5]'), 'Should include level');
  assert(bar.includes('50%'), 'Should include percentage');
  assert(bar.includes('█'), 'Should have filled characters');
  assert(bar.includes('░'), 'Should have empty characters');
});

test('formatProgressBar shows MAX for max level', () => {
  const progress = { level: 100, isMaxLevel: true };
  const bar = levelRequirementCurve.formatProgressBar(progress);

  assert(bar.includes('MAX'), 'Should show MAX');
});

test('formatLevelRequirement creates readable string', () => {
  const req = levelRequirementCurve.formatLevelRequirement(10);

  assert(req.includes('Level 10'), 'Should include level');
  assert(req.includes('total XP'), 'Should mention total XP');
  assert(req.includes('to next'), 'Should mention to next');
});

test('formatCurveTable creates table string', () => {
  const table = levelRequirementCurve.formatCurveTable(1, 5);

  assert(table.includes('Experience Curve'), 'Should have header');
  assert(table.includes('Standard'), 'Should show curve name');
  assert(table.includes('Level'), 'Should have level column');
  assert(table.includes('Total XP'), 'Should have total XP column');
});

// ============================================
// Validation Tests
// ============================================

test('validateLevel accepts valid levels', () => {
  const result = levelRequirementCurve.validateLevel(50);

  assert(result.valid === true, 'Level 50 should be valid');
  assert(result.error === null, 'Should have no error');
});

test('validateLevel rejects invalid levels', () => {
  let result = levelRequirementCurve.validateLevel(-1);
  assert(result.valid === false, 'Negative level should be invalid');

  result = levelRequirementCurve.validateLevel(101);
  assert(result.valid === false, 'Over max level should be invalid');

  result = levelRequirementCurve.validateLevel(5.5);
  assert(result.valid === false, 'Non-integer should be invalid');
});

test('validateExp accepts valid experience', () => {
  const result = levelRequirementCurve.validateExp(1000);

  assert(result.valid === true, '1000 exp should be valid');
  assert(result.error === null, 'Should have no error');
});

test('validateExp rejects invalid experience', () => {
  let result = levelRequirementCurve.validateExp(-100);
  assert(result.valid === false, 'Negative exp should be invalid');

  result = levelRequirementCurve.validateExp(Infinity);
  assert(result.valid === false, 'Infinity should be invalid');

  result = levelRequirementCurve.validateExp(NaN);
  assert(result.valid === false, 'NaN should be invalid');
});

// ============================================
// Curve Preset Behavior Tests
// ============================================

test('casual curve requires less exp than standard', () => {
  const standardExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('standard'));
  const casualExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('casual'));

  assert(casualExp < standardExp, 'Casual should require less exp');
});

test('hardcore curve requires more exp than standard', () => {
  const standardExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('standard'));
  const hardcoreExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('hardcore'));

  assert(hardcoreExp > standardExp, 'Hardcore should require more exp');
});

test('accelerated curve is fastest', () => {
  const standardExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('standard'));
  const acceleratedExp = levelRequirementCurve.getTotalExpForLevel(50,
    levelRequirementCurve.getPreset('accelerated'));

  assert(acceleratedExp < standardExp, 'Accelerated should require less than standard');
});

// ============================================
// Edge Cases Tests
// ============================================

test('curve handles level 1 to 100 consistently', () => {
  let previousExp = 0;

  for (let level = 1; level <= 100; level++) {
    const exp = levelRequirementCurve.getTotalExpForLevel(level);
    assert(exp >= previousExp, `Level ${level} should require >= level ${level - 1}`);
    previousExp = exp;
  }
});

test('lookup table matches direct calculations', () => {
  const table = levelRequirementCurve.getLookupTable(true);

  for (let level = 1; level <= 50; level++) {
    const tableEntry = table[level];
    const calculated = levelRequirementCurve.getTotalExpForLevel(level);

    assert(tableEntry.totalExpRequired === calculated,
      `Table and calculation should match at level ${level}`);
  }
});

test('level from exp never exceeds max level', () => {
  const hugeExp = 999999999999;
  const level = levelRequirementCurve.getLevelFromExp(hugeExp);

  assert(level <= 100, 'Level should not exceed max');
});

test('custom curve with growthFactor=1 is linear', () => {
  levelRequirementCurve.setActiveCurve({
    name: 'Linear',
    baseExp: 100,
    growthFactor: 1,
    maxLevel: 100
  });

  const exp5 = levelRequirementCurve.getTotalExpForLevel(5);
  const exp10 = levelRequirementCurve.getTotalExpForLevel(10);

  // Linear: each level requires same exp
  // Level 5: 4 transitions * 100 = 400
  // Level 10: 9 transitions * 100 = 900
  assert(exp5 === 400, 'Linear level 5 should be 400');
  assert(exp10 === 900, 'Linear level 10 should be 900');

  levelRequirementCurve.resetToStandard();
});

// ============================================
// Run Tests
// ============================================

runTests();
