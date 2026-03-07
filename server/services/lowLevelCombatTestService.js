/**
 * Low-Level Combat Test Service
 * Simulates and validates combat scenarios against low-level enemies (levels 1-5).
 * Used for game balance testing to ensure starter content is appropriately challenging.
 */

// ============================================
// Enemy Definitions
// ============================================

const LOW_LEVEL_ENEMIES = {
  rat: {
    name: 'Giant Rat',
    level: 1,
    npcType: 'beast',
    stats: {
      health: 15,
      maxHealth: 15,
      attack: 4,
      defense: 1,
      agility: 8,
      strength: 3,
      luck: 1
    },
    expReward: 10,
    copperReward: { min: 1, max: 3 }
  },
  slime: {
    name: 'Green Slime',
    level: 2,
    npcType: 'beast',
    stats: {
      health: 25,
      maxHealth: 25,
      attack: 5,
      defense: 3,
      agility: 4,
      strength: 4,
      luck: 1
    },
    expReward: 20,
    copperReward: { min: 1, max: 4 }
  },
  goblin: {
    name: 'Goblin Scout',
    level: 3,
    npcType: 'humanoid',
    stats: {
      health: 35,
      maxHealth: 35,
      attack: 8,
      defense: 4,
      agility: 10,
      strength: 6,
      luck: 3
    },
    expReward: 35,
    copperReward: { min: 3, max: 10 }
  },
  wolf: {
    name: 'Timber Wolf',
    level: 4,
    npcType: 'beast',
    stats: {
      health: 55,
      maxHealth: 55,
      attack: 13,
      defense: 6,
      agility: 15,
      strength: 11,
      luck: 2
    },
    expReward: 50,
    copperReward: { min: 1, max: 5 }
  },
  orcling: {
    name: 'Orcling',
    level: 5,
    npcType: 'humanoid',
    stats: {
      health: 90,
      maxHealth: 90,
      attack: 16,
      defense: 9,
      agility: 8,
      strength: 14,
      luck: 2
    },
    expReward: 70,
    copperReward: { min: 5, max: 18 }
  }
};

// ============================================
// Starter Player Archetypes
// ============================================

const STARTER_PLAYERS = {
  warrior: {
    name: 'Warrior',
    level: 1,
    stats: {
      health: 120,
      maxHealth: 120,
      attack: 12,
      defense: 8,
      agility: 8,
      strength: 14,
      luck: 5
    }
  },
  rogue: {
    name: 'Rogue',
    level: 1,
    stats: {
      health: 90,
      maxHealth: 90,
      attack: 10,
      defense: 5,
      agility: 16,
      strength: 9,
      luck: 8
    }
  },
  mage: {
    name: 'Mage',
    level: 1,
    stats: {
      health: 70,
      maxHealth: 70,
      attack: 15,
      defense: 3,
      agility: 9,
      strength: 6,
      luck: 6
    }
  }
};

// ============================================
// Combat Config
// ============================================

const COMBAT_CONFIG = {
  maxTurns: 50,              // Prevent infinite loops
  baseHitChance: 80,         // 80% base chance to hit
  critChance: 10,            // 10% crit chance
  critMultiplier: 2.0,       // 200% damage on crit
  defenseScaling: 50,        // Diminishing returns constant
  damageVariance: 0.15,      // +/- 15% damage variance
  minDamage: 1
};

// ============================================
// Core Combat Simulation
// ============================================

/**
 * Calculate damage dealt by attacker to defender
 */
function calculateDamage(attackerStats, defenderStats) {
  const rawAttack = attackerStats.attack + Math.floor(attackerStats.strength / 2);
  const defense = defenderStats.defense + Math.floor((defenderStats.constitution || 0) / 4);
  const defenseReduction = defense / (defense + COMBAT_CONFIG.defenseScaling);

  const baseDamage = Math.max(COMBAT_CONFIG.minDamage, rawAttack * (1 - defenseReduction));
  const variance = 1 + (Math.random() * 2 - 1) * COMBAT_CONFIG.damageVariance;
  const finalDamage = Math.max(COMBAT_CONFIG.minDamage, Math.floor(baseDamage * variance));

  const isCrit = Math.random() * 100 < COMBAT_CONFIG.critChance;
  return isCrit ? Math.floor(finalDamage * COMBAT_CONFIG.critMultiplier) : finalDamage;
}

/**
 * Determine if attack hits
 */
function doesAttackHit(attackerStats, defenderStats) {
  const agilityDiff = (attackerStats.agility || 10) - (defenderStats.agility || 10);
  const hitChance = Math.min(95, Math.max(5, COMBAT_CONFIG.baseHitChance + agilityDiff));
  return Math.random() * 100 < hitChance;
}

/**
 * Simulate a full combat encounter between a player and enemy
 * @param {Object} playerStats - Player combat stats
 * @param {Object} enemyStats - Enemy combat stats
 * @returns {Object} Combat result
 */
function simulateCombat(playerStats, enemyStats) {
  const player = {
    health: playerStats.maxHealth,
    maxHealth: playerStats.maxHealth,
    stats: { ...playerStats }
  };
  const enemy = {
    health: enemyStats.maxHealth,
    maxHealth: enemyStats.maxHealth,
    stats: { ...enemyStats }
  };

  let turns = 0;
  const log = [];

  while (player.health > 0 && enemy.health > 0 && turns < COMBAT_CONFIG.maxTurns) {
    turns++;

    // Player attacks enemy
    if (doesAttackHit(player.stats, enemy.stats)) {
      const dmg = calculateDamage(player.stats, enemy.stats);
      enemy.health = Math.max(0, enemy.health - dmg);
      log.push({ turn: turns, actor: 'player', damage: dmg, enemyHpLeft: enemy.health });
    } else {
      log.push({ turn: turns, actor: 'player', damage: 0, miss: true, enemyHpLeft: enemy.health });
    }

    if (enemy.health <= 0) break;

    // Enemy attacks player
    if (doesAttackHit(enemy.stats, player.stats)) {
      const dmg = calculateDamage(enemy.stats, player.stats);
      player.health = Math.max(0, player.health - dmg);
      log.push({ turn: turns, actor: 'enemy', damage: dmg, playerHpLeft: player.health });
    } else {
      log.push({ turn: turns, actor: 'enemy', damage: 0, miss: true, playerHpLeft: player.health });
    }
  }

  const playerWon = enemy.health <= 0 && player.health > 0;
  const playerHealthPercent = Math.round((player.health / player.maxHealth) * 100);
  const enemyHealthPercent = Math.round((enemy.health / enemy.maxHealth) * 100);

  return {
    playerWon,
    playerDied: player.health <= 0,
    turns,
    exceededMaxTurns: turns >= COMBAT_CONFIG.maxTurns,
    playerHealthRemaining: player.health,
    playerHealthPercent,
    enemyHealthRemaining: enemy.health,
    enemyHealthPercent,
    log
  };
}

/**
 * Run multiple combat simulations and aggregate results
 * @param {Object} playerArchetype - Player stats template
 * @param {Object} enemyDefinition - Enemy stats template
 * @param {number} iterations - Number of simulations to run
 * @returns {Object} Aggregated results
 */
function runCombatSimulation(playerArchetype, enemyDefinition, iterations = 100) {
  let playerWins = 0;
  let playerDeaths = 0;
  let totalTurns = 0;
  let totalPlayerHpPercent = 0;
  let exceededMaxTurns = 0;

  for (let i = 0; i < iterations; i++) {
    const result = simulateCombat(playerArchetype.stats, enemyDefinition.stats);
    if (result.playerWon) playerWins++;
    if (result.playerDied) playerDeaths++;
    if (result.exceededMaxTurns) exceededMaxTurns++;
    totalTurns += result.turns;
    if (result.playerWon) totalPlayerHpPercent += result.playerHealthPercent;
  }

  const winRate = Math.round((playerWins / iterations) * 100);
  const avgTurns = Math.round(totalTurns / iterations);
  const avgHealthOnWin = playerWins > 0 ? Math.round(totalPlayerHpPercent / playerWins) : 0;

  return {
    iterations,
    playerWins,
    playerDeaths,
    winRate,
    avgTurns,
    avgHealthOnWin,
    exceededMaxTurns
  };
}

/**
 * Get a low-level enemy definition by key
 * @param {string} key - Enemy key (rat, slime, goblin, wolf, orcling)
 * @returns {Object|null} Enemy definition
 */
function getEnemy(key) {
  return LOW_LEVEL_ENEMIES[key] || null;
}

/**
 * Get a starter player archetype by class key
 * @param {string} key - Player class key (warrior, rogue, mage)
 * @returns {Object|null} Player archetype
 */
function getPlayer(key) {
  return STARTER_PLAYERS[key] || null;
}

/**
 * Get all low-level enemy definitions
 * @returns {Object} All enemy definitions
 */
function getAllEnemies() {
  return { ...LOW_LEVEL_ENEMIES };
}

/**
 * Get all starter player archetypes
 * @returns {Object} All player archetypes
 */
function getAllPlayers() {
  return { ...STARTER_PLAYERS };
}

/**
 * Validate that an enemy definition is properly structured
 * @param {Object} enemy - Enemy definition
 * @returns {boolean} Whether the definition is valid
 */
function validateEnemyDefinition(enemy) {
  if (!enemy || typeof enemy !== 'object') return false;
  if (!enemy.name || !enemy.level || !enemy.stats) return false;
  if (enemy.level < 1 || enemy.level > 5) return false;
  const requiredStats = ['health', 'maxHealth', 'attack', 'defense', 'agility'];
  return requiredStats.every(stat => typeof enemy.stats[stat] === 'number' && enemy.stats[stat] >= 0);
}

/**
 * Reset config to defaults (for testing)
 */
function reset() {
  // Currently no mutable state; exposed for test compatibility
}

// ============================================
// Exports
// ============================================

module.exports = {
  LOW_LEVEL_ENEMIES,
  STARTER_PLAYERS,
  COMBAT_CONFIG,
  simulateCombat,
  runCombatSimulation,
  calculateDamage,
  doesAttackHit,
  getEnemy,
  getPlayer,
  getAllEnemies,
  getAllPlayers,
  validateEnemyDefinition,
  reset
};
