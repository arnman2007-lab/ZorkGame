/**
 * Tests for NPC Difficulty Scaling Service
 * Covers: getTierMultipliers, scaleByTier, getTierForLevelDelta,
 *         scaleByPlayerLevel, calculateExperienceReward, getLootMultiplier, getAllTiers
 */

const npcDifficultyService = require('../server/services/npcDifficultyService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

console.log('\n=== NPC Difficulty Scaling Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports DIFFICULTY_TIERS', () => {
  const t = npcDifficultyService.DIFFICULTY_TIERS;
  assert(t.TRIVIAL === 'trivial');
  assert(t.EASY === 'easy');
  assert(t.NORMAL === 'normal');
  assert(t.HARD === 'hard');
  assert(t.ELITE === 'elite');
  assert(t.BOSS === 'boss');
});

test('exports TIER_MULTIPLIERS for all tiers', () => {
  const tm = npcDifficultyService.TIER_MULTIPLIERS;
  for (const tier of Object.values(npcDifficultyService.DIFFICULTY_TIERS)) {
    assert(tm[tier], `Missing multipliers for tier: ${tier}`);
    assert(typeof tm[tier].health === 'number');
    assert(typeof tm[tier].experience === 'number');
  }
});

test('exports DIFFICULTY_RESULTS', () => {
  const r = npcDifficultyService.DIFFICULTY_RESULTS;
  assert(r.SUCCESS === 'success');
  assert(r.INVALID_TIER === 'invalid_tier');
  assert(r.INVALID_DATA === 'invalid_data');
});

test('exports all required functions', () => {
  const fns = ['getTierMultipliers', 'getAllTiers', 'scaleByTier', 'scaleByPlayerLevel',
    'getTierForLevelDelta', 'calculateExperienceReward', 'getLootMultiplier', 'on', 'off', 'reset'];
  for (const fn of fns) assert(typeof npcDifficultyService[fn] === 'function', `Missing: ${fn}`);
});

test('normal tier has 1.0 multipliers', () => {
  const m = npcDifficultyService.TIER_MULTIPLIERS['normal'];
  assertEqual(m.health, 1.0);
  assertEqual(m.attack, 1.0);
  assertEqual(m.experience, 1.0);
  assertEqual(m.loot, 1.0);
});

test('boss tier has highest multipliers', () => {
  const boss = npcDifficultyService.TIER_MULTIPLIERS['boss'];
  const normal = npcDifficultyService.TIER_MULTIPLIERS['normal'];
  assert(boss.health > normal.health);
  assert(boss.experience > normal.experience);
});

// ==========================================
// getTierMultipliers
// ==========================================
console.log('\n--- getTierMultipliers Tests ---');

test('fails for invalid tier', () => {
  const r = npcDifficultyService.getTierMultipliers('godmode');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_TIER);
});

test('returns multipliers for valid tier', () => {
  const r = npcDifficultyService.getTierMultipliers('normal');
  assert(r.success);
  assertEqual(r.multipliers.health, 1.0);
  assertEqual(r.multipliers.experience, 1.0);
});

test('returns multipliers for boss tier', () => {
  const r = npcDifficultyService.getTierMultipliers('boss');
  assert(r.success);
  assert(r.multipliers.health >= 5.0);
});

// ==========================================
// scaleByTier
// ==========================================
console.log('\n--- scaleByTier Tests ---');

test('fails for null baseStats', () => {
  const r = npcDifficultyService.scaleByTier(null, 'normal');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_DATA);
});

test('fails for invalid tier', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100 }, 'legendary');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_TIER);
});

test('scales health by normal multiplier (unchanged)', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100 }, 'normal');
  assert(r.success);
  assertEqual(r.scaledStats.health, 100);
});

test('scales health by hard multiplier', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100 }, 'hard');
  assert(r.success);
  assert(r.scaledStats.health > 100);
});

test('scales health by trivial multiplier (halved)', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100 }, 'trivial');
  assert(r.success);
  assertEqual(r.scaledStats.health, 50);
});

test('scales multiple stats at once', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100, attack: 20, defense: 10 }, 'hard');
  assert(r.success);
  assert(r.scaledStats.health !== undefined);
  assert(r.scaledStats.attack !== undefined);
  assert(r.scaledStats.defense !== undefined);
});

test('ignores stats not provided', () => {
  const r = npcDifficultyService.scaleByTier({ health: 100 }, 'hard');
  assert(r.success);
  assert(r.scaledStats.attack === undefined);
});

test('returns tier in result', () => {
  const r = npcDifficultyService.scaleByTier({ health: 50 }, 'elite');
  assert(r.success);
  assertEqual(r.tier, 'elite');
});

test('minimum scaled value is 1', () => {
  const r = npcDifficultyService.scaleByTier({ health: 1 }, 'trivial');
  assert(r.success);
  assert(r.scaledStats.health >= 1);
});

// ==========================================
// getTierForLevelDelta
// ==========================================
console.log('\n--- getTierForLevelDelta Tests ---');

test('fails for invalid npcLevel', () => {
  const r = npcDifficultyService.getTierForLevelDelta(0, 5);
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_DATA);
});

test('fails for invalid playerLevel', () => {
  const r = npcDifficultyService.getTierForLevelDelta(5, 0);
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_DATA);
});

test('npc much lower than player = trivial', () => {
  const r = npcDifficultyService.getTierForLevelDelta(1, 20); // delta = -19
  assert(r.success);
  assertEqual(r.tier, 'trivial');
});

test('npc slightly lower than player = easy', () => {
  const r = npcDifficultyService.getTierForLevelDelta(6, 10); // delta = -4
  assert(r.success);
  assertEqual(r.tier, 'easy');
});

test('npc same level as player = normal', () => {
  const r = npcDifficultyService.getTierForLevelDelta(10, 10); // delta = 0
  assert(r.success);
  assertEqual(r.tier, 'normal');
});

test('npc slightly higher than player = hard', () => {
  const r = npcDifficultyService.getTierForLevelDelta(15, 10); // delta = 5
  assert(r.success);
  assertEqual(r.tier, 'hard');
});

test('npc much higher than player = elite', () => {
  const r = npcDifficultyService.getTierForLevelDelta(20, 10); // delta = 10
  assert(r.success);
  assertEqual(r.tier, 'elite');
});

test('npc extremely higher than player = boss', () => {
  const r = npcDifficultyService.getTierForLevelDelta(30, 10); // delta = 20
  assert(r.success);
  assertEqual(r.tier, 'boss');
});

test('returns levelDelta', () => {
  const r = npcDifficultyService.getTierForLevelDelta(15, 10);
  assert(r.success);
  assertEqual(r.levelDelta, 5);
});

// ==========================================
// scaleByPlayerLevel
// ==========================================
console.log('\n--- scaleByPlayerLevel Tests ---');

test('fails for invalid npcLevel', () => {
  const r = npcDifficultyService.scaleByPlayerLevel({ health: 100 }, 0, 10);
  assert(!r.success);
});

test('scales stats by player level delta', () => {
  const r = npcDifficultyService.scaleByPlayerLevel({ health: 100, attack: 10 }, 10, 10);
  assert(r.success, r.reason);
  assertEqual(r.tier, 'normal');
  assertEqual(r.scaledStats.health, 100); // normal = 1.0x
});

test('returns tier and levelDelta', () => {
  const r = npcDifficultyService.scaleByPlayerLevel({ health: 100 }, 5, 10);
  assert(r.success);
  assert(r.tier !== undefined);
  assert(r.levelDelta !== undefined);
  assertEqual(r.levelDelta, -5);
});

// ==========================================
// calculateExperienceReward
// ==========================================
console.log('\n--- calculateExperienceReward Tests ---');

test('fails for negative baseExperience', () => {
  const r = npcDifficultyService.calculateExperienceReward(-1, 'normal');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_DATA);
});

test('fails for invalid tier', () => {
  const r = npcDifficultyService.calculateExperienceReward(100, 'mythic');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_TIER);
});

test('normal tier returns same experience', () => {
  const r = npcDifficultyService.calculateExperienceReward(100, 'normal');
  assert(r.success);
  assertEqual(r.experience, 100);
});

test('boss tier multiplies experience significantly', () => {
  const r = npcDifficultyService.calculateExperienceReward(100, 'boss');
  assert(r.success);
  assert(r.experience > 100);
});

test('trivial tier reduces experience', () => {
  const r = npcDifficultyService.calculateExperienceReward(100, 'trivial');
  assert(r.success);
  assert(r.experience < 100);
});

test('returns tier and multiplier', () => {
  const r = npcDifficultyService.calculateExperienceReward(100, 'hard');
  assert(r.success);
  assertEqual(r.tier, 'hard');
  assert(typeof r.multiplier === 'number');
});

test('0 baseExperience returns 0', () => {
  const r = npcDifficultyService.calculateExperienceReward(0, 'boss');
  assert(r.success);
  assertEqual(r.experience, 0);
});

// ==========================================
// getLootMultiplier
// ==========================================
console.log('\n--- getLootMultiplier Tests ---');

test('fails for invalid tier', () => {
  const r = npcDifficultyService.getLootMultiplier('ancient');
  assert(!r.success);
  assertEqual(r.errorCode, npcDifficultyService.DIFFICULTY_RESULTS.INVALID_TIER);
});

test('returns 1.0 for normal tier', () => {
  const r = npcDifficultyService.getLootMultiplier('normal');
  assert(r.success);
  assertEqual(r.lootMultiplier, 1.0);
});

test('returns higher multiplier for boss tier', () => {
  const r = npcDifficultyService.getLootMultiplier('boss');
  assert(r.success);
  assert(r.lootMultiplier > 1.0);
});

// ==========================================
// getAllTiers
// ==========================================
console.log('\n--- getAllTiers Tests ---');

test('returns all 6 tiers', () => {
  const r = npcDifficultyService.getAllTiers();
  assertEqual(r.tiers.length, 6);
});

test('each tier has multipliers object', () => {
  const r = npcDifficultyService.getAllTiers();
  for (const t of r.tiers) {
    assert(typeof t.tier === 'string');
    assert(typeof t.multipliers === 'object');
    assert(typeof t.multipliers.health === 'number');
  }
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
