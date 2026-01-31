/**
 * Tests for Combat Experience Service
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected defined value, got ${value}`);
  }
}

function assertGreaterThan(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} to be greater than ${expected}`);
  }
}

function assertLessThan(actual, expected, message = '') {
  if (actual >= expected) {
    throw new Error(`${message} Expected ${actual} to be less than ${expected}`);
  }
}

function assertGreaterOrEqual(actual, expected, message = '') {
  if (actual < expected) {
    throw new Error(`${message} Expected ${actual} to be >= ${expected}`);
  }
}

function assertLessOrEqual(actual, expected, message = '') {
  if (actual > expected) {
    throw new Error(`${message} Expected ${actual} to be <= ${expected}`);
  }
}

function assertContains(str, substring, message = '') {
  if (!str || !str.includes(substring)) {
    throw new Error(`${message} Expected "${str}" to contain "${substring}"`);
  }
}

// ============================================
// Combat Experience Service Tests
// ============================================

console.log('\n=== Combat Experience Service Tests ===\n');

const combatExperienceService = require('../server/services/combatExperienceService');

// Reset before tests
combatExperienceService.reset();

// ============================================
// Constants Tests
// ============================================

console.log('--- Constants ---\n');

test('exports EXP_CONFIG constant', () => {
  assertDefined(combatExperienceService.EXP_CONFIG);
  assertDefined(combatExperienceService.EXP_CONFIG.baseExpPerLevel);
  assertDefined(combatExperienceService.EXP_CONFIG.minExperience);
  assertDefined(combatExperienceService.EXP_CONFIG.maxExperience);
});

test('EXP_CONFIG has reasonable defaults', () => {
  const config = combatExperienceService.EXP_CONFIG;
  assertGreaterThan(config.baseExpPerLevel, 0, 'baseExpPerLevel');
  assertEqual(config.minExperience, 1, 'minExperience');
  assertGreaterThan(config.maxExperience, 100, 'maxExperience');
  assertGreaterThan(config.maxLevelBonus, 1.0, 'maxLevelBonus');
  assertLessThan(config.maxLevelPenalty, 1.0, 'maxLevelPenalty');
});

test('exports EXP_RESULT_CODES constant', () => {
  assertDefined(combatExperienceService.EXP_RESULT_CODES);
  assertEqual(combatExperienceService.EXP_RESULT_CODES.SUCCESS, 'success');
  assertEqual(combatExperienceService.EXP_RESULT_CODES.NOT_VICTORY, 'not_victory');
  assertEqual(combatExperienceService.EXP_RESULT_CODES.ALREADY_AWARDED, 'already_awarded');
  assertEqual(combatExperienceService.EXP_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
});

// ============================================
// Base Experience Calculation Tests
// ============================================

console.log('\n--- Base Experience Calculation ---\n');

test('calculateBaseExperience returns positive value for null input', () => {
  const exp = combatExperienceService.calculateBaseExperience(null);
  assertGreaterThan(exp, 0);
});

test('calculateBaseExperience scales with NPC level', () => {
  const level1Exp = combatExperienceService.calculateBaseExperience({ level: 1 });
  const level5Exp = combatExperienceService.calculateBaseExperience({ level: 5 });
  const level10Exp = combatExperienceService.calculateBaseExperience({ level: 10 });

  assertGreaterThan(level5Exp, level1Exp, 'Level 5 should give more exp than level 1');
  assertGreaterThan(level10Exp, level5Exp, 'Level 10 should give more exp than level 5');
});

test('calculateBaseExperience includes health bonus', () => {
  const lowHealthExp = combatExperienceService.calculateBaseExperience({ level: 1, maxHealth: 20 });
  const highHealthExp = combatExperienceService.calculateBaseExperience({ level: 1, maxHealth: 200 });

  assertGreaterThan(highHealthExp, lowHealthExp, 'Higher health NPC should give more exp');
});

test('calculateBaseExperience includes attack bonus', () => {
  const lowAttackExp = combatExperienceService.calculateBaseExperience({
    level: 1,
    stats: { attack: 2 }
  });
  const highAttackExp = combatExperienceService.calculateBaseExperience({
    level: 1,
    stats: { attack: 20 }
  });

  assertGreaterThan(highAttackExp, lowAttackExp, 'Higher attack NPC should give more exp');
});

// ============================================
// Level Modifier Tests
// ============================================

console.log('\n--- Level Modifier Calculation ---\n');

test('calculateLevelModifier returns 1.0 for equal levels', () => {
  const modifier = combatExperienceService.calculateLevelModifier(5, 5);
  assertEqual(modifier, 1.0);
});

test('calculateLevelModifier gives bonus for higher level NPC', () => {
  const modifier = combatExperienceService.calculateLevelModifier(5, 10);
  assertGreaterThan(modifier, 1.0, 'Should have bonus for fighting higher level NPC');
});

test('calculateLevelModifier gives penalty for lower level NPC', () => {
  const modifier = combatExperienceService.calculateLevelModifier(10, 5);
  assertLessThan(modifier, 1.0, 'Should have penalty for fighting lower level NPC');
});

test('calculateLevelModifier caps bonus at maxLevelBonus', () => {
  const modifier = combatExperienceService.calculateLevelModifier(1, 100);
  assertLessOrEqual(modifier, combatExperienceService.EXP_CONFIG.maxLevelBonus);
});

test('calculateLevelModifier caps penalty at minExp rate', () => {
  const modifier = combatExperienceService.calculateLevelModifier(100, 1);
  assertGreaterOrEqual(modifier, 1.0 - combatExperienceService.EXP_CONFIG.maxLevelPenalty);
  assertGreaterThan(modifier, 0, 'Should never give 0 or negative modifier');
});

test('calculateLevelModifier handles null/undefined levels', () => {
  const modifier1 = combatExperienceService.calculateLevelModifier(null, 5);
  const modifier2 = combatExperienceService.calculateLevelModifier(5, null);
  const modifier3 = combatExperienceService.calculateLevelModifier(undefined, undefined);

  assertDefined(modifier1);
  assertDefined(modifier2);
  assertDefined(modifier3);
  assertGreaterThan(modifier1, 0);
  assertGreaterThan(modifier2, 0);
  assertGreaterThan(modifier3, 0);
});

// ============================================
// Performance Modifier Tests
// ============================================

console.log('\n--- Performance Modifier Calculation ---\n');

test('calculatePerformanceModifier returns 1.0 for empty stats', () => {
  const modifier = combatExperienceService.calculatePerformanceModifier({});
  assertEqual(modifier, 1.0);
});

test('calculatePerformanceModifier returns 1.0 for null', () => {
  const modifier = combatExperienceService.calculatePerformanceModifier(null);
  assertEqual(modifier, 1.0);
});

test('calculatePerformanceModifier adds bonus for critical hits', () => {
  const modifier = combatExperienceService.calculatePerformanceModifier({
    criticalHits: 5
  });
  assertGreaterThan(modifier, 1.0, 'Should have bonus for critical hits');
});

test('calculatePerformanceModifier adds bonus for no damage taken', () => {
  const modifier = combatExperienceService.calculatePerformanceModifier({
    damageTaken: 0
  });
  assertGreaterThan(modifier, 1.0, 'Should have bonus for taking no damage');
});

test('calculatePerformanceModifier adds bonus for low health finish', () => {
  const modifier = combatExperienceService.calculatePerformanceModifier({
    healthPercent: 10
  });
  assertGreaterThan(modifier, 1.0, 'Should have bonus for finishing with low health');
});

test('calculatePerformanceModifier combines multiple bonuses', () => {
  const singleBonus = combatExperienceService.calculatePerformanceModifier({
    criticalHits: 2
  });
  const multiBonus = combatExperienceService.calculatePerformanceModifier({
    criticalHits: 2,
    damageTaken: 0
  });

  assertGreaterThan(multiBonus, singleBonus, 'Multiple bonuses should stack');
});

// ============================================
// Combat Experience Calculation Tests
// ============================================

console.log('\n--- Combat Experience Calculation ---\n');

test('calculateCombatExperience returns complete result object', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5, maxHealth: 50, stats: { attack: 10 } },
    combatStats: {}
  });

  assertDefined(result.baseExperience);
  assertDefined(result.levelModifier);
  assertDefined(result.performanceModifier);
  assertDefined(result.totalExperience);
  assertDefined(result.breakdown);
});

test('calculateCombatExperience totalExperience is within bounds', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5 },
    combatStats: {}
  });

  assertGreaterOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.minExperience);
  assertLessOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.maxExperience);
});

test('calculateCombatExperience applies level modifier', () => {
  const sameLevel = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5 },
    combatStats: {}
  });

  const higherNpc = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 10 },
    combatStats: {}
  });

  assertGreaterThan(higherNpc.totalExperience, sameLevel.totalExperience);
});

test('calculateCombatExperience applies performance modifier', () => {
  const normalFight = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5 },
    combatStats: {}
  });

  const perfectFight = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5 },
    combatStats: { criticalHits: 3, damageTaken: 0 }
  });

  assertGreaterThan(perfectFight.totalExperience, normalFight.totalExperience);
});

test('calculateCombatExperience handles missing parameters', () => {
  const result = combatExperienceService.calculateCombatExperience({});
  assertDefined(result.totalExperience);
  assertGreaterThan(result.totalExperience, 0);
});

// ============================================
// Award Experience Tests
// ============================================

console.log('\n--- Award Experience ---\n');

// Reset state between award tests
combatExperienceService.reset();

testAsync('awardCombatExperience rejects invalid character ID', async () => {
  const result = await combatExperienceService.awardCombatExperience(null, { npc: {} });
  assertFalse(result.success);
  assertEqual(result.errorCode, combatExperienceService.EXP_RESULT_CODES.INVALID_CHARACTER);
});

testAsync('awardCombatExperience rejects negative character ID', async () => {
  const result = await combatExperienceService.awardCombatExperience(-1, { npc: {} });
  assertFalse(result.success);
  assertEqual(result.errorCode, combatExperienceService.EXP_RESULT_CODES.INVALID_CHARACTER);
});

testAsync('awardCombatExperience rejects invalid NPC data', async () => {
  const result = await combatExperienceService.awardCombatExperience(1, {});
  assertFalse(result.success);
  assertEqual(result.errorCode, combatExperienceService.EXP_RESULT_CODES.INVALID_NPC_DATA);
});

testAsync('awardCombatExperience rejects null combat data', async () => {
  const result = await combatExperienceService.awardCombatExperience(1, null);
  assertFalse(result.success);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n--- Formatting ---\n');

test('formatExperienceGain returns empty for failed result', () => {
  const formatted = combatExperienceService.formatExperienceGain({
    success: false
  });
  assertEqual(formatted, '');
});

test('formatExperienceGain returns empty for null', () => {
  const formatted = combatExperienceService.formatExperienceGain(null);
  assertEqual(formatted, '');
});

test('formatExperienceGain includes victory message', () => {
  const formatted = combatExperienceService.formatExperienceGain({
    success: true,
    experienceGained: 50,
    newExp: 100,
    npcName: 'Goblin',
    calculation: { levelModifier: 1.0, performanceModifier: 1.0 }
  });

  assertContains(formatted, 'VICTORY');
  assertContains(formatted, 'Goblin');
  assertContains(formatted, '50');
});

test('formatExperienceGain includes level bonus info', () => {
  const formatted = combatExperienceService.formatExperienceGain({
    success: true,
    experienceGained: 75,
    newExp: 150,
    npcName: 'Orc',
    calculation: { levelModifier: 1.5, performanceModifier: 1.0 }
  });

  assertContains(formatted, 'level bonus');
});

test('formatExperienceGain includes level penalty info', () => {
  const formatted = combatExperienceService.formatExperienceGain({
    success: true,
    experienceGained: 10,
    newExp: 100,
    npcName: 'Rat',
    calculation: { levelModifier: 0.5, performanceModifier: 1.0 }
  });

  assertContains(formatted, 'level penalty');
});

test('formatExperienceGain includes performance bonus info', () => {
  const formatted = combatExperienceService.formatExperienceGain({
    success: true,
    experienceGained: 60,
    newExp: 120,
    npcName: 'Wolf',
    calculation: { levelModifier: 1.0, performanceModifier: 1.2 }
  });

  assertContains(formatted, 'performance bonus');
});

test('formatExperienceGainCompact returns empty for failed result', () => {
  const formatted = combatExperienceService.formatExperienceGainCompact({
    success: false
  });
  assertEqual(formatted, '');
});

test('formatExperienceGainCompact returns compact format', () => {
  const formatted = combatExperienceService.formatExperienceGainCompact({
    success: true,
    experienceGained: 50,
    newExp: 100
  });

  assertContains(formatted, '+50 XP');
  assertContains(formatted, 'Total: 100');
});

// ============================================
// Configuration Tests
// ============================================

console.log('\n--- Configuration ---\n');

test('getConfig returns copy of config', () => {
  const config = combatExperienceService.getConfig();
  assertDefined(config.baseExpPerLevel);

  // Modifying returned object should not affect internal config
  config.baseExpPerLevel = 9999;
  const config2 = combatExperienceService.getConfig();
  assertLessThan(config2.baseExpPerLevel, 9999);
});

test('setConfig updates configuration', () => {
  const originalBase = combatExperienceService.getConfig().baseExpPerLevel;

  combatExperienceService.setConfig({ baseExpPerLevel: 100 });
  assertEqual(combatExperienceService.getConfig().baseExpPerLevel, 100);

  // Reset for other tests
  combatExperienceService.resetConfig();
  assertEqual(combatExperienceService.getConfig().baseExpPerLevel, 25);
});

test('resetConfig restores defaults', () => {
  combatExperienceService.setConfig({ baseExpPerLevel: 999, minExperience: 999 });
  combatExperienceService.resetConfig();

  const config = combatExperienceService.getConfig();
  assertEqual(config.baseExpPerLevel, 25);
  assertEqual(config.minExperience, 1);
});

// ============================================
// Reset Tests
// ============================================

console.log('\n--- Reset ---\n');

test('reset clears all state', () => {
  // Modify config
  combatExperienceService.setConfig({ baseExpPerLevel: 500 });

  // Reset
  combatExperienceService.reset();

  // Check config was reset
  assertEqual(combatExperienceService.getConfig().baseExpPerLevel, 25);
});

// ============================================
// Edge Cases
// ============================================

console.log('\n--- Edge Cases ---\n');

test('handles extremely high NPC level', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 1,
    npcData: { level: 1000 },
    combatStats: {}
  });

  assertLessOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.maxExperience);
  assertGreaterThan(result.totalExperience, 0);
});

test('handles extremely low player level', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 1,
    npcData: { level: 1 },
    combatStats: {}
  });

  assertGreaterOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.minExperience);
});

test('handles zero NPC stats', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 0, maxHealth: 0, stats: { attack: 0 } },
    combatStats: {}
  });

  assertGreaterOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.minExperience);
});

test('handles many critical hits', () => {
  const result = combatExperienceService.calculateCombatExperience({
    playerLevel: 5,
    npcData: { level: 5 },
    combatStats: { criticalHits: 100 }
  });

  // Should still be within reasonable bounds
  assertLessOrEqual(result.totalExperience, combatExperienceService.EXP_CONFIG.maxExperience);
});

// ============================================
// Test Summary
// ============================================

console.log('\n=== Test Summary ===\n');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => {
    console.log(`  - ${f.name}: ${f.error}`);
  });
}

process.exit(failed > 0 ? 1 : 0);
