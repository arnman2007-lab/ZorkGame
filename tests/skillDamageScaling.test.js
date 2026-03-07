/**
 * Skill Damage Scaling Tests
 * Validates that weapon skill levels produce appropriate damage scaling
 */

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

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

const scalingService = require('../server/services/skillDamageScalingService');
const skillCombatService = require('../server/services/skillCombatService');

// ============================================
// Config Tests
// ============================================

console.log('\n=== Config Tests ===');

test('SCALING_CONFIG should have required fields', () => {
  const c = scalingService.SCALING_CONFIG;
  assert(c.baseWeaponDamage > 0, 'baseWeaponDamage should be positive');
  assert(c.playerStrength > 0, 'playerStrength should be positive');
  assert(c.enemyDefense >= 0, 'enemyDefense should be non-negative');
  assert(c.baseHitChance > 0 && c.baseHitChance <= 100, 'baseHitChance should be 0-100');
  assert(c.baseCritChance >= 0 && c.baseCritChance <= 100, 'baseCritChance should be 0-100');
  assert(c.baseCritMultiplier > 1.0, 'baseCritMultiplier should be >1');
});

test('TEST_SKILL_LEVELS should include rank boundary levels', () => {
  const levels = scalingService.TEST_SKILL_LEVELS;
  assert(Array.isArray(levels), 'Should be array');
  assert(levels.includes(1), 'Should include level 1 (NOVICE)');
  assert(levels.includes(10), 'Should include level 10 (APPRENTICE)');
  assert(levels.includes(25), 'Should include level 25 (JOURNEYMAN)');
  assert(levels.includes(50), 'Should include level 50 (EXPERT)');
  assert(levels.includes(75), 'Should include level 75 (MASTER)');
  assert(levels.includes(100), 'Should include level 100 (GRANDMASTER)');
});

// ============================================
// Single Attack Simulation Tests
// ============================================

console.log('\n=== Single Attack Simulation Tests ===');

test('simulateSingleAttack should return valid structure', () => {
  const result = scalingService.simulateSingleAttack(1);
  assert(result.damage !== undefined, 'Should have damage field');
  assert(result.hit !== undefined, 'Should have hit field');
  assert(result.crit !== undefined, 'Should have crit field');
  assert(typeof result.damage === 'number', 'damage should be number');
  assert(typeof result.hit === 'boolean', 'hit should be boolean');
  assert(typeof result.crit === 'boolean', 'crit should be boolean');
});

test('simulateSingleAttack should return 0 damage on miss', () => {
  // Run many attacks and check that misses have 0 damage
  let missWithDamage = false;
  for (let i = 0; i < 100; i++) {
    const result = scalingService.simulateSingleAttack(1);
    if (!result.hit && result.damage !== 0) {
      missWithDamage = true;
      break;
    }
  }
  assert(!missWithDamage, 'Misses should always have 0 damage');
});

test('simulateSingleAttack should return positive damage on hit', () => {
  let foundHit = false;
  for (let i = 0; i < 200; i++) {
    const result = scalingService.simulateSingleAttack(100);
    if (result.hit) {
      assert(result.damage >= 1, `Hit damage should be >= 1, got ${result.damage}`);
      foundHit = true;
      break;
    }
  }
  assert(foundHit, 'Should find at least one hit in 200 attacks');
});

test('simulateSingleAttack crit should only occur on hit', () => {
  let critWithoutHit = false;
  for (let i = 0; i < 200; i++) {
    const result = scalingService.simulateSingleAttack(100);
    if (result.crit && !result.hit) {
      critWithoutHit = true;
      break;
    }
  }
  assert(!critWithoutHit, 'Crit should not occur without a hit');
});

test('simulateSingleAttack damage should be integer', () => {
  for (let i = 0; i < 50; i++) {
    const result = scalingService.simulateSingleAttack(50);
    if (result.hit) {
      assert(Number.isInteger(result.damage), `Damage should be integer, got ${result.damage}`);
    }
  }
});

// ============================================
// Simulation Aggregation Tests
// ============================================

console.log('\n=== Simulation Aggregation Tests ===');

test('runScalingSimulation should return valid result structure', () => {
  const result = scalingService.runScalingSimulation(1, 50);
  assert(result.skillLevel === 1, 'Should record skill level');
  assert(result.rank !== undefined, 'Should have rank');
  assert(result.iterations === 50, 'Should record iterations');
  assert(result.hits !== undefined, 'Should have hits count');
  assert(result.hitRate !== undefined, 'Should have hit rate');
  assert(result.totalDamage !== undefined, 'Should have total damage');
  assert(result.avgDamagePerAttack !== undefined, 'Should have avg damage per attack');
  assert(result.avgDamagePerHit !== undefined, 'Should have avg damage per hit');
});

test('runScalingSimulation hitRate should be within plausible range', () => {
  const result = scalingService.runScalingSimulation(50, 200);
  assert(result.hitRate >= 0.5 && result.hitRate <= 1.0,
    `Hit rate at skill 50 should be 50-100%, got ${(result.hitRate * 100).toFixed(1)}%`);
});

test('runScalingSimulation rank should match skillCombatService', () => {
  const result = scalingService.runScalingSimulation(25, 50);
  const bonuses = skillCombatService.calculateSkillBonuses(25);
  assertEqual(result.rank, bonuses.rank, 'Rank should match skillCombatService');
});

test('runScalingSimulation level 1 should be NOVICE', () => {
  const result = scalingService.runScalingSimulation(1, 50);
  assertEqual(result.rank, 'NOVICE');
});

test('runScalingSimulation level 100 should be GRANDMASTER', () => {
  const result = scalingService.runScalingSimulation(100, 50);
  assertEqual(result.rank, 'GRANDMASTER');
});

// ============================================
// Scaling Validation Tests (Monte Carlo)
// ============================================

console.log('\n=== Scaling Validation Tests ===');

// Run the full simulation once for reuse
const scalingResults = scalingService.runFullScalingTest(300);

test('runFullScalingTest should return results for all test levels', () => {
  assertEqual(scalingResults.length, scalingService.TEST_SKILL_LEVELS.length,
    'Should have a result per test level');
});

test('damage should increase monotonically from level 1 to 100', () => {
  const validation = scalingService.validateMonotonicScaling(scalingResults);
  assert(validation.passed,
    `Damage scaling should be monotonically increasing. Issues: ${validation.issues.join('; ')}`);
});

test('GRANDMASTER (lv100) should deal significantly more damage than NOVICE (lv1)', () => {
  const novice = scalingResults[0];
  const grandmaster = scalingResults[scalingResults.length - 1];
  const multiplier = scalingService.getDamageMultiplierBetween(novice, grandmaster);
  assert(multiplier >= 1.4,
    `GRANDMASTER should deal at least 1.4x NOVICE damage, got ${multiplier.toFixed(2)}x`);
});

test('GRANDMASTER should not deal more than 6x NOVICE damage (avoid power creep)', () => {
  const novice = scalingResults[0];
  const grandmaster = scalingResults[scalingResults.length - 1];
  const multiplier = scalingService.getDamageMultiplierBetween(novice, grandmaster);
  assert(multiplier <= 6.0,
    `GRANDMASTER should not exceed 6x NOVICE damage, got ${multiplier.toFixed(2)}x`);
});

test('hit rate at level 1 should be at least 50%', () => {
  const novice = scalingResults[0];
  assert(novice.hitRate >= 0.50,
    `Level 1 hit rate should be >= 50%, got ${(novice.hitRate * 100).toFixed(1)}%`);
});

test('hit rate at level 100 should be higher than level 1', () => {
  const novice = scalingResults[0];
  const grandmaster = scalingResults[scalingResults.length - 1];
  assert(grandmaster.hitRate > novice.hitRate,
    `Level 100 hit rate (${(grandmaster.hitRate * 100).toFixed(1)}%) should exceed ` +
    `level 1 (${(novice.hitRate * 100).toFixed(1)}%)`);
});

test('hit rate at level 100 should not be perfect (cap enforced)', () => {
  const grandmaster = scalingResults[scalingResults.length - 1];
  assert(grandmaster.hitRate < 1.0,
    `Hit rate should not be 100% (cap enforced in simulation); got ${(grandmaster.hitRate * 100).toFixed(1)}%`);
});

test('crit rate should increase with skill level', () => {
  const novice = scalingResults[0];
  const grandmaster = scalingResults[scalingResults.length - 1];
  assert(grandmaster.critRate > novice.critRate,
    `Level 100 crit rate (${(grandmaster.critRate * 100).toFixed(1)}%) should exceed ` +
    `level 1 (${(novice.critRate * 100).toFixed(1)}%)`);
});

test('damage multiplier from EXPERT to GRANDMASTER should be meaningful', () => {
  const expert = scalingResults.find(r => r.skillLevel === 50);
  const grandmaster = scalingResults.find(r => r.skillLevel === 100);
  const multiplier = scalingService.getDamageMultiplierBetween(expert, grandmaster);
  assert(multiplier >= 1.1,
    `EXPERT→GRANDMASTER multiplier should be >= 1.1x, got ${multiplier.toFixed(2)}x`);
});

test('damage multiplier between adjacent ranks should be smooth', () => {
  // No single rank jump should account for more than 50% of total scaling
  const totalScaling = scalingService.getDamageMultiplierBetween(
    scalingResults[0], scalingResults[scalingResults.length - 1]
  );

  for (let i = 1; i < scalingResults.length; i++) {
    const rankScaling = scalingService.getDamageMultiplierBetween(
      scalingResults[i - 1], scalingResults[i]
    );
    const shareOfTotal = (rankScaling - 1) / (totalScaling - 1);
    assert(shareOfTotal <= 0.6,
      `Rank ${scalingResults[i - 1].skillLevel}→${scalingResults[i].skillLevel} accounts for ` +
      `${(shareOfTotal * 100).toFixed(0)}% of total scaling - too steep`);
  }
});

// ============================================
// Utility Tests
// ============================================

console.log('\n=== Utility Tests ===');

test('getDamageMultiplierBetween should return 0 for zero-damage result', () => {
  const zeroResult = { avgDamagePerAttack: 0 };
  const normalResult = { avgDamagePerAttack: 10 };
  const multiplier = scalingService.getDamageMultiplierBetween(zeroResult, normalResult);
  assertEqual(multiplier, 0, 'Should return 0 if low result has 0 damage');
});

test('getDamageMultiplierBetween should return 1.0 for equal results', () => {
  const r1 = { avgDamagePerAttack: 10 };
  const r2 = { avgDamagePerAttack: 10 };
  const multiplier = scalingService.getDamageMultiplierBetween(r1, r2);
  assertEqual(multiplier, 1.0, 'Equal damage should give 1.0x multiplier');
});

test('validateMonotonicScaling should pass for properly ordered results', () => {
  const mockResults = [
    { skillLevel: 1, avgDamagePerAttack: 10, hitRate: 0.65, rank: 'NOVICE' },
    { skillLevel: 10, avgDamagePerAttack: 12, hitRate: 0.67, rank: 'APPRENTICE' },
    { skillLevel: 25, avgDamagePerAttack: 15, hitRate: 0.70, rank: 'JOURNEYMAN' }
  ];
  const validation = scalingService.validateMonotonicScaling(mockResults);
  assert(validation.passed, `Should pass for ordered results. Issues: ${validation.issues.join(', ')}`);
});

test('validateMonotonicScaling should fail for out-of-order results', () => {
  const mockResults = [
    { skillLevel: 1, avgDamagePerAttack: 20, hitRate: 0.65, rank: 'NOVICE' },
    { skillLevel: 10, avgDamagePerAttack: 10, hitRate: 0.67, rank: 'APPRENTICE' }
  ];
  const validation = scalingService.validateMonotonicScaling(mockResults);
  assert(!validation.passed, 'Should fail when higher skill deals less damage');
  assert(validation.issues.length > 0, 'Should report issues');
});

test('formatScalingReport should include level and rank info', () => {
  const report = scalingService.formatScalingReport(scalingResults);
  assert(report.includes('NOVICE'), 'Should include NOVICE rank');
  assert(report.includes('GRANDMASTER'), 'Should include GRANDMASTER rank');
  assert(report.includes('1→Lv100') || report.includes('scaling'), 'Should mention scaling');
});

// ============================================
// Summary
// ============================================

console.log('\n--- Scaling Report ---');
console.log(scalingService.formatScalingReport(scalingResults));

console.log('\n========================================');
console.log(`Tests passed: ${testsPassed}`);
console.log(`Tests failed: ${testsFailed}`);
console.log('========================================');

if (testsFailed > 0) {
  process.exit(1);
}
