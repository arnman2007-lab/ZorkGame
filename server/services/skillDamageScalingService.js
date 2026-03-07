/**
 * Skill Damage Scaling Service
 * Tests and validates how skill levels affect damage output over combat simulations
 */

const skillCombatService = require('./skillCombatService');

// ============================================
// Configuration
// ============================================

const SCALING_CONFIG = {
  // Weapon base damage for testing
  baseWeaponDamage: 20,
  // Player base stats for a level 10 fighter
  playerStrength: 15,
  // Enemy defense for a standard test enemy
  enemyDefense: 10,
  // Base hit chance (before skill bonuses)
  baseHitChance: 65,
  // Base crit chance (before skill bonuses)
  baseCritChance: 5,
  // Crit damage multiplier
  baseCritMultiplier: 1.5
};

// Skill levels at each rank boundary
const TEST_SKILL_LEVELS = [1, 10, 25, 50, 75, 100];

// ============================================
// Simulation Helpers
// ============================================

/**
 * Calculate damage for a single attack at a given skill level
 * @param {number} skillLevel - The weapon skill level
 * @returns {Object} Attack result with damage, hit, and crit info
 */
function simulateSingleAttack(skillLevel) {
  const bonuses = skillCombatService.calculateSkillBonuses(skillLevel);

  const hitChance = Math.min(95, SCALING_CONFIG.baseHitChance + (bonuses.hitChanceBonus || 0));
  const critChance = Math.min(50, SCALING_CONFIG.baseCritChance + (bonuses.critChanceBonus || 0));
  const damageMultiplier = bonuses.damageMultiplier || 1.0;
  const critDamageBonus = bonuses.critDamageBonus || 0;

  const hitRoll = Math.random() * 100;
  if (hitRoll >= hitChance) {
    return { damage: 0, hit: false, crit: false };
  }

  // Calculate base damage with strength scaling
  const strengthBonus = Math.floor(SCALING_CONFIG.playerStrength * 0.5);
  const rawDamage = SCALING_CONFIG.baseWeaponDamage + strengthBonus;

  // Apply defense reduction (D / (D + K) formula with K=50)
  const defenseReduction = SCALING_CONFIG.enemyDefense / (SCALING_CONFIG.enemyDefense + 50);
  const reducedDamage = rawDamage * (1 - defenseReduction);

  // Apply skill damage multiplier
  const skilledDamage = reducedDamage * damageMultiplier;

  // Check for crit
  const critRoll = Math.random() * 100;
  const isCrit = critRoll < critChance;
  const critMultiplier = isCrit ? (SCALING_CONFIG.baseCritMultiplier + critDamageBonus) : 1.0;

  const finalDamage = Math.max(1, Math.floor(skilledDamage * critMultiplier));

  return { damage: finalDamage, hit: true, crit: isCrit };
}

/**
 * Run a Monte Carlo simulation for a skill level
 * @param {number} skillLevel - The weapon skill level
 * @param {number} iterations - Number of attacks to simulate
 * @returns {Object} Aggregated statistics
 */
function runScalingSimulation(skillLevel, iterations = 200) {
  let totalDamage = 0;
  let hits = 0;
  let crits = 0;
  let maxDamage = 0;
  let minDamageOnHit = Infinity;

  for (let i = 0; i < iterations; i++) {
    const result = simulateSingleAttack(skillLevel);
    if (result.hit) {
      hits++;
      totalDamage += result.damage;
      if (result.crit) crits++;
      if (result.damage > maxDamage) maxDamage = result.damage;
      if (result.damage < minDamageOnHit) minDamageOnHit = result.damage;
    }
  }

  const bonuses = skillCombatService.calculateSkillBonuses(skillLevel);

  return {
    skillLevel,
    rank: bonuses.rank,
    iterations,
    hits,
    hitRate: hits / iterations,
    crits,
    critRate: hits > 0 ? crits / hits : 0,
    totalDamage,
    avgDamagePerAttack: totalDamage / iterations,
    avgDamagePerHit: hits > 0 ? totalDamage / hits : 0,
    maxDamage,
    minDamageOnHit: minDamageOnHit === Infinity ? 0 : minDamageOnHit,
    damageMultiplier: bonuses.damageMultiplier,
    hitChanceBonus: bonuses.hitChanceBonus,
    critChanceBonus: bonuses.critChanceBonus
  };
}

/**
 * Run simulations across all test skill levels
 * @param {number} iterations - Iterations per skill level
 * @returns {Object[]} Array of simulation results ordered by skill level
 */
function runFullScalingTest(iterations = 200) {
  return TEST_SKILL_LEVELS.map(level => runScalingSimulation(level, iterations));
}

/**
 * Verify that damage scaling is monotonically increasing across skill levels
 * @param {Object[]} results - Array of simulation results
 * @returns {Object} Validation result with pass/fail and details
 */
function validateMonotonicScaling(results) {
  const issues = [];

  for (let i = 1; i < results.length; i++) {
    const prev = results[i - 1];
    const curr = results[i];

    if (curr.avgDamagePerAttack <= prev.avgDamagePerAttack) {
      issues.push(
        `Skill ${curr.skillLevel} avg damage (${curr.avgDamagePerAttack.toFixed(2)}) ` +
        `not greater than skill ${prev.skillLevel} (${prev.avgDamagePerAttack.toFixed(2)})`
      );
    }

    if (curr.hitRate < prev.hitRate - 0.07) {
      issues.push(
        `Skill ${curr.skillLevel} hit rate (${(curr.hitRate * 100).toFixed(1)}%) ` +
        `is significantly less than skill ${prev.skillLevel} (${(prev.hitRate * 100).toFixed(1)}%)`
      );
    }
  }

  return {
    passed: issues.length === 0,
    issues
  };
}

/**
 * Calculate the damage multiplier between two skill levels
 * @param {Object} lowResult - Lower skill level result
 * @param {Object} highResult - Higher skill level result
 * @returns {number} Multiplier (e.g. 1.3 = 30% more damage)
 */
function getDamageMultiplierBetween(lowResult, highResult) {
  if (lowResult.avgDamagePerAttack === 0) return 0;
  return highResult.avgDamagePerAttack / lowResult.avgDamagePerAttack;
}

/**
 * Get a summary report of scaling results
 * @param {Object[]} results - Array of simulation results
 * @returns {string} Formatted report string
 */
function formatScalingReport(results) {
  const lines = ['Skill Damage Scaling Report', '='.repeat(40)];

  results.forEach(r => {
    lines.push(
      `Level ${String(r.skillLevel).padStart(3)} (${r.rank.padEnd(12)}): ` +
      `AvgDmg/Atk=${r.avgDamagePerAttack.toFixed(1).padStart(5)}, ` +
      `HitRate=${(r.hitRate * 100).toFixed(0).padStart(2)}%, ` +
      `CritRate=${(r.critRate * 100).toFixed(0).padStart(2)}%`
    );
  });

  const level1 = results[0];
  const level100 = results[results.length - 1];
  const totalMultiplier = getDamageMultiplierBetween(level1, level100);
  lines.push('');
  lines.push(`Total scaling Lv1→Lv100: ${totalMultiplier.toFixed(2)}x`);

  return lines.join('\n');
}

// ============================================
// Exports
// ============================================

module.exports = {
  SCALING_CONFIG,
  TEST_SKILL_LEVELS,
  simulateSingleAttack,
  runScalingSimulation,
  runFullScalingTest,
  validateMonotonicScaling,
  getDamageMultiplierBetween,
  formatScalingReport
};
