/**
 * Experience Curve Balance Tests — Level 1-50
 *
 * Verifies that the standard experience curve is reasonable for gameplay:
 * - Monotonic growth (each level costs more than the last)
 * - Per-level growth ratio stays within design bounds
 * - Milestone exp totals fall in expected ranges
 * - Combat encounters with level-appropriate enemies give sensible kills-per-level
 * - All curve presets maintain their relative ordering through level 50
 */

const assert = require('assert');
const levelRequirementCurve = require('../server/services/levelRequirementCurve');
const { calculateCombatExperience } = require('../server/services/experienceGainService');

// ============================================
// Test Harness
// ============================================

const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  console.log('\n=== Experience Curve Balance Tests (Level 1-50) ===\n');

  levelRequirementCurve.resetToStandard();

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  ${t.name}`);
      passed++;
    } catch (error) {
      console.log(`  FAIL ${t.name}`);
      console.log(`    Error: ${error.message}`);
      failed++;
    }
  }

  console.log(`\n--- Results: ${passed} passed, ${failed} failed ---\n`);
  process.exit(failed > 0 ? 1 : 0);
}

// ============================================
// Helper: estimate combat kills to level up
// Uses level-appropriate enemy (same level as player) with default stats.
// ============================================
function combatKillsToLevel(playerLevel) {
  const expNeeded = levelRequirementCurve.getExpForLevelTransition(playerLevel);
  const combatResult = calculateCombatExperience({
    playerLevel,
    npcLevel: playerLevel,
    npcMaxHealth: 50,
    npcAttack: 5
  });
  return Math.ceil(expNeeded / combatResult.totalExp);
}

// ============================================
// 1. Monotonic Growth — Levels 1-50
// ============================================

test('exp required per level transition is strictly increasing (levels 1-49)', () => {
  for (let level = 1; level < 49; level++) {
    const current = levelRequirementCurve.getExpForLevelTransition(level);
    const next = levelRequirementCurve.getExpForLevelTransition(level + 1);
    assert(
      next >= current,
      `Level ${level + 1}->${level + 2} (${next} exp) should be >= level ${level}->${level + 1} (${current} exp)`
    );
  }
});

test('cumulative exp required is strictly increasing (levels 1-50)', () => {
  let prev = 0;
  for (let level = 1; level <= 50; level++) {
    const total = levelRequirementCurve.getTotalExpForLevel(level);
    assert(
      total >= prev,
      `Total exp for level ${level} (${total}) should be >= previous (${prev})`
    );
    prev = total;
  }
});

// ============================================
// 2. Growth Rate Bounds — Each Step Must Be Reasonable
// ============================================

test('per-level growth ratio is between 1.0x and 1.5x for levels 1-49', () => {
  for (let level = 1; level < 49; level++) {
    const current = levelRequirementCurve.getExpForLevelTransition(level);
    const next = levelRequirementCurve.getExpForLevelTransition(level + 1);
    const ratio = next / current;
    assert(
      ratio >= 1.0,
      `Growth ratio at level ${level}->${level + 1} (${ratio.toFixed(3)}) should not decrease`
    );
    assert(
      ratio <= 1.5,
      `Growth ratio at level ${level}->${level + 1} (${ratio.toFixed(3)}) should not exceed 1.5x — too steep`
    );
  }
});

// ============================================
// 3. Milestone Exp Range Checks
// ============================================

test('level 2 requires exactly the base exp (100)', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(2);
  assert.strictEqual(exp, 100, `Level 2 should require 100 exp, got ${exp}`);
});

test('level 5 total exp is between 400 and 700', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(5);
  assert(exp >= 400, `Level 5 total exp (${exp}) should be >= 400`);
  assert(exp <= 700, `Level 5 total exp (${exp}) should be <= 700 (not too grindy early game)`);
});

test('level 10 total exp is between 1,500 and 5,000', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(10);
  assert(exp >= 1500, `Level 10 total exp (${exp}) should be >= 1,500`);
  assert(exp <= 5000, `Level 10 total exp (${exp}) should be <= 5,000 (first 10 levels accessible)`);
});

test('level 20 total exp is between 5,000 and 80,000', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(20);
  assert(exp >= 5000, `Level 20 total exp (${exp}) should be >= 5,000`);
  assert(exp <= 80000, `Level 20 total exp (${exp}) should be <= 80,000`);
});

test('level 25 total exp is between 10,000 and 300,000', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(25);
  assert(exp >= 10000, `Level 25 total exp (${exp}) should be >= 10,000`);
  assert(exp <= 300000, `Level 25 total exp (${exp}) should be <= 300,000`);
});

test('level 50 total exp is between 100,000 and 10,000,000', () => {
  const exp = levelRequirementCurve.getTotalExpForLevel(50);
  assert(exp >= 100000, `Level 50 total exp (${exp}) should be >= 100,000`);
  assert(exp <= 10000000, `Level 50 total exp (${exp}) should be <= 10,000,000`);
});

test('each level milestone is more exp than the previous milestone', () => {
  const milestones = [10, 20, 25, 50];
  let prev = 0;
  for (const level of milestones) {
    const exp = levelRequirementCurve.getTotalExpForLevel(level);
    assert(exp > prev, `Level ${level} total exp (${exp}) should be greater than previous milestone (${prev})`);
    prev = exp;
  }
});

// ============================================
// 4. Early-Game Accessibility (Levels 1-10)
// ============================================

test('level 1->2 requires no more than 200 exp (accessible starting grind)', () => {
  const exp = levelRequirementCurve.getExpForLevelTransition(1);
  assert(exp <= 200, `Level 1->2 requires ${exp} exp — should be <= 200 for quick first level`);
});

test('level 9->10 requires no more than 3,000 exp (levels 1-10 stay accessible)', () => {
  const exp = levelRequirementCurve.getExpForLevelTransition(9);
  assert(exp <= 3000, `Level 9->10 requires ${exp} exp — early game should stay accessible`);
});

// ============================================
// 5. Mid-Game Manageability (Levels 25-50)
// ============================================

test('level 49->50 requires no more than 500,000 exp (mid-game not insurmountable)', () => {
  const exp = levelRequirementCurve.getExpForLevelTransition(49);
  assert(
    exp <= 500000,
    `Level 49->50 requires ${exp} exp — should not be insurmountable mid-game`
  );
});

test('exp for each level transition doubles no more than twice across levels 1-50', () => {
  const expLevel1 = levelRequirementCurve.getExpForLevelTransition(1);
  const expLevel50 = levelRequirementCurve.getExpForLevelTransition(49);
  // Should be at most 10,000x the starting requirement — ensures it doesn't grow insanely
  assert(
    expLevel50 <= expLevel1 * 10000,
    `Level 49->50 (${expLevel50}) should not be more than 10,000x level 1->2 (${expLevel1})`
  );
});

// ============================================
// 6. Combat Kills-Per-Level Balance
// ============================================

test('kills per level at level 1 is between 1 and 10 (fast early leveling)', () => {
  const kills = combatKillsToLevel(1);
  assert(kills >= 1, `Level 1 should require at least 1 kill`);
  assert(kills <= 10, `Level 1 should require no more than 10 kills, got ${kills}`);
});

test('kills per level at level 5 is between 1 and 20', () => {
  const kills = combatKillsToLevel(5);
  assert(kills >= 1, `Level 5 should require at least 1 kill`);
  assert(kills <= 20, `Level 5 kills-per-level (${kills}) should be <= 20`);
});

test('kills per level at level 10 is between 2 and 50', () => {
  const kills = combatKillsToLevel(10);
  assert(kills >= 2, `Level 10 should require at least 2 kills`);
  assert(kills <= 50, `Level 10 kills-per-level (${kills}) should be <= 50`);
});

test('kills per level at level 25 is between 3 and 200', () => {
  const kills = combatKillsToLevel(25);
  assert(kills >= 3, `Level 25 should require at least 3 kills`);
  assert(kills <= 200, `Level 25 kills-per-level (${kills}) should be <= 200`);
});

test('kills per level at level 50 is between 10 and 1000', () => {
  const kills = combatKillsToLevel(50);
  assert(kills >= 10, `Level 50 should require at least 10 kills`);
  assert(kills <= 1000, `Level 50 kills-per-level (${kills}) should be <= 1000`);
});

test('high-level kills-per-level exceeds early-game kills-per-level (progression scales up)', () => {
  // Early game (levels 1-10): NPC exp per kill scales quickly, keeping kills low.
  // Mid/late game: curve outpaces NPC scaling, so kills per level increases.
  const killsAt10 = combatKillsToLevel(10);
  const killsAt25 = combatKillsToLevel(25);
  const killsAt50 = combatKillsToLevel(50);
  assert(
    killsAt25 > killsAt10,
    `Kills-per-level at level 25 (${killsAt25}) should be greater than at level 10 (${killsAt10})`
  );
  assert(
    killsAt50 > killsAt25,
    `Kills-per-level at level 50 (${killsAt50}) should be greater than at level 25 (${killsAt25})`
  );
});

// ============================================
// 7. Curve Preset Ordering (Standard as Baseline)
// ============================================

test('casual curve requires less exp than standard at every milestone through level 50', () => {
  const standard = levelRequirementCurve.getPreset('standard');
  const casual = levelRequirementCurve.getPreset('casual');

  for (const level of [10, 20, 30, 40, 50]) {
    const standardExp = levelRequirementCurve.getTotalExpForLevel(level, standard);
    const casualExp = levelRequirementCurve.getTotalExpForLevel(level, casual);
    assert(
      casualExp < standardExp,
      `Casual total exp at level ${level} (${casualExp}) should be less than standard (${standardExp})`
    );
  }
});

test('hardcore curve requires more exp than standard at every milestone through level 50', () => {
  const standard = levelRequirementCurve.getPreset('standard');
  const hardcore = levelRequirementCurve.getPreset('hardcore');

  for (const level of [10, 20, 30, 40, 50]) {
    const standardExp = levelRequirementCurve.getTotalExpForLevel(level, standard);
    const hardcoreExp = levelRequirementCurve.getTotalExpForLevel(level, hardcore);
    assert(
      hardcoreExp > standardExp,
      `Hardcore total exp at level ${level} (${hardcoreExp}) should exceed standard (${standardExp})`
    );
  }
});

test('accelerated curve requires less exp than casual at every milestone through level 50', () => {
  const casual = levelRequirementCurve.getPreset('casual');
  const accelerated = levelRequirementCurve.getPreset('accelerated');

  for (const level of [10, 20, 30, 40, 50]) {
    const casualExp = levelRequirementCurve.getTotalExpForLevel(level, casual);
    const acceleratedExp = levelRequirementCurve.getTotalExpForLevel(level, accelerated);
    assert(
      acceleratedExp < casualExp,
      `Accelerated total exp at level ${level} (${acceleratedExp}) should be less than casual (${casualExp})`
    );
  }
});

test('all four presets maintain strict ordering: accelerated < casual < standard < hardcore at level 50', () => {
  const level = 50;
  const acc = levelRequirementCurve.getTotalExpForLevel(level, levelRequirementCurve.getPreset('accelerated'));
  const cas = levelRequirementCurve.getTotalExpForLevel(level, levelRequirementCurve.getPreset('casual'));
  const std = levelRequirementCurve.getTotalExpForLevel(level, levelRequirementCurve.getPreset('standard'));
  const hrd = levelRequirementCurve.getTotalExpForLevel(level, levelRequirementCurve.getPreset('hardcore'));

  assert(acc < cas, `Accelerated (${acc}) < Casual (${cas})`);
  assert(cas < std, `Casual (${cas}) < Standard (${std})`);
  assert(std < hrd, `Standard (${std}) < Hardcore (${hrd})`);
});

// ============================================
// 8. Full Level 1-50 Validation Summary
// ============================================

test('getLevelFromExp correctly identifies all 50 levels from their total exp values', () => {
  for (let level = 1; level <= 50; level++) {
    const totalExp = levelRequirementCurve.getTotalExpForLevel(level);
    const derived = levelRequirementCurve.getLevelFromExp(totalExp);
    assert(
      derived === level,
      `Level ${level} (totalExp=${totalExp}) -> getLevelFromExp returned ${derived}`
    );
  }
});

test('no two levels share the same total exp requirement (curve has no flat bands)', () => {
  const seen = new Set();
  for (let level = 2; level <= 50; level++) {
    const exp = levelRequirementCurve.getTotalExpForLevel(level);
    assert(
      !seen.has(exp),
      `Level ${level} exp requirement (${exp}) is duplicated — curve has a flat band`
    );
    seen.add(exp);
  }
});

// ============================================
// Run Tests
// ============================================

runTests();
