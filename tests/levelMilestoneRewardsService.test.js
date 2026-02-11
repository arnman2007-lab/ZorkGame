/**
 * Level Milestone Rewards Service Tests
 * Tests for milestone rewards (abilities, passive bonuses) at milestone levels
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

// Async test function
async function testAsync(name, fn) {
  try {
    await fn();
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

// Deep equality check
function assertDeepEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(message || `Expected ${expectedStr} but got ${actualStr}`);
  }
}

// ============================================
// Import module
// ============================================

const levelMilestoneRewardsService = require('../server/services/levelMilestoneRewardsService');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Level Milestone Rewards Service Tests ===\n');

// ============================================
// Constants Tests
// ============================================

console.log('Constants:');

test('REWARD_TYPES contains expected types', () => {
  assert(levelMilestoneRewardsService.REWARD_TYPES.ABILITY === 'ability', 'ABILITY should be "ability"');
  assert(levelMilestoneRewardsService.REWARD_TYPES.PASSIVE_BONUS === 'passive_bonus', 'PASSIVE_BONUS should be "passive_bonus"');
  assert(levelMilestoneRewardsService.REWARD_TYPES.STAT_BOOST === 'stat_boost', 'STAT_BOOST should be "stat_boost"');
  assert(levelMilestoneRewardsService.REWARD_TYPES.SPECIAL_UNLOCK === 'special_unlock', 'SPECIAL_UNLOCK should be "special_unlock"');
});

test('MILESTONE_LEVELS contains expected levels', () => {
  const levels = levelMilestoneRewardsService.MILESTONE_LEVELS;
  assertDeepEqual(levels, [10, 25, 50, 75, 100], 'MILESTONE_LEVELS should be [10, 25, 50, 75, 100]');
});

test('CLASS_MILESTONE_ABILITIES contains all classes', () => {
  const classes = Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES);
  assert(classes.includes('Warrior'), 'Should include Warrior');
  assert(classes.includes('Mage'), 'Should include Mage');
  assert(classes.includes('Rogue'), 'Should include Rogue');
  assert(classes.includes('Cleric'), 'Should include Cleric');
  assert(classes.includes('Ranger'), 'Should include Ranger');
  assert(classes.includes('Paladin'), 'Should include Paladin');
  assert(classes.includes('Necromancer'), 'Should include Necromancer');
  assert(classes.includes('Bard'), 'Should include Bard');
  assert(classes.includes('Monk'), 'Should include Monk');
});

test('Each class has abilities at all milestone levels', () => {
  const milestoneLevels = [10, 25, 50, 75, 100];
  for (const className of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES)) {
    for (const level of milestoneLevels) {
      const ability = levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className][level];
      assert(ability, `${className} should have ability at level ${level}`);
      assert(ability.id, `${className} level ${level} ability should have id`);
      assert(ability.name, `${className} level ${level} ability should have name`);
      assert(ability.description, `${className} level ${level} ability should have description`);
    }
  }
});

test('UNIVERSAL_MILESTONE_BONUSES contains bonuses at all milestone levels', () => {
  const milestoneLevels = [10, 25, 50, 75, 100];
  for (const level of milestoneLevels) {
    const bonus = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[level];
    assert(bonus, `Should have bonus at level ${level}`);
    assert(bonus.id, `Bonus at level ${level} should have id`);
    assert(bonus.name, `Bonus at level ${level} should have name`);
    assert(bonus.effects, `Bonus at level ${level} should have effects`);
  }
});

// ============================================
// Reward Lookup Tests
// ============================================

console.log('\nReward Lookup:');

test('getMilestoneRewards returns ability and passive bonus for valid milestone', () => {
  const rewards = levelMilestoneRewardsService.getMilestoneRewards('Warrior', 10);
  assert(rewards.length === 2, 'Should return 2 rewards (ability + passive)');
  assert(rewards[0].id === 'warrior_cleave', 'First reward should be warrior_cleave');
  assert(rewards[0].rewardType === 'ability', 'First reward type should be ability');
  assert(rewards[1].id === 'milestone_10_veteran', 'Second reward should be milestone_10_veteran');
  assert(rewards[1].rewardType === 'passive_bonus', 'Second reward type should be passive_bonus');
});

test('getMilestoneRewards returns empty array for non-milestone level', () => {
  const rewards = levelMilestoneRewardsService.getMilestoneRewards('Warrior', 15);
  assert(rewards.length === 0, 'Should return empty array for non-milestone level');
});

test('getMilestoneRewards handles case-insensitive class names', () => {
  const rewards1 = levelMilestoneRewardsService.getMilestoneRewards('WARRIOR', 10);
  const rewards2 = levelMilestoneRewardsService.getMilestoneRewards('warrior', 10);
  const rewards3 = levelMilestoneRewardsService.getMilestoneRewards('Warrior', 10);
  assert(rewards1.length === 2, 'Should return 2 rewards for WARRIOR');
  assert(rewards2.length === 2, 'Should return 2 rewards for warrior');
  assert(rewards3.length === 2, 'Should return 2 rewards for Warrior');
});

test('getMilestoneRewards returns only universal bonus for invalid class', () => {
  const rewards = levelMilestoneRewardsService.getMilestoneRewards('InvalidClass', 10);
  assert(rewards.length === 1, 'Should return only 1 reward (universal bonus)');
  assert(rewards[0].rewardType === 'passive_bonus', 'Only reward should be passive bonus');
});

test('getAllAvailableRewards returns all rewards up to specified level', () => {
  const rewards = levelMilestoneRewardsService.getAllAvailableRewards('Mage', 25);
  // Level 10: 1 ability + 1 passive, Level 25: 1 ability + 1 passive
  assert(rewards.length === 4, 'Should return 4 rewards for level 25');
});

test('getAllAvailableRewards returns no rewards for level 1', () => {
  const rewards = levelMilestoneRewardsService.getAllAvailableRewards('Mage', 1);
  assert(rewards.length === 0, 'Should return 0 rewards for level 1');
});

test('getAllAvailableRewards returns all rewards for level 100', () => {
  const rewards = levelMilestoneRewardsService.getAllAvailableRewards('Warrior', 100);
  // 5 milestones * 2 rewards each = 10 total
  assert(rewards.length === 10, 'Should return 10 rewards for level 100');
});

test('getMilestoneAbilityById returns ability with class and milestone level', () => {
  const ability = levelMilestoneRewardsService.getMilestoneAbilityById('warrior_cleave');
  assert(ability, 'Should find warrior_cleave');
  assert(ability.name === 'Cleave', 'Name should be Cleave');
  assert(ability.className === 'Warrior', 'className should be Warrior');
  assert(ability.milestoneLevel === 10, 'milestoneLevel should be 10');
});

test('getMilestoneAbilityById returns null for invalid ID', () => {
  const ability = levelMilestoneRewardsService.getMilestoneAbilityById('invalid_ability');
  assert(ability === null, 'Should return null for invalid ability');
});

test('getMilestoneAbilityById finds abilities from all classes', () => {
  const mageAbility = levelMilestoneRewardsService.getMilestoneAbilityById('mage_meteor');
  assert(mageAbility.className === 'Mage', 'Should find mage_meteor from Mage class');
  assert(mageAbility.milestoneLevel === 50, 'mage_meteor should be at level 50');

  const rogueAbility = levelMilestoneRewardsService.getMilestoneAbilityById('rogue_assassination');
  assert(rogueAbility.className === 'Rogue', 'Should find rogue_assassination from Rogue class');
  assert(rogueAbility.milestoneLevel === 100, 'rogue_assassination should be at level 100');
});

test('getClassMilestoneAbilities returns all milestone abilities for a class', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('Paladin');
  assert(abilities.length === 5, 'Should return 5 abilities (one per milestone)');
  const levels = abilities.map(a => a.milestoneLevel);
  assertDeepEqual(levels, [10, 25, 50, 75, 100], 'Abilities should be at all milestone levels');
});

test('getClassMilestoneAbilities returns empty array for invalid class', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('InvalidClass');
  assert(abilities.length === 0, 'Should return empty array for invalid class');
});

test('getClassMilestoneAbilities includes rewardType in results', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('Monk');
  for (const ability of abilities) {
    assert(ability.rewardType === 'ability', 'All abilities should have rewardType "ability"');
  }
});

// ============================================
// Utility Function Tests
// ============================================

console.log('\nUtility Functions:');

test('getMilestoneLevels returns copy of milestone levels', () => {
  const levels = levelMilestoneRewardsService.getMilestoneLevels();
  assertDeepEqual(levels, [10, 25, 50, 75, 100], 'Should return [10, 25, 50, 75, 100]');

  // Verify it's a copy
  levels.push(200);
  const levelsAgain = levelMilestoneRewardsService.getMilestoneLevels();
  assert(levelsAgain.length === 5, 'Original array should not be modified');
});

test('isMilestoneLevel returns true for milestone levels', () => {
  assert(levelMilestoneRewardsService.isMilestoneLevel(10), '10 should be milestone');
  assert(levelMilestoneRewardsService.isMilestoneLevel(25), '25 should be milestone');
  assert(levelMilestoneRewardsService.isMilestoneLevel(50), '50 should be milestone');
  assert(levelMilestoneRewardsService.isMilestoneLevel(75), '75 should be milestone');
  assert(levelMilestoneRewardsService.isMilestoneLevel(100), '100 should be milestone');
});

test('isMilestoneLevel returns false for non-milestone levels', () => {
  assert(!levelMilestoneRewardsService.isMilestoneLevel(1), '1 should not be milestone');
  assert(!levelMilestoneRewardsService.isMilestoneLevel(15), '15 should not be milestone');
  assert(!levelMilestoneRewardsService.isMilestoneLevel(99), '99 should not be milestone');
});

test('getNextMilestoneLevel returns next milestone level', () => {
  assert(levelMilestoneRewardsService.getNextMilestoneLevel(1) === 10, 'Next milestone after 1 should be 10');
  assert(levelMilestoneRewardsService.getNextMilestoneLevel(10) === 25, 'Next milestone after 10 should be 25');
  assert(levelMilestoneRewardsService.getNextMilestoneLevel(50) === 75, 'Next milestone after 50 should be 75');
});

test('getNextMilestoneLevel returns null at max level', () => {
  assert(levelMilestoneRewardsService.getNextMilestoneLevel(100) === null, 'No next milestone after 100');
  assert(levelMilestoneRewardsService.getNextMilestoneLevel(150) === null, 'No next milestone after 150');
});

test('getClassesWithMilestoneAbilities returns all classes', () => {
  const classes = levelMilestoneRewardsService.getClassesWithMilestoneAbilities();
  assert(classes.length === 9, 'Should return 9 classes');
  assert(classes.includes('Warrior'), 'Should include Warrior');
  assert(classes.includes('Mage'), 'Should include Mage');
  assert(classes.includes('Monk'), 'Should include Monk');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\nFormatting Functions:');

test('formatMilestoneRewardsNotification formats rewards notification correctly', () => {
  const grantResult = {
    rewardsGranted: [
      { milestoneLevel: 10, rewardType: 'ability', id: 'warrior_cleave', name: 'Cleave', description: 'A sweeping attack' },
      { milestoneLevel: 10, rewardType: 'passive_bonus', id: 'milestone_10_veteran', name: 'Veteran', description: '+5% exp' }
    ]
  };

  const formatted = levelMilestoneRewardsService.formatMilestoneRewardsNotification(grantResult);

  assert(formatted.includes('MILESTONE REWARDS UNLOCKED'), 'Should contain header');
  assert(formatted.includes('Level 10'), 'Should contain level');
  assert(formatted.includes('Cleave'), 'Should contain ability name');
  assert(formatted.includes('NEW ABILITY'), 'Should contain ability label');
  assert(formatted.includes('PASSIVE BONUS'), 'Should contain passive label');
});

test('formatMilestoneRewardsNotification returns empty string for no rewards', () => {
  const formatted = levelMilestoneRewardsService.formatMilestoneRewardsNotification({ rewardsGranted: [] });
  assert(formatted === '', 'Should return empty string');
});

test('formatMilestoneRewardsNotification returns empty string for null result', () => {
  const formatted = levelMilestoneRewardsService.formatMilestoneRewardsNotification(null);
  assert(formatted === '', 'Should return empty string');
});

test('formatMilestoneAbility formats ability correctly', () => {
  const ability = {
    milestoneLevel: 10,
    name: 'Cleave',
    description: 'A sweeping attack',
    manaCost: 25,
    cooldown: 3
  };

  const formatted = levelMilestoneRewardsService.formatMilestoneAbility(ability);

  assert(formatted.includes('[Level 10]'), 'Should contain level');
  assert(formatted.includes('Cleave'), 'Should contain name');
  assert(formatted.includes('A sweeping attack'), 'Should contain description');
  assert(formatted.includes('Mana: 25'), 'Should contain mana cost');
  assert(formatted.includes('Cooldown: 3 turns'), 'Should contain cooldown');
});

test('formatClassMilestoneAbilities formats all class abilities', () => {
  const formatted = levelMilestoneRewardsService.formatClassMilestoneAbilities('Warrior', 25);

  assert(formatted.includes('Warrior Milestone Abilities'), 'Should contain header');
  assert(formatted.includes('Cleave'), 'Should contain Level 10 ability');
  assert(formatted.includes('Berserker Rage'), 'Should contain Level 25 ability');
  assert(formatted.includes('[LOCKED]'), 'Should mark locked abilities');
});

test('formatClassMilestoneAbilities returns message for invalid class', () => {
  const formatted = levelMilestoneRewardsService.formatClassMilestoneAbilities('InvalidClass');
  assert(formatted.includes('No milestone abilities found'), 'Should contain not found message');
});

test('formatPassiveBonuses formats passive bonuses correctly', () => {
  const bonusResult = {
    success: true,
    bonuses: {
      expBonus: 0.05,
      maxHealthBonus: 0.05,
      critBonus: 10,
      maxManaBonus: 0,
      damageBonus: 0,
      damageReduction: 0,
      allStatsBonus: 0
    }
  };

  const formatted = levelMilestoneRewardsService.formatPassiveBonuses(bonusResult);

  assert(formatted.includes('Milestone Passive Bonuses'), 'Should contain header');
  assert(formatted.includes('Experience Bonus: +5%'), 'Should contain exp bonus');
  assert(formatted.includes('Max Health Bonus: +5%'), 'Should contain health bonus');
  assert(formatted.includes('Critical Strike Chance: +10%'), 'Should contain crit bonus');
});

test('formatPassiveBonuses shows message for no bonuses', () => {
  const bonusResult = {
    success: true,
    bonuses: {
      expBonus: 0,
      maxHealthBonus: 0,
      maxManaBonus: 0,
      critBonus: 0,
      damageBonus: 0,
      damageReduction: 0,
      allStatsBonus: 0
    }
  };

  const formatted = levelMilestoneRewardsService.formatPassiveBonuses(bonusResult);
  assert(formatted.includes('No passive bonuses unlocked yet'), 'Should contain no bonuses message');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\nConfiguration:');

test('configure updates config', () => {
  levelMilestoneRewardsService.configure({ enableNotifications: false });
  const config = levelMilestoneRewardsService.getConfig();
  assert(config.enableNotifications === false, 'enableNotifications should be false');
});

test('reset restores default config', () => {
  levelMilestoneRewardsService.configure({ enableNotifications: false });
  levelMilestoneRewardsService.reset();
  const config = levelMilestoneRewardsService.getConfig();
  assert(config.enableNotifications === true, 'enableNotifications should be true after reset');
});

// ============================================
// Ability Content Validation Tests
// ============================================

console.log('\nAbility Content Validation:');

test('all abilities have required properties', () => {
  const requiredProps = ['id', 'name', 'description', 'type', 'target', 'manaCost', 'cooldown', 'effects'];

  for (const className of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES)) {
    for (const level of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className])) {
      const ability = levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className][level];

      for (const prop of requiredProps) {
        assert(ability[prop] !== undefined, `${className} level ${level} ability missing ${prop}`);
      }
    }
  }
});

test('all ability IDs are unique', () => {
  const ids = new Set();

  for (const className of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES)) {
    for (const level of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className])) {
      const ability = levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className][level];
      assert(!ids.has(ability.id), `Duplicate ability ID: ${ability.id}`);
      ids.add(ability.id);
    }
  }
});

test('ability IDs follow naming convention', () => {
  for (const className of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES)) {
    for (const level of Object.keys(levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className])) {
      const ability = levelMilestoneRewardsService.CLASS_MILESTONE_ABILITIES[className][level];
      // ID should be lowercase with underscores
      assert(/^[a-z]+_[a-z_]+$/.test(ability.id), `${ability.id} should follow naming convention`);
    }
  }
});

test('all Warrior milestone abilities exist and are valid', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('Warrior');
  const abilityNames = abilities.map(a => a.name);

  assert(abilityNames.includes('Cleave'), 'Should have Cleave');
  assert(abilityNames.includes('Berserker Rage'), 'Should have Berserker Rage');
  assert(abilityNames.includes('Execute'), 'Should have Execute');
  assert(abilityNames.includes('Battle Stance'), 'Should have Battle Stance');
  assert(abilityNames.includes("Titan's Grip"), "Should have Titan's Grip");
});

test('all Mage milestone abilities exist and are valid', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('Mage');
  const abilityNames = abilities.map(a => a.name);

  assert(abilityNames.includes('Ice Lance'), 'Should have Ice Lance');
  assert(abilityNames.includes('Mana Shield'), 'Should have Mana Shield');
  assert(abilityNames.includes('Meteor'), 'Should have Meteor');
  assert(abilityNames.includes('Time Warp'), 'Should have Time Warp');
  assert(abilityNames.includes('Arcane Apocalypse'), 'Should have Arcane Apocalypse');
});

test('all Rogue milestone abilities exist and are valid', () => {
  const abilities = levelMilestoneRewardsService.getClassMilestoneAbilities('Rogue');
  const abilityNames = abilities.map(a => a.name);

  assert(abilityNames.includes('Shadow Step'), 'Should have Shadow Step');
  assert(abilityNames.includes('Kidney Shot'), 'Should have Kidney Shot');
  assert(abilityNames.includes('Death Mark'), 'Should have Death Mark');
  assert(abilityNames.includes('Cloak of Shadows'), 'Should have Cloak of Shadows');
  assert(abilityNames.includes('Assassination'), 'Should have Assassination');
});

test('universal milestone bonuses have cumulative effects', () => {
  const level10 = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[10];
  const level25 = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[25];
  const level50 = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[50];
  const level75 = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[75];
  const level100 = levelMilestoneRewardsService.UNIVERSAL_MILESTONE_BONUSES[100];

  assert(level10.effects.expBonus === 0.05, 'Level 10 should give 5% exp bonus');
  assert(level25.effects.maxHealthBonus === 0.05, 'Level 25 should give 5% max health bonus');
  assert(level50.effects.critBonus === 10, 'Level 50 should give 10% crit bonus');
  assert(level75.effects.damageBonus === 0.05, 'Level 75 should give 5% damage bonus');
  assert(level100.effects.allStatsBonus === 0.10, 'Level 100 should give 10% all stats bonus');
});

// ============================================
// Database Helper Validation Tests (no actual DB calls)
// ============================================

console.log('\nDatabase Helpers:');

test('hasClaimedReward returns false for invalid parameters', async () => {
  const result1 = await levelMilestoneRewardsService.hasClaimedReward(null, 'test');
  const result2 = await levelMilestoneRewardsService.hasClaimedReward(1, null);
  assert(result1 === false, 'Should return false for null characterId');
  assert(result2 === false, 'Should return false for null rewardId');
});

test('getClaimedRewards returns empty array for invalid character ID', async () => {
  const rewards = await levelMilestoneRewardsService.getClaimedRewards(null);
  assert(Array.isArray(rewards) && rewards.length === 0, 'Should return empty array');
});

test('recordClaimedReward returns false for invalid parameters', async () => {
  const result1 = await levelMilestoneRewardsService.recordClaimedReward(null, 'test', 'ability', 10);
  const result2 = await levelMilestoneRewardsService.recordClaimedReward(1, null, 'ability', 10);
  assert(result1 === false, 'Should return false for null characterId');
  assert(result2 === false, 'Should return false for null rewardId');
});

test('grantMilestoneRewards returns error for invalid parameters', async () => {
  const result1 = await levelMilestoneRewardsService.grantMilestoneRewards(null, 'Warrior', 9, 10);
  const result2 = await levelMilestoneRewardsService.grantMilestoneRewards(1, 'Warrior', 10, 10);
  const result3 = await levelMilestoneRewardsService.grantMilestoneRewards(1, 'Warrior', 10, 5);

  assert(result1.success === false, 'Should fail for null characterId');
  assert(result2.success === false, 'Should fail when oldLevel == newLevel');
  assert(result3.success === false, 'Should fail when oldLevel > newLevel');
});

test('hasAbilityAccess returns error for invalid parameters', async () => {
  const result1 = await levelMilestoneRewardsService.hasAbilityAccess(null, 'test');
  const result2 = await levelMilestoneRewardsService.hasAbilityAccess(1, null);

  assert(result1.hasAccess === false, 'Should return hasAccess false for null characterId');
  assert(result2.hasAccess === false, 'Should return hasAccess false for null abilityId');
});

test('getAvailableAbilities returns error for invalid character ID', async () => {
  const result = await levelMilestoneRewardsService.getAvailableAbilities(null);
  assert(result.success === false, 'Should return success false');
});

test('getActivePassiveBonuses returns error for invalid character ID', async () => {
  const result = await levelMilestoneRewardsService.getActivePassiveBonuses(null);
  assert(result.success === false, 'Should return success false');
});

test('claimMissingRewards returns error for invalid character ID', async () => {
  const result = await levelMilestoneRewardsService.claimMissingRewards(null);
  assert(result.success === false, 'Should return success false');
});

// ============================================
// Print Results
// ============================================

console.log('\n==================================================');
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log('==================================================\n');

if (failed > 0) {
  process.exit(1);
}
