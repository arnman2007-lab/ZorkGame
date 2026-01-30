/**
 * Skill Combat Service Tests
 * Tests weapon skill effects on combat damage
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

// Import the module
const skillCombatService = require('../server/services/skillCombatService');

// ============================================
// Constants Tests
// ============================================

console.log('\n=== Constants Tests ===');

test('WEAPON_SKILL_MAP should have weapon type mappings', () => {
  const map = skillCombatService.WEAPON_SKILL_MAP;
  assert(map !== undefined, 'WEAPON_SKILL_MAP should exist');
  assert(map.sword !== undefined, 'Should have sword mapping');
  assert(map.bow !== undefined, 'Should have bow mapping');
  assert(map.staff !== undefined, 'Should have staff mapping');
  assert(map.unarmed !== undefined, 'Should have unarmed mapping');
});

test('SKILL_THRESHOLDS should have rank thresholds', () => {
  const thresholds = skillCombatService.SKILL_THRESHOLDS;
  assert(thresholds.NOVICE === 1, 'NOVICE should be 1');
  assert(thresholds.APPRENTICE === 10, 'APPRENTICE should be 10');
  assert(thresholds.JOURNEYMAN === 25, 'JOURNEYMAN should be 25');
  assert(thresholds.EXPERT === 50, 'EXPERT should be 50');
  assert(thresholds.MASTER === 75, 'MASTER should be 75');
  assert(thresholds.GRANDMASTER === 100, 'GRANDMASTER should be 100');
});

test('SKILL_RANK_BONUSES should have bonuses for each rank', () => {
  const bonuses = skillCombatService.SKILL_RANK_BONUSES;
  assert(bonuses.NOVICE !== undefined, 'Should have NOVICE bonuses');
  assert(bonuses.GRANDMASTER !== undefined, 'Should have GRANDMASTER bonuses');
  assert(bonuses.NOVICE.damageMultiplier === 1.0, 'NOVICE damage should be 1.0x');
  assert(bonuses.GRANDMASTER.damageMultiplier === 1.5, 'GRANDMASTER damage should be 1.5x');
});

// ============================================
// Skill Lookup Tests
// ============================================

console.log('\n=== Skill Lookup Tests ===');

test('getSkillForWeaponType should return correct skill for sword', () => {
  const skill = skillCombatService.getSkillForWeaponType('sword');
  assertEqual(skill, 'swords', 'Sword should map to swords skill');
});

test('getSkillForWeaponType should return correct skill for bow', () => {
  const skill = skillCombatService.getSkillForWeaponType('bow');
  assertEqual(skill, 'bows', 'Bow should map to bows skill');
});

test('getSkillForWeaponType should return correct skill for staff', () => {
  const skill = skillCombatService.getSkillForWeaponType('staff');
  assertEqual(skill, 'staves', 'Staff should map to staves skill');
});

test('getSkillForWeaponType should return unarmed for null', () => {
  const skill = skillCombatService.getSkillForWeaponType(null);
  assertEqual(skill, 'unarmed_combat', 'Null should map to unarmed_combat');
});

test('getSkillForWeaponType should return melee_combat for unknown type', () => {
  const skill = skillCombatService.getSkillForWeaponType('laser_rifle');
  assertEqual(skill, 'melee_combat', 'Unknown type should map to melee_combat');
});

test('getSkillForWeaponType should be case insensitive', () => {
  const skill = skillCombatService.getSkillForWeaponType('SWORD');
  assertEqual(skill, 'swords', 'Should handle uppercase');
});

test('getAllWeaponSkills should return unique skill names', () => {
  const skills = skillCombatService.getAllWeaponSkills();
  assert(Array.isArray(skills), 'Should return array');
  assert(skills.length > 0, 'Should have skills');
  const uniqueSkills = new Set(skills);
  assertEqual(skills.length, uniqueSkills.size, 'Should be unique');
});

test('isWeaponSkill should return true for weapon skills', () => {
  assert(skillCombatService.isWeaponSkill('swords'), 'swords should be weapon skill');
  assert(skillCombatService.isWeaponSkill('bows'), 'bows should be weapon skill');
  assert(skillCombatService.isWeaponSkill('unarmed_combat'), 'unarmed should be weapon skill');
});

test('isWeaponSkill should return false for non-weapon skills', () => {
  assert(!skillCombatService.isWeaponSkill('alchemy'), 'alchemy should not be weapon skill');
  assert(!skillCombatService.isWeaponSkill(null), 'null should not be weapon skill');
  assert(!skillCombatService.isWeaponSkill(''), 'empty should not be weapon skill');
});

// ============================================
// Skill Rank Tests
// ============================================

console.log('\n=== Skill Rank Tests ===');

test('getSkillRank should return NOVICE for level 1', () => {
  assertEqual(skillCombatService.getSkillRank(1), 'NOVICE');
});

test('getSkillRank should return NOVICE for level 9', () => {
  assertEqual(skillCombatService.getSkillRank(9), 'NOVICE');
});

test('getSkillRank should return APPRENTICE for level 10', () => {
  assertEqual(skillCombatService.getSkillRank(10), 'APPRENTICE');
});

test('getSkillRank should return APPRENTICE for level 24', () => {
  assertEqual(skillCombatService.getSkillRank(24), 'APPRENTICE');
});

test('getSkillRank should return JOURNEYMAN for level 25', () => {
  assertEqual(skillCombatService.getSkillRank(25), 'JOURNEYMAN');
});

test('getSkillRank should return EXPERT for level 50', () => {
  assertEqual(skillCombatService.getSkillRank(50), 'EXPERT');
});

test('getSkillRank should return MASTER for level 75', () => {
  assertEqual(skillCombatService.getSkillRank(75), 'MASTER');
});

test('getSkillRank should return GRANDMASTER for level 100', () => {
  assertEqual(skillCombatService.getSkillRank(100), 'GRANDMASTER');
});

test('getSkillRank should return GRANDMASTER for level 150', () => {
  assertEqual(skillCombatService.getSkillRank(150), 'GRANDMASTER');
});

test('getSkillRankDisplayName should return human-readable names', () => {
  assertEqual(skillCombatService.getSkillRankDisplayName(1), 'Novice');
  assertEqual(skillCombatService.getSkillRankDisplayName(50), 'Expert');
  assertEqual(skillCombatService.getSkillRankDisplayName(100), 'Grandmaster');
});

test('getProgressToNextRank should calculate progress correctly', () => {
  const progress = skillCombatService.getProgressToNextRank(5);
  assertEqual(progress.currentRank, 'NOVICE');
  assertEqual(progress.nextRank, 'APPRENTICE');
  assertEqual(progress.levelsToNextRank, 5);
  // Progress: 5-1=4 levels done out of 10-1=9 levels
  assertEqual(progress.progress, Math.floor((4/9) * 100));
});

test('getProgressToNextRank should show 100% for grandmaster', () => {
  const progress = skillCombatService.getProgressToNextRank(100);
  assertEqual(progress.currentRank, 'GRANDMASTER');
  assertEqual(progress.nextRank, null);
  assertEqual(progress.progress, 100);
});

// ============================================
// Combat Bonus Calculation Tests
// ============================================

console.log('\n=== Combat Bonus Calculation Tests ===');

test('calculateSkillBonuses should return 1.0x for level 1', () => {
  const bonuses = skillCombatService.calculateSkillBonuses(1);
  assertEqual(bonuses.rank, 'NOVICE');
  assertEqual(bonuses.damageMultiplier, 1.0);
  assertEqual(bonuses.hitChanceBonus, 0);
  assertEqual(bonuses.critChanceBonus, 0);
});

test('calculateSkillBonuses should increase damage for higher levels', () => {
  const level1 = skillCombatService.calculateSkillBonuses(1);
  const level50 = skillCombatService.calculateSkillBonuses(50);

  assert(level50.damageMultiplier > level1.damageMultiplier, 'Level 50 should have higher damage');
  assert(level50.hitChanceBonus > level1.hitChanceBonus, 'Level 50 should have higher hit chance');
  assert(level50.critChanceBonus > level1.critChanceBonus, 'Level 50 should have higher crit chance');
});

test('calculateSkillBonuses for GRANDMASTER should be significant', () => {
  const bonuses = skillCombatService.calculateSkillBonuses(100);
  assertEqual(bonuses.rank, 'GRANDMASTER');
  // GRANDMASTER base is 1.5, plus per-level bonus
  assert(bonuses.damageMultiplier >= 1.5, 'GRANDMASTER damage should be at least 1.5x');
  assert(bonuses.hitChanceBonus >= 15, 'GRANDMASTER hit bonus should be at least +15%');
  assert(bonuses.critChanceBonus >= 10, 'GRANDMASTER crit bonus should be at least +10%');
});

test('applySkillBonusesToAttack should add skill bonuses to options', () => {
  const bonuses = skillCombatService.calculateSkillBonuses(50);
  const options = { weaponDamage: 10 };
  const modified = skillCombatService.applySkillBonusesToAttack(options, bonuses);

  assert(modified.skillDamageMultiplier !== undefined, 'Should have skill damage multiplier');
  assert(modified.hitChanceBonus !== undefined, 'Should have hit chance bonus');
  assert(modified.critBonus !== undefined, 'Should have crit bonus');
  assert(modified.skillInfo !== undefined, 'Should have skill info');
  assertEqual(modified.weaponDamage, 10, 'Should preserve original options');
});

test('applySkillBonusesToAttack should combine with existing bonuses', () => {
  const bonuses = skillCombatService.calculateSkillBonuses(50);
  const options = { hitChanceBonus: 5, critBonus: 2 };
  const modified = skillCombatService.applySkillBonusesToAttack(options, bonuses);

  assert(modified.hitChanceBonus > 5, 'Should combine hit chance bonus');
  assert(modified.critBonus > 2, 'Should combine crit bonus');
});

test('applySkillBonusesToAttack should return original if no bonuses', () => {
  const options = { weaponDamage: 10 };
  const modified = skillCombatService.applySkillBonusesToAttack(options, null);
  assertEqual(modified.weaponDamage, 10);
  assertEqual(modified.skillDamageMultiplier, undefined);
});

// ============================================
// Experience Calculation Tests
// ============================================

console.log('\n=== Experience Calculation Tests ===');

test('getExpForLevel should return 0 for level 1', () => {
  assertEqual(skillCombatService.getExpForLevel(1), 0);
});

test('getExpForLevel should return base exp for level 2', () => {
  const exp = skillCombatService.getExpForLevel(2);
  assertEqual(exp, skillCombatService.LEVEL_EXP_CURVE.base);
});

test('getExpForLevel should increase for higher levels', () => {
  const level2 = skillCombatService.getExpForLevel(2);
  const level10 = skillCombatService.getExpForLevel(10);
  assert(level10 > level2, 'Level 10 should require more exp than level 2');
});

test('getTotalExpForLevel should accumulate correctly', () => {
  const total5 = skillCombatService.getTotalExpForLevel(5);
  const exp2 = skillCombatService.getExpForLevel(2);
  const exp3 = skillCombatService.getExpForLevel(3);
  const exp4 = skillCombatService.getExpForLevel(4);
  const exp5 = skillCombatService.getExpForLevel(5);

  assertEqual(total5, exp2 + exp3 + exp4 + exp5);
});

test('getLevelFromExp should return level 1 for 0 exp', () => {
  assertEqual(skillCombatService.getLevelFromExp(0), 1);
});

test('getLevelFromExp should return correct level for exact thresholds', () => {
  const totalFor5 = skillCombatService.getTotalExpForLevel(5);
  const level = skillCombatService.getLevelFromExp(totalFor5);
  assertEqual(level, 5);
});

test('getLevelFromExp should return correct level for partial exp', () => {
  const totalFor5 = skillCombatService.getTotalExpForLevel(5);
  const level = skillCombatService.getLevelFromExp(totalFor5 + 1);
  assertEqual(level, 5); // Still level 5, not quite 6
});

test('calculateCombatExpGain should return exp for hit', () => {
  const result = { damage: 10, hitResult: { result: 'hit' } };
  const exp = skillCombatService.calculateCombatExpGain(result, 1, 1);
  assert(exp > 0, 'Should gain exp for hitting');
});

test('calculateCombatExpGain should give bonus for critical', () => {
  const normalHit = { damage: 10, hitResult: { result: 'hit', isCritical: false } };
  const critHit = { damage: 15, hitResult: { result: 'hit', isCritical: true } };

  const normalExp = skillCombatService.calculateCombatExpGain(normalHit, 1, 1);
  const critExp = skillCombatService.calculateCombatExpGain(critHit, 1, 1);

  assert(critExp > normalExp, 'Should gain more exp for critical hit');
});

test('calculateCombatExpGain should give bonus for killing blow', () => {
  const normalHit = { damage: 10, hitResult: { result: 'hit' } };
  const killHit = { damage: 10, hitResult: { result: 'hit' }, combatEnded: true, endReason: 'player_victory' };

  const normalExp = skillCombatService.calculateCombatExpGain(normalHit, 1, 1);
  const killExp = skillCombatService.calculateCombatExpGain(killHit, 1, 1);

  assert(killExp > normalExp, 'Should gain more exp for killing blow');
});

test('calculateCombatExpGain should scale with enemy level', () => {
  const result = { damage: 10, hitResult: { result: 'hit' } };

  const sameLevel = skillCombatService.calculateCombatExpGain(result, 5, 5);
  const higherEnemy = skillCombatService.calculateCombatExpGain(result, 5, 10);

  assert(higherEnemy > sameLevel, 'Should gain more exp for higher level enemy');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n=== Formatting Tests ===');

test('formatSkillBonuses should include rank and bonuses', () => {
  const bonuses = skillCombatService.calculateSkillBonuses(50);
  const formatted = skillCombatService.formatSkillBonuses(bonuses);

  assert(formatted.includes('Expert'), 'Should include rank name');
  assert(formatted.includes('Level 50'), 'Should include level');
  assert(formatted.includes('damage'), 'Should mention damage');
});

test('formatSkillExpAward should show exp gain', () => {
  const result = {
    success: true,
    skillName: 'swords',
    expGained: 10,
    leveledUp: false
  };
  const formatted = skillCombatService.formatSkillExpAward(result);
  assert(formatted.includes('+10'), 'Should include exp amount');
  assert(formatted.includes('swords'), 'Should include skill name');
});

test('formatSkillExpAward should show level up', () => {
  const result = {
    success: true,
    skillName: 'swords',
    expGained: 100,
    leveledUp: true,
    newLevel: 10,
    rankUp: true,
    newRankName: 'Apprentice'
  };
  const formatted = skillCombatService.formatSkillExpAward(result);
  assert(formatted.includes('increased'), 'Should mention level up');
  assert(formatted.includes('level 10'), 'Should include new level');
  assert(formatted.includes('Apprentice'), 'Should include new rank');
});

test('formatWeaponSkillSummary should format skill details', () => {
  const skill = {
    skillName: 'swords',
    skillLevel: 50,
    experience: 5000,
    weaponName: 'Steel Longsword'
  };
  const formatted = skillCombatService.formatWeaponSkillSummary(skill);

  assert(formatted.includes('Swords'), 'Should include skill name');
  assert(formatted.includes('Expert'), 'Should include rank');
  assert(formatted.includes('Steel Longsword'), 'Should include weapon name');
  assert(formatted.includes('Damage'), 'Should show damage bonus');
});

// ============================================
// Async Tests (Database dependent - may fail without DB)
// ============================================

console.log('\n=== Async Tests (may require DB) ===');

asyncTest('getCharacterSkill should return default for non-existent character', async () => {
  const skill = await skillCombatService.getCharacterSkill(99999, 'swords');
  assertEqual(skill.skillLevel, 1, 'Should default to level 1');
  assertEqual(skill.experience, 0, 'Should default to 0 exp');
});

asyncTest('getEquippedWeaponSkill should return unarmed for invalid character', async () => {
  const skill = await skillCombatService.getEquippedWeaponSkill(null);
  assertEqual(skill.skillName, 'unarmed_combat');
  assertEqual(skill.skillLevel, 1);
});

asyncTest('getCharacterWeaponBonuses should return bonuses for invalid character', async () => {
  const bonuses = await skillCombatService.getCharacterWeaponBonuses(99999);
  // Should return default bonuses without error
  assert(bonuses.damageMultiplier !== undefined, 'Should have damage multiplier');
  assert(bonuses.skillName !== undefined, 'Should have skill name');
});

asyncTest('getAllCharacterWeaponSkills should return empty for invalid character', async () => {
  const skills = await skillCombatService.getAllCharacterWeaponSkills(null);
  assert(Array.isArray(skills), 'Should return array');
  assertEqual(skills.length, 0, 'Should be empty for null character');
});

asyncTest('awardSkillExp should handle invalid parameters', async () => {
  const result = await skillCombatService.awardSkillExp(null, null, null);
  assertEqual(result.success, false, 'Should fail for invalid params');
});

// ============================================
// Test Summary
// ============================================

console.log('\n========================================');
console.log(`Tests passed: ${testsPassed}`);
console.log(`Tests failed: ${testsFailed}`);
console.log('========================================');

if (testsFailed > 0) {
  process.exit(1);
}
