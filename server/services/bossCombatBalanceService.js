/**
 * Boss Combat Balance Service
 * Simulates and validates boss encounter difficulty.
 * Ensures boss fights are challenging but beatable for appropriate-level players.
 */

// ============================================
// Boss Encounter Definitions
// ============================================

const BOSS_ENCOUNTERS = {
  cave_troll: {
    name: 'Cave Troll',
    level: 10,
    bossType: 'beast',
    stats: {
      health: 520,
      maxHealth: 520,
      attack: 32,
      defense: 20,
      agility: 11,
      strength: 28
    },
    phases: [
      {
        threshold: 0.5,
        attackMultiplier: 1.25,
        message: 'The Cave Troll roars and enters a blood frenzy!'
      }
    ],
    enrageThreshold: 20,
    enrageMultiplier: 1.8,
    expReward: 1000,
    goldReward: { min: 5, max: 15 }
  },

  dungeon_warden: {
    name: 'Dungeon Warden',
    level: 20,
    bossType: 'humanoid',
    stats: {
      health: 1100,
      maxHealth: 1100,
      attack: 60,
      defense: 36,
      agility: 15,
      strength: 52
    },
    phases: [
      {
        threshold: 0.5,
        attackMultiplier: 1.3,
        message: 'The Dungeon Warden activates ancient runes, empowering themselves!'
      },
      {
        threshold: 0.25,
        attackMultiplier: 1.2,
        message: 'The Dungeon Warden fights with desperate fury!'
      }
    ],
    enrageThreshold: 25,
    enrageMultiplier: 2.0,
    expReward: 3500,
    goldReward: { min: 20, max: 60 }
  },

  ancient_lich: {
    name: 'Ancient Lich',
    level: 40,
    bossType: 'undead',
    stats: {
      health: 2400,
      maxHealth: 2400,
      attack: 120,
      defense: 65,
      agility: 20,
      strength: 100,
      boneShieldChance: 15
    },
    phases: [
      {
        threshold: 0.66,
        attackMultiplier: 1.2,
        message: 'The Ancient Lich draws power from the shadows!'
      },
      {
        threshold: 0.33,
        attackMultiplier: 1.3,
        message: 'The Ancient Lich unleashes its true form!'
      }
    ],
    enrageThreshold: 30,
    enrageMultiplier: 2.5,
    expReward: 15000,
    goldReward: { min: 100, max: 500 }
  }
};

// ============================================
// Player Archetypes (for boss-level encounters)
// ============================================

const BOSS_PLAYERS = {
  warrior_10: {
    name: 'Veteran Warrior',
    level: 10,
    stats: {
      health: 600,
      maxHealth: 600,
      attack: 30,
      defense: 19,
      agility: 13,
      strength: 28
    }
  },

  warrior_20: {
    name: 'Seasoned Warrior',
    level: 20,
    stats: {
      health: 1200,
      maxHealth: 1200,
      attack: 62,
      defense: 40,
      agility: 18,
      strength: 55
    }
  },

  warrior_40: {
    name: 'Legendary Hero',
    level: 40,
    stats: {
      health: 2800,
      maxHealth: 2800,
      attack: 115,
      defense: 72,
      agility: 28,
      strength: 100
    }
  }
};

// ============================================
// Combat Configuration
// ============================================

const BOSS_COMBAT_CONFIG = {
  maxTurns: 60,
  baseHitChance: 80,
  critChance: 10,
  critMultiplier: 2.0,
  defenseScaling: 50,
  damageVariance: 0.15,
  minDamage: 1
};

// ============================================
// Core Combat Logic
// ============================================

function calculateDamage(attackerStats, defenderStats) {
  const rawAttack = attackerStats.attack + Math.floor((attackerStats.strength || 0) / 2);
  const defense = defenderStats.defense || 0;
  const defenseReduction = defense / (defense + BOSS_COMBAT_CONFIG.defenseScaling);

  const baseDamage = Math.max(BOSS_COMBAT_CONFIG.minDamage, rawAttack * (1 - defenseReduction));
  const variance = 1 + (Math.random() * 2 - 1) * BOSS_COMBAT_CONFIG.damageVariance;
  const finalDamage = Math.max(BOSS_COMBAT_CONFIG.minDamage, Math.floor(baseDamage * variance));

  const isCrit = Math.random() * 100 < BOSS_COMBAT_CONFIG.critChance;
  return isCrit ? Math.floor(finalDamage * BOSS_COMBAT_CONFIG.critMultiplier) : finalDamage;
}

function doesAttackHit(attackerStats, defenderStats) {
  const agilityDiff = (attackerStats.agility || 10) - (defenderStats.agility || 10);
  const hitChance = Math.min(95, Math.max(5, BOSS_COMBAT_CONFIG.baseHitChance + agilityDiff));
  return Math.random() * 100 < hitChance;
}

/**
 * Simulate a full boss combat encounter
 * @param {Object} playerStats - Player stats object
 * @param {Object} bossDefinition - Boss definition from BOSS_ENCOUNTERS
 * @returns {Object} Combat result with phase and enrage tracking
 */
function simulateBossCombat(playerStats, bossDefinition) {
  const player = {
    health: playerStats.maxHealth,
    maxHealth: playerStats.maxHealth,
    stats: { ...playerStats }
  };

  // Deep copy boss stats so phase multipliers don't accumulate across simulations
  const bossBaseAttack = bossDefinition.stats.attack;
  const boss = {
    health: bossDefinition.stats.maxHealth,
    maxHealth: bossDefinition.stats.maxHealth,
    stats: { ...bossDefinition.stats }
  };

  let turns = 0;
  let currentPhaseIndex = 0;
  let enraged = false;
  let attackMultiplierAccum = 1.0;
  const phases = bossDefinition.phases || [];
  const phaseEvents = [];
  const log = [];

  while (player.health > 0 && boss.health > 0 && turns < BOSS_COMBAT_CONFIG.maxTurns) {
    turns++;

    // Check for enrage
    if (!enraged && bossDefinition.enrageThreshold && turns >= bossDefinition.enrageThreshold) {
      enraged = true;
      attackMultiplierAccum *= (bossDefinition.enrageMultiplier || 2.0);
      boss.stats.attack = Math.round(bossBaseAttack * attackMultiplierAccum);
      phaseEvents.push({ turn: turns, event: 'enrage' });
      log.push({ turn: turns, event: 'enrage', bossAttack: boss.stats.attack });
    }

    // Player attacks boss
    if (doesAttackHit(player.stats, boss.stats)) {
      let dmg = calculateDamage(player.stats, boss.stats);

      // Boss bone shield ability (undead only)
      const shieldChance = bossDefinition.stats.boneShieldChance || 0;
      if (shieldChance > 0 && Math.random() * 100 < shieldChance) {
        dmg = Math.max(BOSS_COMBAT_CONFIG.minDamage, Math.floor(dmg * 0.7));
        log.push({ turn: turns, actor: 'player', damage: dmg, boneShielded: true, bossHpLeft: Math.max(0, boss.health - dmg) });
      } else {
        log.push({ turn: turns, actor: 'player', damage: dmg, bossHpLeft: Math.max(0, boss.health - dmg) });
      }

      boss.health = Math.max(0, boss.health - dmg);
    } else {
      log.push({ turn: turns, actor: 'player', damage: 0, miss: true, bossHpLeft: boss.health });
    }

    if (boss.health <= 0) break;

    // Check for phase transitions (after player attack so HP thresholds reflect damage taken)
    while (currentPhaseIndex < phases.length) {
      const phase = phases[currentPhaseIndex];
      const hpPercent = boss.health / boss.maxHealth;
      if (hpPercent <= phase.threshold) {
        attackMultiplierAccum *= phase.attackMultiplier;
        boss.stats.attack = Math.round(bossBaseAttack * attackMultiplierAccum);
        phaseEvents.push({ turn: turns, event: 'phase', phaseIndex: currentPhaseIndex + 1, bossAttack: boss.stats.attack });
        log.push({ turn: turns, event: 'phase_transition', phase: currentPhaseIndex + 1, message: phase.message });
        currentPhaseIndex++;
      } else {
        break;
      }
    }

    // Boss attacks player
    if (doesAttackHit(boss.stats, player.stats)) {
      const dmg = calculateDamage(boss.stats, player.stats);
      player.health = Math.max(0, player.health - dmg);
      log.push({ turn: turns, actor: 'boss', damage: dmg, playerHpLeft: player.health });
    } else {
      log.push({ turn: turns, actor: 'boss', damage: 0, miss: true, playerHpLeft: player.health });
    }
  }

  const playerWon = boss.health <= 0 && player.health > 0;
  const playerHealthPercent = Math.round((player.health / player.maxHealth) * 100);
  const bossHealthPercent = Math.round((boss.health / boss.maxHealth) * 100);
  const phaseReached = currentPhaseIndex; // Number of phases triggered

  return {
    playerWon,
    playerDied: player.health <= 0,
    turns,
    exceededMaxTurns: turns >= BOSS_COMBAT_CONFIG.maxTurns && player.health > 0 && boss.health > 0,
    playerHealthRemaining: player.health,
    playerHealthPercent,
    bossHealthRemaining: boss.health,
    bossHealthPercent,
    phaseReached,
    enraged,
    phaseEvents,
    log
  };
}

/**
 * Run multiple boss combat simulations and aggregate results
 * @param {Object} playerArchetype - Player archetype from BOSS_PLAYERS
 * @param {Object} bossDefinition - Boss from BOSS_ENCOUNTERS
 * @param {number} iterations - Number of simulations
 * @returns {Object} Aggregated results
 */
function runBossSimulation(playerArchetype, bossDefinition, iterations = 100) {
  let playerWins = 0;
  let playerDeaths = 0;
  let totalTurns = 0;
  let totalPlayerHpPercent = 0;
  let exceededMaxTurns = 0;
  let totalPhaseReached = 0;
  let enrageTriggered = 0;

  for (let i = 0; i < iterations; i++) {
    const result = simulateBossCombat(playerArchetype.stats, bossDefinition);
    if (result.playerWon) {
      playerWins++;
      totalPlayerHpPercent += result.playerHealthPercent;
    }
    if (result.playerDied) playerDeaths++;
    if (result.exceededMaxTurns) exceededMaxTurns++;
    if (result.enraged) enrageTriggered++;
    totalTurns += result.turns;
    totalPhaseReached += result.phaseReached;
  }

  const wins = playerWins;
  const avgTurns = Math.round((totalTurns / iterations) * 10) / 10;
  const avgHealthOnWin = wins > 0 ? Math.round(totalPlayerHpPercent / wins) : 0;
  const avgPhaseReached = Math.round((totalPhaseReached / iterations) * 10) / 10;

  return {
    iterations,
    playerWins,
    playerDeaths,
    winRate: Math.round((playerWins / iterations) * 100),
    avgTurns,
    avgHealthOnWin,
    exceededMaxTurns,
    enrageTriggered,
    avgPhaseReached
  };
}

// ============================================
// Validation
// ============================================

/**
 * Validate a boss definition has all required fields
 * @param {Object} boss
 * @returns {boolean}
 */
function validateBossDefinition(boss) {
  if (!boss || typeof boss !== 'object') return false;
  if (!boss.name || typeof boss.name !== 'string') return false;
  if (!Number.isInteger(boss.level) || boss.level < 1) return false;
  if (!boss.stats || typeof boss.stats !== 'object') return false;
  if (!boss.stats.health || boss.stats.health <= 0) return false;
  if (!boss.stats.maxHealth || boss.stats.maxHealth <= 0) return false;
  if (!boss.stats.attack || boss.stats.attack <= 0) return false;
  if (boss.stats.defense === undefined || boss.stats.defense < 0) return false;
  if (!Array.isArray(boss.phases)) return false;
  if (!Number.isInteger(boss.expReward) || boss.expReward <= 0) return false;
  return true;
}

/**
 * Get a boss by key
 * @param {string} key
 * @returns {Object|null}
 */
function getBoss(key) {
  return BOSS_ENCOUNTERS[key] || null;
}

/**
 * Get a player archetype by key
 * @param {string} key
 * @returns {Object|null}
 */
function getPlayer(key) {
  return BOSS_PLAYERS[key] || null;
}

/**
 * Get all boss encounters
 * @returns {Object}
 */
function getAllBosses() {
  return { ...BOSS_ENCOUNTERS };
}

/**
 * Get all player archetypes
 * @returns {Object}
 */
function getAllPlayers() {
  return { ...BOSS_PLAYERS };
}

/**
 * Reset (stateless service - clears nothing, included for test parity)
 */
function reset() {
  // Stateless service - nothing to reset
}

module.exports = {
  // Data
  BOSS_ENCOUNTERS,
  BOSS_PLAYERS,
  BOSS_COMBAT_CONFIG,

  // Core functions
  simulateBossCombat,
  runBossSimulation,

  // Lookup
  getBoss,
  getPlayer,
  getAllBosses,
  getAllPlayers,

  // Validation
  validateBossDefinition,

  // Testing
  reset
};
