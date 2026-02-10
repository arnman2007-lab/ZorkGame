/**
 * Experience Gain Service Tests
 * Tests for unified experience gain calculator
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

const experienceGainService = require('../server/services/experienceGainService');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Experience Gain Service Tests ===\n');

// ============================================
// Module Exports Tests
// ============================================

console.log('Module Exports:');

test('exports EXP_SOURCES constant', () => {
  assert(experienceGainService.EXP_SOURCES, 'EXP_SOURCES should be exported');
  assert(experienceGainService.EXP_SOURCES.COMBAT === 'combat', 'COMBAT should be "combat"');
  assert(experienceGainService.EXP_SOURCES.QUEST === 'quest', 'QUEST should be "quest"');
  assert(experienceGainService.EXP_SOURCES.CRAFTING === 'crafting', 'CRAFTING should be "crafting"');
});

test('exports EXP_CONFIG constant', () => {
  assert(experienceGainService.EXP_CONFIG, 'EXP_CONFIG should be exported');
  assert(experienceGainService.EXP_CONFIG.combat, 'EXP_CONFIG.combat should exist');
  assert(experienceGainService.EXP_CONFIG.quest, 'EXP_CONFIG.quest should exist');
  assert(experienceGainService.EXP_CONFIG.crafting, 'EXP_CONFIG.crafting should exist');
  assert(experienceGainService.EXP_CONFIG.global, 'EXP_CONFIG.global should exist');
});

test('exports calculateCombatExperience function', () => {
  assert(typeof experienceGainService.calculateCombatExperience === 'function',
    'calculateCombatExperience should be a function');
});

test('exports calculateQuestExperience function', () => {
  assert(typeof experienceGainService.calculateQuestExperience === 'function',
    'calculateQuestExperience should be a function');
});

test('exports calculateCraftingExperience function', () => {
  assert(typeof experienceGainService.calculateCraftingExperience === 'function',
    'calculateCraftingExperience should be a function');
});

test('exports calculateGlobalBonus function', () => {
  assert(typeof experienceGainService.calculateGlobalBonus === 'function',
    'calculateGlobalBonus should be a function');
});

test('exports awardExperience function', () => {
  assert(typeof experienceGainService.awardExperience === 'function',
    'awardExperience should be a function');
});

test('exports awardCombatExperience function', () => {
  assert(typeof experienceGainService.awardCombatExperience === 'function',
    'awardCombatExperience should be a function');
});

test('exports awardQuestExperience function', () => {
  assert(typeof experienceGainService.awardQuestExperience === 'function',
    'awardQuestExperience should be a function');
});

test('exports awardCraftingExperience function', () => {
  assert(typeof experienceGainService.awardCraftingExperience === 'function',
    'awardCraftingExperience should be a function');
});

test('exports previewExperienceGain function', () => {
  assert(typeof experienceGainService.previewExperienceGain === 'function',
    'previewExperienceGain should be a function');
});

test('exports formatting functions', () => {
  assert(typeof experienceGainService.formatExperienceGain === 'function',
    'formatExperienceGain should be a function');
  assert(typeof experienceGainService.formatExperienceGainCompact === 'function',
    'formatExperienceGainCompact should be a function');
});

test('exports configuration functions', () => {
  assert(typeof experienceGainService.getConfig === 'function',
    'getConfig should be a function');
  assert(typeof experienceGainService.setConfig === 'function',
    'setConfig should be a function');
  assert(typeof experienceGainService.resetConfig === 'function',
    'resetConfig should be a function');
});

// ============================================
// Combat Experience Calculator Tests
// ============================================

console.log('\nCombat Experience Calculator:');

test('calculates basic combat experience', () => {
  const result = experienceGainService.calculateCombatExperience({
    playerLevel: 1,
    npcLevel: 1
  });

  assert(result.source === 'combat', 'Source should be combat');
  assert(result.baseExp > 0, 'Base exp should be positive');
  assert(result.totalExp > 0, 'Total exp should be positive');
  assert(result.levelModifier === 1.0, 'Level modifier should be 1.0 for same level');
  assert(result.breakdown, 'Should include breakdown');
});

test('applies bonus for higher level NPC', () => {
  const equalLevel = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5
  });

  const higherNpc = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 10
  });

  assert(higherNpc.levelModifier > 1.0, 'Level modifier should be > 1.0 for higher NPC');
  assert(higherNpc.totalExp > equalLevel.totalExp, 'Higher NPC should give more exp');
});

test('applies penalty for lower level NPC', () => {
  const equalLevel = experienceGainService.calculateCombatExperience({
    playerLevel: 10,
    npcLevel: 10
  });

  const lowerNpc = experienceGainService.calculateCombatExperience({
    playerLevel: 10,
    npcLevel: 5
  });

  assert(lowerNpc.levelModifier < 1.0, 'Level modifier should be < 1.0 for lower NPC');
  assert(lowerNpc.totalExp < equalLevel.totalExp, 'Lower NPC should give less exp');
});

test('caps level bonus at maximum', () => {
  const result = experienceGainService.calculateCombatExperience({
    playerLevel: 1,
    npcLevel: 100
  });

  assert(result.levelModifier <= 2.0, 'Level modifier should be capped at 2.0');
});

test('caps level penalty at minimum', () => {
  const result = experienceGainService.calculateCombatExperience({
    playerLevel: 100,
    npcLevel: 1
  });

  assert(result.levelModifier >= 0.1, 'Level modifier should not go below 0.1');
});

test('applies critical hit bonus', () => {
  const noCrits = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5
  });

  const withCrits = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    combatStats: { criticalHits: 3 }
  });

  assert(withCrits.performanceModifier > 1.0, 'Performance modifier should be > 1.0 with crits');
  assert(withCrits.totalExp > noCrits.totalExp, 'Crits should give more exp');
});

test('applies no damage taken bonus', () => {
  const withDamage = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    combatStats: { damageTaken: 50 }
  });

  const noDamage = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    combatStats: { damageTaken: 0 }
  });

  assert(noDamage.performanceModifier > withDamage.performanceModifier,
    'No damage should give higher modifier');
});

test('applies low health bonus', () => {
  const highHealth = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    combatStats: { healthPercent: 80 }
  });

  const lowHealth = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    combatStats: { healthPercent: 10 }
  });

  assert(lowHealth.performanceModifier > highHealth.performanceModifier,
    'Low health should give higher modifier');
});

test('includes NPC stats in base calculation', () => {
  const weakNpc = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    npcMaxHealth: 50,
    npcAttack: 5
  });

  const strongNpc = experienceGainService.calculateCombatExperience({
    playerLevel: 5,
    npcLevel: 5,
    npcMaxHealth: 200,
    npcAttack: 50
  });

  assert(strongNpc.baseExp > weakNpc.baseExp, 'Stronger NPC should give more base exp');
});

test('enforces minimum experience', () => {
  const result = experienceGainService.calculateCombatExperience({
    playerLevel: 100,
    npcLevel: 1,
    npcMaxHealth: 10,
    npcAttack: 1
  });

  assert(result.totalExp >= 1, 'Experience should be at least 1');
});

test('enforces maximum experience', () => {
  const result = experienceGainService.calculateCombatExperience({
    playerLevel: 1,
    npcLevel: 100,
    npcMaxHealth: 10000,
    npcAttack: 1000,
    combatStats: { criticalHits: 100 }
  });

  assert(result.totalExp <= 10000, 'Experience should not exceed 10000');
});

// ============================================
// Quest Experience Calculator Tests
// ============================================

console.log('\nQuest Experience Calculator:');

test('calculates basic quest experience', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal'
  });

  assert(result.source === 'quest', 'Source should be quest');
  assert(result.baseExp === 100, 'Normal difficulty should give 100 base exp');
  assert(result.totalExp > 0, 'Total exp should be positive');
  assert(result.breakdown, 'Should include breakdown');
});

test('applies difficulty tier multipliers', () => {
  const trivial = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'trivial' });
  const easy = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'easy' });
  const normal = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'normal' });
  const hard = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'hard' });
  const epic = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'epic' });
  const legendary = experienceGainService.calculateQuestExperience({ playerLevel: 10, difficulty: 'legendary' });

  assert(trivial.baseExp === 25, 'Trivial base exp should be 25');
  assert(easy.baseExp === 50, 'Easy base exp should be 50');
  assert(normal.baseExp === 100, 'Normal base exp should be 100');
  assert(hard.baseExp === 200, 'Hard base exp should be 200');
  assert(epic.baseExp === 500, 'Epic base exp should be 500');
  assert(legendary.baseExp === 1000, 'Legendary base exp should be 1000');
});

test('applies first completion bonus', () => {
  const repeat = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    firstCompletion: false
  });

  const firstTime = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    firstCompletion: true
  });

  assert(firstTime.completionBonus > repeat.completionBonus,
    'First completion should have higher bonus');
  assert(firstTime.totalExp > repeat.totalExp,
    'First completion should give more exp');
});

test('applies speed bonus', () => {
  const slow = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    speedBonus: false
  });

  const fast = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    speedBonus: true
  });

  assert(fast.completionBonus > slow.completionBonus,
    'Speed bonus should increase completion bonus');
});

test('applies optional objectives bonus', () => {
  const noOptionals = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    optionalObjectives: 0,
    totalOptionals: 3
  });

  const allOptionals = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    optionalObjectives: 3,
    totalOptionals: 3
  });

  assert(allOptionals.completionBonus > noOptionals.completionBonus,
    'Optional objectives should increase bonus');
});

test('caps optional objectives bonus', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    optionalObjectives: 100,
    totalOptionals: 100
  });

  // Completion bonus should be 1.0 + 0.5 (capped optional) = 1.5
  assert(result.completionBonus <= 2.0, 'Optional bonus should be capped');
});

test('scales with player level', () => {
  // Use levels that won't hit min/max caps
  // Formula: (playerLevel * 10) / 10 = playerLevel
  // Min scale: 0.5, Max scale: 3.0
  // Level 1: scale = 1.0 (above min, below max)
  // Level 2: scale = 2.0 (above min, below max)
  const lowLevel = experienceGainService.calculateQuestExperience({
    playerLevel: 1,
    difficulty: 'normal'
  });

  const highLevel = experienceGainService.calculateQuestExperience({
    playerLevel: 2,
    difficulty: 'normal'
  });

  assert(highLevel.levelScale > lowLevel.levelScale,
    'Higher player level should have higher scale');
  assert(lowLevel.levelScale === 1.0, 'Level 1 should have scale 1.0');
  assert(highLevel.levelScale === 2.0, 'Level 2 should have scale 2.0');
});

test('uses base reward override', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'normal',
    baseReward: 500
  });

  assert(result.baseExp === 500, 'Should use provided base reward');
});

test('enforces minimum experience', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 1,
    difficulty: 'trivial'
  });

  assert(result.totalExp >= 5, 'Quest exp should be at least 5');
});

test('enforces maximum experience', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 100,
    difficulty: 'legendary',
    firstCompletion: true,
    speedBonus: true,
    optionalObjectives: 10,
    totalOptionals: 10,
    bonuses: { restBonus: true, guildBonus: true }
  });

  assert(result.totalExp <= 50000, 'Quest exp should not exceed 50000');
});

// ============================================
// Crafting Experience Calculator Tests
// ============================================

console.log('\nCrafting Experience Calculator:');

test('calculates basic crafting experience', () => {
  const result = experienceGainService.calculateCraftingExperience({
    playerLevel: 10,
    difficulty: 'normal'
  });

  assert(result.source === 'crafting', 'Source should be crafting');
  assert(result.baseExp === 30, 'Normal difficulty should give 30 base exp');
  assert(result.totalExp > 0, 'Total exp should be positive');
  assert(result.breakdown, 'Should include breakdown');
});

test('applies difficulty tier multipliers', () => {
  const trivial = experienceGainService.calculateCraftingExperience({ difficulty: 'trivial' });
  const easy = experienceGainService.calculateCraftingExperience({ difficulty: 'easy' });
  const normal = experienceGainService.calculateCraftingExperience({ difficulty: 'normal' });
  const hard = experienceGainService.calculateCraftingExperience({ difficulty: 'hard' });
  const expert = experienceGainService.calculateCraftingExperience({ difficulty: 'expert' });
  const master = experienceGainService.calculateCraftingExperience({ difficulty: 'master' });

  assert(trivial.baseExp === 5, 'Trivial base exp should be 5');
  assert(easy.baseExp === 15, 'Easy base exp should be 15');
  assert(normal.baseExp === 30, 'Normal base exp should be 30');
  assert(hard.baseExp === 60, 'Hard base exp should be 60');
  assert(expert.baseExp === 100, 'Expert base exp should be 100');
  assert(master.baseExp === 200, 'Master base exp should be 200');
});

test('applies quality bonuses', () => {
  const failure = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    quality: 'failure'
  });

  const normal = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    quality: 'normal'
  });

  const exceptional = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    quality: 'exceptional'
  });

  const masterwork = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    quality: 'masterwork'
  });

  assert(failure.qualityModifier === 0.1, 'Failure quality modifier should be 0.1');
  assert(normal.qualityModifier === 1.0, 'Normal quality modifier should be 1.0');
  assert(exceptional.qualityModifier === 1.5, 'Exceptional quality modifier should be 1.5');
  assert(masterwork.qualityModifier === 2.0, 'Masterwork quality modifier should be 2.0');
  assert(masterwork.totalExp > exceptional.totalExp, 'Masterwork should give more than exceptional');
  assert(exceptional.totalExp > normal.totalExp, 'Exceptional should give more than normal');
});

test('applies skill level penalty for over-leveled crafting', () => {
  const appropriateLevel = experienceGainService.calculateCraftingExperience({
    skillLevel: 10,
    recipeLevel: 10,
    difficulty: 'normal'
  });

  const overLeveled = experienceGainService.calculateCraftingExperience({
    skillLevel: 30,
    recipeLevel: 10,
    difficulty: 'normal'
  });

  assert(overLeveled.skillModifier < appropriateLevel.skillModifier,
    'Over-leveled should have lower skill modifier');
  assert(overLeveled.totalExp < appropriateLevel.totalExp,
    'Over-leveled should give less exp');
});

test('caps skill penalty at minimum', () => {
  const result = experienceGainService.calculateCraftingExperience({
    skillLevel: 100,
    recipeLevel: 1,
    difficulty: 'normal'
  });

  assert(result.skillModifier >= 0.1, 'Skill modifier should not go below 0.1');
});

test('applies first craft bonus', () => {
  const repeat = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    firstCraft: false
  });

  const firstTime = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    firstCraft: true
  });

  assert(firstTime.firstCraftBonus > repeat.firstCraftBonus,
    'First craft should have higher bonus');
  assert(firstTime.totalExp > repeat.totalExp,
    'First craft should give more exp');
});

test('uses base reward override', () => {
  const result = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    baseReward: 100
  });

  assert(result.baseExp === 100, 'Should use provided base reward');
});

test('enforces minimum experience', () => {
  const result = experienceGainService.calculateCraftingExperience({
    skillLevel: 100,
    recipeLevel: 1,
    difficulty: 'trivial',
    quality: 'failure'
  });

  assert(result.totalExp >= 1, 'Crafting exp should be at least 1');
});

test('enforces maximum experience', () => {
  const result = experienceGainService.calculateCraftingExperience({
    difficulty: 'master',
    quality: 'masterwork',
    firstCraft: true,
    bonuses: { restBonus: true, guildBonus: true }
  });

  assert(result.totalExp <= 5000, 'Crafting exp should not exceed 5000');
});

// ============================================
// Global Bonus Calculator Tests
// ============================================

console.log('\nGlobal Bonus Calculator:');

test('returns 1.0 with no bonuses', () => {
  const result = experienceGainService.calculateGlobalBonus({});
  assert(result === 1.0, 'No bonuses should return 1.0');
});

test('applies rest bonus', () => {
  const result = experienceGainService.calculateGlobalBonus({ restBonus: true });
  assert(result === 1.5, 'Rest bonus should add 0.5');
});

test('applies event bonus', () => {
  const result = experienceGainService.calculateGlobalBonus({ eventBonus: 0.25 });
  assert(result === 1.25, 'Event bonus should add 0.25');
});

test('applies party bonus', () => {
  const result = experienceGainService.calculateGlobalBonus({ partyMembers: 3 });
  assert(result === 1.3, 'Party bonus should add 0.3 for 3 members');
});

test('caps party bonus at maximum', () => {
  const result = experienceGainService.calculateGlobalBonus({ partyMembers: 10 });
  assert(result === 1.5, 'Party bonus should be capped at 0.5');
});

test('applies guild bonus', () => {
  const result = experienceGainService.calculateGlobalBonus({ guildBonus: true });
  assert(result === 1.05, 'Guild bonus should add 0.05');
});

test('applies custom bonus', () => {
  const result = experienceGainService.calculateGlobalBonus({ customBonus: 0.2 });
  assert(result === 1.2, 'Custom bonus should add 0.2');
});

test('stacks all bonuses', () => {
  const result = experienceGainService.calculateGlobalBonus({
    restBonus: true,
    eventBonus: 0.1,
    partyMembers: 2,
    guildBonus: true,
    customBonus: 0.1
  });

  // 1.0 + 0.5 (rest) + 0.1 (event) + 0.2 (party) + 0.05 (guild) + 0.1 (custom) = 1.95
  assert(Math.abs(result - 1.95) < 0.001, 'All bonuses should stack');
});

// ============================================
// Preview Experience Gain Tests
// ============================================

console.log('\nPreview Experience Gain:');

test('previews combat experience', () => {
  const result = experienceGainService.previewExperienceGain('combat', {
    playerLevel: 5,
    npcLevel: 5
  });

  assert(result.source === 'combat', 'Source should be combat');
  assert(result.totalExp > 0, 'Should return experience amount');
});

test('previews quest experience', () => {
  const result = experienceGainService.previewExperienceGain('quest', {
    playerLevel: 10,
    difficulty: 'hard'
  });

  assert(result.source === 'quest', 'Source should be quest');
  assert(result.totalExp > 0, 'Should return experience amount');
});

test('previews crafting experience', () => {
  const result = experienceGainService.previewExperienceGain('crafting', {
    difficulty: 'expert',
    quality: 'exceptional'
  });

  assert(result.source === 'crafting', 'Source should be crafting');
  assert(result.totalExp > 0, 'Should return experience amount');
});

test('handles unknown source', () => {
  const result = experienceGainService.previewExperienceGain('unknown', {});
  assert(result.source === 'unknown', 'Source should be unknown');
  assert(result.totalExp === 0, 'Should return 0 exp for unknown source');
  assert(result.error, 'Should include error message');
});

// ============================================
// Format Functions Tests
// ============================================

console.log('\nFormat Functions:');

test('formats combat experience gain', () => {
  const result = {
    success: true,
    source: 'combat',
    expGained: 150,
    newExp: 1500,
    calculation: {
      levelModifier: 1.2,
      performanceModifier: 1.1
    }
  };

  const formatted = experienceGainService.formatExperienceGain(result);
  assert(formatted.includes('VICTORY'), 'Should include victory header');
  assert(formatted.includes('150'), 'Should include exp gained');
  assert(formatted.includes('1500'), 'Should include total exp');
});

test('formats quest experience gain', () => {
  const result = {
    success: true,
    source: 'quest',
    expGained: 300,
    newExp: 3000,
    calculation: {
      completionBonus: 1.5
    }
  };

  const formatted = experienceGainService.formatExperienceGain(result);
  assert(formatted.includes('QUEST COMPLETE'), 'Should include quest complete header');
  assert(formatted.includes('300'), 'Should include exp gained');
});

test('formats crafting experience gain', () => {
  const result = {
    success: true,
    source: 'crafting',
    expGained: 50,
    newExp: 500,
    calculation: {
      qualityModifier: 1.5
    }
  };

  const formatted = experienceGainService.formatExperienceGain(result);
  assert(formatted.includes('CRAFTING SUCCESS'), 'Should include crafting header');
  assert(formatted.includes('50'), 'Should include exp gained');
});

test('returns empty string for failed result', () => {
  const formatted = experienceGainService.formatExperienceGain({ success: false });
  assert(formatted === '', 'Should return empty string for failed result');
});

test('formats compact experience gain', () => {
  const result = {
    success: true,
    expGained: 100,
    newExp: 1000
  };

  const formatted = experienceGainService.formatExperienceGainCompact(result);
  assert(formatted === '+100 XP (Total: 1000)', 'Should format compactly');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\nConfiguration:');

test('getConfig returns configuration copy', () => {
  const config = experienceGainService.getConfig();
  assert(config.combat, 'Should include combat config');
  assert(config.quest, 'Should include quest config');
  assert(config.crafting, 'Should include crafting config');
  assert(config.global, 'Should include global config');
});

test('setConfig updates configuration', () => {
  const originalConfig = experienceGainService.getConfig();
  const originalBaseExp = originalConfig.combat.baseExpPerLevel;

  experienceGainService.setConfig('combat', { baseExpPerLevel: 50 });

  const newConfig = experienceGainService.getConfig();
  assert(newConfig.combat.baseExpPerLevel === 50, 'Should update baseExpPerLevel');

  // Reset for other tests
  experienceGainService.setConfig('combat', { baseExpPerLevel: originalBaseExp });
});

test('resetConfig restores defaults', () => {
  experienceGainService.setConfig('combat', { baseExpPerLevel: 999 });
  experienceGainService.resetConfig();

  const config = experienceGainService.getConfig();
  assert(config.combat.baseExpPerLevel === 25, 'Should restore default baseExpPerLevel');
});

// ============================================
// Edge Cases Tests
// ============================================

console.log('\nEdge Cases:');

test('handles missing parameters gracefully', () => {
  const combatResult = experienceGainService.calculateCombatExperience();
  assert(combatResult.totalExp > 0, 'Combat should handle missing params');

  const questResult = experienceGainService.calculateQuestExperience();
  assert(questResult.totalExp > 0, 'Quest should handle missing params');

  const craftingResult = experienceGainService.calculateCraftingExperience();
  assert(craftingResult.totalExp > 0, 'Crafting should handle missing params');
});

test('handles zero and negative levels', () => {
  const zeroLevel = experienceGainService.calculateCombatExperience({
    playerLevel: 0,
    npcLevel: 0
  });
  assert(zeroLevel.totalExp > 0, 'Should handle zero levels');

  const negativeLevel = experienceGainService.calculateCombatExperience({
    playerLevel: -5,
    npcLevel: -5
  });
  assert(negativeLevel.totalExp > 0, 'Should handle negative levels');
});

test('handles unknown difficulty', () => {
  const result = experienceGainService.calculateQuestExperience({
    playerLevel: 10,
    difficulty: 'unknown_difficulty'
  });

  assert(result.baseExp === 100, 'Should default to normal difficulty');
});

test('handles unknown quality', () => {
  const result = experienceGainService.calculateCraftingExperience({
    difficulty: 'normal',
    quality: 'unknown_quality'
  });

  assert(result.qualityModifier === 1.0, 'Should default to normal quality');
});

// ============================================
// Results Summary
// ============================================

console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  console.log('\n❌ Some tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All tests passed');
  process.exit(0);
}
