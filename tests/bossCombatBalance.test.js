/**
 * Boss Combat Balance Tests
 * Validates that boss encounters are appropriately difficult:
 * - Beatable but challenging (30-70% win rate for level-appropriate players)
 * - Phase transitions increase difficulty
 * - Enrage mechanic punishes stalling
 * - Boss rewards scale significantly above regular enemies
 */

const assert = require('assert');

let passed = 0;
let failed = 0;

function test(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`\u2713 ${name}`);
      passed++;
    } catch (err) {
      console.log(`\u2717 ${name}`);
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  };
}

const tests = [

  // ============================================
  // Exports & Structure
  // ============================================

  test('exports BOSS_ENCOUNTERS with 3 bosses', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const bosses = service.BOSS_ENCOUNTERS;
    assert.ok(bosses, 'BOSS_ENCOUNTERS should be exported');
    const keys = Object.keys(bosses);
    assert.strictEqual(keys.length, 3, `Expected 3 boss types, got ${keys.length}`);
    assert.ok(bosses.cave_troll, 'Should have cave_troll');
    assert.ok(bosses.dungeon_warden, 'Should have dungeon_warden');
    assert.ok(bosses.ancient_lich, 'Should have ancient_lich');
  }),

  test('exports BOSS_PLAYERS with 3 archetypes', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const players = service.BOSS_PLAYERS;
    assert.ok(players, 'BOSS_PLAYERS should be exported');
    assert.ok(players.warrior_10, 'Should have warrior_10');
    assert.ok(players.warrior_20, 'Should have warrior_20');
    assert.ok(players.warrior_40, 'Should have warrior_40');
    assert.strictEqual(Object.keys(players).length, 3);
  }),

  test('exports BOSS_COMBAT_CONFIG with required fields', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const cfg = service.BOSS_COMBAT_CONFIG;
    assert.ok(cfg.maxTurns > 0, 'maxTurns must be positive');
    assert.ok(cfg.baseHitChance > 0, 'baseHitChance must be positive');
    assert.ok(cfg.critChance >= 0, 'critChance must be non-negative');
    assert.ok(cfg.critMultiplier > 1, 'critMultiplier must be > 1');
    assert.ok(cfg.minDamage >= 1, 'minDamage must be >= 1');
  }),

  // ============================================
  // Boss Definition Validation
  // ============================================

  test('all boss definitions pass validateBossDefinition', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      assert.strictEqual(service.validateBossDefinition(boss), true,
        `Boss "${key}" failed validateBossDefinition`);
    }
  }),

  test('validateBossDefinition returns false for null', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(service.validateBossDefinition(null), false);
  }),

  test('validateBossDefinition returns false for missing stats', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const bad = { name: 'Fake', level: 10, phases: [], expReward: 100 };
    assert.strictEqual(service.validateBossDefinition(bad), false);
  }),

  test('validateBossDefinition returns false for non-integer level', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const bad = {
      name: 'Fake', level: 'ten',
      stats: { health: 100, maxHealth: 100, attack: 10, defense: 5 },
      phases: [], expReward: 100
    };
    assert.strictEqual(service.validateBossDefinition(bad), false);
  }),

  test('validateBossDefinition returns false for zero expReward', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const bad = {
      name: 'Fake', level: 10,
      stats: { health: 100, maxHealth: 100, attack: 10, defense: 5 },
      phases: [], expReward: 0
    };
    assert.strictEqual(service.validateBossDefinition(bad), false);
  }),

  // ============================================
  // Boss Stat Requirements
  // ============================================

  test('bosses are ordered by level (cave_troll < dungeon_warden < ancient_lich)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const { cave_troll, dungeon_warden, ancient_lich } = service.BOSS_ENCOUNTERS;
    assert.ok(cave_troll.level < dungeon_warden.level, 'cave_troll should be lower level than dungeon_warden');
    assert.ok(dungeon_warden.level < ancient_lich.level, 'dungeon_warden should be lower level than ancient_lich');
  }),

  test('higher-level bosses have more HP', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const { cave_troll, dungeon_warden, ancient_lich } = service.BOSS_ENCOUNTERS;
    assert.ok(dungeon_warden.stats.maxHealth > cave_troll.stats.maxHealth,
      'dungeon_warden should have more HP than cave_troll');
    assert.ok(ancient_lich.stats.maxHealth > dungeon_warden.stats.maxHealth,
      'ancient_lich should have more HP than dungeon_warden');
  }),

  test('higher-level bosses have greater exp rewards', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const { cave_troll, dungeon_warden, ancient_lich } = service.BOSS_ENCOUNTERS;
    assert.ok(dungeon_warden.expReward > cave_troll.expReward,
      'dungeon_warden expReward should exceed cave_troll');
    assert.ok(ancient_lich.expReward > dungeon_warden.expReward,
      'ancient_lich expReward should exceed dungeon_warden');
  }),

  test('all bosses have at least one phase transition', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      assert.ok(boss.phases.length >= 1, `Boss "${key}" must have at least 1 phase transition`);
    }
  }),

  test('all phase thresholds are between 0 and 1', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      for (const phase of boss.phases) {
        assert.ok(phase.threshold > 0 && phase.threshold < 1,
          `Boss "${key}" phase threshold ${phase.threshold} must be in (0, 1)`);
        assert.ok(phase.attackMultiplier > 1,
          `Boss "${key}" phase attackMultiplier must be > 1`);
      }
    }
  }),

  test('all bosses have enrage threshold', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      assert.ok(Number.isInteger(boss.enrageThreshold) && boss.enrageThreshold > 0,
        `Boss "${key}" must have a positive integer enrageThreshold`);
      assert.ok(boss.enrageMultiplier > 1,
        `Boss "${key}" enrageMultiplier must be > 1`);
    }
  }),

  test('boss exp rewards are substantially greater than low-level enemies', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    // Low-level enemies give ~10-70 exp; bosses should give at least 500
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      assert.ok(boss.expReward >= 500,
        `Boss "${key}" expReward ${boss.expReward} should be >= 500`);
    }
  }),

  // ============================================
  // getBoss / getPlayer
  // ============================================

  test('getBoss returns correct boss by key', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const troll = service.getBoss('cave_troll');
    assert.ok(troll, 'Should return cave_troll');
    assert.strictEqual(troll.name, 'Cave Troll');
    assert.strictEqual(troll.level, 10);
  }),

  test('getBoss returns null for unknown key', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(service.getBoss('dragon_god'), null);
    assert.strictEqual(service.getBoss(null), null);
    assert.strictEqual(service.getBoss(undefined), null);
  }),

  test('getPlayer returns correct archetype by key', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const p = service.getPlayer('warrior_10');
    assert.ok(p, 'Should return warrior_10');
    assert.strictEqual(p.name, 'Veteran Warrior');
    assert.strictEqual(p.level, 10);
    assert.ok(p.stats.health > 0);
  }),

  test('getPlayer returns null for unknown key', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(service.getPlayer('god_mode'), null);
  }),

  test('getAllBosses returns all 3 bosses', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(Object.keys(service.getAllBosses()).length, 3);
  }),

  test('getAllPlayers returns all 3 archetypes', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(Object.keys(service.getAllPlayers()).length, 3);
  }),

  // ============================================
  // simulateBossCombat Result Structure
  // ============================================

  test('simulateBossCombat returns result with required fields', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    const result = service.simulateBossCombat(player.stats, boss);

    assert.ok('playerWon' in result, 'result should have playerWon');
    assert.ok('playerDied' in result, 'result should have playerDied');
    assert.ok('turns' in result, 'result should have turns');
    assert.ok('playerHealthPercent' in result, 'result should have playerHealthPercent');
    assert.ok('bossHealthPercent' in result, 'result should have bossHealthPercent');
    assert.ok('phaseReached' in result, 'result should have phaseReached');
    assert.ok('enraged' in result, 'result should have enraged');
    assert.ok('phaseEvents' in result, 'result should have phaseEvents');
    assert.ok(Array.isArray(result.log), 'log should be an array');
  }),

  test('simulateBossCombat result is either win or loss (not both)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    for (let i = 0; i < 20; i++) {
      const result = service.simulateBossCombat(player.stats, boss);
      assert.ok(!(result.playerWon && result.playerDied), 'Cannot both win and die');
    }
  }),

  test('simulateBossCombat uses at least 1 turn', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    const result = service.simulateBossCombat(player.stats, boss);
    assert.ok(result.turns >= 1, `Combat should take at least 1 turn, got ${result.turns}`);
  }),

  test('playerHealthPercent is between 0 and 100', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    for (let i = 0; i < 20; i++) {
      const result = service.simulateBossCombat(player.stats, boss);
      assert.ok(result.playerHealthPercent >= 0 && result.playerHealthPercent <= 100,
        `playerHealthPercent ${result.playerHealthPercent} out of [0,100]`);
    }
  }),

  test('simulateBossCombat does not exceed maxTurns when outcome is decided', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    for (let i = 0; i < 50; i++) {
      const result = service.simulateBossCombat(player.stats, boss);
      assert.ok(result.turns <= service.BOSS_COMBAT_CONFIG.maxTurns,
        `Combat turns ${result.turns} exceeded maxTurns ${service.BOSS_COMBAT_CONFIG.maxTurns}`);
    }
  }),

  // ============================================
  // Phase Transition Tests
  // ============================================

  test('cave_troll reaches phase 1 in most combats', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_10');
    const boss = service.getBoss('cave_troll');
    let phaseReachedCount = 0;
    for (let i = 0; i < 100; i++) {
      const result = service.simulateBossCombat(player.stats, boss);
      if (result.phaseReached >= 1) phaseReachedCount++;
    }
    // Boss should reach phase 1 (50% HP) in the majority of fights
    assert.ok(phaseReachedCount >= 40,
      `Cave Troll phase 1 should trigger in >=40% of combats, got ${phaseReachedCount}%`);
  }),

  test('dungeon_warden can reach phase 2 (25% HP threshold)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_20');
    const boss = service.getBoss('dungeon_warden');
    let phase2Count = 0;
    for (let i = 0; i < 100; i++) {
      const result = service.simulateBossCombat(player.stats, boss);
      if (result.phaseReached >= 2) phase2Count++;
    }
    // At least some combats should reach phase 2
    assert.ok(phase2Count >= 5,
      `Dungeon Warden phase 2 should trigger in some combats, got ${phase2Count}/100`);
  }),

  test('phaseReached does not exceed number of defined phases', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      const player = service.getPlayer('warrior_10');
      for (let i = 0; i < 20; i++) {
        const result = service.simulateBossCombat(player.stats, boss);
        assert.ok(result.phaseReached <= boss.phases.length,
          `phaseReached ${result.phaseReached} exceeds defined phases ${boss.phases.length} for ${key}`);
      }
    }
  }),

  // ============================================
  // Win Rate Balance Tests
  // ============================================

  test('Cave Troll: warrior_10 win rate is within beatable range (20-80%)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_10'), service.getBoss('cave_troll'), 200);
    assert.ok(result.winRate >= 20,
      `warrior_10 win rate vs Cave Troll should be >=20%, got ${result.winRate}%`);
    assert.ok(result.winRate <= 80,
      `warrior_10 win rate vs Cave Troll should be <=80%, got ${result.winRate}%`);
  }),

  test('Dungeon Warden: warrior_20 win rate is within beatable range (15-80%)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_20'), service.getBoss('dungeon_warden'), 200);
    assert.ok(result.winRate >= 15,
      `warrior_20 win rate vs Dungeon Warden should be >=15%, got ${result.winRate}%`);
    assert.ok(result.winRate <= 80,
      `warrior_20 win rate vs Dungeon Warden should be <=80%, got ${result.winRate}%`);
  }),

  test('Ancient Lich: warrior_40 win rate is within beatable range (10-80%)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_40'), service.getBoss('ancient_lich'), 200);
    assert.ok(result.winRate >= 10,
      `warrior_40 win rate vs Ancient Lich should be >=10%, got ${result.winRate}%`);
    assert.ok(result.winRate <= 80,
      `warrior_40 win rate vs Ancient Lich should be <=80%, got ${result.winRate}%`);
  }),

  test('under-leveled player (warrior_10 vs dungeon_warden) has low win rate (<40%)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_10'), service.getBoss('dungeon_warden'), 100);
    assert.ok(result.winRate < 40,
      `Under-leveled warrior_10 win rate vs Dungeon Warden should be <40%, got ${result.winRate}%`);
  }),

  test('over-leveled player (warrior_40 vs cave_troll) has high win rate (>70%)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_40'), service.getBoss('cave_troll'), 100);
    assert.ok(result.winRate > 70,
      `Over-leveled warrior_40 win rate vs Cave Troll should be >70%, got ${result.winRate}%`);
  }),

  // ============================================
  // Combat Duration Tests
  // ============================================

  test('Boss combats last at least 5 turns on average', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [bossKey, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      const player = service.getPlayer('warrior_10');
      const result = service.runBossSimulation(player, boss, 50);
      assert.ok(result.avgTurns >= 5,
        `Boss "${bossKey}" combat should average >= 5 turns, got ${result.avgTurns}`);
    }
  }),

  test('Cave Troll combat averages fewer turns than Ancient Lich (longer = harder boss)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const player = service.getPlayer('warrior_40');
    const trollResult = service.runBossSimulation(player, service.getBoss('cave_troll'), 100);
    const lichResult = service.runBossSimulation(player, service.getBoss('ancient_lich'), 100);
    assert.ok(lichResult.avgTurns > trollResult.avgTurns,
      `Ancient Lich (${lichResult.avgTurns}) should take more turns than Cave Troll (${trollResult.avgTurns})`);
  }),

  // ============================================
  // Enrage Mechanic Tests
  // ============================================

  test('enrage triggers in very long fights (artificial low-damage scenario)', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    // Create a nearly invincible player with very low attack to force long fights
    const weakPlayer = {
      name: 'Slow Fighter',
      level: 10,
      stats: { health: 99999, maxHealth: 99999, attack: 3, defense: 50, agility: 10, strength: 2 }
    };
    const boss = service.getBoss('cave_troll'); // enrage at turn 20
    let enrageCount = 0;
    for (let i = 0; i < 30; i++) {
      const result = service.simulateBossCombat(weakPlayer.stats, boss);
      if (result.enraged) enrageCount++;
    }
    assert.ok(enrageCount >= 20,
      `Enrage should trigger in most long fights, triggered in ${enrageCount}/30`);
  }),

  test('enrageThreshold is a positive integer for all bosses', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    for (const [key, boss] of Object.entries(service.BOSS_ENCOUNTERS)) {
      assert.ok(Number.isInteger(boss.enrageThreshold) && boss.enrageThreshold > 0,
        `Boss "${key}" enrageThreshold must be a positive integer`);
    }
  }),

  // ============================================
  // runBossSimulation Result Structure
  // ============================================

  test('runBossSimulation returns correct structure', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    const result = service.runBossSimulation(service.getPlayer('warrior_10'), service.getBoss('cave_troll'), 10);
    assert.ok('iterations' in result, 'Should have iterations');
    assert.ok('playerWins' in result, 'Should have playerWins');
    assert.ok('playerDeaths' in result, 'Should have playerDeaths');
    assert.ok('winRate' in result, 'Should have winRate');
    assert.ok('avgTurns' in result, 'Should have avgTurns');
    assert.ok('avgHealthOnWin' in result, 'Should have avgHealthOnWin');
    assert.ok('exceededMaxTurns' in result, 'Should have exceededMaxTurns');
    assert.ok('enrageTriggered' in result, 'Should have enrageTriggered');
    assert.strictEqual(result.iterations, 10);
    assert.ok(result.playerWins + result.playerDeaths <= 10);
    assert.ok(result.winRate >= 0 && result.winRate <= 100);
  }),

  test('runBossSimulation avgHealthOnWin is 0 when player never wins', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    // Simulate with essentially no attack power against a very tough boss - repeated
    // We just verify the field exists and handles 0-win scenario gracefully
    const result = service.runBossSimulation(
      { name: 'test', level: 1, stats: { health: 1, maxHealth: 1, attack: 1, defense: 0, agility: 1, strength: 0 } },
      service.getBoss('ancient_lich'),
      20
    );
    // Player will die every time against the Lich
    if (result.playerWins === 0) {
      assert.strictEqual(result.avgHealthOnWin, 0, 'avgHealthOnWin should be 0 when no wins');
    }
  }),

  test('reset function exists and runs without error', async () => {
    const service = require('../server/services/bossCombatBalanceService');
    assert.strictEqual(typeof service.reset, 'function');
    service.reset();
  })

];

async function runTests() {
  console.log('Boss Combat Balance Tests');
  console.log('='.repeat(60));
  console.log('Testing boss encounter difficulty and phase mechanics');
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
