/**
 * Skill Level Requirements Tests
 * Validates the skill exp curve at key rank milestones (levels 1-100)
 * and verifies category multipliers are applied correctly.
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
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

const {
  EXP_CURVE,
  SKILL_RANKS,
  SKILL_CATEGORIES,
  CATEGORY_EXP_MULTIPLIERS,
  getExpForLevel,
  getTotalExpForLevel,
  getLevelFromExp,
  getRankFromLevel,
  calculateExpGain
} = require('../server/services/skillExperienceService');

// ============================================
// Exp Curve Configuration Tests
// ============================================

console.log('\n=== EXP_CURVE Configuration Tests ===');

test('baseExp should be 150', () => {
  assertEqual(EXP_CURVE.baseExp, 150, 'baseExp should be 150 for balanced early progression');
});

test('multiplier should be 1.13', () => {
  assertEqual(EXP_CURVE.multiplier, 1.13, 'multiplier should be 1.13 (gentler curve than original 1.15)');
});

test('maxLevel should be 100', () => {
  assertEqual(EXP_CURVE.maxLevel, 100, 'maxLevel should be 100');
});

// ============================================
// Rank Boundary Tests
// ============================================

console.log('\n=== Rank Boundary Tests ===');

test('Level 1 should be NOVICE', () => {
  assertEqual(getRankFromLevel(1), 'NOVICE');
});

test('Level 9 should be NOVICE', () => {
  assertEqual(getRankFromLevel(9), 'NOVICE');
});

test('Level 10 should be APPRENTICE', () => {
  assertEqual(getRankFromLevel(10), 'APPRENTICE');
});

test('Level 24 should be APPRENTICE', () => {
  assertEqual(getRankFromLevel(24), 'APPRENTICE');
});

test('Level 25 should be JOURNEYMAN', () => {
  assertEqual(getRankFromLevel(25), 'JOURNEYMAN');
});

test('Level 49 should be JOURNEYMAN', () => {
  assertEqual(getRankFromLevel(49), 'JOURNEYMAN');
});

test('Level 50 should be EXPERT', () => {
  assertEqual(getRankFromLevel(50), 'EXPERT');
});

test('Level 74 should be EXPERT', () => {
  assertEqual(getRankFromLevel(74), 'EXPERT');
});

test('Level 75 should be MASTER', () => {
  assertEqual(getRankFromLevel(75), 'MASTER');
});

test('Level 99 should be MASTER', () => {
  assertEqual(getRankFromLevel(99), 'MASTER');
});

test('Level 100 should be GRANDMASTER', () => {
  assertEqual(getRankFromLevel(100), 'GRANDMASTER');
});

// ============================================
// Exp Curve Shape Tests
// ============================================

console.log('\n=== Exp Curve Shape Tests ===');

test('Level 2 requires 150 exp (baseExp)', () => {
  assertEqual(getExpForLevel(2), 150, 'Level 2 should cost exactly baseExp');
});

test('Each level costs more than the previous', () => {
  for (let lvl = 3; lvl <= 10; lvl++) {
    assert(
      getExpForLevel(lvl) > getExpForLevel(lvl - 1),
      `Level ${lvl} should cost more than level ${lvl - 1}`
    );
  }
});

test('Level 1 requires 0 exp (already at level 1)', () => {
  assertEqual(getExpForLevel(1), 0);
});

test('Level beyond max returns Infinity', () => {
  assertEqual(getExpForLevel(101), Infinity);
});

// ============================================
// Milestone Total Exp Tests
// ============================================

console.log('\n=== Milestone Total Exp Tests ===');

// These thresholds ensure progression feels balanced:
// - APPRENTICE (10) reachable in a short play session
// - JOURNEYMAN (25) requires moderate dedication
// - EXPERT (50) requires significant investment
// - GRANDMASTER (100) requires serious long-term play

test('Total exp to reach APPRENTICE (10) is between 1,000 and 3,000', () => {
  const total = getTotalExpForLevel(10);
  assert(total >= 1000 && total <= 3000,
    `APPRENTICE threshold should be 1,000-3,000 exp, got ${total}`);
});

test('Total exp to reach JOURNEYMAN (25) is between 10,000 and 50,000', () => {
  const total = getTotalExpForLevel(25);
  assert(total >= 10000 && total <= 50000,
    `JOURNEYMAN threshold should be 10,000-50,000 exp, got ${total}`);
});

test('Total exp to reach EXPERT (50) is between 100,000 and 2,000,000', () => {
  const total = getTotalExpForLevel(50);
  assert(total >= 100000 && total <= 2000000,
    `EXPERT threshold should be 100,000-2,000,000 exp, got ${total}`);
});

test('Total exp to reach MASTER (75) is greater than EXPERT (50)', () => {
  assert(getTotalExpForLevel(75) > getTotalExpForLevel(50),
    'MASTER should require more total exp than EXPERT');
});

test('Total exp to reach GRANDMASTER (100) is greater than MASTER (75)', () => {
  assert(getTotalExpForLevel(100) > getTotalExpForLevel(75),
    'GRANDMASTER should require more total exp than MASTER');
});

test('Progression steepens: JOURNEYMAN->EXPERT gap > NOVICE->JOURNEYMAN gap', () => {
  const noviceToJourneyman = getTotalExpForLevel(25) - getTotalExpForLevel(1);
  const journeymanToExpert = getTotalExpForLevel(50) - getTotalExpForLevel(25);
  assert(journeymanToExpert > noviceToJourneyman,
    'Later rank gaps should cost more than earlier rank gaps');
});

// ============================================
// getLevelFromExp Roundtrip Tests
// ============================================

console.log('\n=== getLevelFromExp Roundtrip Tests ===');

test('0 exp = level 1', () => {
  assertEqual(getLevelFromExp(0), 1);
});

test('Exactly enough exp for level 10 returns level 10', () => {
  const expNeeded = getTotalExpForLevel(10);
  assertEqual(getLevelFromExp(expNeeded), 10,
    `With ${expNeeded} total exp should be level 10`);
});

test('One less than level 10 exp returns level 9', () => {
  const expNeeded = getTotalExpForLevel(10);
  assertEqual(getLevelFromExp(expNeeded - 1), 9,
    'One exp short of level 10 should still be level 9');
});

test('Enough exp for level 50 roundtrips correctly', () => {
  const expNeeded = getTotalExpForLevel(50);
  assertEqual(getLevelFromExp(expNeeded), 50);
});

test('Enough exp for level 100 returns level 100 (max)', () => {
  const expNeeded = getTotalExpForLevel(100);
  assertEqual(getLevelFromExp(expNeeded), 100);
});

// ============================================
// Category Multiplier Tests
// ============================================

console.log('\n=== Category Multiplier Tests ===');

test('All skill categories have multipliers defined', () => {
  const categories = Object.values(SKILL_CATEGORIES);
  for (const cat of categories) {
    assert(CATEGORY_EXP_MULTIPLIERS[cat] !== undefined,
      `Category '${cat}' should have a multiplier defined`);
  }
});

test('All category multipliers are positive numbers', () => {
  for (const [cat, mult] of Object.entries(CATEGORY_EXP_MULTIPLIERS)) {
    assert(typeof mult === 'number' && mult > 0,
      `Category '${cat}' multiplier should be a positive number, got ${mult}`);
  }
});

test('UTILITY multiplier is highest (rarest usage)', () => {
  const utilMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.UTILITY];
  for (const [cat, mult] of Object.entries(CATEGORY_EXP_MULTIPLIERS)) {
    if (cat !== SKILL_CATEGORIES.UTILITY) {
      assert(utilMult >= mult,
        `UTILITY (${utilMult}) should have highest or equal multiplier vs ${cat} (${mult})`);
    }
  }
});

test('COMBAT and MAGIC multipliers are equal baseline', () => {
  const combatMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.COMBAT];
  const magicMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.MAGIC];
  assertEqual(combatMult, magicMult,
    'Combat and magic should have the same baseline multiplier');
});

test('CRAFTING and GATHERING have higher multiplier than COMBAT', () => {
  const combatMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.COMBAT];
  const craftMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.CRAFTING];
  const gatherMult = CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.GATHERING];
  assert(craftMult > combatMult,
    `Crafting (${craftMult}) should have higher multiplier than combat (${combatMult})`);
  assert(gatherMult > combatMult,
    `Gathering (${gatherMult}) should have higher multiplier than combat (${combatMult})`);
});

test('calculateExpGain applies category multiplier correctly', () => {
  const withoutCategory = calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 10
  });

  const withCombat = calculateExpGain({
    activityType: 'combat_hit',
    skillLevel: 10,
    targetLevel: 10,
    skillCategory: SKILL_CATEGORIES.COMBAT
  });

  const withUtility = calculateExpGain({
    activityType: 'utility_success',
    skillLevel: 10,
    targetLevel: 10,
    skillCategory: SKILL_CATEGORIES.UTILITY
  });

  // No category = multiplier of 1.0, same as COMBAT
  assertEqual(withoutCategory.categoryMultiplier, 1.0,
    'No category should use default multiplier of 1.0');
  assertEqual(withCombat.categoryMultiplier, CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.COMBAT],
    'Combat category multiplier should be applied');
  assertEqual(withUtility.categoryMultiplier, CATEGORY_EXP_MULTIPLIERS[SKILL_CATEGORIES.UTILITY],
    'Utility category multiplier should be applied');

  // Utility should grant more exp than combat for same base activity
  assert(withUtility.expGained > withCombat.expGained,
    `Utility exp (${withUtility.expGained}) should be greater than combat exp (${withCombat.expGained})`);
});

// ============================================
// Print Curve Summary
// ============================================

console.log('\n=== Skill Exp Curve Summary ===');

const milestones = [
  { level: 2, label: 'Level 2' },
  { level: 10, label: 'Apprentice (10)' },
  { level: 25, label: 'Journeyman (25)' },
  { level: 50, label: 'Expert (50)' },
  { level: 75, label: 'Master (75)' },
  { level: 100, label: 'Grandmaster (100)' }
];

console.log('Rank Milestone | Total Exp Needed | Single Level Cost');
console.log('---------------|------------------|------------------');
for (const { level, label } of milestones) {
  const total = getTotalExpForLevel(level);
  const single = getExpForLevel(level);
  const totalStr = total.toLocaleString().padStart(16);
  const singleStr = single.toLocaleString().padStart(18);
  console.log(`${label.padEnd(15)}|${totalStr} |${singleStr}`);
}

console.log('\n=== Category Multipliers ===');
for (const [cat, mult] of Object.entries(CATEGORY_EXP_MULTIPLIERS)) {
  console.log(`  ${cat.padEnd(12)}: x${mult.toFixed(2)}`);
}

// ============================================
// Results
// ============================================

console.log(`\n=== Results: ${testsPassed} passed, ${testsFailed} failed ===`);

if (testsFailed > 0) {
  process.exit(1);
}
