/**
 * Skill Experience Service Tests
 * Tests experience gain calculation for all skill types
 */

// Simple test runner
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    testsPassed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    testsPassed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    testsFailed++;
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

function assertClose(actual, expected, tolerance = 0.01, message) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(message || `Expected ${expected} ± ${tolerance}, got ${actual}`);
  }
}

// Import the service
const skillExperienceService = require('../server/services/skillExperienceService');

// ============================================
// Constants Tests
// ============================================

console.log('\n=== Constants Tests ===');

test('SKILL_CATEGORIES should have all category types', () => {
  const categories = skillExperienceService.SKILL_CATEGORIES;
  assert(categories.COMBAT === 'combat', 'Should have COMBAT');
  assert(categories.CRAFTING === 'crafting', 'Should have CRAFTING');
  assert(categories.GATHERING === 'gathering', 'Should have GATHERING');
  assert(categories.MAGIC === 'magic', 'Should have MAGIC');
  assert(categories.UTILITY === 'utility', 'Should have UTILITY');
});

test('SKILL_TYPES should have combat skills', () => {
  const types = skillExperienceService.SKILL_TYPES;
  assert(types.swords !== undefined, 'Should have swords');
  assert(types.bows !== undefined, 'Should have bows');
  assert(types.unarmed_combat !== undefined, 'Should have unarmed_combat');
  assert(types.defense !== undefined, 'Should have defense');
});

test('SKILL_TYPES should have crafting skills', () => {
  const types = skillExperienceService.SKILL_TYPES;
  assert(types.blacksmithing !== undefined, 'Should have blacksmithing');
  assert(types.alchemy !== undefined, 'Should have alchemy');
  assert(types.cooking !== undefined, 'Should have cooking');
});

test('SKILL_TYPES should have gathering skills', () => {
  const types = skillExperienceService.SKILL_TYPES;
  assert(types.mining !== undefined, 'Should have mining');
  assert(types.herbalism !== undefined, 'Should have herbalism');
  assert(types.fishing !== undefined, 'Should have fishing');
});

test('SKILL_TYPES should have magic skills', () => {
  const types = skillExperienceService.SKILL_TYPES;
  assert(types.fire_magic !== undefined, 'Should have fire_magic');
  assert(types.healing_magic !== undefined, 'Should have healing_magic');
});

test('SKILL_TYPES should have utility skills', () => {
  const types = skillExperienceService.SKILL_TYPES;
  assert(types.lockpicking !== undefined, 'Should have lockpicking');
  assert(types.stealth !== undefined, 'Should have stealth');
});

test('EXP_CURVE should have valid configuration', () => {
  const curve = skillExperienceService.EXP_CURVE;
  assert(curve.baseExp > 0, 'baseExp should be positive');
  assert(curve.multiplier > 1, 'multiplier should be > 1');
  assert(curve.maxLevel > 0, 'maxLevel should be positive');
});

test('ACTIVITY_EXP should have combat activities', () => {
  const exp = skillExperienceService.ACTIVITY_EXP;
  assert(exp.combat_hit > 0, 'combat_hit should be positive');
  assert(exp.combat_critical > 0, 'combat_critical should be positive');
  assert(exp.combat_kill > 0, 'combat_kill should be positive');
});

test('ACTIVITY_EXP should have crafting activities', () => {
  const exp = skillExperienceService.ACTIVITY_EXP;
  assert(exp.craft_success > 0, 'craft_success should be positive');
  assert(exp.craft_failure >= 0, 'craft_failure should be non-negative');
});

test('ACTIVITY_EXP should have gathering activities', () => {
  const exp = skillExperienceService.ACTIVITY_EXP;
  assert(exp.gather_basic > 0, 'gather_basic should be positive');
  assert(exp.gather_rare > exp.gather_basic, 'gather_rare should be > gather_basic');
});

test('DIFFICULTY_MODIFIERS should scale properly', () => {
  const mods = skillExperienceService.DIFFICULTY_MODIFIERS;
  assert(mods.trivial < mods.easy, 'trivial < easy');
  assert(mods.easy < mods.normal, 'easy < normal');
  assert(mods.normal < mods.challenging, 'normal < challenging');
  assert(mods.challenging < mods.hard, 'challenging < hard');
  assert(mods.hard < mods.extreme, 'hard < extreme');
});

// ============================================
// Experience Curve Tests
// ============================================

console.log('\n=== Experience Curve Tests ===');

test('getExpForLevel should return 0 for level 1', () => {
  const exp = skillExperienceService.getExpForLevel(1);
  assertEqual(exp, 0, 'Level 1 should require 0 exp');
});

test('getExpForLevel should return base exp for level 2', () => {
  const exp = skillExperienceService.getExpForLevel(2);
  assertEqual(exp, skillExperienceService.EXP_CURVE.baseExp, 'Level 2 should require base exp');
});

test('getExpForLevel should increase with level', () => {
  const exp3 = skillExperienceService.getExpForLevel(3);
  const exp4 = skillExperienceService.getExpForLevel(4);
  const exp5 = skillExperienceService.getExpForLevel(5);
  assert(exp4 > exp3, 'Level 4 should require more than level 3');
  assert(exp5 > exp4, 'Level 5 should require more than level 4');
});

test('getExpForLevel should return Infinity for levels above max', () => {
  const exp = skillExperienceService.getExpForLevel(1000);
  assertEqual(exp, Infinity, 'Above max level should require Infinity');
});

test('getTotalExpForLevel should be cumulative', () => {
  const total3 = skillExperienceService.getTotalExpForLevel(3);
  const exp2 = skillExperienceService.getExpForLevel(2);
  const exp3 = skillExperienceService.getExpForLevel(3);
  assertEqual(total3, exp2 + exp3, 'Total should be sum of individual levels');
});

test('getTotalExpForLevel should return 0 for level 1', () => {
  const total = skillExperienceService.getTotalExpForLevel(1);
  assertEqual(total, 0, 'Level 1 total should be 0');
});

test('getLevelFromExp should return 1 for 0 exp', () => {
  const level = skillExperienceService.getLevelFromExp(0);
  assertEqual(level, 1, 'Should be level 1 with 0 exp');
});

test('getLevelFromExp should return 1 for negative exp', () => {
  const level = skillExperienceService.getLevelFromExp(-100);
  assertEqual(level, 1, 'Should be level 1 with negative exp');
});

test('getLevelFromExp should return 2 with enough exp', () => {
  const expNeeded = skillExperienceService.getExpForLevel(2);
  const level = skillExperienceService.getLevelFromExp(expNeeded);
  assertEqual(level, 2, 'Should be level 2 with enough exp');
});

test('getLevelFromExp should work for high levels', () => {
  const totalFor10 = skillExperienceService.getTotalExpForLevel(10);
  const level = skillExperienceService.getLevelFromExp(totalFor10);
  assertEqual(level, 10, 'Should calculate level 10 correctly');
});

test('getLevelFromExp and getTotalExpForLevel should be inverse', () => {
  for (let targetLevel = 1; targetLevel <= 20; targetLevel++) {
    const totalExp = skillExperienceService.getTotalExpForLevel(targetLevel);
    const calculatedLevel = skillExperienceService.getLevelFromExp(totalExp);
    assertEqual(calculatedLevel, targetLevel, `Level ${targetLevel} should be calculated correctly`);
  }
});

test('getExpProgress should return correct structure', () => {
  const progress = skillExperienceService.getExpProgress(150);
  assert(progress.currentLevel !== undefined, 'Should have currentLevel');
  assert(progress.expInLevel !== undefined, 'Should have expInLevel');
  assert(progress.expNeeded !== undefined, 'Should have expNeeded');
  assert(progress.expToNextLevel !== undefined, 'Should have expToNextLevel');
  assert(progress.progressPercent !== undefined, 'Should have progressPercent');
  assert(progress.isMaxLevel !== undefined, 'Should have isMaxLevel');
});

test('getExpProgress should calculate progress correctly', () => {
  const baseExp = skillExperienceService.EXP_CURVE.baseExp;
  const progress = skillExperienceService.getExpProgress(baseExp);
  assertEqual(progress.currentLevel, 2, 'Should be level 2');
  assertEqual(progress.expInLevel, 0, 'Should have 0 exp in level');
});

test('getExpProgress should show 50% at half exp', () => {
  const baseExp = skillExperienceService.EXP_CURVE.baseExp;
  const expFor3 = skillExperienceService.getExpForLevel(3);
  const midPoint = baseExp + Math.floor(expFor3 / 2);
  const progress = skillExperienceService.getExpProgress(midPoint);
  assertEqual(progress.currentLevel, 2, 'Should still be level 2');
  assert(progress.progressPercent >= 48 && progress.progressPercent <= 52, 'Should be around 50%');
});

// ============================================
// Rank Tests
// ============================================

console.log('\n=== Rank Tests ===');

test('getRankFromLevel should return NOVICE for level 1', () => {
  const rank = skillExperienceService.getRankFromLevel(1);
  assertEqual(rank, 'NOVICE', 'Level 1 should be NOVICE');
});

test('getRankFromLevel should return APPRENTICE for level 10', () => {
  const rank = skillExperienceService.getRankFromLevel(10);
  assertEqual(rank, 'APPRENTICE', 'Level 10 should be APPRENTICE');
});

test('getRankFromLevel should return JOURNEYMAN for level 25', () => {
  const rank = skillExperienceService.getRankFromLevel(25);
  assertEqual(rank, 'JOURNEYMAN', 'Level 25 should be JOURNEYMAN');
});

test('getRankFromLevel should return EXPERT for level 50', () => {
  const rank = skillExperienceService.getRankFromLevel(50);
  assertEqual(rank, 'EXPERT', 'Level 50 should be EXPERT');
});

test('getRankFromLevel should return MASTER for level 75', () => {
  const rank = skillExperienceService.getRankFromLevel(75);
  assertEqual(rank, 'MASTER', 'Level 75 should be MASTER');
});

test('getRankFromLevel should return GRANDMASTER for level 100', () => {
  const rank = skillExperienceService.getRankFromLevel(100);
  assertEqual(rank, 'GRANDMASTER', 'Level 100 should be GRANDMASTER');
});

test('getRankDisplayName should return formatted names', () => {
  assertEqual(skillExperienceService.getRankDisplayName('NOVICE'), 'Novice', 'Should format NOVICE');
  assertEqual(skillExperienceService.getRankDisplayName('GRANDMASTER'), 'Grandmaster', 'Should format GRANDMASTER');
});

// ============================================
// Experience Gain Calculator Tests
// ============================================

console.log('\n=== Experience Gain Calculator Tests ===');

test('calculateExpGain should return error for unknown activity', () => {
  const result = skillExperienceService.calculateExpGain({
    activityType: 'unknown_activity'
  });
  assertEqual(result.success, false, 'Should fail for unknown activity');
  assertEqual(result.expGained, 0, 'Should gain 0 exp');
});

test('calculateExpGain should return base exp for normal difficulty', () => {
  const result = skillExperienceService.calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 10
  });
  assertEqual(result.success, true, 'Should succeed');
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.combat_hit, 'Should return base exp');
  assertEqual(result.difficultyMod, 1.0, 'Difficulty should be normal');
});

test('calculateExpGain should reduce exp for trivial targets', () => {
  const result = skillExperienceService.calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 50,
    targetLevel: 10
  });
  assertEqual(result.success, true, 'Should succeed');
  assert(result.expGained < skillExperienceService.ACTIVITY_EXP.combat_hit, 'Should gain less exp');
  assertEqual(result.difficultyMod, skillExperienceService.DIFFICULTY_MODIFIERS.trivial, 'Should be trivial');
});

test('calculateExpGain should increase exp for challenging targets', () => {
  const result = skillExperienceService.calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 20
  });
  assertEqual(result.success, true, 'Should succeed');
  assert(result.expGained > skillExperienceService.ACTIVITY_EXP.combat_hit, 'Should gain more exp');
  assertEqual(result.difficultyMod, skillExperienceService.DIFFICULTY_MODIFIERS.challenging, 'Should be challenging');
});

test('calculateExpGain should apply bonus multiplier', () => {
  const baseResult = skillExperienceService.calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 10,
    bonusMultiplier: 1.0
  });

  const bonusResult = skillExperienceService.calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 10,
    bonusMultiplier: 2.0
  });

  assertEqual(bonusResult.expGained, baseResult.expGained * 2, 'Should double with 2x multiplier');
});

test('calculateExpGain should apply first time bonus', () => {
  const normalResult = skillExperienceService.calculateExpGain({
    activityType: 'craft_success',
    skillLevel: 10,
    targetLevel: 10,
    firstTime: false
  });

  const firstTimeResult = skillExperienceService.calculateExpGain({
    activityType: 'craft_success',
    skillLevel: 10,
    targetLevel: 10,
    firstTime: true
  });

  assertEqual(firstTimeResult.expGained, normalResult.expGained * 2, 'First time should double exp');
});

test('calculateExpGain should cap at maximum exp', () => {
  const result = skillExperienceService.calculateExpGain({
    activityType: 'combat_kill',
    skillLevel: 1,
    targetLevel: 100,
    bonusMultiplier: 10.0
  });

  assertEqual(result.success, true, 'Should succeed');
  assert(result.expGained <= 500, 'Should be capped at 500');
});

// ============================================
// Combat Experience Tests
// ============================================

console.log('\n=== Combat Experience Tests ===');

test('calculateCombatExp should return 0 for miss with no kill', () => {
  const result = skillExperienceService.calculateCombatExp({
    hit: false,
    kill: false
  });
  assertEqual(result.expGained, 0, 'Should gain 0 for miss');
});

test('calculateCombatExp should award hit exp', () => {
  const result = skillExperienceService.calculateCombatExp({
    hit: true,
    critical: false,
    kill: false,
    skillLevel: 10,
    targetLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.combat_hit, 'Should gain hit exp');
  assertEqual(result.breakdown.hit, skillExperienceService.ACTIVITY_EXP.combat_hit, 'Breakdown should show hit exp');
});

test('calculateCombatExp should award critical bonus', () => {
  const result = skillExperienceService.calculateCombatExp({
    hit: true,
    critical: true,
    kill: false,
    skillLevel: 10,
    targetLevel: 10
  });

  const expectedExp = skillExperienceService.ACTIVITY_EXP.combat_hit + skillExperienceService.ACTIVITY_EXP.combat_critical;
  assertEqual(result.expGained, expectedExp, 'Should gain hit + crit exp');
  assertEqual(result.breakdown.critical, skillExperienceService.ACTIVITY_EXP.combat_critical, 'Breakdown should show crit exp');
});

test('calculateCombatExp should award kill bonus', () => {
  const result = skillExperienceService.calculateCombatExp({
    hit: true,
    critical: false,
    kill: true,
    skillLevel: 10,
    targetLevel: 10
  });

  const expectedExp = skillExperienceService.ACTIVITY_EXP.combat_hit + skillExperienceService.ACTIVITY_EXP.combat_kill;
  assertEqual(result.expGained, expectedExp, 'Should gain hit + kill exp');
  assertEqual(result.breakdown.kill, skillExperienceService.ACTIVITY_EXP.combat_kill, 'Breakdown should show kill exp');
});

test('calculateCombatExp should award all bonuses for critical kill', () => {
  const result = skillExperienceService.calculateCombatExp({
    hit: true,
    critical: true,
    kill: true,
    skillLevel: 10,
    targetLevel: 10
  });

  const expectedExp = skillExperienceService.ACTIVITY_EXP.combat_hit +
                      skillExperienceService.ACTIVITY_EXP.combat_critical +
                      skillExperienceService.ACTIVITY_EXP.combat_kill;
  assertEqual(result.expGained, expectedExp, 'Should gain hit + crit + kill exp');
});

// ============================================
// Crafting Experience Tests
// ============================================

console.log('\n=== Crafting Experience Tests ===');

test('calculateCraftingExp should award failure exp', () => {
  const result = skillExperienceService.calculateCraftingExp({
    quality: 'failure',
    skillLevel: 10,
    recipeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.craft_failure, 'Should gain failure exp');
});

test('calculateCraftingExp should award normal success exp', () => {
  const result = skillExperienceService.calculateCraftingExp({
    quality: 'normal',
    skillLevel: 10,
    recipeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.craft_success, 'Should gain success exp');
});

test('calculateCraftingExp should award exceptional exp', () => {
  const result = skillExperienceService.calculateCraftingExp({
    quality: 'exceptional',
    skillLevel: 10,
    recipeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.craft_exceptional, 'Should gain exceptional exp');
});

test('calculateCraftingExp should award masterwork exp', () => {
  const result = skillExperienceService.calculateCraftingExp({
    quality: 'masterwork',
    skillLevel: 10,
    recipeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.craft_masterwork, 'Should gain masterwork exp');
});

test('calculateCraftingExp should apply first time bonus', () => {
  const normalResult = skillExperienceService.calculateCraftingExp({
    quality: 'normal',
    skillLevel: 10,
    recipeLevel: 10,
    firstTime: false
  });

  const firstTimeResult = skillExperienceService.calculateCraftingExp({
    quality: 'normal',
    skillLevel: 10,
    recipeLevel: 10,
    firstTime: true
  });

  assertEqual(firstTimeResult.expGained, normalResult.expGained * 2, 'First time should double exp');
});

// ============================================
// Gathering Experience Tests
// ============================================

console.log('\n=== Gathering Experience Tests ===');

test('calculateGatheringExp should award basic gather exp', () => {
  const result = skillExperienceService.calculateGatheringExp({
    rarity: 'basic',
    skillLevel: 10,
    nodeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.gather_basic, 'Should gain basic gather exp');
});

test('calculateGatheringExp should award uncommon gather exp', () => {
  const result = skillExperienceService.calculateGatheringExp({
    rarity: 'uncommon',
    skillLevel: 10,
    nodeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.gather_uncommon, 'Should gain uncommon gather exp');
});

test('calculateGatheringExp should award rare gather exp', () => {
  const result = skillExperienceService.calculateGatheringExp({
    rarity: 'rare',
    skillLevel: 10,
    nodeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.gather_rare, 'Should gain rare gather exp');
});

test('calculateGatheringExp should award epic gather exp', () => {
  const result = skillExperienceService.calculateGatheringExp({
    rarity: 'epic',
    skillLevel: 10,
    nodeLevel: 10
  });
  assertEqual(result.expGained, skillExperienceService.ACTIVITY_EXP.gather_epic, 'Should gain epic gather exp');
});

test('calculateGatheringExp should scale with rarity', () => {
  const basicResult = skillExperienceService.calculateGatheringExp({ rarity: 'basic', skillLevel: 10, nodeLevel: 10 });
  const uncommonResult = skillExperienceService.calculateGatheringExp({ rarity: 'uncommon', skillLevel: 10, nodeLevel: 10 });
  const rareResult = skillExperienceService.calculateGatheringExp({ rarity: 'rare', skillLevel: 10, nodeLevel: 10 });
  const epicResult = skillExperienceService.calculateGatheringExp({ rarity: 'epic', skillLevel: 10, nodeLevel: 10 });

  assert(basicResult.expGained < uncommonResult.expGained, 'basic < uncommon');
  assert(uncommonResult.expGained < rareResult.expGained, 'uncommon < rare');
  assert(rareResult.expGained < epicResult.expGained, 'rare < epic');
});

// ============================================
// Skill Info Tests
// ============================================

console.log('\n=== Skill Info Tests ===');

test('getSkillInfo should return info for valid skill', () => {
  const info = skillExperienceService.getSkillInfo('swords');
  assert(info !== null, 'Should return info');
  assertEqual(info.skillName, 'swords', 'Should have skill name');
  assertEqual(info.category, 'combat', 'Should have category');
  assertEqual(info.displayName, 'Swords', 'Should have display name');
});

test('getSkillInfo should return null for invalid skill', () => {
  const info = skillExperienceService.getSkillInfo('nonexistent');
  assertEqual(info, null, 'Should return null for invalid skill');
});

test('getSkillInfo should handle null input', () => {
  const info = skillExperienceService.getSkillInfo(null);
  assertEqual(info, null, 'Should return null for null input');
});

test('getSkillInfo should be case insensitive', () => {
  const info = skillExperienceService.getSkillInfo('SWORDS');
  assert(info !== null, 'Should find skill');
  assertEqual(info.skillName, 'swords', 'Should normalize name');
});

test('getSkillsByCategory should return combat skills', () => {
  const skills = skillExperienceService.getSkillsByCategory('combat');
  assert(skills.length > 0, 'Should have combat skills');
  assert(skills.includes('swords'), 'Should include swords');
  assert(skills.includes('bows'), 'Should include bows');
});

test('getSkillsByCategory should return crafting skills', () => {
  const skills = skillExperienceService.getSkillsByCategory('crafting');
  assert(skills.length > 0, 'Should have crafting skills');
  assert(skills.includes('blacksmithing'), 'Should include blacksmithing');
  assert(skills.includes('alchemy'), 'Should include alchemy');
});

test('getAllCategories should return all categories', () => {
  const categories = skillExperienceService.getAllCategories();
  assert(categories.length === 5, 'Should have 5 categories');
  assert(categories.includes('combat'), 'Should include combat');
  assert(categories.includes('crafting'), 'Should include crafting');
  assert(categories.includes('gathering'), 'Should include gathering');
  assert(categories.includes('magic'), 'Should include magic');
  assert(categories.includes('utility'), 'Should include utility');
});

test('isValidSkill should return true for valid skills', () => {
  assert(skillExperienceService.isValidSkill('swords'), 'swords should be valid');
  assert(skillExperienceService.isValidSkill('mining'), 'mining should be valid');
  assert(skillExperienceService.isValidSkill('alchemy'), 'alchemy should be valid');
});

test('isValidSkill should return false for invalid skills', () => {
  assert(!skillExperienceService.isValidSkill('nonexistent'), 'nonexistent should be invalid');
  assert(!skillExperienceService.isValidSkill(null), 'null should be invalid');
  assert(!skillExperienceService.isValidSkill(''), 'empty should be invalid');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n=== Formatting Tests ===');

test('formatExp should format small numbers', () => {
  assertEqual(skillExperienceService.formatExp(100), '100', 'Should show 100');
  assertEqual(skillExperienceService.formatExp(999), '999', 'Should show 999');
});

test('formatExp should format thousands with K', () => {
  assertEqual(skillExperienceService.formatExp(1000), '1.0K', 'Should show 1.0K');
  assertEqual(skillExperienceService.formatExp(5500), '5.5K', 'Should show 5.5K');
});

test('formatExp should format millions with M', () => {
  assertEqual(skillExperienceService.formatExp(1000000), '1.0M', 'Should show 1.0M');
  assertEqual(skillExperienceService.formatExp(2500000), '2.5M', 'Should show 2.5M');
});

test('generateProgressBar should generate correct bar', () => {
  const bar0 = skillExperienceService.generateProgressBar(0, 10);
  assertEqual(bar0, '[░░░░░░░░░░]', 'Should show empty bar');

  const bar50 = skillExperienceService.generateProgressBar(50, 10);
  assertEqual(bar50, '[█████░░░░░]', 'Should show half bar');

  const bar100 = skillExperienceService.generateProgressBar(100, 10);
  assertEqual(bar100, '[██████████]', 'Should show full bar');
});

test('formatExpGainNotification should format basic gain', () => {
  const notification = skillExperienceService.formatExpGainNotification('swords', 50);
  assert(notification.includes('+50'), 'Should include exp amount');
  assert(notification.includes('swords'), 'Should include skill name');
});

test('formatExpGainNotification should include level up info', () => {
  const notification = skillExperienceService.formatExpGainNotification('swords', 50, {
    newLevel: 5,
    rankUp: false
  });
  assert(notification.includes('level 5'), 'Should include new level');
});

test('formatExpGainNotification should include rank up info', () => {
  const notification = skillExperienceService.formatExpGainNotification('swords', 50, {
    newLevel: 10,
    rankUp: true,
    newRankName: 'Apprentice'
  });
  assert(notification.includes('Apprentice'), 'Should include new rank');
});

test('formatSkillProgress should return formatted string', () => {
  const progress = skillExperienceService.formatSkillProgress({
    skillName: 'swords',
    displayName: 'Swords',
    skillLevel: 5,
    experience: 500,
    rankName: 'Novice'
  });
  assert(progress.includes('Swords'), 'Should include skill name');
  assert(progress.includes('Level 5'), 'Should include level');
  assert(progress.includes('Novice'), 'Should include rank');
});

// ============================================
// Skill Level-Up Handler Tests (Mocked)
// ============================================

console.log('\n=== Skill Level-Up Handler Tests ===');

// Create mock db for level-up handler tests
const originalDb = require('../server/database');
let mockDbData = {};
let mockQueryResults = [];

// Mock the db module
const mockDb = {
  query: async (sql, params) => {
    // Track queries for verification
    mockQueryResults.push({ sql, params });

    if (sql.includes('UPDATE skills')) {
      return { affectedRows: 1 };
    }
    if (sql.includes('INSERT INTO skills')) {
      return { insertId: 1, affectedRows: 1 };
    }
    if (sql.includes('DELETE FROM skills')) {
      return { affectedRows: mockDbData.deleteResult !== undefined ? mockDbData.deleteResult : 1 };
    }
    return [];
  },
  queryOne: async (sql, params) => {
    mockQueryResults.push({ sql, params });

    if (sql.includes('SELECT') && sql.includes('skills')) {
      const charId = params[0];
      const skillName = params[1];
      const key = `${charId}_${skillName}`;
      return mockDbData[key] || null;
    }
    return null;
  }
};

// Replace db in the service module for testing
const originalRequire = require('../server/database');
require.cache[require.resolve('../server/database')] = {
  exports: mockDb
};

// Re-require the service to pick up the mock
delete require.cache[require.resolve('../server/services/skillExperienceService')];
const skillExpServiceMocked = require('../server/services/skillExperienceService');

// Helper to reset mock state
function resetMockDb() {
  mockDbData = {};
  mockQueryResults = [];
}

// Test generateLevelUpNotification
test('generateLevelUpNotification should format basic exp gain', () => {
  const result = {
    expAdded: 50,
    displayName: 'Swords',
    leveledUp: false
  };

  const notification = skillExpServiceMocked.generateLevelUpNotification(result);

  assert(notification.includes('+50'), 'Should include exp amount');
  assert(notification.includes('Swords'), 'Should include skill name');
  assert(!notification.includes('level'), 'Should not mention level');
});

test('generateLevelUpNotification should format single level up', () => {
  const result = {
    expAdded: 100,
    displayName: 'Mining',
    leveledUp: true,
    levelsGained: 1,
    newLevel: 5,
    rankChanged: false
  };

  const notification = skillExpServiceMocked.generateLevelUpNotification(result);

  assert(notification.includes('+100'), 'Should include exp amount');
  assert(notification.includes('level 5'), 'Should include new level');
  assert(!notification.includes('levels'), 'Should say level not levels');
});

test('generateLevelUpNotification should format multiple level ups', () => {
  const result = {
    expAdded: 500,
    displayName: 'Alchemy',
    leveledUp: true,
    levelsGained: 3,
    newLevel: 8,
    rankChanged: false
  };

  const notification = skillExpServiceMocked.generateLevelUpNotification(result);

  assert(notification.includes('3 levels'), 'Should include levels gained');
  assert(notification.includes('level 8'), 'Should include new level');
});

test('generateLevelUpNotification should include rank up', () => {
  const result = {
    expAdded: 200,
    displayName: 'Blacksmithing',
    leveledUp: true,
    levelsGained: 1,
    newLevel: 25,
    rankChanged: true,
    newRankName: 'Journeyman',
    isMaxLevel: false
  };

  const notification = skillExpServiceMocked.generateLevelUpNotification(result);

  assert(notification.includes('Journeyman'), 'Should include new rank');
});

test('generateLevelUpNotification should announce max level mastery', () => {
  const result = {
    expAdded: 1000,
    displayName: 'Swords',
    leveledUp: true,
    levelsGained: 1,
    newLevel: 100,
    rankChanged: true,
    newRankName: 'Grandmaster',
    isMaxLevel: true
  };

  const notification = skillExpServiceMocked.generateLevelUpNotification(result);

  assert(notification.includes('mastered'), 'Should announce mastery');
});

// ============================================
// Run Async Tests and Summary
// ============================================

async function runAllAsyncTests() {
  // Test addSkillExperience with no existing skill
  await asyncTest('addSkillExperience should create new skill with experience', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 50);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.skillName, 'swords', 'Should have skill name');
    assertEqual(result.expAdded, 50, 'Should show exp added');
    assertEqual(result.oldLevel, 1, 'Should start at level 1');
    assertEqual(result.oldExp, 0, 'Should start at 0 exp');
    assertEqual(result.newExp, 50, 'Should have 50 new exp');
    assert(result.notification !== undefined, 'Should have notification');
  });

  // Test addSkillExperience with existing skill
  await asyncTest('addSkillExperience should add to existing skill', async () => {
    resetMockDb();
    mockDbData['1_swords'] = { id: 1, skill_level: 1, experience: 50 };

    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 30);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.oldExp, 50, 'Should have old exp');
    assertEqual(result.newExp, 80, 'Should have combined exp');
    assertEqual(result.expAdded, 30, 'Should show exp added');
  });

  // Test level up detection
  await asyncTest('addSkillExperience should detect level up', async () => {
    resetMockDb();
    // Set up character at level 1 with 140 exp (close to level 2, which requires 150 exp)
    mockDbData['1_swords'] = { id: 1, skill_level: 1, experience: 140 };

    // Add 20 exp to cross level 2 threshold (150 exp needed)
    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 20);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.leveledUp, true, 'Should detect level up');
    assertEqual(result.oldLevel, 1, 'Should show old level');
    assertEqual(result.newLevel, 2, 'Should show new level');
    assertEqual(result.levelsGained, 1, 'Should show levels gained');
    assert(result.notification.includes('level 2'), 'Notification should mention new level');
  });

  // Test multiple level ups
  await asyncTest('addSkillExperience should handle multiple level ups', async () => {
    resetMockDb();
    mockDbData['1_swords'] = { id: 1, skill_level: 1, experience: 0 };

    // Add a lot of exp to gain multiple levels
    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 1000);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.leveledUp, true, 'Should detect level up');
    assert(result.levelsGained > 1, 'Should gain multiple levels');
    assert(result.notification.includes('levels'), 'Notification should mention multiple levels');
  });

  // Test rank change detection
  await asyncTest('addSkillExperience should detect rank change', async () => {
    resetMockDb();
    // Set up character at level 9 (close to APPRENTICE rank at level 10)
    const expForLevel9 = skillExpServiceMocked.getTotalExpForLevel(9);
    mockDbData['1_swords'] = { id: 1, skill_level: 9, experience: expForLevel9 };

    // Add enough exp to reach level 10
    const expToLevel10 = skillExpServiceMocked.getExpForLevel(10);
    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', expToLevel10 + 10);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.rankChanged, true, 'Should detect rank change');
    assertEqual(result.oldRank, 'NOVICE', 'Should show old rank');
    assertEqual(result.newRank, 'APPRENTICE', 'Should show new rank');
    assert(result.notification.includes('Apprentice'), 'Notification should mention new rank');
  });

  // Test with invalid character ID
  await asyncTest('addSkillExperience should fail with invalid character ID', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addSkillExperience(null, 'swords', 50);

    assertEqual(result.success, false, 'Should fail');
    assert(result.error !== undefined, 'Should have error message');
  });

  // Test with invalid skill name
  await asyncTest('addSkillExperience should fail with invalid skill name', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addSkillExperience(1, 'nonexistent', 50);

    assertEqual(result.success, false, 'Should fail');
    assert(result.error.includes('Invalid skill'), 'Should have invalid skill error');
  });

  // Test with zero experience
  await asyncTest('addSkillExperience should handle zero experience', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 0);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.expAdded, 0, 'Should show 0 exp added');
    assertEqual(result.leveledUp, false, 'Should not level up');
  });

  // Test max level cap
  await asyncTest('addSkillExperience should cap at max level', async () => {
    resetMockDb();
    // Set up character at level 99
    const expForLevel99 = skillExpServiceMocked.getTotalExpForLevel(99);
    mockDbData['1_swords'] = { id: 1, skill_level: 99, experience: expForLevel99 };

    // Add huge amount of exp
    const result = await skillExpServiceMocked.addSkillExperience(1, 'swords', 999999999);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.newLevel, 100, 'Should be capped at level 100');
    assertEqual(result.isMaxLevel, true, 'Should indicate max level');
  });

  // Test processSkillExperience
  await asyncTest('processSkillExperience should calculate and add exp', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.processSkillExperience(1, 'swords', {
      activityType: 'combat_hit',
      skillLevel: 1,
      targetLevel: 1
    });

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.activityType, 'combat_hit', 'Should include activity type');
    assert(result.expAdded > 0, 'Should add exp');
  });

  await asyncTest('processSkillExperience should fail for invalid activity', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.processSkillExperience(1, 'swords', {
      activityType: 'nonexistent_activity'
    });

    assertEqual(result.success, false, 'Should fail');
    assert(result.error !== undefined, 'Should have error');
  });

  await asyncTest('processSkillExperience should return minimal exp for trivial activity', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.processSkillExperience(1, 'swords', {
      activityType: 'combat_hit',
      skillLevel: 100,
      targetLevel: 1  // Very low target = trivial (10 base * 0.1 = 1)
    });

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.expAdded, 1, 'Should gain minimal exp for trivial (10 * 0.1 = 1)');
    assertEqual(result.leveledUp, false, 'Should not level up');
  });

  // Test addMultipleSkillExperience
  await asyncTest('addMultipleSkillExperience should add exp to multiple skills', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addMultipleSkillExperience(1, [
      { skillName: 'swords', expAmount: 50 },
      { skillName: 'defense', expAmount: 30 }
    ]);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.results.length, 2, 'Should have 2 results');
    assertEqual(result.errors.length, 0, 'Should have no errors');
  });

  await asyncTest('addMultipleSkillExperience should track level ups', async () => {
    resetMockDb();
    // Set up character close to level up (level 2 requires 150 exp)
    mockDbData['1_swords'] = { id: 1, skill_level: 1, experience: 140 };
    mockDbData['1_defense'] = { id: 2, skill_level: 1, experience: 140 };

    const result = await skillExpServiceMocked.addMultipleSkillExperience(1, [
      { skillName: 'swords', expAmount: 20 },
      { skillName: 'defense', expAmount: 20 }
    ]);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.totalLevelUps, 2, 'Should have 2 level ups');
    assertEqual(result.levelUps.length, 2, 'Should list 2 level ups');
  });

  await asyncTest('addMultipleSkillExperience should handle partial errors', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.addMultipleSkillExperience(1, [
      { skillName: 'swords', expAmount: 50 },
      { skillName: 'invalid_skill', expAmount: 30 }
    ]);

    assertEqual(result.success, false, 'Should report failure due to error');
    assertEqual(result.errors.length, 1, 'Should have 1 error');
    assertEqual(result.results.length, 2, 'Should still have 2 results');
  });

  // Test previewSkillExperience
  await asyncTest('previewSkillExperience should preview without modifying', async () => {
    resetMockDb();
    mockDbData['1_swords'] = { id: 1, skill_level: 1, experience: 140 };
    const initialQueryCount = mockQueryResults.length;

    const result = await skillExpServiceMocked.previewSkillExperience(1, 'swords', 20);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.wouldLevelUp, true, 'Should predict level up');
    assertEqual(result.currentLevel, 1, 'Should show current level');
    assertEqual(result.newLevel, 2, 'Should show predicted new level');
    // Should only have SELECT queries, no UPDATE/INSERT
    const modifyQueries = mockQueryResults.slice(initialQueryCount).filter(q =>
      q.sql.includes('UPDATE') || q.sql.includes('INSERT')
    );
    assertEqual(modifyQueries.length, 0, 'Should not modify database');
  });

  await asyncTest('previewSkillExperience should predict rank up', async () => {
    resetMockDb();
    const expForLevel9 = skillExpServiceMocked.getTotalExpForLevel(9);
    mockDbData['1_swords'] = { id: 1, skill_level: 9, experience: expForLevel9 };

    const expToLevel10 = skillExpServiceMocked.getExpForLevel(10);
    const result = await skillExpServiceMocked.previewSkillExperience(1, 'swords', expToLevel10 + 10);

    assertEqual(result.wouldLevelUp, true, 'Should predict level up');
    assertEqual(result.wouldRankUp, true, 'Should predict rank up');
    assertEqual(result.newRank, 'APPRENTICE', 'Should predict APPRENTICE rank');
  });

  // Test setSkillLevel
  await asyncTest('setSkillLevel should set skill to specific level', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.setSkillLevel(1, 'swords', 50);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.level, 50, 'Should be level 50');
    assertEqual(result.rank, 'EXPERT', 'Should be EXPERT rank');
    assert(result.experience > 0, 'Should have experience');
  });

  await asyncTest('setSkillLevel should clamp to valid range', async () => {
    resetMockDb();

    const resultLow = await skillExpServiceMocked.setSkillLevel(1, 'swords', -5);
    assertEqual(resultLow.level, 1, 'Should clamp to 1');

    resetMockDb();
    const resultHigh = await skillExpServiceMocked.setSkillLevel(1, 'swords', 500);
    assertEqual(resultHigh.level, 100, 'Should clamp to 100');
  });

  await asyncTest('setSkillLevel should update existing skill', async () => {
    resetMockDb();
    mockDbData['1_swords'] = { id: 1, skill_level: 10, experience: 1000 };

    const result = await skillExpServiceMocked.setSkillLevel(1, 'swords', 25);

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.level, 25, 'Should update to level 25');

    // Verify UPDATE was called
    const updateQuery = mockQueryResults.find(q => q.sql.includes('UPDATE'));
    assert(updateQuery !== undefined, 'Should call UPDATE');
  });

  // Test resetSkill
  await asyncTest('resetSkill should reset to level 1', async () => {
    resetMockDb();
    mockDbData['1_swords'] = { id: 1, skill_level: 50, experience: 100000 };

    const result = await skillExpServiceMocked.resetSkill(1, 'swords');

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.level, 1, 'Should be level 1');
    assertEqual(result.experience, 0, 'Should have 0 experience');
    assertEqual(result.rank, 'NOVICE', 'Should be NOVICE');
  });

  // Test deleteSkill
  await asyncTest('deleteSkill should delete existing skill', async () => {
    resetMockDb();
    mockDbData.deleteResult = 1;

    const result = await skillExpServiceMocked.deleteSkill(1, 'swords');

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.deleted, true, 'Should indicate deleted');

    // Verify DELETE was called
    const deleteQuery = mockQueryResults.find(q => q.sql.includes('DELETE'));
    assert(deleteQuery !== undefined, 'Should call DELETE');
  });

  await asyncTest('deleteSkill should handle non-existent skill', async () => {
    resetMockDb();
    mockDbData.deleteResult = 0;

    const result = await skillExpServiceMocked.deleteSkill(1, 'swords');

    assertEqual(result.success, true, 'Should succeed');
    assertEqual(result.deleted, false, 'Should indicate not deleted');
  });

  await asyncTest('deleteSkill should fail with invalid params', async () => {
    resetMockDb();

    const result = await skillExpServiceMocked.deleteSkill(null, 'swords');

    assertEqual(result.success, false, 'Should fail');
    assert(result.error !== undefined, 'Should have error');
  });

  // Print Summary
  console.log('\n=== Test Summary ===');
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log(`Total: ${testsPassed + testsFailed}`);

  if (testsFailed > 0) {
    process.exit(1);
  }
}

// Run all async tests
runAllAsyncTests();
