/**
 * Skill Mastery Service Tests
 * Tests skill mastery bonuses at milestone levels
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

function assertArrayEqual(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// Import the service
const skillMasteryService = require('../server/services/skillMasteryService');

// ============================================
// Constants Tests
// ============================================

console.log('\n=== Constants Tests ===');

test('MASTERY_MILESTONES should have correct milestone levels', () => {
  const milestones = skillMasteryService.MASTERY_MILESTONES;
  assertArrayEqual(milestones, [10, 25, 50, 75, 100], 'Should have correct milestones');
});

test('MASTERY_TIERS should have tier names for each milestone', () => {
  const tiers = skillMasteryService.MASTERY_TIERS;
  assertEqual(tiers[10], 'Apprentice', 'Level 10 should be Apprentice');
  assertEqual(tiers[25], 'Journeyman', 'Level 25 should be Journeyman');
  assertEqual(tiers[50], 'Expert', 'Level 50 should be Expert');
  assertEqual(tiers[75], 'Master', 'Level 75 should be Master');
  assertEqual(tiers[100], 'Grandmaster', 'Level 100 should be Grandmaster');
});

test('BONUS_TYPES should have all bonus type definitions', () => {
  const types = skillMasteryService.BONUS_TYPES;
  assert(types.DAMAGE !== undefined, 'Should have DAMAGE');
  assert(types.CRIT_CHANCE !== undefined, 'Should have CRIT_CHANCE');
  assert(types.EFFICIENCY !== undefined, 'Should have EFFICIENCY');
  assert(types.SPEED !== undefined, 'Should have SPEED');
  assert(types.QUALITY !== undefined, 'Should have QUALITY');
  assert(types.YIELD !== undefined, 'Should have YIELD');
  assert(types.POTENCY !== undefined, 'Should have POTENCY');
  assert(types.SUCCESS_RATE !== undefined, 'Should have SUCCESS_RATE');
  assert(types.COOLDOWN !== undefined, 'Should have COOLDOWN');
  assert(types.EXPERIENCE !== undefined, 'Should have EXPERIENCE');
});

test('CATEGORY_BONUSES should have definitions for all categories', () => {
  const bonuses = skillMasteryService.CATEGORY_BONUSES;
  assert(bonuses.combat !== undefined, 'Should have combat bonuses');
  assert(bonuses.crafting !== undefined, 'Should have crafting bonuses');
  assert(bonuses.gathering !== undefined, 'Should have gathering bonuses');
  assert(bonuses.magic !== undefined, 'Should have magic bonuses');
  assert(bonuses.utility !== undefined, 'Should have utility bonuses');
});

test('Each category should have bonuses for all milestones', () => {
  const bonuses = skillMasteryService.CATEGORY_BONUSES;
  const milestones = [10, 25, 50, 75, 100];

  for (const [category, categoryBonuses] of Object.entries(bonuses)) {
    for (const milestone of milestones) {
      assert(
        categoryBonuses[milestone] !== undefined,
        `${category} should have bonuses for milestone ${milestone}`
      );
      assert(
        Array.isArray(categoryBonuses[milestone]),
        `${category} milestone ${milestone} bonuses should be an array`
      );
      assert(
        categoryBonuses[milestone].length > 0,
        `${category} milestone ${milestone} should have at least one bonus`
      );
    }
  }
});

// ============================================
// Milestone Tracking Tests
// ============================================

console.log('\n=== Milestone Tracking Tests ===');

test('getMilestoneTierName should return correct tier names', () => {
  assertEqual(skillMasteryService.getMilestoneTierName(10), 'Apprentice');
  assertEqual(skillMasteryService.getMilestoneTierName(25), 'Journeyman');
  assertEqual(skillMasteryService.getMilestoneTierName(50), 'Expert');
  assertEqual(skillMasteryService.getMilestoneTierName(75), 'Master');
  assertEqual(skillMasteryService.getMilestoneTierName(100), 'Grandmaster');
});

test('getMilestoneTierName should return Unknown for invalid milestone', () => {
  assertEqual(skillMasteryService.getMilestoneTierName(15), 'Unknown');
  assertEqual(skillMasteryService.getMilestoneTierName(0), 'Unknown');
  assertEqual(skillMasteryService.getMilestoneTierName(null), 'Unknown');
});

test('getHighestMilestoneReached should return null for levels below 10', () => {
  assertEqual(skillMasteryService.getHighestMilestoneReached(1), null);
  assertEqual(skillMasteryService.getHighestMilestoneReached(5), null);
  assertEqual(skillMasteryService.getHighestMilestoneReached(9), null);
});

test('getHighestMilestoneReached should return correct milestone for each level range', () => {
  assertEqual(skillMasteryService.getHighestMilestoneReached(10), 10);
  assertEqual(skillMasteryService.getHighestMilestoneReached(15), 10);
  assertEqual(skillMasteryService.getHighestMilestoneReached(24), 10);
  assertEqual(skillMasteryService.getHighestMilestoneReached(25), 25);
  assertEqual(skillMasteryService.getHighestMilestoneReached(40), 25);
  assertEqual(skillMasteryService.getHighestMilestoneReached(50), 50);
  assertEqual(skillMasteryService.getHighestMilestoneReached(74), 50);
  assertEqual(skillMasteryService.getHighestMilestoneReached(75), 75);
  assertEqual(skillMasteryService.getHighestMilestoneReached(99), 75);
  assertEqual(skillMasteryService.getHighestMilestoneReached(100), 100);
});

test('getMilestonesReached should return empty array for levels below 10', () => {
  assertArrayEqual(skillMasteryService.getMilestonesReached(1), []);
  assertArrayEqual(skillMasteryService.getMilestonesReached(9), []);
});

test('getMilestonesReached should return all milestones up to current level', () => {
  assertArrayEqual(skillMasteryService.getMilestonesReached(10), [10]);
  assertArrayEqual(skillMasteryService.getMilestonesReached(25), [10, 25]);
  assertArrayEqual(skillMasteryService.getMilestonesReached(50), [10, 25, 50]);
  assertArrayEqual(skillMasteryService.getMilestonesReached(75), [10, 25, 50, 75]);
  assertArrayEqual(skillMasteryService.getMilestonesReached(100), [10, 25, 50, 75, 100]);
});

test('getNextMilestone should return correct next milestone', () => {
  assertEqual(skillMasteryService.getNextMilestone(1), 10);
  assertEqual(skillMasteryService.getNextMilestone(9), 10);
  assertEqual(skillMasteryService.getNextMilestone(10), 25);
  assertEqual(skillMasteryService.getNextMilestone(24), 25);
  assertEqual(skillMasteryService.getNextMilestone(25), 50);
  assertEqual(skillMasteryService.getNextMilestone(49), 50);
  assertEqual(skillMasteryService.getNextMilestone(50), 75);
  assertEqual(skillMasteryService.getNextMilestone(74), 75);
  assertEqual(skillMasteryService.getNextMilestone(75), 100);
  assertEqual(skillMasteryService.getNextMilestone(99), 100);
});

test('getNextMilestone should return null at max level', () => {
  assertEqual(skillMasteryService.getNextMilestone(100), null);
});

test('getLevelsUntilNextMilestone should calculate correctly', () => {
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(1), 9);
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(5), 5);
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(10), 15);
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(25), 25);
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(50), 25);
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(75), 25);
});

test('getLevelsUntilNextMilestone should return null at max', () => {
  assertEqual(skillMasteryService.getLevelsUntilNextMilestone(100), null);
});

test('isMilestoneLevel should return true for milestone levels', () => {
  assert(skillMasteryService.isMilestoneLevel(10) === true);
  assert(skillMasteryService.isMilestoneLevel(25) === true);
  assert(skillMasteryService.isMilestoneLevel(50) === true);
  assert(skillMasteryService.isMilestoneLevel(75) === true);
  assert(skillMasteryService.isMilestoneLevel(100) === true);
});

test('isMilestoneLevel should return false for non-milestone levels', () => {
  assert(skillMasteryService.isMilestoneLevel(1) === false);
  assert(skillMasteryService.isMilestoneLevel(9) === false);
  assert(skillMasteryService.isMilestoneLevel(11) === false);
  assert(skillMasteryService.isMilestoneLevel(26) === false);
  assert(skillMasteryService.isMilestoneLevel(99) === false);
});

// ============================================
// Bonus Calculation Tests
// ============================================

console.log('\n=== Bonus Calculation Tests ===');

test('getSkillCategory should return correct category for combat skills', () => {
  assertEqual(skillMasteryService.getSkillCategory('swords'), 'combat');
  assertEqual(skillMasteryService.getSkillCategory('bows'), 'combat');
  assertEqual(skillMasteryService.getSkillCategory('defense'), 'combat');
});

test('getSkillCategory should return correct category for crafting skills', () => {
  assertEqual(skillMasteryService.getSkillCategory('blacksmithing'), 'crafting');
  assertEqual(skillMasteryService.getSkillCategory('alchemy'), 'crafting');
  assertEqual(skillMasteryService.getSkillCategory('cooking'), 'crafting');
});

test('getSkillCategory should return correct category for gathering skills', () => {
  assertEqual(skillMasteryService.getSkillCategory('mining'), 'gathering');
  assertEqual(skillMasteryService.getSkillCategory('herbalism'), 'gathering');
  assertEqual(skillMasteryService.getSkillCategory('fishing'), 'gathering');
});

test('getSkillCategory should return correct category for magic skills', () => {
  assertEqual(skillMasteryService.getSkillCategory('fire_magic'), 'magic');
  assertEqual(skillMasteryService.getSkillCategory('healing_magic'), 'magic');
});

test('getSkillCategory should return correct category for utility skills', () => {
  assertEqual(skillMasteryService.getSkillCategory('lockpicking'), 'utility');
  assertEqual(skillMasteryService.getSkillCategory('stealth'), 'utility');
});

test('getSkillCategory should return null for invalid skill', () => {
  assertEqual(skillMasteryService.getSkillCategory('invalid_skill'), null);
  assertEqual(skillMasteryService.getSkillCategory(null), null);
  assertEqual(skillMasteryService.getSkillCategory(''), null);
});

test('getMilestoneBonuses should return bonuses for combat at milestone 10', () => {
  const bonuses = skillMasteryService.getMilestoneBonuses('combat', 10);
  assert(bonuses.length >= 2, 'Should have at least 2 bonuses');
  assert(bonuses.some(b => b.type === 'damage'), 'Should include damage bonus');
  assert(bonuses.some(b => b.type === 'crit_chance'), 'Should include crit_chance bonus');
  assert(bonuses[0].milestone === 10, 'Should include milestone');
  assert(bonuses[0].tier === 'Apprentice', 'Should include tier name');
});

test('getMilestoneBonuses should return more bonuses at higher milestones', () => {
  const bonuses10 = skillMasteryService.getMilestoneBonuses('combat', 10);
  const bonuses100 = skillMasteryService.getMilestoneBonuses('combat', 100);
  assert(bonuses100.length > bonuses10.length, 'Higher milestones should have more bonuses');
});

test('getMilestoneBonuses should return empty array for invalid category', () => {
  assertArrayEqual(skillMasteryService.getMilestoneBonuses('invalid', 10), []);
});

test('getMilestoneBonuses should return empty array for invalid milestone', () => {
  assertArrayEqual(skillMasteryService.getMilestoneBonuses('combat', 15), []);
});

test('getSkillBonuses should return empty bonuses for level below 10', () => {
  const result = skillMasteryService.getSkillBonuses('swords', 5);
  assertArrayEqual(result.milestones, []);
  assertEqual(Object.keys(result.totalBonuses).length, 0);
  assertEqual(result.nextMilestone, 10);
  assertEqual(result.levelsToNext, 5);
});

test('getSkillBonuses should return bonuses for combat skill at level 10', () => {
  const result = skillMasteryService.getSkillBonuses('swords', 10);
  assertEqual(result.skillName, 'swords');
  assertEqual(result.skillLevel, 10);
  assertEqual(result.category, 'combat');
  assertArrayEqual(result.milestones, [10]);
  assertEqual(result.highestMilestone, 10);
  assertEqual(result.highestTier, 'Apprentice');
  assertEqual(result.nextMilestone, 25);
  assert(result.totalBonuses.damage !== undefined, 'Should have damage bonus');
});

test('getSkillBonuses should return cumulative bonuses at higher levels', () => {
  const result = skillMasteryService.getSkillBonuses('swords', 50);
  assertArrayEqual(result.milestones, [10, 25, 50]);
  assertEqual(result.highestMilestone, 50);
  assertEqual(result.highestTier, 'Expert');
  // Higher milestone gives higher bonus values
  assert(result.totalBonuses.damage.value >= 15, 'Should have 15%+ damage at level 50');
});

test('getSkillBonuses should return null for invalid skill', () => {
  const result = skillMasteryService.getSkillBonuses('invalid_skill', 50);
  assertEqual(result.category, null);
  assertArrayEqual(result.milestones, []);
});

test('getBonusValue should return correct bonus value for skill', () => {
  const damage = skillMasteryService.getBonusValue('swords', 50, 'damage');
  assert(damage >= 15, 'Should return damage bonus for level 50');
});

test('getBonusValue should return 0 for non-existent bonus', () => {
  const value = skillMasteryService.getBonusValue('swords', 50, 'nonexistent');
  assertEqual(value, 0);
});

test('getBonusValue should return 0 for skill below milestone', () => {
  const value = skillMasteryService.getBonusValue('swords', 5, 'damage');
  assertEqual(value, 0);
});

test('applyBonus should increase base value correctly', () => {
  const result = skillMasteryService.applyBonus(100, 10, false);
  // Use Math.round to handle floating point precision
  assertEqual(Math.round(result), 110);
});

test('applyBonus should reduce base value when isReduction is true', () => {
  const result = skillMasteryService.applyBonus(100, 10, true);
  assertEqual(result, 90);
});

test('applyBonus should handle zero bonus', () => {
  const result = skillMasteryService.applyBonus(100, 0, false);
  assertEqual(result, 100);
});

test('applyBonus should not go below zero for reductions', () => {
  const result = skillMasteryService.applyBonus(10, 200, true);
  assertEqual(result, 0);
});

// ============================================
// Achievement Detection Tests
// ============================================

console.log('\n=== Achievement Detection Tests ===');

test('getNewlyAchievedMilestones should return empty for no level change', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(5, 5), []);
});

test('getNewlyAchievedMilestones should return empty for level decrease', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(15, 10), []);
});

test('getNewlyAchievedMilestones should return empty when not crossing milestone', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(5, 9), []);
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(11, 15), []);
});

test('getNewlyAchievedMilestones should return milestone when crossing exactly', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(9, 10), [10]);
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(24, 25), [25]);
});

test('getNewlyAchievedMilestones should return milestone when jumping past', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(5, 15), [10]);
});

test('getNewlyAchievedMilestones should return multiple milestones for large jumps', () => {
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(5, 30), [10, 25]);
  assertArrayEqual(skillMasteryService.getNewlyAchievedMilestones(1, 100), [10, 25, 50, 75, 100]);
});

test('generateMilestoneNotification should create notification object', () => {
  const notification = skillMasteryService.generateMilestoneNotification('swords', 10, 'combat');
  assertEqual(notification.type, 'mastery_milestone');
  assertEqual(notification.skillName, 'swords');
  assertEqual(notification.milestone, 10);
  assertEqual(notification.tier, 'Apprentice');
  assertEqual(notification.category, 'combat');
  assert(notification.message.includes('Apprentice'), 'Message should mention tier');
  assert(notification.message.includes('Swords'), 'Message should mention skill');
  assert(notification.bonuses.length > 0, 'Should have bonuses');
  assert(notification.bonusMessage.length > 0, 'Should have bonus message');
});

test('processSkillLevelUp should return no achievement for non-milestone level up', () => {
  const result = skillMasteryService.processSkillLevelUp('swords', 5, 8);
  assertEqual(result.achievedMilestone, false);
  assertArrayEqual(result.milestones, []);
  assertArrayEqual(result.notifications, []);
});

test('processSkillLevelUp should detect single milestone achievement', () => {
  const result = skillMasteryService.processSkillLevelUp('swords', 9, 10);
  assertEqual(result.achievedMilestone, true);
  assertArrayEqual(result.milestones, [10]);
  assertEqual(result.highestNew, 10);
  assertEqual(result.notifications.length, 1);
  assertEqual(result.notifications[0].milestone, 10);
});

test('processSkillLevelUp should detect multiple milestone achievements', () => {
  const result = skillMasteryService.processSkillLevelUp('swords', 9, 30);
  assertEqual(result.achievedMilestone, true);
  assertArrayEqual(result.milestones, [10, 25]);
  assertEqual(result.highestNew, 25);
  assertEqual(result.notifications.length, 2);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n=== Formatting Tests ===');

test('formatSkillMastery should show no mastery for low level', () => {
  const result = skillMasteryService.formatSkillMastery('swords', 5);
  assert(result.includes('No mastery yet'), 'Should indicate no mastery');
  assert(result.includes('5 levels to Apprentice'), 'Should show levels to next');
});

test('formatSkillMastery should show mastery info for skilled character', () => {
  const result = skillMasteryService.formatSkillMastery('swords', 50);
  assert(result.includes('Expert Mastery'), 'Should show tier');
  assert(result.includes('Active Bonuses'), 'Should show bonuses');
  assert(result.includes('Next:'), 'Should show next milestone');
});

test('formatSkillMastery should show max mastery at level 100', () => {
  const result = skillMasteryService.formatSkillMastery('swords', 100);
  assert(result.includes('Grandmaster Mastery'), 'Should show grandmaster');
  assert(result.includes('Maximum mastery achieved'), 'Should indicate max');
});

test('formatMilestoneAchievement should create readable message', () => {
  const notification = skillMasteryService.generateMilestoneNotification('swords', 25, 'combat');
  const result = skillMasteryService.formatMilestoneAchievement(notification);
  assert(result.includes('★'), 'Should have decorations');
  assert(result.includes('Journeyman'), 'Should include tier');
  assert(result.includes('New Bonuses Unlocked'), 'Should mention bonuses');
});

test('formatBonusSummary should return "No mastery bonuses" for low level', () => {
  const result = skillMasteryService.formatBonusSummary('swords', 5);
  assertEqual(result, 'No mastery bonuses');
});

test('formatBonusSummary should return bonus descriptions for skilled character', () => {
  const result = skillMasteryService.formatBonusSummary('swords', 50);
  assert(result.includes('%'), 'Should include percentage values');
  assert(result.length > 10, 'Should have content');
});

// ============================================
// Category-Specific Bonus Tests
// ============================================

console.log('\n=== Category-Specific Bonus Tests ===');

test('Combat skills should have damage and crit bonuses', () => {
  const bonuses = skillMasteryService.getSkillBonuses('swords', 100);
  assert(bonuses.totalBonuses.damage !== undefined, 'Should have damage');
  assert(bonuses.totalBonuses.crit_chance !== undefined, 'Should have crit');
  assert(bonuses.totalBonuses.speed !== undefined, 'Should have speed');
});

test('Crafting skills should have quality and success rate bonuses', () => {
  const bonuses = skillMasteryService.getSkillBonuses('blacksmithing', 100);
  assert(bonuses.totalBonuses.quality !== undefined, 'Should have quality');
  assert(bonuses.totalBonuses.success_rate !== undefined, 'Should have success_rate');
  assert(bonuses.totalBonuses.efficiency !== undefined, 'Should have efficiency');
});

test('Gathering skills should have yield bonuses', () => {
  const bonuses = skillMasteryService.getSkillBonuses('mining', 100);
  assert(bonuses.totalBonuses.yield !== undefined, 'Should have yield');
  assert(bonuses.totalBonuses.success_rate !== undefined, 'Should have success_rate');
});

test('Magic skills should have potency bonuses', () => {
  const bonuses = skillMasteryService.getSkillBonuses('fire_magic', 100);
  assert(bonuses.totalBonuses.potency !== undefined, 'Should have potency');
  assert(bonuses.totalBonuses.crit_chance !== undefined, 'Should have crit');
  assert(bonuses.totalBonuses.efficiency !== undefined, 'Should have efficiency');
});

test('Utility skills should have success rate bonuses', () => {
  const bonuses = skillMasteryService.getSkillBonuses('lockpicking', 100);
  assert(bonuses.totalBonuses.success_rate !== undefined, 'Should have success_rate');
  assert(bonuses.totalBonuses.efficiency !== undefined, 'Should have efficiency');
});

test('All level 100 skills should have experience bonus', () => {
  const combatBonuses = skillMasteryService.getSkillBonuses('swords', 100);
  const craftingBonuses = skillMasteryService.getSkillBonuses('blacksmithing', 100);
  const gatheringBonuses = skillMasteryService.getSkillBonuses('mining', 100);
  const magicBonuses = skillMasteryService.getSkillBonuses('fire_magic', 100);
  const utilityBonuses = skillMasteryService.getSkillBonuses('lockpicking', 100);

  assert(combatBonuses.totalBonuses.experience !== undefined, 'Combat should have exp bonus');
  assert(craftingBonuses.totalBonuses.experience !== undefined, 'Crafting should have exp bonus');
  assert(gatheringBonuses.totalBonuses.experience !== undefined, 'Gathering should have exp bonus');
  assert(magicBonuses.totalBonuses.experience !== undefined, 'Magic should have exp bonus');
  assert(utilityBonuses.totalBonuses.experience !== undefined, 'Utility should have exp bonus');
});

// ============================================
// Edge Cases
// ============================================

console.log('\n=== Edge Case Tests ===');

test('getSkillBonuses should handle null skillName', () => {
  const result = skillMasteryService.getSkillBonuses(null, 50);
  assertEqual(result.category, null);
  assertArrayEqual(result.milestones, []);
});

test('getSkillBonuses should handle undefined skillLevel', () => {
  const result = skillMasteryService.getSkillBonuses('swords', undefined);
  assertEqual(result.skillLevel, 1);
  assertArrayEqual(result.milestones, []);
});

test('getSkillBonuses should handle negative skillLevel', () => {
  const result = skillMasteryService.getSkillBonuses('swords', -5);
  assertArrayEqual(result.milestones, []);
});

test('getHighestMilestoneReached should handle edge cases', () => {
  assertEqual(skillMasteryService.getHighestMilestoneReached(null), null);
  assertEqual(skillMasteryService.getHighestMilestoneReached(0), null);
  assertEqual(skillMasteryService.getHighestMilestoneReached(-1), null);
});

test('getMilestonesReached should handle edge cases', () => {
  assertArrayEqual(skillMasteryService.getMilestonesReached(null), []);
  assertArrayEqual(skillMasteryService.getMilestonesReached(0), []);
  assertArrayEqual(skillMasteryService.getMilestonesReached(-1), []);
});

test('getNextMilestone should handle edge cases', () => {
  assertEqual(skillMasteryService.getNextMilestone(null), 10);
  assertEqual(skillMasteryService.getNextMilestone(0), 10);
});

test('Bonuses should increase with higher milestones', () => {
  const bonus10 = skillMasteryService.getSkillBonuses('swords', 10).totalBonuses.damage.value;
  const bonus25 = skillMasteryService.getSkillBonuses('swords', 25).totalBonuses.damage.value;
  const bonus50 = skillMasteryService.getSkillBonuses('swords', 50).totalBonuses.damage.value;
  const bonus75 = skillMasteryService.getSkillBonuses('swords', 75).totalBonuses.damage.value;
  const bonus100 = skillMasteryService.getSkillBonuses('swords', 100).totalBonuses.damage.value;

  assert(bonus25 > bonus10, 'Level 25 bonus should be higher than level 10');
  assert(bonus50 > bonus25, 'Level 50 bonus should be higher than level 25');
  assert(bonus75 > bonus50, 'Level 75 bonus should be higher than level 50');
  assert(bonus100 > bonus75, 'Level 100 bonus should be higher than level 75');
});

// ============================================
// Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsFailed}`);
console.log(`Total: ${testsPassed + testsFailed}`);

if (testsFailed > 0) {
  process.exit(1);
}
