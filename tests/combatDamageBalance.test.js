/**
 * Combat Damage Balance Tests
 * Verifies that damage formulas produce sensible values at all level ranges.
 */

const {
  calculateDamage,
  applyDefenseReduction,
  getEffectiveAttack,
  getEffectiveDefense,
  calculateCritChance,
  calculateDodgeChance,
  DAMAGE_CONFIG,
  HIT_RESULTS
} = require('../server/services/damageCalculationService');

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

function assertInRange(value, min, max, message = '') {
  if (value < min || value > max) {
    throw new Error(`${message} Expected ${value} to be between ${min} and ${max}`);
  }
}

// Helper: build a character stat block for a given level
function makeCharacter(level, baseAttack, baseDefense, strength, constitution) {
  return {
    level,
    stats: {
      attack: baseAttack,
      defense: baseDefense,
      strength,
      agility: 10,
      intelligence: 10,
      luck: 5,
      constitution
    }
  };
}

// ============================================
// Defense Formula Balance Tests
// ============================================

test('Defense formula: low defense provides ~12% reduction', () => {
  const baseDamage = 100;
  const defender = makeCharacter(1, 10, 5, 10, 10);
  // effectiveDefense = 5 + floor(10/4) = 5 + 2 = 7
  // reduction = 7 / (7 + 50) = 7/57 ≈ 12.3%
  // expected damage ≈ 88
  const result = applyDefenseReduction(baseDamage, defender);
  assertInRange(result, 85, 92, 'Low defense (7) should reduce ~12% of 100 damage:');
});

test('Defense formula: medium defense provides ~33% reduction', () => {
  const baseDamage = 100;
  const defender = makeCharacter(10, 15, 20, 20, 20);
  // effectiveDefense = 20 + floor(20/4) = 20 + 5 = 25
  // reduction = 25 / (25 + 50) = 25/75 ≈ 33.3%
  // expected damage ≈ 67
  const result = applyDefenseReduction(baseDamage, defender);
  assertInRange(result, 63, 70, 'Medium defense (25) should reduce ~33% of 100 damage:');
});

test('Defense formula: high defense provides ~50% reduction', () => {
  const baseDamage = 100;
  const defender = makeCharacter(20, 25, 45, 40, 40);
  // effectiveDefense = 45 + floor(40/4) = 45 + 10 = 55
  // reduction = 55 / (55 + 50) = 55/105 ≈ 52.4%
  // expected damage ≈ 48
  const result = applyDefenseReduction(baseDamage, defender);
  assertInRange(result, 44, 53, 'High defense (55) should reduce ~52% of 100 damage:');
});

test('Defense formula: very high defense caps below 70% reduction', () => {
  const baseDamage = 100;
  const defender = makeCharacter(50, 50, 100, 100, 100);
  // effectiveDefense = 100 + floor(100/4) = 100 + 25 = 125
  // reduction = 125 / (125 + 50) = 125/175 ≈ 71.4%
  // expected damage ≈ 29
  const result = applyDefenseReduction(baseDamage, defender);
  // Defense should never make damage 0
  assertTrue(result >= 1, 'Very high defense should still deal at least 1 damage:');
  assertInRange(result, 25, 40, 'Very high defense (125) should reduce ~71% of 100 damage:');
});

test('True damage bypasses defense entirely', () => {
  const baseDamage = 50;
  const defender = makeCharacter(50, 50, 100, 100, 100);
  const result = applyDefenseReduction(baseDamage, defender, { damageType: 'true' });
  assertEqual(result, 50, 'True damage should not be reduced by defense:');
});

test('Minimum damage is always at least 1', () => {
  const baseDamage = 1;
  const defender = makeCharacter(50, 50, 999, 999, 999);
  const result = applyDefenseReduction(baseDamage, defender);
  assertTrue(result >= 1, 'Minimum damage should always be at least 1:');
});

// ============================================
// Damage Range Tests by Level
// ============================================

test('Level 1 vs Level 1: damage in playable range (5-20)', () => {
  const attacker = makeCharacter(1, 10, 5, 10, 10);
  const defender = makeCharacter(1, 10, 5, 10, 10);

  // Run 20 trials to get a realistic range
  const damages = [];
  for (let i = 0; i < 20; i++) {
    const result = calculateDamage(attacker, defender);
    if (result.damage > 0) {
      damages.push(result.damage);
    }
  }
  assertTrue(damages.length > 0, 'Should deal some damage in level 1 combat:');
  const maxDamage = Math.max(...damages);
  const minDamage = Math.min(...damages);
  // Non-crit hits should be in a reasonable range
  assertTrue(maxDamage <= 30, `Max L1 damage (${maxDamage}) should be under 30:`);
  assertTrue(minDamage >= 1, `Min L1 damage should be at least 1:`);
});

test('Level 10 vs Level 10: damage scales upward from level 1', () => {
  const attackerL1 = makeCharacter(1, 10, 5, 10, 10);
  const defenderL1 = makeCharacter(1, 10, 5, 10, 10);
  const attackerL10 = makeCharacter(10, 18, 12, 22, 18);
  const defenderL10 = makeCharacter(10, 18, 12, 22, 18);

  let totalL1 = 0, countL1 = 0;
  let totalL10 = 0, countL10 = 0;

  for (let i = 0; i < 50; i++) {
    const r1 = calculateDamage(attackerL1, defenderL1);
    if (r1.damage > 0) { totalL1 += r1.damage; countL1++; }
    const r10 = calculateDamage(attackerL10, defenderL10);
    if (r10.damage > 0) { totalL10 += r10.damage; countL10++; }
  }

  const avgL1 = countL1 > 0 ? totalL1 / countL1 : 0;
  const avgL10 = countL10 > 0 ? totalL10 / countL10 : 0;
  assertTrue(avgL10 > avgL1, `Level 10 avg damage (${avgL10.toFixed(1)}) should exceed Level 1 (${avgL1.toFixed(1)}):`);
});

test('Level 20 vs Level 20: defense still provides meaningful protection', () => {
  const attacker = makeCharacter(20, 30, 20, 35, 25);
  // Defender with very high defense vs defender with low defense
  const highDefender = makeCharacter(20, 30, 50, 35, 60);
  const lowDefender = makeCharacter(20, 30, 5, 35, 5);

  let totalHighDef = 0, countHighDef = 0;
  let totalLowDef = 0, countLowDef = 0;

  for (let i = 0; i < 50; i++) {
    const rHigh = calculateDamage(attacker, highDefender);
    if (rHigh.damage > 0) { totalHighDef += rHigh.damage; countHighDef++; }
    const rLow = calculateDamage(attacker, lowDefender);
    if (rLow.damage > 0) { totalLowDef += rLow.damage; countLowDef++; }
  }

  const avgHighDef = countHighDef > 0 ? totalHighDef / countHighDef : 0;
  const avgLowDef = countLowDef > 0 ? totalLowDef / countLowDef : 0;
  assertTrue(avgLowDef > avgHighDef, `Low defense (${avgLowDef.toFixed(1)}) should take more damage than high defense (${avgHighDef.toFixed(1)}):`);
  // High defense should reduce damage by at least 25%
  assertTrue(avgHighDef < avgLowDef * 0.75, `High defense should reduce damage by at least 25% at L20:`);
});

// ============================================
// Critical Hit Balance Tests
// ============================================

test('Critical hit multiplier is 2.0x', () => {
  assertEqual(DAMAGE_CONFIG.criticalDamageMultiplier, 2.0, 'Crit multiplier should be 2.0x:');
});

test('Critical hit deals more damage than normal hit on same roll', () => {
  const baseDamage = 30;
  const normalHit = { result: HIT_RESULTS.HIT };
  const critHit = { result: HIT_RESULTS.CRITICAL };

  // Simulate applying hit modifiers manually
  const normalDamage = baseDamage;
  const critDamage = Math.floor(baseDamage * DAMAGE_CONFIG.criticalDamageMultiplier);

  assertTrue(critDamage > normalDamage, 'Critical hit should deal more damage than normal hit:');
  assertEqual(critDamage, 60, 'Critical hit on 30 base damage should deal 60:');
});

test('Glancing blow deals 40% damage', () => {
  assertEqual(DAMAGE_CONFIG.glancingDamageMultiplier, 0.4, 'Glancing multiplier should be 0.4:');
});

// ============================================
// Crit Chance Balance Tests
// ============================================

test('Base crit chance with default luck is under 15%', () => {
  const { calculateCritChance } = require('../server/services/damageCalculationService');
  const stats = { critChance: 5, luck: 5 };
  const chance = calculateCritChance(stats);
  // 5 + floor(5/2) = 5 + 2 = 7%
  assertInRange(chance, 5, 15, 'Base crit chance should be between 5-15%:');
});

test('Max crit chance cannot exceed 75%', () => {
  const { calculateCritChance } = require('../server/services/damageCalculationService');
  const stats = { critChance: 50, luck: 999 };
  const chance = calculateCritChance(stats);
  assertTrue(chance <= 75, `Crit chance (${chance}) should be capped at 75%:`);
});

// ============================================
// Dodge Chance Balance Tests
// ============================================

test('Base dodge chance with default agility is under 15%', () => {
  const stats = { dodgeChance: 5, agility: 10 };
  const chance = calculateDodgeChance(stats);
  // 5 + floor(10/3) = 5 + 3 = 8%
  assertInRange(chance, 5, 15, 'Base dodge chance should be between 5-15%:');
});

test('Max dodge chance cannot exceed 50%', () => {
  const stats = { dodgeChance: 30, agility: 999 };
  const chance = calculateDodgeChance(stats);
  assertTrue(chance <= 50, `Dodge chance (${chance}) should be capped at 50%:`);
});

// ============================================
// Level Difference Tests
// ============================================

test('Higher level attacker deals more damage to lower level defender', () => {
  const highLevelAttacker = makeCharacter(20, 30, 20, 30, 20);
  const lowLevelDefender = makeCharacter(1, 10, 5, 10, 10);
  const sameLevelDefender = makeCharacter(20, 30, 20, 30, 20);

  let totalVsLow = 0, countVsLow = 0;
  let totalVsSame = 0, countVsSame = 0;

  for (let i = 0; i < 50; i++) {
    const rLow = calculateDamage(highLevelAttacker, lowLevelDefender);
    if (rLow.damage > 0) { totalVsLow += rLow.damage; countVsLow++; }
    const rSame = calculateDamage(highLevelAttacker, sameLevelDefender);
    if (rSame.damage > 0) { totalVsSame += rSame.damage; countVsSame++; }
  }

  const avgVsLow = countVsLow > 0 ? totalVsLow / countVsLow : 0;
  const avgVsSame = countVsSame > 0 ? totalVsSame / countVsSame : 0;
  assertTrue(avgVsLow > avgVsSame, `Attacking lower level (${avgVsLow.toFixed(1)}) should deal more than vs same level (${avgVsSame.toFixed(1)}):`);
});

test('Level difference bonus is bounded at max 50%', () => {
  assertEqual(DAMAGE_CONFIG.maxLevelBonus, 0.5, 'Max level bonus should be 50%:');
});

// ============================================
// Config Integrity Tests
// ============================================

test('Config has defenseScalingConstant instead of old defenseReductionFactor', () => {
  assertTrue('defenseScalingConstant' in DAMAGE_CONFIG, 'Config should have defenseScalingConstant:');
  assertTrue(!('defenseReductionFactor' in DAMAGE_CONFIG), 'Old defenseReductionFactor should be removed:');
});

test('Config values are within expected ranges', () => {
  assertInRange(DAMAGE_CONFIG.baseVariance, 0.05, 0.2, 'Base variance:');
  assertInRange(DAMAGE_CONFIG.defenseScalingConstant, 20, 100, 'Defense scaling constant:');
  assertInRange(DAMAGE_CONFIG.criticalDamageMultiplier, 1.5, 3.0, 'Crit multiplier:');
  assertInRange(DAMAGE_CONFIG.glancingDamageMultiplier, 0.2, 0.6, 'Glancing multiplier:');
  assertInRange(DAMAGE_CONFIG.levelDifferenceBonus, 0.01, 0.1, 'Level diff bonus:');
});

// ============================================
// Summary
// ============================================

console.log('');
console.log(`Combat Damage Balance Tests: ${passed} passed, ${failed} failed`);

if (failures.length > 0) {
  console.log('\nFailures:');
  failures.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
}

if (failed > 0) {
  process.exit(1);
}
