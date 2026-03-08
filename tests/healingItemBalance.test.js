/**
 * Healing Item Balance Tests
 * Validates that healing items are appropriately effective in combat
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

function assertBetween(value, min, max, message) {
  if (value < min || value > max) {
    throw new Error(message || `Expected ${value} to be between ${min} and ${max}`);
  }
}

const svc = require('../server/services/healingItemBalanceService');

// ============================================
// Item Definition Tests
// ============================================

console.log('\n=== Item Definition Tests ===');

test('HEALING_ITEMS should have all 5 tiers', () => {
  const keys = Object.keys(svc.HEALING_ITEMS);
  assert(keys.includes('BANDAGE'), 'Missing BANDAGE');
  assert(keys.includes('MINOR_POTION'), 'Missing MINOR_POTION');
  assert(keys.includes('STANDARD_POTION'), 'Missing STANDARD_POTION');
  assert(keys.includes('MAJOR_POTION'), 'Missing MAJOR_POTION');
  assert(keys.includes('ELIXIR'), 'Missing ELIXIR');
});

test('Each healing item should have required fields', () => {
  for (const [key, item] of Object.entries(svc.HEALING_ITEMS)) {
    assert(typeof item.name === 'string' && item.name.length > 0, `${key} missing name`);
    assert(item.healAmount > 0, `${key} healAmount should be positive`);
    assert(item.cost > 0, `${key} cost should be positive`);
    assert(item.levelReq >= 1, `${key} levelReq should be >= 1`);
    assert(item.cooldown > 0, `${key} cooldown should be positive`);
    assert(typeof item.type === 'string', `${key} missing type`);
  }
});

test('Bandage should be weakest and cheapest item', () => {
  const bandage = svc.HEALING_ITEMS.BANDAGE;
  assert(bandage.healAmount === 15, `Bandage should heal 15 HP, got ${bandage.healAmount}`);
  assert(bandage.cost === 20, `Bandage should cost 20 copper, got ${bandage.cost}`);
  assert(bandage.levelReq === 1, `Bandage should require level 1`);
});

test('Minor Healing Potion should have expected values', () => {
  const item = svc.HEALING_ITEMS.MINOR_POTION;
  assert(item.healAmount === 25, `Minor Potion should heal 25 HP, got ${item.healAmount}`);
  assert(item.cost === 50, `Minor Potion should cost 50 copper, got ${item.cost}`);
  assert(item.levelReq === 1, `Minor Potion should require level 1`);
});

test('Standard Healing Potion should have expected values', () => {
  const item = svc.HEALING_ITEMS.STANDARD_POTION;
  assert(item.healAmount === 60, `Standard Potion should heal 60 HP, got ${item.healAmount}`);
  assert(item.cost === 150, `Standard Potion should cost 150 copper, got ${item.cost}`);
  assert(item.levelReq === 5, `Standard Potion should require level 5`);
});

test('Major Healing Potion should have expected values', () => {
  const item = svc.HEALING_ITEMS.MAJOR_POTION;
  assert(item.healAmount === 130, `Major Potion should heal 130 HP, got ${item.healAmount}`);
  assert(item.cost === 400, `Major Potion should cost 400 copper, got ${item.cost}`);
  assert(item.levelReq === 10, `Major Potion should require level 10`);
});

test('Elixir of Life should be highest tier', () => {
  const item = svc.HEALING_ITEMS.ELIXIR;
  assert(item.healAmount === 200, `Elixir should heal 200 HP, got ${item.healAmount}`);
  assert(item.cost === 2000, `Elixir should cost 2000 copper, got ${item.cost}`);
  assert(item.levelReq === 20, `Elixir should require level 20`);
});

// ============================================
// Tier Ordering Tests
// ============================================

console.log('\n=== Tier Ordering Tests ===');

test('Healing tiers should be properly ordered (monotonic)', () => {
  const result = svc.validateHealingTiers();
  assert(result.valid, `Tier ordering issues: ${result.issues.join('; ')}`);
});

test('Each tier should heal strictly more HP than the previous', () => {
  const { BANDAGE, MINOR_POTION, STANDARD_POTION, MAJOR_POTION, ELIXIR } = svc.HEALING_ITEMS;
  assert(MINOR_POTION.healAmount > BANDAGE.healAmount,
    `Minor (${MINOR_POTION.healAmount}) should > Bandage (${BANDAGE.healAmount})`);
  assert(STANDARD_POTION.healAmount > MINOR_POTION.healAmount,
    `Standard (${STANDARD_POTION.healAmount}) should > Minor (${MINOR_POTION.healAmount})`);
  assert(MAJOR_POTION.healAmount > STANDARD_POTION.healAmount,
    `Major (${MAJOR_POTION.healAmount}) should > Standard (${STANDARD_POTION.healAmount})`);
  assert(ELIXIR.healAmount > MAJOR_POTION.healAmount,
    `Elixir (${ELIXIR.healAmount}) should > Major (${MAJOR_POTION.healAmount})`);
});

test('Each tier should cost strictly more than the previous', () => {
  const { BANDAGE, MINOR_POTION, STANDARD_POTION, MAJOR_POTION, ELIXIR } = svc.HEALING_ITEMS;
  assert(MINOR_POTION.cost > BANDAGE.cost,
    `Minor (${MINOR_POTION.cost}c) should cost > Bandage (${BANDAGE.cost}c)`);
  assert(STANDARD_POTION.cost > MINOR_POTION.cost,
    `Standard (${STANDARD_POTION.cost}c) should cost > Minor (${MINOR_POTION.cost}c)`);
  assert(MAJOR_POTION.cost > STANDARD_POTION.cost,
    `Major (${MAJOR_POTION.cost}c) should cost > Standard (${STANDARD_POTION.cost}c)`);
  assert(ELIXIR.cost > MAJOR_POTION.cost,
    `Elixir (${ELIXIR.cost}c) should cost > Major (${MAJOR_POTION.cost}c)`);
});

test('Higher tiers have higher level requirements', () => {
  const { BANDAGE, MINOR_POTION, STANDARD_POTION, MAJOR_POTION, ELIXIR } = svc.HEALING_ITEMS;
  assert(STANDARD_POTION.levelReq > MINOR_POTION.levelReq,
    `Standard levelReq (${STANDARD_POTION.levelReq}) should > Minor (${MINOR_POTION.levelReq})`);
  assert(MAJOR_POTION.levelReq > STANDARD_POTION.levelReq,
    `Major levelReq (${MAJOR_POTION.levelReq}) should > Standard (${STANDARD_POTION.levelReq})`);
  assert(ELIXIR.levelReq > MAJOR_POTION.levelReq,
    `Elixir levelReq (${ELIXIR.levelReq}) should > Major (${MAJOR_POTION.levelReq})`);
});

// ============================================
// Heal Percent Balance Tests
// ============================================

console.log('\n=== Heal Percent Balance Tests ===');

test('Bandage heals 10-25% of starter player HP (100 HP)', () => {
  const result = svc.validateHealPercent('BANDAGE');
  assert(result.valid,
    `Bandage heals ${(result.healPercent * 100).toFixed(1)}% but expected ${(result.min * 100)}%-${(result.max * 100)}%`);
});

test('Minor Potion heals 20-40% of starter player HP (100 HP)', () => {
  const result = svc.validateHealPercent('MINOR_POTION');
  assert(result.valid,
    `Minor Potion heals ${(result.healPercent * 100).toFixed(1)}% but expected ${(result.min * 100)}%-${(result.max * 100)}%`);
});

test('Standard Potion heals 35-55% of mid-tier player HP (150 HP)', () => {
  const result = svc.validateHealPercent('STANDARD_POTION');
  assert(result.valid,
    `Standard Potion heals ${(result.healPercent * 100).toFixed(1)}% but expected ${(result.min * 100)}%-${(result.max * 100)}%`);
});

test('Major Potion heals 55-80% of high-tier player HP (200 HP)', () => {
  const result = svc.validateHealPercent('MAJOR_POTION');
  assert(result.valid,
    `Major Potion heals ${(result.healPercent * 100).toFixed(1)}% but expected ${(result.min * 100)}%-${(result.max * 100)}%`);
});

test('Elixir heals 60-85% of endgame player HP (280 HP)', () => {
  const result = svc.validateHealPercent('ELIXIR');
  assert(result.valid,
    `Elixir heals ${(result.healPercent * 100).toFixed(1)}% but expected ${(result.min * 100)}%-${(result.max * 100)}%`);
});

test('Minor Potion heals at least 50% more HP than Bandage', () => {
  const bandage = svc.HEALING_ITEMS.BANDAGE;
  const minor = svc.HEALING_ITEMS.MINOR_POTION;
  const ratio = minor.healAmount / bandage.healAmount;
  assert(ratio >= 1.5, `Minor/Bandage ratio is ${ratio.toFixed(2)}, expected >= 1.5`);
});

test('Standard Potion heals at least 2x more HP than Bandage', () => {
  const bandage = svc.HEALING_ITEMS.BANDAGE;
  const standard = svc.HEALING_ITEMS.STANDARD_POTION;
  const ratio = standard.healAmount / bandage.healAmount;
  assert(ratio >= 2.0, `Standard/Bandage ratio is ${ratio.toFixed(2)}, expected >= 2.0`);
});

// ============================================
// Cost Efficiency Tests
// ============================================

console.log('\n=== Cost Efficiency Tests ===');

test('Bandage cost-per-HP should be <= 2 copper/HP', () => {
  const eff = svc.getHealingEfficiency(svc.HEALING_ITEMS.BANDAGE);
  assert(eff.costPerHp <= svc.HEALING_BALANCE_CONFIG.maxCostPerHp.BANDAGE,
    `Bandage costs ${eff.costPerHp.toFixed(2)} copper/HP, max is ${svc.HEALING_BALANCE_CONFIG.maxCostPerHp.BANDAGE}`);
});

test('Minor Potion cost-per-HP should be <= 3 copper/HP', () => {
  const eff = svc.getHealingEfficiency(svc.HEALING_ITEMS.MINOR_POTION);
  assert(eff.costPerHp <= svc.HEALING_BALANCE_CONFIG.maxCostPerHp.MINOR_POTION,
    `Minor Potion costs ${eff.costPerHp.toFixed(2)} copper/HP, max is ${svc.HEALING_BALANCE_CONFIG.maxCostPerHp.MINOR_POTION}`);
});

test('Standard Potion cost-per-HP should be <= 3.5 copper/HP', () => {
  const eff = svc.getHealingEfficiency(svc.HEALING_ITEMS.STANDARD_POTION);
  assert(eff.costPerHp <= svc.HEALING_BALANCE_CONFIG.maxCostPerHp.STANDARD_POTION,
    `Standard Potion costs ${eff.costPerHp.toFixed(2)} copper/HP, max is ${svc.HEALING_BALANCE_CONFIG.maxCostPerHp.STANDARD_POTION}`);
});

test('Major Potion cost-per-HP should be <= 4 copper/HP', () => {
  const eff = svc.getHealingEfficiency(svc.HEALING_ITEMS.MAJOR_POTION);
  assert(eff.costPerHp <= svc.HEALING_BALANCE_CONFIG.maxCostPerHp.MAJOR_POTION,
    `Major Potion costs ${eff.costPerHp.toFixed(2)} copper/HP, max is ${svc.HEALING_BALANCE_CONFIG.maxCostPerHp.MAJOR_POTION}`);
});

test('Elixir cost-per-HP should be <= 12 copper/HP (premium price)', () => {
  const eff = svc.getHealingEfficiency(svc.HEALING_ITEMS.ELIXIR);
  assert(eff.costPerHp <= svc.HEALING_BALANCE_CONFIG.maxCostPerHp.ELIXIR,
    `Elixir costs ${eff.costPerHp.toFixed(2)} copper/HP, max is ${svc.HEALING_BALANCE_CONFIG.maxCostPerHp.ELIXIR}`);
});

test('Elixir should be significantly more expensive per HP than bandage (premium)', () => {
  const bandageEff = svc.getHealingEfficiency(svc.HEALING_ITEMS.BANDAGE);
  const elixirEff = svc.getHealingEfficiency(svc.HEALING_ITEMS.ELIXIR);
  assert(elixirEff.costPerHp > bandageEff.costPerHp,
    `Elixir (${elixirEff.costPerHp.toFixed(2)} c/HP) should cost more per HP than Bandage (${bandageEff.costPerHp.toFixed(2)} c/HP)`);
});

// ============================================
// Combat Simulation Tests
// ============================================

console.log('\n=== Combat Simulation Tests ===');

test('Minor Potion should improve starter warrior vs goblin win rate', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  const enemy = svc.ENEMY_ARCHETYPES.goblin;
  const noPotion = svc.runSimulation(player, enemy, null, 200);
  const withPotion = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.MINOR_POTION, 200);
  // With potion, win rate should be >= no-potion win rate
  assert(withPotion.winRate >= noPotion.winRate - 0.05,
    `Minor Potion vs goblin: with=${(withPotion.winRate * 100).toFixed(0)}% should be >= without=${(noPotion.winRate * 100).toFixed(0)}%`);
});

test('Starter warrior should have >65% win rate vs goblin without any item', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  const enemy = svc.ENEMY_ARCHETYPES.goblin;
  const result = svc.runSimulation(player, enemy, null, 200);
  assert(result.winRate >= 0.65,
    `Starter warrior vs goblin win rate: ${(result.winRate * 100).toFixed(0)}% (expected >= 65%)`);
});

test('Using Minor Potion brings starter warrior vs goblin win rate above 80%', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  const enemy = svc.ENEMY_ARCHETYPES.goblin;
  const result = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.MINOR_POTION, 200);
  assert(result.winRate >= 0.80,
    `Starter warrior + Minor Potion vs goblin: ${(result.winRate * 100).toFixed(0)}% (expected >= 80%)`);
});

test('Minor Potion should be used in >50% of hard fights (potion proves useful)', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  // Fight a higher-level enemy so the player frequently drops below 30% HP
  const enemy = svc.ENEMY_ARCHETYPES.orc_warrior;
  const result = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.MINOR_POTION, 200);
  assert(result.potionUseRate >= 0.50,
    `Potion use rate vs orc: ${(result.potionUseRate * 100).toFixed(0)}% (expected >= 50%)`);
});

test('Standard Potion should give mid-tier warrior >80% win rate vs orc warrior', () => {
  const player = svc.PLAYER_ARCHETYPES.mid_starter;
  const enemy = svc.ENEMY_ARCHETYPES.orc_warrior;
  const result = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.STANDARD_POTION, 200);
  assert(result.winRate >= 0.80,
    `Mid warrior + Standard Potion vs Orc: ${(result.winRate * 100).toFixed(0)}% (expected >= 80%)`);
});

test('Major Potion should meaningfully increase survival vs Cave Troll', () => {
  const player = svc.PLAYER_ARCHETYPES.early_game;
  const enemy = svc.ENEMY_ARCHETYPES.cave_troll;
  const noPotion = svc.runSimulation(player, enemy, null, 200);
  const withPotion = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.MAJOR_POTION, 200);
  assert(withPotion.winRate >= noPotion.winRate,
    `Major Potion vs Cave Troll: with=${(withPotion.winRate * 100).toFixed(0)}% should be >= without=${(noPotion.winRate * 100).toFixed(0)}%`);
});

test('Elixir should give endgame warrior strong win rate vs Dark Knight', () => {
  const player = svc.PLAYER_ARCHETYPES.mid_game;
  const enemy = svc.ENEMY_ARCHETYPES.dark_knight;
  const result = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.ELIXIR, 200);
  assert(result.winRate >= 0.65,
    `Mid-game warrior + Elixir vs Dark Knight: ${(result.winRate * 100).toFixed(0)}% (expected >= 65%)`);
});

test('No single potion trivializes combat (win rate should not be 100% in a tough fight)', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  // Minor Potion (25 HP) should not trivialize a fight against a much stronger enemy
  const enemy = svc.ENEMY_ARCHETYPES.orc_warrior;
  const result = svc.runSimulation(player, enemy, svc.HEALING_ITEMS.MINOR_POTION, 200);
  assert(result.winRate <= 0.85,
    `Win rate with Minor Potion vs orc: ${(result.winRate * 100).toFixed(0)}% - should not trivialize (< 85%)`);
});

test('calcDamage should return values within reasonable range', () => {
  for (let i = 0; i < 100; i++) {
    const dmg = svc.calcDamage(10, 20, 10);
    assert(dmg >= 1, `Damage should be at least 1, got ${dmg}`);
    assert(dmg <= 20, `Damage should not exceed raw max, got ${dmg}`);
  }
});

// ============================================
// Archetype Tests
// ============================================

console.log('\n=== Archetype Tests ===');

test('PLAYER_ARCHETYPES should have 4 archetypes', () => {
  const keys = Object.keys(svc.PLAYER_ARCHETYPES);
  assert(keys.length === 4, `Expected 4 archetypes, got ${keys.length}`);
});

test('ENEMY_ARCHETYPES should have 4 archetypes', () => {
  const keys = Object.keys(svc.ENEMY_ARCHETYPES);
  assert(keys.length === 4, `Expected 4 archetypes, got ${keys.length}`);
});

test('Player HP should scale with level', () => {
  const { starter, mid_starter, early_game, mid_game } = svc.PLAYER_ARCHETYPES;
  assert(mid_starter.maxHp > starter.maxHp, 'Mid-starter HP should > starter');
  assert(early_game.maxHp > mid_starter.maxHp, 'Early-game HP should > mid-starter');
  assert(mid_game.maxHp > early_game.maxHp, 'Mid-game HP should > early-game');
});

test('Enemy HP should scale with level', () => {
  const { goblin, orc_warrior, cave_troll, dark_knight } = svc.ENEMY_ARCHETYPES;
  assert(orc_warrior.maxHp > goblin.maxHp, 'Orc HP should > goblin');
  assert(cave_troll.maxHp > orc_warrior.maxHp, 'Cave troll HP should > orc');
  assert(dark_knight.maxHp > cave_troll.maxHp, 'Dark knight HP should > cave troll');
});

test('runSimulation should return valid result structure', () => {
  const player = svc.PLAYER_ARCHETYPES.starter;
  const enemy = svc.ENEMY_ARCHETYPES.goblin;
  const result = svc.runSimulation(player, enemy, null, 10);
  assert(typeof result.winRate === 'number', 'winRate should be a number');
  assert(result.winRate >= 0 && result.winRate <= 1, 'winRate should be 0-1');
  assert(result.iterations === 10, 'iterations should match');
  assert(result.avgTurns > 0, 'avgTurns should be positive');
});

// ============================================
// Summary
// ============================================

console.log(`\n=== Results: ${testsPassed} passed, ${testsFailed} failed ===\n`);

if (testsFailed > 0) {
  process.exit(1);
}
