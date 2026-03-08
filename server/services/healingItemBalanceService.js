/**
 * Healing Item Balance Service
 * Defines healing item tiers and validates their effectiveness in combat
 */

// ============================================
// Healing Item Definitions
// ============================================

/**
 * Healing items with tiered values
 * healAmount: fixed HP restored on use
 * cost: price in copper (for cost-efficiency analysis)
 * levelReq: minimum character level to use
 * cooldown: seconds before can be used again
 */
const HEALING_ITEMS = {
  BANDAGE: {
    name: 'Bandage',
    healAmount: 15,
    cost: 20,
    levelReq: 1,
    cooldown: 10,
    type: 'bandage'
  },
  MINOR_POTION: {
    name: 'Minor Healing Potion',
    healAmount: 25,
    cost: 50,
    levelReq: 1,
    cooldown: 30,
    type: 'potion'
  },
  STANDARD_POTION: {
    name: 'Standard Healing Potion',
    healAmount: 60,
    cost: 150,
    levelReq: 5,
    cooldown: 30,
    type: 'potion'
  },
  MAJOR_POTION: {
    name: 'Major Healing Potion',
    healAmount: 130,
    cost: 400,
    levelReq: 10,
    cooldown: 30,
    type: 'potion'
  },
  ELIXIR: {
    name: 'Elixir of Life',
    healAmount: 200,
    cost: 2000,
    levelReq: 20,
    cooldown: 60,
    type: 'elixir'
  }
};

// ============================================
// Balance Config
// ============================================

/**
 * Thresholds that define what "balanced" means for healing
 */
const HEALING_BALANCE_CONFIG = {
  // Minimum heal amount as % of tier's intended player max HP
  minHealPercent: {
    BANDAGE: 0.10,        // Bandage: at least 10% of starter HP (100)
    MINOR_POTION: 0.20,   // Minor: at least 20% of starter HP (100)
    STANDARD_POTION: 0.35,// Standard: at least 35% of mid-tier HP (150)
    MAJOR_POTION: 0.55,   // Major: at least 55% of high-tier HP (200)
    ELIXIR: 0.60          // Elixir: at least 60% of endgame HP (280)
  },
  // Maximum heal amount as % of tier's intended player max HP (to prevent trivializing)
  maxHealPercent: {
    BANDAGE: 0.25,        // Bandage: at most 25% of starter HP
    MINOR_POTION: 0.40,   // Minor: at most 40% of starter HP
    STANDARD_POTION: 0.55,// Standard: at most 55% of mid-tier HP
    MAJOR_POTION: 0.80,   // Major: at most 80% of high-tier HP
    ELIXIR: 0.85          // Elixir: at most 85% of endgame HP
  },
  // Target player HP per tier (the intended player max HP when using this item)
  targetPlayerHp: {
    BANDAGE: 100,
    MINOR_POTION: 100,
    STANDARD_POTION: 150,
    MAJOR_POTION: 200,
    ELIXIR: 280
  },
  // Max cost-per-HP-healed (copper per HP) — items should not be too expensive
  maxCostPerHp: {
    BANDAGE: 2.0,
    MINOR_POTION: 3.0,
    STANDARD_POTION: 3.5,
    MAJOR_POTION: 4.0,
    ELIXIR: 12.0
  }
};

// ============================================
// Player & Enemy Archetypes
// ============================================

/**
 * Player archetypes for healing simulation
 * Each has level-appropriate stats
 */
const PLAYER_ARCHETYPES = {
  starter: {
    name: 'Level 1 Warrior',
    level: 1,
    maxHp: 100,
    attackMin: 10,
    attackMax: 16,
    defense: 8
  },
  mid_starter: {
    name: 'Level 5 Warrior',
    level: 5,
    maxHp: 140,
    attackMin: 14,
    attackMax: 22,
    defense: 12
  },
  early_game: {
    name: 'Level 10 Warrior',
    level: 10,
    maxHp: 185,
    attackMin: 19,
    attackMax: 28,
    defense: 18
  },
  mid_game: {
    name: 'Level 20 Warrior',
    level: 20,
    maxHp: 280,
    attackMin: 28,
    attackMax: 42,
    defense: 28
  }
};

/**
 * Enemy archetypes for healing simulation
 */
const ENEMY_ARCHETYPES = {
  goblin: {
    name: 'Goblin',
    level: 1,
    maxHp: 70,
    attackMin: 8,
    attackMax: 14,
    defense: 4
  },
  orc_warrior: {
    name: 'Orc Warrior',
    level: 5,
    maxHp: 130,
    attackMin: 16,
    attackMax: 24,
    defense: 10
  },
  cave_troll: {
    name: 'Cave Troll',
    level: 10,
    maxHp: 220,
    attackMin: 24,
    attackMax: 38,
    defense: 16
  },
  dark_knight: {
    name: 'Dark Knight',
    level: 20,
    maxHp: 350,
    attackMin: 35,
    attackMax: 55,
    defense: 28
  }
};

// ============================================
// Simulation Functions
// ============================================

/**
 * Calculate net damage after defense
 * @param {number} rawMin - Raw min damage
 * @param {number} rawMax - Raw max damage
 * @param {number} defense - Defender defense value
 * @returns {number} Net damage dealt
 */
function calcDamage(rawMin, rawMax, defense) {
  const raw = rawMin + Math.floor(Math.random() * (rawMax - rawMin + 1));
  // Defense reduces damage: damage * (50 / (50 + defense))
  const reduced = Math.max(1, Math.floor(raw * (50 / (50 + defense))));
  return reduced;
}

/**
 * Simulate one combat encounter (player vs enemy)
 * @param {Object} player - Player archetype
 * @param {Object} enemy - Enemy archetype
 * @param {Object|null} healingItem - Healing item to use, or null for no item
 * @param {number} healThresholdPct - Use potion when HP drops below this % (0.0 - 1.0)
 * @returns {Object} { playerWon, turnsElapsed, potionUsed, finalPlayerHp, finalEnemyHp }
 */
function simulateCombat(player, enemy, healingItem = null, healThresholdPct = 0.30) {
  let playerHp = player.maxHp;
  let enemyHp = enemy.maxHp;
  let turns = 0;
  let potionUsed = false;
  let potionCooldownRemaining = 0;
  const maxTurns = 60;

  while (playerHp > 0 && enemyHp > 0 && turns < maxTurns) {
    turns++;

    // Decrement potion cooldown
    if (potionCooldownRemaining > 0) {
      potionCooldownRemaining--;
    }

    // Player considers using potion before attacking
    if (
      healingItem &&
      !potionUsed &&
      potionCooldownRemaining === 0 &&
      playerHp <= player.maxHp * healThresholdPct
    ) {
      playerHp = Math.min(player.maxHp, playerHp + healingItem.healAmount);
      potionUsed = true;
      potionCooldownRemaining = healingItem.cooldown;
      // Using item costs the player's turn (no attack this turn)
      // Enemy attacks
      const enemyDmg = calcDamage(enemy.attackMin, enemy.attackMax, player.defense);
      playerHp -= enemyDmg;
      continue;
    }

    // Player attacks
    const playerDmg = calcDamage(player.attackMin, player.attackMax, enemy.defense);
    enemyHp -= playerDmg;
    if (enemyHp <= 0) break;

    // Enemy attacks
    const enemyDmg = calcDamage(enemy.attackMin, enemy.attackMax, player.defense);
    playerHp -= enemyDmg;
  }

  return {
    playerWon: playerHp > 0 && enemyHp <= 0,
    turnsElapsed: turns,
    potionUsed,
    finalPlayerHp: Math.max(0, playerHp),
    finalEnemyHp: Math.max(0, enemyHp)
  };
}

/**
 * Run Monte Carlo simulation for a combat scenario
 * @param {Object} player - Player archetype
 * @param {Object} enemy - Enemy archetype
 * @param {Object|null} healingItem - Healing item or null
 * @param {number} iterations - Number of simulations
 * @returns {Object} Aggregated results
 */
function runSimulation(player, enemy, healingItem = null, iterations = 200) {
  let wins = 0;
  let potionUses = 0;
  let totalTurns = 0;
  let totalFinalHp = 0;

  for (let i = 0; i < iterations; i++) {
    const result = simulateCombat(player, enemy, healingItem);
    if (result.playerWon) wins++;
    if (result.potionUsed) potionUses++;
    totalTurns += result.turnsElapsed;
    totalFinalHp += result.finalPlayerHp;
  }

  return {
    winRate: wins / iterations,
    potionUseRate: potionUses / iterations,
    avgTurns: totalTurns / iterations,
    avgFinalHp: totalFinalHp / iterations,
    iterations
  };
}

// ============================================
// Efficiency Analysis
// ============================================

/**
 * Calculate cost efficiency for a healing item
 * @param {Object} item - Healing item definition
 * @returns {Object} Efficiency metrics
 */
function getHealingEfficiency(item) {
  const costPerHp = item.cost / item.healAmount;
  return {
    costPerHp,
    healAmount: item.healAmount,
    cost: item.cost
  };
}

/**
 * Calculate heal as % of target player HP for a given item key
 * @param {string} itemKey - Key in HEALING_ITEMS
 * @returns {number} Fraction of target player HP healed (0.0 - 1.0+)
 */
function getHealPercent(itemKey) {
  const item = HEALING_ITEMS[itemKey];
  const targetHp = HEALING_BALANCE_CONFIG.targetPlayerHp[itemKey];
  return item.healAmount / targetHp;
}

/**
 * Validate that healing tiers are properly ordered (each tier heals more than previous)
 * @returns {Object} { valid, issues }
 */
function validateHealingTiers() {
  const tiers = ['BANDAGE', 'MINOR_POTION', 'STANDARD_POTION', 'MAJOR_POTION', 'ELIXIR'];
  const issues = [];

  for (let i = 1; i < tiers.length; i++) {
    const prev = HEALING_ITEMS[tiers[i - 1]];
    const curr = HEALING_ITEMS[tiers[i]];

    if (curr.healAmount <= prev.healAmount) {
      issues.push(
        `${curr.name} (${curr.healAmount} HP) should heal more than ${prev.name} (${prev.healAmount} HP)`
      );
    }

    if (curr.cost <= prev.cost) {
      issues.push(
        `${curr.name} (${curr.cost} copper) should cost more than ${prev.name} (${prev.cost} copper)`
      );
    }
  }

  return {
    valid: issues.length === 0,
    issues
  };
}

/**
 * Validate heal percent is within balance thresholds for an item key
 * @param {string} itemKey - Key in HEALING_ITEMS
 * @returns {Object} { valid, healPercent, min, max }
 */
function validateHealPercent(itemKey) {
  const healPercent = getHealPercent(itemKey);
  const min = HEALING_BALANCE_CONFIG.minHealPercent[itemKey];
  const max = HEALING_BALANCE_CONFIG.maxHealPercent[itemKey];

  return {
    valid: healPercent >= min && healPercent <= max,
    healPercent,
    min,
    max
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  HEALING_ITEMS,
  HEALING_BALANCE_CONFIG,
  PLAYER_ARCHETYPES,
  ENEMY_ARCHETYPES,
  calcDamage,
  simulateCombat,
  runSimulation,
  getHealingEfficiency,
  getHealPercent,
  validateHealingTiers,
  validateHealPercent
};
