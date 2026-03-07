/**
 * Low-Level Combat Balance Tests
 * Validates that combat against level 1-5 enemies is fair and appropriately challenging
 * for starter player classes. Tests win rates, combat duration, and HP loss.
 */

const assert = require('assert');

let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.log(`✗ ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

const tests = [

  // ============================================
  // Service Exports & Structure Tests
  // ============================================

  test('exports LOW_LEVEL_ENEMIES with 5 enemy types', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const enemies = service.LOW_LEVEL_ENEMIES;
    assert.ok(enemies, 'LOW_LEVEL_ENEMIES should be exported');
    const keys = Object.keys(enemies);
    assert.strictEqual(keys.length, 5, `Expected 5 enemy types, got ${keys.length}`);
    assert.ok(enemies.rat, 'Should have rat');
    assert.ok(enemies.slime, 'Should have slime');
    assert.ok(enemies.goblin, 'Should have goblin');
    assert.ok(enemies.wolf, 'Should have wolf');
    assert.ok(enemies.orcling, 'Should have orcling');
  }),

  test('exports STARTER_PLAYERS with 3 archetypes', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const players = service.STARTER_PLAYERS;
    assert.ok(players, 'STARTER_PLAYERS should be exported');
    const keys = Object.keys(players);
    assert.strictEqual(keys.length, 3, `Expected 3 player archetypes, got ${keys.length}`);
    assert.ok(players.warrior, 'Should have warrior');
    assert.ok(players.rogue, 'Should have rogue');
    assert.ok(players.mage, 'Should have mage');
  }),

  test('all enemy definitions have required stats', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const enemies = service.LOW_LEVEL_ENEMIES;
    for (const [key, enemy] of Object.entries(enemies)) {
      assert.ok(enemy.name, `${key} missing name`);
      assert.ok(enemy.level >= 1 && enemy.level <= 5, `${key} level ${enemy.level} out of range 1-5`);
      assert.ok(enemy.stats.health > 0, `${key} health must be positive`);
      assert.ok(enemy.stats.maxHealth > 0, `${key} maxHealth must be positive`);
      assert.ok(enemy.stats.attack >= 0, `${key} attack must be non-negative`);
      assert.ok(enemy.stats.defense >= 0, `${key} defense must be non-negative`);
      assert.ok(enemy.expReward > 0, `${key} expReward must be positive`);
    }
  }),

  test('enemies are ordered by level (rat=1, slime=2, goblin=3, wolf=4, orcling=5)', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const e = service.LOW_LEVEL_ENEMIES;
    assert.strictEqual(e.rat.level, 1, `rat should be level 1`);
    assert.strictEqual(e.slime.level, 2, `slime should be level 2`);
    assert.strictEqual(e.goblin.level, 3, `goblin should be level 3`);
    assert.strictEqual(e.wolf.level, 4, `wolf should be level 4`);
    assert.strictEqual(e.orcling.level, 5, `orcling should be level 5`);
  }),

  test('higher-level enemies have more health than lower-level enemies', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const { rat, slime, goblin, wolf, orcling } = service.LOW_LEVEL_ENEMIES;
    assert.ok(slime.stats.maxHealth > rat.stats.maxHealth, 'slime should have more HP than rat');
    assert.ok(goblin.stats.maxHealth > slime.stats.maxHealth, 'goblin should have more HP than slime');
    assert.ok(orcling.stats.maxHealth > goblin.stats.maxHealth, 'orcling should have more HP than goblin');
  }),

  test('experience rewards scale with enemy level', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const enemies = Object.values(service.LOW_LEVEL_ENEMIES).sort((a, b) => a.level - b.level);
    for (let i = 1; i < enemies.length; i++) {
      assert.ok(
        enemies[i].expReward >= enemies[i - 1].expReward,
        `Level ${enemies[i].level} enemy should reward >= exp than level ${enemies[i - 1].level}`
      );
    }
  }),

  // ============================================
  // validateEnemyDefinition Tests
  // ============================================

  test('validateEnemyDefinition returns true for valid enemy', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const rat = service.getEnemy('rat');
    assert.strictEqual(service.validateEnemyDefinition(rat), true);
  }),

  test('validateEnemyDefinition returns false for null', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    assert.strictEqual(service.validateEnemyDefinition(null), false);
  }),

  test('validateEnemyDefinition returns false for enemy with level > 5', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const badEnemy = { name: 'Dragon', level: 10, stats: { health: 1000, maxHealth: 1000, attack: 50, defense: 30, agility: 10 } };
    assert.strictEqual(service.validateEnemyDefinition(badEnemy), false);
  }),

  test('validateEnemyDefinition returns false for missing stats', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const noStats = { name: 'Test', level: 1 };
    assert.strictEqual(service.validateEnemyDefinition(noStats), false);
  }),

  // ============================================
  // getEnemy / getPlayer Tests
  // ============================================

  test('getEnemy returns correct enemy by key', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const rat = service.getEnemy('rat');
    assert.ok(rat, 'Should return rat');
    assert.strictEqual(rat.name, 'Giant Rat');
    assert.strictEqual(rat.level, 1);
  }),

  test('getEnemy returns null for unknown key', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    assert.strictEqual(service.getEnemy('dragon'), null);
    assert.strictEqual(service.getEnemy(null), null);
    assert.strictEqual(service.getEnemy(undefined), null);
  }),

  test('getPlayer returns correct archetype by key', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    assert.ok(warrior, 'Should return warrior');
    assert.strictEqual(warrior.name, 'Warrior');
    assert.ok(warrior.stats.health > 0);
  }),

  test('getPlayer returns null for unknown class', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    assert.strictEqual(service.getPlayer('paladin'), null);
  }),

  // ============================================
  // simulateCombat Tests
  // ============================================

  test('simulateCombat returns result with required fields', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const rat = service.getEnemy('rat');
    const result = service.simulateCombat(warrior.stats, rat.stats);

    assert.ok('playerWon' in result, 'result should have playerWon');
    assert.ok('playerDied' in result, 'result should have playerDied');
    assert.ok('turns' in result, 'result should have turns');
    assert.ok('playerHealthPercent' in result, 'result should have playerHealthPercent');
    assert.ok('log' in result, 'result should have log');
    assert.ok(Array.isArray(result.log), 'log should be array');
  }),

  test('simulateCombat result is either win or loss (not both)', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const rat = service.getEnemy('rat');
    const result = service.simulateCombat(warrior.stats, rat.stats);

    assert.ok(
      !(result.playerWon && result.playerDied),
      'Cannot both win and die in same combat'
    );
  }),

  test('simulateCombat uses at least 1 turn', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const rat = service.getEnemy('rat');
    const result = service.simulateCombat(warrior.stats, rat.stats);
    assert.ok(result.turns >= 1, `Combat should take at least 1 turn, took ${result.turns}`);
  }),

  test('simulateCombat does not exceed maxTurns', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const rat = service.getEnemy('rat');
    const result = service.simulateCombat(warrior.stats, rat.stats);
    assert.ok(
      result.turns <= service.COMBAT_CONFIG.maxTurns,
      `Combat exceeded maxTurns: ${result.turns} > ${service.COMBAT_CONFIG.maxTurns}`
    );
  }),

  test('playerHealthPercent is between 0 and 100 in all outcomes', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const rat = service.getEnemy('rat');
    for (let i = 0; i < 20; i++) {
      const result = service.simulateCombat(warrior.stats, rat.stats);
      assert.ok(result.playerHealthPercent >= 0 && result.playerHealthPercent <= 100,
        `playerHealthPercent ${result.playerHealthPercent} out of [0,100]`);
    }
  }),

  // ============================================
  // Win Rate Balance Tests (100 simulations each)
  // ============================================

  test('Warrior vs Giant Rat (level 1): win rate >= 90%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('rat'), 100);
    assert.ok(result.winRate >= 90,
      `Warrior should win vs rat >=90% of the time, got ${result.winRate}%`);
  }),

  test('Warrior vs Green Slime (level 2): win rate >= 85%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('slime'), 100);
    assert.ok(result.winRate >= 85,
      `Warrior should win vs slime >=85% of the time, got ${result.winRate}%`);
  }),

  test('Warrior vs Goblin Scout (level 3): win rate >= 75%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('goblin'), 100);
    assert.ok(result.winRate >= 75,
      `Warrior should win vs goblin >=75% of the time, got ${result.winRate}%`);
  }),

  test('Warrior vs Timber Wolf (level 4): win rate >= 65%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('wolf'), 100);
    assert.ok(result.winRate >= 65,
      `Warrior should win vs wolf >=65% of the time, got ${result.winRate}%`);
  }),

  test('Warrior vs Orcling (level 5): win rate >= 55%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('orcling'), 100);
    assert.ok(result.winRate >= 55,
      `Warrior should win vs orcling >=55% of the time, got ${result.winRate}%`);
  }),

  test('Rogue vs Giant Rat (level 1): win rate >= 90%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('rogue'), service.getEnemy('rat'), 100);
    assert.ok(result.winRate >= 90,
      `Rogue should win vs rat >=90% of the time, got ${result.winRate}%`);
  }),

  test('Mage vs Giant Rat (level 1): win rate >= 85%', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('mage'), service.getEnemy('rat'), 100);
    assert.ok(result.winRate >= 85,
      `Mage should win vs rat >=85% of the time, got ${result.winRate}%`);
  }),

  // ============================================
  // HP Loss Sanity Tests - Combat should be meaningful
  // ============================================

  test('Warrior takes damage vs Goblin Scout (should not be trivial)', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('goblin'), 50);
    // When warrior wins, should not always have full HP (enemy should deal meaningful damage)
    assert.ok(result.avgHealthOnWin < 100,
      `Warrior should take some damage vs goblin, avgHealthOnWin=${result.avgHealthOnWin}%`);
  }),

  test('Mage takes meaningful damage vs Wolf (glass cannon risk)', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('mage'), service.getEnemy('wolf'), 50);
    // Mage should win but take significant damage - wolf is dangerous for low-defense class
    assert.ok(result.avgHealthOnWin < 80,
      `Mage should take significant damage vs wolf, avgHealthOnWin=${result.avgHealthOnWin}%`);
  }),

  // ============================================
  // Combat Duration Tests
  // ============================================

  test('Warrior vs Rat combat ends in <= 10 avg turns', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('rat'), 100);
    assert.ok(result.avgTurns <= 10,
      `Warrior vs Rat should end in <=10 avg turns, got ${result.avgTurns}`);
  }),

  test('Warrior vs Orcling combat ends in reasonable turns (5-30 avg)', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('orcling'), 100);
    assert.ok(result.avgTurns >= 5,
      `Combat should last at least 5 turns vs orcling, got ${result.avgTurns}`);
    assert.ok(result.avgTurns <= 30,
      `Combat should end within 30 turns vs orcling, got ${result.avgTurns}`);
  }),

  test('No combat simulations exceed maxTurns with balanced archetypes', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    // Run all enemy matchups and check none hit maxTurns
    for (const [key, enemy] of Object.entries(service.getAllEnemies())) {
      const result = service.runCombatSimulation(warrior, enemy, 50);
      assert.strictEqual(result.exceededMaxTurns, 0,
        `${key} combat should never exceed maxTurns (got ${result.exceededMaxTurns} exceedances)`);
    }
  }),

  // ============================================
  // Scaling Progression Tests
  // ============================================

  test('Win rate decreases as enemy level increases for warrior', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const warrior = service.getPlayer('warrior');
    const enemyOrder = ['rat', 'slime', 'goblin', 'wolf', 'orcling'];
    const winRates = enemyOrder.map(key =>
      service.runCombatSimulation(warrior, service.getEnemy(key), 100).winRate
    );

    // Overall trend: first win rate should exceed last (harder enemies = lower win rate)
    assert.ok(winRates[0] > winRates[4],
      `Win rate vs rat (${winRates[0]}%) should exceed win rate vs orcling (${winRates[4]}%)`);
  }),

  test('getAllEnemies returns all 5 enemies', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const all = service.getAllEnemies();
    assert.strictEqual(Object.keys(all).length, 5);
  }),

  test('getAllPlayers returns all 3 archetypes', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const all = service.getAllPlayers();
    assert.strictEqual(Object.keys(all).length, 3);
  }),

  test('reset function exists and runs without error', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    assert.strictEqual(typeof service.reset, 'function');
    service.reset();
  }),

  // ============================================
  // runCombatSimulation Result Structure
  // ============================================

  test('runCombatSimulation returns result with correct structure', async () => {
    const service = require('../server/services/lowLevelCombatTestService');
    const result = service.runCombatSimulation(service.getPlayer('warrior'), service.getEnemy('rat'), 10);
    assert.ok('iterations' in result, 'Should have iterations');
    assert.ok('playerWins' in result, 'Should have playerWins');
    assert.ok('playerDeaths' in result, 'Should have playerDeaths');
    assert.ok('winRate' in result, 'Should have winRate');
    assert.ok('avgTurns' in result, 'Should have avgTurns');
    assert.ok('avgHealthOnWin' in result, 'Should have avgHealthOnWin');
    assert.strictEqual(result.iterations, 10);
    assert.ok(result.playerWins + result.playerDeaths <= 10);
    assert.ok(result.winRate >= 0 && result.winRate <= 100);
  })

];

async function runTests() {
  console.log('Low-Level Combat Balance Tests');
  console.log('='.repeat(60));
  console.log('Testing combat scenarios for level 1-5 enemies vs starter players');
  console.log('='.repeat(60));

  for (const t of tests) {
    await t();
  }

  console.log('='.repeat(60));
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
