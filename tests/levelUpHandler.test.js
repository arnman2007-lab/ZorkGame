/**
 * Level-Up Handler Tests
 * Tests for character level-up mechanics and stat point distribution
 */

// Test counters
let passed = 0;
let failed = 0;

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Assertion helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// ============================================
// Import module
// ============================================

const levelUpHandler = require('../server/services/levelUpHandler');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Level-Up Handler Tests ===\n');

// ============================================
// Module Exports Tests
// ============================================

console.log('Module Exports:');

test('exports LEVEL_CONFIG constant', () => {
  assert(levelUpHandler.LEVEL_CONFIG, 'LEVEL_CONFIG should be exported');
  assert(levelUpHandler.LEVEL_CONFIG.maxLevel === 100, 'maxLevel should be 100');
  assert(levelUpHandler.LEVEL_CONFIG.statPointsPerLevel === 5, 'statPointsPerLevel should be 5');
  assert(levelUpHandler.LEVEL_CONFIG.baseExpRequired === 100, 'baseExpRequired should be 100');
});

test('exports experience curve functions', () => {
  assert(typeof levelUpHandler.getExpRequiredForLevel === 'function',
    'getExpRequiredForLevel should be a function');
  assert(typeof levelUpHandler.getExpForNextLevel === 'function',
    'getExpForNextLevel should be a function');
  assert(typeof levelUpHandler.getLevelForExp === 'function',
    'getLevelForExp should be a function');
  assert(typeof levelUpHandler.getExpProgress === 'function',
    'getExpProgress should be a function');
});

test('exports stat point functions', () => {
  assert(typeof levelUpHandler.getStatPointsForLevel === 'function',
    'getStatPointsForLevel should be a function');
  assert(typeof levelUpHandler.getTotalStatPointsForLevel === 'function',
    'getTotalStatPointsForLevel should be a function');
  assert(typeof levelUpHandler.isValidStat === 'function',
    'isValidStat should be a function');
  assert(typeof levelUpHandler.parseAllocatedStats === 'function',
    'parseAllocatedStats should be a function');
});

test('exports level-up functions', () => {
  assert(typeof levelUpHandler.checkLevelUp === 'function',
    'checkLevelUp should be a function');
  assert(typeof levelUpHandler.processLevelUp === 'function',
    'processLevelUp should be a function');
  assert(typeof levelUpHandler.processLevelUpWithNotifications === 'function',
    'processLevelUpWithNotifications should be a function');
});

test('exports stat allocation functions', () => {
  assert(typeof levelUpHandler.allocateStatPoints === 'function',
    'allocateStatPoints should be a function');
  assert(typeof levelUpHandler.allocateMultipleStats === 'function',
    'allocateMultipleStats should be a function');
});

test('exports query functions', () => {
  assert(typeof levelUpHandler.getStatAllocationStatus === 'function',
    'getStatAllocationStatus should be a function');
  assert(typeof levelUpHandler.getEffectiveStats === 'function',
    'getEffectiveStats should be a function');
});

test('exports formatting functions', () => {
  assert(typeof levelUpHandler.formatLevelUp === 'function',
    'formatLevelUp should be a function');
  assert(typeof levelUpHandler.formatStatAllocation === 'function',
    'formatStatAllocation should be a function');
  assert(typeof levelUpHandler.formatExpProgress === 'function',
    'formatExpProgress should be a function');
});

test('exports configuration functions', () => {
  assert(typeof levelUpHandler.getConfig === 'function',
    'getConfig should be a function');
  assert(typeof levelUpHandler.setConfig === 'function',
    'setConfig should be a function');
  assert(typeof levelUpHandler.resetConfig === 'function',
    'resetConfig should be a function');
});

// ============================================
// Experience Curve Tests
// ============================================

console.log('\nExperience Curve:');

test('getExpRequiredForLevel returns 0 for level 1', () => {
  const exp = levelUpHandler.getExpRequiredForLevel(1);
  assert(exp === 0, `Level 1 should require 0 exp, got ${exp}`);
});

test('getExpRequiredForLevel returns 0 for level 0', () => {
  const exp = levelUpHandler.getExpRequiredForLevel(0);
  assert(exp === 0, `Level 0 should require 0 exp, got ${exp}`);
});

test('getExpRequiredForLevel returns positive value for level 2', () => {
  const exp = levelUpHandler.getExpRequiredForLevel(2);
  assert(exp > 0, `Level 2 should require positive exp, got ${exp}`);
  assert(exp === 100, `Level 2 should require 100 exp (base), got ${exp}`);
});

test('getExpRequiredForLevel increases exponentially', () => {
  const exp2 = levelUpHandler.getExpRequiredForLevel(2);
  const exp3 = levelUpHandler.getExpRequiredForLevel(3);
  const exp5 = levelUpHandler.getExpRequiredForLevel(5);
  const exp10 = levelUpHandler.getExpRequiredForLevel(10);

  assert(exp3 > exp2, 'Level 3 should require more than level 2');
  assert(exp5 > exp3, 'Level 5 should require more than level 3');
  assert(exp10 > exp5, 'Level 10 should require more than level 5');
});

test('getExpForNextLevel returns correct base exp at level 1', () => {
  const exp = levelUpHandler.getExpForNextLevel(1);
  assert(exp === 100, `Level 1->2 should require 100 exp, got ${exp}`);
});

test('getExpForNextLevel returns Infinity at max level', () => {
  const exp = levelUpHandler.getExpForNextLevel(100);
  assert(exp === Infinity, 'Max level should return Infinity');
});

test('getExpForNextLevel grows with level', () => {
  const exp1to2 = levelUpHandler.getExpForNextLevel(1);
  const exp5to6 = levelUpHandler.getExpForNextLevel(5);
  const exp10to11 = levelUpHandler.getExpForNextLevel(10);

  assert(exp5to6 > exp1to2, 'Higher levels should require more exp');
  assert(exp10to11 > exp5to6, 'Higher levels should require more exp');
});

test('getLevelForExp returns 1 for 0 exp', () => {
  const level = levelUpHandler.getLevelForExp(0);
  assert(level === 1, `0 exp should be level 1, got ${level}`);
});

test('getLevelForExp returns 1 for exp below first threshold', () => {
  const level = levelUpHandler.getLevelForExp(50);
  assert(level === 1, `50 exp should be level 1, got ${level}`);
});

test('getLevelForExp returns 2 at exactly 100 exp', () => {
  const level = levelUpHandler.getLevelForExp(100);
  assert(level === 2, `100 exp should be level 2, got ${level}`);
});

test('getLevelForExp handles large exp values', () => {
  const level = levelUpHandler.getLevelForExp(1000000);
  assert(level > 1, 'Large exp should result in high level');
  assert(level <= 100, 'Level should not exceed max level');
});

test('getExpProgress returns correct structure', () => {
  const progress = levelUpHandler.getExpProgress(5, 500);

  assert(progress.currentLevel === 5, 'currentLevel should be 5');
  assert(progress.currentExp === 500, 'currentExp should be 500');
  assert(typeof progress.expIntoLevel === 'number', 'expIntoLevel should be a number');
  assert(typeof progress.expNeededForNext === 'number', 'expNeededForNext should be a number');
  assert(typeof progress.percentage === 'number', 'percentage should be a number');
  assert(progress.percentage >= 0 && progress.percentage <= 100, 'percentage should be 0-100');
});

test('getExpProgress shows max level correctly', () => {
  const progress = levelUpHandler.getExpProgress(100, 9999999);
  assert(progress.isMaxLevel === true, 'Should indicate max level');
});

// ============================================
// Stat Point Calculation Tests
// ============================================

console.log('\nStat Point Calculations:');

test('getStatPointsForLevel returns 0 for level 1', () => {
  const points = levelUpHandler.getStatPointsForLevel(1);
  assert(points === 0, `Level 1 should give 0 points, got ${points}`);
});

test('getStatPointsForLevel returns base points for level 2', () => {
  const config = levelUpHandler.getConfig();
  const points = levelUpHandler.getStatPointsForLevel(2);
  assert(points === config.statPointsPerLevel, `Level 2 should give ${config.statPointsPerLevel} points, got ${points}`);
});

test('getStatPointsForLevel includes milestone bonus at level 10', () => {
  const config = levelUpHandler.getConfig();
  const points = levelUpHandler.getStatPointsForLevel(10);
  const expected = config.statPointsPerLevel + config.milestoneBonus[10];
  assert(points === expected, `Level 10 should give ${expected} points (base + milestone), got ${points}`);
});

test('getStatPointsForLevel includes milestone bonus at level 25', () => {
  const config = levelUpHandler.getConfig();
  const points = levelUpHandler.getStatPointsForLevel(25);
  const expected = config.statPointsPerLevel + config.milestoneBonus[25];
  assert(points === expected, `Level 25 should give ${expected} points, got ${points}`);
});

test('getStatPointsForLevel includes milestone bonus at level 50', () => {
  const config = levelUpHandler.getConfig();
  const points = levelUpHandler.getStatPointsForLevel(50);
  const expected = config.statPointsPerLevel + config.milestoneBonus[50];
  assert(points === expected, `Level 50 should give ${expected} points, got ${points}`);
});

test('getStatPointsForLevel includes milestone bonus at level 100', () => {
  const config = levelUpHandler.getConfig();
  const points = levelUpHandler.getStatPointsForLevel(100);
  const expected = config.statPointsPerLevel + config.milestoneBonus[100];
  assert(points === expected, `Level 100 should give ${expected} points, got ${points}`);
});

test('getTotalStatPointsForLevel returns 0 for level 1', () => {
  const total = levelUpHandler.getTotalStatPointsForLevel(1);
  assert(total === 0, `Level 1 should have 0 total points, got ${total}`);
});

test('getTotalStatPointsForLevel accumulates correctly', () => {
  const config = levelUpHandler.getConfig();
  const total5 = levelUpHandler.getTotalStatPointsForLevel(5);
  // Levels 2,3,4,5 = 4 levels * 5 points = 20
  const expected = 4 * config.statPointsPerLevel;
  assert(total5 === expected, `Level 5 should have ${expected} total points, got ${total5}`);
});

test('getTotalStatPointsForLevel includes milestone bonuses', () => {
  const config = levelUpHandler.getConfig();
  const total10 = levelUpHandler.getTotalStatPointsForLevel(10);
  // Levels 2-10 = 9 levels * 5 points = 45, plus level 10 milestone bonus of 2 = 47
  const expected = (9 * config.statPointsPerLevel) + config.milestoneBonus[10];
  assert(total10 === expected, `Level 10 should have ${expected} total points, got ${total10}`);
});

// ============================================
// Stat Validation Tests
// ============================================

console.log('\nStat Validation:');

test('isValidStat returns true for strength', () => {
  assert(levelUpHandler.isValidStat('strength') === true, 'strength should be valid');
});

test('isValidStat returns true for agility', () => {
  assert(levelUpHandler.isValidStat('agility') === true, 'agility should be valid');
});

test('isValidStat returns true for intelligence', () => {
  assert(levelUpHandler.isValidStat('intelligence') === true, 'intelligence should be valid');
});

test('isValidStat returns true for wisdom', () => {
  assert(levelUpHandler.isValidStat('wisdom') === true, 'wisdom should be valid');
});

test('isValidStat returns true for constitution', () => {
  assert(levelUpHandler.isValidStat('constitution') === true, 'constitution should be valid');
});

test('isValidStat returns true for charisma', () => {
  assert(levelUpHandler.isValidStat('charisma') === true, 'charisma should be valid');
});

test('isValidStat returns false for invalid stat', () => {
  assert(levelUpHandler.isValidStat('luck') === false, 'luck should not be valid');
  assert(levelUpHandler.isValidStat('speed') === false, 'speed should not be valid');
  assert(levelUpHandler.isValidStat('health') === false, 'health should not be valid');
});

test('isValidStat is case insensitive', () => {
  assert(levelUpHandler.isValidStat('STRENGTH') === true, 'STRENGTH should be valid');
  assert(levelUpHandler.isValidStat('Agility') === true, 'Agility should be valid');
});

// ============================================
// Allocated Stats Parsing Tests
// ============================================

console.log('\nAllocated Stats Parsing:');

test('parseAllocatedStats returns empty object for null', () => {
  const result = levelUpHandler.parseAllocatedStats(null);
  assert(Object.keys(result).length === 0, 'Should return empty object for null');
});

test('parseAllocatedStats returns empty object for undefined', () => {
  const result = levelUpHandler.parseAllocatedStats(undefined);
  assert(Object.keys(result).length === 0, 'Should return empty object for undefined');
});

test('parseAllocatedStats parses JSON string', () => {
  const json = '{"strength": 5, "agility": 3}';
  const result = levelUpHandler.parseAllocatedStats(json);
  assert(result.strength === 5, 'strength should be 5');
  assert(result.agility === 3, 'agility should be 3');
});

test('parseAllocatedStats returns object as-is', () => {
  const obj = { strength: 5, agility: 3 };
  const result = levelUpHandler.parseAllocatedStats(obj);
  assert(result.strength === 5, 'strength should be 5');
  assert(result.agility === 3, 'agility should be 3');
});

test('parseAllocatedStats handles invalid JSON', () => {
  const result = levelUpHandler.parseAllocatedStats('not valid json');
  assert(Object.keys(result).length === 0, 'Should return empty object for invalid JSON');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\nFormatting Functions:');

test('formatLevelUp returns empty string for null', () => {
  const result = levelUpHandler.formatLevelUp(null);
  assert(result === '', 'Should return empty string for null');
});

test('formatLevelUp returns empty string for failed result', () => {
  const result = levelUpHandler.formatLevelUp({ success: false });
  assert(result === '', 'Should return empty string for failed result');
});

test('formatLevelUp formats successful level up', () => {
  const result = levelUpHandler.formatLevelUp({
    success: true,
    leveledUp: true,
    oldLevel: 1,
    newLevel: 2,
    levelsGained: 1,
    statPointsEarned: 5,
    totalStatPoints: 5,
    milestonesReached: []
  });

  assert(result.includes('LEVEL UP'), 'Should include LEVEL UP');
  assert(result.includes('level 2'), 'Should include new level');
  assert(result.includes('5 stat points'), 'Should include stat points');
});

test('formatLevelUp shows multiple levels gained', () => {
  const result = levelUpHandler.formatLevelUp({
    success: true,
    leveledUp: true,
    oldLevel: 1,
    newLevel: 5,
    levelsGained: 4,
    statPointsEarned: 20,
    totalStatPoints: 20,
    milestonesReached: []
  });

  assert(result.includes('4 levels'), 'Should mention multiple levels');
  assert(result.includes('1 → 5'), 'Should show level range');
});

test('formatLevelUp includes milestones', () => {
  const result = levelUpHandler.formatLevelUp({
    success: true,
    leveledUp: true,
    oldLevel: 9,
    newLevel: 10,
    levelsGained: 1,
    statPointsEarned: 7,
    totalStatPoints: 47,
    milestonesReached: [{ level: 10, bonusPoints: 2 }]
  });

  assert(result.includes('MILESTONE'), 'Should include milestone header');
  assert(result.includes('Level 10'), 'Should include milestone level');
});

test('formatStatAllocation formats single allocation', () => {
  const result = levelUpHandler.formatStatAllocation({
    success: true,
    stat: 'strength',
    previousValue: 0,
    newValue: 3,
    pointsAllocated: 3,
    remainingPoints: 2,
    derivedStatChanges: { maxHealth: null, maxMana: null }
  });

  assert(result.includes('Strength'), 'Should include stat name');
  assert(result.includes('0 → 3'), 'Should show value change');
  assert(result.includes('Remaining points: 2'), 'Should show remaining');
});

test('formatStatAllocation shows derived stat changes', () => {
  const result = levelUpHandler.formatStatAllocation({
    success: true,
    stat: 'constitution',
    previousValue: 0,
    newValue: 2,
    pointsAllocated: 2,
    remainingPoints: 3,
    derivedStatChanges: {
      maxHealth: { change: 10, newValue: 110 },
      maxMana: null
    }
  });

  assert(result.includes('Max Health'), 'Should show max health change');
  assert(result.includes('+10'), 'Should show health bonus');
});

test('formatExpProgress formats correctly', () => {
  const progress = {
    currentLevel: 5,
    currentExp: 500,
    expIntoLevel: 100,
    expNeededForNext: 200,
    expRemainingForNext: 100,
    percentage: 50,
    isMaxLevel: false
  };

  const result = levelUpHandler.formatExpProgress(progress);

  assert(result.includes('Level 5'), 'Should include level');
  assert(result.includes('50%'), 'Should include percentage');
  assert(result.includes('100 XP'), 'Should include XP remaining');
});

test('formatExpProgress shows max level', () => {
  const progress = {
    currentLevel: 100,
    currentExp: 9999999,
    isMaxLevel: true
  };

  const result = levelUpHandler.formatExpProgress(progress);
  assert(result.includes('MAX'), 'Should indicate max level');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\nConfiguration:');

test('getConfig returns a copy of configuration', () => {
  const config1 = levelUpHandler.getConfig();
  const config2 = levelUpHandler.getConfig();

  assert(config1 !== config2, 'Should return different object instances');
  assert(config1.maxLevel === config2.maxLevel, 'Values should be equal');
});

test('setConfig updates configuration', () => {
  const originalMax = levelUpHandler.getConfig().maxLevel;

  levelUpHandler.setConfig({ maxLevel: 50 });
  const newConfig = levelUpHandler.getConfig();

  assert(newConfig.maxLevel === 50, 'maxLevel should be updated to 50');

  // Reset
  levelUpHandler.setConfig({ maxLevel: originalMax });
});

test('resetConfig restores defaults', () => {
  levelUpHandler.setConfig({ maxLevel: 50, statPointsPerLevel: 10 });
  levelUpHandler.resetConfig();

  const config = levelUpHandler.getConfig();
  assert(config.maxLevel === 100, 'maxLevel should be reset to 100');
  assert(config.statPointsPerLevel === 5, 'statPointsPerLevel should be reset to 5');
});

// ============================================
// Derived Stat Bonus Tests
// ============================================

console.log('\nDerived Stat Bonuses:');

test('constitution provides max health bonus', () => {
  const config = levelUpHandler.getConfig();
  assert(config.derivedStatBonuses.constitution, 'constitution should have bonuses');
  assert(config.derivedStatBonuses.constitution.maxHealth === 5,
    'constitution should give +5 max health');
});

test('wisdom provides max mana bonus', () => {
  const config = levelUpHandler.getConfig();
  assert(config.derivedStatBonuses.wisdom, 'wisdom should have bonuses');
  assert(config.derivedStatBonuses.wisdom.maxMana === 3,
    'wisdom should give +3 max mana');
});

test('intelligence provides max mana bonus', () => {
  const config = levelUpHandler.getConfig();
  assert(config.derivedStatBonuses.intelligence, 'intelligence should have bonuses');
  assert(config.derivedStatBonuses.intelligence.maxMana === 2,
    'intelligence should give +2 max mana');
});

// ============================================
// Edge Cases Tests
// ============================================

console.log('\nEdge Cases:');

test('getExpRequiredForLevel handles negative level', () => {
  const exp = levelUpHandler.getExpRequiredForLevel(-5);
  assert(exp === 0, 'Negative level should return 0');
});

test('getExpRequiredForLevel caps at max level', () => {
  const exp100 = levelUpHandler.getExpRequiredForLevel(100);
  const exp150 = levelUpHandler.getExpRequiredForLevel(150);
  assert(exp100 === exp150, 'Exp beyond max level should be capped');
});

test('getLevelForExp handles negative exp', () => {
  const level = levelUpHandler.getLevelForExp(-100);
  assert(level === 1, 'Negative exp should return level 1');
});

test('getStatPointsForLevel handles negative level', () => {
  const points = levelUpHandler.getStatPointsForLevel(-5);
  assert(points === 0, 'Negative level should return 0 points');
});

test('getTotalStatPointsForLevel handles level 0', () => {
  const total = levelUpHandler.getTotalStatPointsForLevel(0);
  assert(total === 0, 'Level 0 should have 0 total points');
});

test('parseAllocatedStats handles empty string', () => {
  const result = levelUpHandler.parseAllocatedStats('');
  assert(Object.keys(result).length === 0, 'Empty string should return empty object');
});

test('parseAllocatedStats handles empty object JSON', () => {
  const result = levelUpHandler.parseAllocatedStats('{}');
  assert(Object.keys(result).length === 0, 'Empty JSON object should return empty object');
});

// ============================================
// Experience Curve Consistency Tests
// ============================================

console.log('\nExperience Curve Consistency:');

test('getLevelForExp and getExpRequiredForLevel are consistent', () => {
  // For each level, the exp required should map back to that level
  for (let level = 1; level <= 20; level++) {
    const expReq = levelUpHandler.getExpRequiredForLevel(level);
    const computedLevel = levelUpHandler.getLevelForExp(expReq);
    assert(computedLevel === level,
      `Level ${level} requires ${expReq} exp, but getLevelForExp returned ${computedLevel}`);
  }
});

test('experience curve is strictly increasing', () => {
  let previousExp = 0;
  for (let level = 2; level <= 50; level++) {
    const expRequired = levelUpHandler.getExpRequiredForLevel(level);
    assert(expRequired > previousExp,
      `Level ${level} should require more exp than level ${level - 1}`);
    previousExp = expRequired;
  }
});

test('getExpForNextLevel matches exp curve differences', () => {
  for (let level = 1; level <= 20; level++) {
    const expToNext = levelUpHandler.getExpForNextLevel(level);
    const expAtLevel = levelUpHandler.getExpRequiredForLevel(level);
    const expAtNextLevel = levelUpHandler.getExpRequiredForLevel(level + 1);

    if (level < 100) {
      assert(expToNext === expAtNextLevel - expAtLevel,
        `getExpForNextLevel(${level}) should equal exp difference`);
    }
  }
});

// ============================================
// Milestone Tests
// ============================================

console.log('\nMilestone Levels:');

test('all milestone levels have bonuses', () => {
  const config = levelUpHandler.getConfig();
  const milestones = [10, 25, 50, 75, 100];

  for (const level of milestones) {
    assert(config.milestoneBonus[level] > 0,
      `Level ${level} should have a milestone bonus`);
  }
});

test('non-milestone levels have no bonus', () => {
  const config = levelUpHandler.getConfig();
  const nonMilestones = [5, 15, 30, 45, 60];

  for (const level of nonMilestones) {
    assert(!config.milestoneBonus[level],
      `Level ${level} should not have a milestone bonus`);
  }
});

test('milestone bonuses are included in stat point totals', () => {
  const config = levelUpHandler.getConfig();

  // Calculate expected total at level 10
  const basePoints = 9 * config.statPointsPerLevel; // Levels 2-10
  const milestoneBonus = config.milestoneBonus[10];
  const expected = basePoints + milestoneBonus;

  const actual = levelUpHandler.getTotalStatPointsForLevel(10);
  assert(actual === expected,
    `Level 10 total should be ${expected}, got ${actual}`);
});

// ============================================
// Allocatable Stats Tests
// ============================================

console.log('\nAllocatable Stats:');

test('all six primary stats are allocatable', () => {
  const stats = ['strength', 'agility', 'intelligence', 'wisdom', 'constitution', 'charisma'];

  for (const stat of stats) {
    assert(levelUpHandler.isValidStat(stat),
      `${stat} should be allocatable`);
  }
});

test('derived stats are not allocatable', () => {
  const derivedStats = ['health', 'mana', 'stamina', 'maxHealth', 'maxMana'];

  for (const stat of derivedStats) {
    assert(!levelUpHandler.isValidStat(stat),
      `${stat} should not be allocatable`);
  }
});

// ============================================
// Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  console.log('\nSome tests failed!');
  process.exit(1);
} else {
  console.log('\nAll tests passed!');
  process.exit(0);
}
