/**
 * Party Combat Dynamics Service
 * Simulates and validates party combat mechanics:
 * - Multi-member turn order within a party
 * - NPC aggro/targeting between party members
 * - Party size vs enemy scaling
 * - Cooperative combat advantage
 */

// ============================================
// Party Archetypes
// ============================================

const PARTY_MEMBERS = {
  warrior: {
    name: 'Warrior',
    role: 'tank',
    level: 10,
    stats: { health: 500, maxHealth: 500, attack: 28, defense: 22, agility: 10, strength: 26 },
    aggroWeight: 1.5  // tanks draw more aggro
  },
  rogue: {
    name: 'Rogue',
    role: 'dps',
    level: 10,
    stats: { health: 300, maxHealth: 300, attack: 38, defense: 12, agility: 22, strength: 18 },
    aggroWeight: 1.2
  },
  cleric: {
    name: 'Cleric',
    role: 'healer',
    level: 10,
    stats: { health: 350, maxHealth: 350, attack: 18, defense: 15, agility: 12, strength: 14 },
    aggroWeight: 0.8  // healers draw less direct aggro
  },
  mage: {
    name: 'Mage',
    role: 'dps',
    level: 10,
    stats: { health: 250, maxHealth: 250, attack: 45, defense: 8, agility: 14, strength: 10 },
    aggroWeight: 1.3
  }
};

// ============================================
// Enemy Definitions (for party combat testing)
// ============================================

const PARTY_ENEMIES = {
  orc_grunt: {
    name: 'Orc Grunt',
    level: 8,
    stats: { health: 180, maxHealth: 180, attack: 22, defense: 12, agility: 9, strength: 20 },
    expReward: 120,
    goldReward: { min: 1, max: 5 },
    aggroMode: 'random'
  },
  orc_captain: {
    name: 'Orc Captain',
    level: 12,
    stats: { health: 380, maxHealth: 380, attack: 35, defense: 18, agility: 12, strength: 32 },
    expReward: 350,
    goldReward: { min: 5, max: 20 },
    aggroMode: 'lowest_health'
  },
  dark_knight: {
    name: 'Dark Knight',
    level: 15,
    stats: { health: 600, maxHealth: 600, attack: 48, defense: 28, agility: 14, strength: 44 },
    expReward: 700,
    goldReward: { min: 15, max: 50 },
    aggroMode: 'highest_damage'
  }
};

// ============================================
// Combat Configuration
// ============================================

const PARTY_COMBAT_CONFIG = {
  maxTurns: 80,
  baseHitChance: 80,
  critChance: 8,
  critMultiplier: 1.8,
  defenseScaling: 50,
  damageVariance: 0.20,
  minDamage: 1,
  healerHealAmount: 60,
  healerHealChance: 60   // % chance healer uses turn to heal lowest-HP member
};

// ============================================
// Core Combat Logic
// ============================================

function calculateDamage(attackerStats, defenderStats) {
  const rawAttack = attackerStats.attack + Math.floor((attackerStats.strength || 0) / 2);
  const defense = defenderStats.defense || 0;
  const defenseReduction = defense / (defense + PARTY_COMBAT_CONFIG.defenseScaling);
  const baseDamage = Math.max(
    PARTY_COMBAT_CONFIG.minDamage,
    rawAttack * (1 - defenseReduction)
  );
  const variance = 1 + (Math.random() * 2 - 1) * PARTY_COMBAT_CONFIG.damageVariance;
  const finalDamage = Math.max(
    PARTY_COMBAT_CONFIG.minDamage,
    Math.floor(baseDamage * variance)
  );
  const isCrit = Math.random() * 100 < PARTY_COMBAT_CONFIG.critChance;
  return isCrit ? Math.floor(finalDamage * PARTY_COMBAT_CONFIG.critMultiplier) : finalDamage;
}

function doesAttackHit(attackerStats, defenderStats) {
  const agilityDiff = (attackerStats.agility || 10) - (defenderStats.agility || 10);
  const hitChance = Math.min(95, Math.max(5, PARTY_COMBAT_CONFIG.baseHitChance + agilityDiff));
  return Math.random() * 100 < hitChance;
}

/**
 * Determine which party member the NPC targets based on aggro mode
 * @param {Array} aliveMembers - Party members still alive
 * @param {string} aggroMode - Targeting strategy
 * @returns {Object} Selected party member state
 */
function selectAggroTarget(aliveMembers, aggroMode) {
  if (aliveMembers.length === 0) return null;

  switch (aggroMode) {
    case 'lowest_health': {
      return aliveMembers.reduce((lowest, m) =>
        m.health < lowest.health ? m : lowest
      );
    }
    case 'highest_damage': {
      // Target whoever dealt the most damage this fight (tracked via damageDone)
      return aliveMembers.reduce((highest, m) =>
        (m.damageDone || 0) > (highest.damageDone || 0) ? m : highest
      );
    }
    case 'random':
    default: {
      // Weighted random by aggroWeight
      const totalWeight = aliveMembers.reduce((sum, m) => sum + (m.aggroWeight || 1.0), 0);
      let roll = Math.random() * totalWeight;
      for (const m of aliveMembers) {
        roll -= (m.aggroWeight || 1.0);
        if (roll <= 0) return m;
      }
      return aliveMembers[aliveMembers.length - 1];
    }
  }
}

/**
 * Simulate a full party vs single NPC encounter
 * @param {Array<string>} partyComposition - Array of member keys from PARTY_MEMBERS
 * @param {string} enemyKey - Key from PARTY_ENEMIES
 * @returns {Object} Simulation result
 */
function simulatePartyCombat(partyComposition, enemyKey) {
  const enemyDef = PARTY_ENEMIES[enemyKey];
  if (!enemyDef) return { error: 'unknown_enemy' };

  // Build party state
  const party = partyComposition.map(key => {
    const def = PARTY_MEMBERS[key];
    if (!def) return null;
    return {
      key,
      name: def.name,
      role: def.role,
      health: def.stats.maxHealth,
      maxHealth: def.stats.maxHealth,
      stats: { ...def.stats },
      aggroWeight: def.aggroWeight,
      damageDone: 0,
      alive: true
    };
  }).filter(Boolean);

  if (party.length === 0) return { error: 'empty_party' };

  // Build enemy state
  const enemy = {
    health: enemyDef.stats.maxHealth,
    maxHealth: enemyDef.stats.maxHealth,
    stats: { ...enemyDef.stats }
  };

  let turn = 0;
  const log = [];

  while (turn < PARTY_COMBAT_CONFIG.maxTurns) {
    turn++;

    const aliveMembers = party.filter(m => m.alive);
    if (aliveMembers.length === 0) break;
    if (enemy.health <= 0) break;

    // ---- Party attacks ----
    for (const member of aliveMembers) {
      if (enemy.health <= 0) break;

      // Healer: chance to heal lowest-HP ally instead of attacking
      if (member.role === 'healer' && Math.random() * 100 < PARTY_COMBAT_CONFIG.healerHealChance) {
        const wounded = aliveMembers
          .filter(m => m.health < m.maxHealth)
          .sort((a, b) => (a.health / a.maxHealth) - (b.health / b.maxHealth));
        if (wounded.length > 0) {
          const target = wounded[0];
          const healAmt = Math.min(PARTY_COMBAT_CONFIG.healerHealAmount, target.maxHealth - target.health);
          target.health += healAmt;
          log.push({ turn, actor: member.name, action: 'heal', target: target.name, amount: healAmt });
          continue;
        }
      }

      // Attack the enemy
      if (doesAttackHit(member.stats, enemy.stats)) {
        const dmg = calculateDamage(member.stats, enemy.stats);
        enemy.health = Math.max(0, enemy.health - dmg);
        member.damageDone += dmg;
        log.push({ turn, actor: member.name, action: 'attack', damage: dmg, enemyHpLeft: enemy.health });
      } else {
        log.push({ turn, actor: member.name, action: 'attack', damage: 0, miss: true });
      }
    }

    if (enemy.health <= 0) break;

    // ---- Enemy attacks one party member ----
    const currentAlive = party.filter(m => m.alive);
    const target = selectAggroTarget(currentAlive, enemyDef.aggroMode);
    if (!target) break;

    if (doesAttackHit(enemy.stats, target.stats)) {
      const dmg = calculateDamage(enemy.stats, target.stats);
      target.health = Math.max(0, target.health - dmg);
      log.push({ turn, actor: enemyDef.name, action: 'attack', target: target.name, damage: dmg, targetHpLeft: target.health });

      if (target.health <= 0) {
        target.alive = false;
        log.push({ turn, event: 'member_died', member: target.name });
      }
    } else {
      log.push({ turn, actor: enemyDef.name, action: 'attack', target: target.name, damage: 0, miss: true });
    }
  }

  const partyWon = enemy.health <= 0 && party.some(m => m.alive);
  const membersAlive = party.filter(m => m.alive).length;
  const membersDied = party.filter(m => !m.alive).length;
  const enemyHpPercent = Math.round((enemy.health / enemy.maxHealth) * 100);

  return {
    partyWon,
    partyWiped: !party.some(m => m.alive),
    turns: turn,
    membersAlive,
    membersDied,
    enemyHpRemaining: enemy.health,
    enemyHpPercent,
    partyMembers: party.map(m => ({
      name: m.name,
      role: m.role,
      alive: m.alive,
      healthPercent: Math.round((m.health / m.maxHealth) * 100),
      damageDone: m.damageDone
    })),
    log
  };
}

/**
 * Run multiple simulations and aggregate results
 * @param {Array<string>} partyComposition - Member keys
 * @param {string} enemyKey - Enemy key
 * @param {number} iterations - Simulation count
 * @returns {Object} Aggregated statistics
 */
function runPartySimulation(partyComposition, enemyKey, iterations = 100) {
  let wins = 0;
  let wipes = 0;
  let totalTurns = 0;
  let totalMembersAlive = 0;
  let totalMembersDied = 0;

  for (let i = 0; i < iterations; i++) {
    const result = simulatePartyCombat(partyComposition, enemyKey);
    if (result.error) continue;
    if (result.partyWon) wins++;
    if (result.partyWiped) wipes++;
    totalTurns += result.turns || 0;
    totalMembersAlive += result.membersAlive || 0;
    totalMembersDied += result.membersDied || 0;
  }

  const winRate = Math.round((wins / iterations) * 100);
  const wipeRate = Math.round((wipes / iterations) * 100);

  return {
    partyComposition,
    enemyKey,
    iterations,
    wins,
    wipes,
    winRate,
    wipeRate,
    avgTurns: Math.round(totalTurns / iterations),
    avgMembersAlive: +(totalMembersAlive / iterations).toFixed(2),
    avgMembersDied: +(totalMembersDied / iterations).toFixed(2)
  };
}

/**
 * Validate that a party composition definition is structurally correct
 * @param {Array<string>} composition - Array of member keys
 * @returns {boolean}
 */
function validatePartyComposition(composition) {
  if (!Array.isArray(composition) || composition.length === 0) return false;
  if (composition.length > 6) return false;
  return composition.every(key => Object.prototype.hasOwnProperty.call(PARTY_MEMBERS, key));
}

/**
 * Validate that an enemy definition is structurally correct
 * @param {Object} enemy - Enemy definition
 * @returns {boolean}
 */
function validateEnemyDefinition(enemy) {
  if (!enemy || typeof enemy !== 'object') return false;
  if (!enemy.name || !enemy.stats) return false;
  if (typeof enemy.stats.health !== 'number' || enemy.stats.health <= 0) return false;
  if (typeof enemy.stats.attack !== 'number') return false;
  if (typeof enemy.stats.defense !== 'number') return false;
  if (!enemy.aggroMode) return false;
  return true;
}

/**
 * Calculate combined party DPS against an enemy (theoretical)
 * @param {Array<string>} composition - Party member keys
 * @param {Object} enemyStats - Enemy stats
 * @returns {number} Average expected damage per round
 */
function calculatePartyDPS(composition, enemyStats) {
  let totalDps = 0;
  for (const key of composition) {
    const def = PARTY_MEMBERS[key];
    if (!def) continue;
    const rawAttack = def.stats.attack + Math.floor((def.stats.strength || 0) / 2);
    const defense = enemyStats.defense || 0;
    const defenseReduction = defense / (defense + PARTY_COMBAT_CONFIG.defenseScaling);
    const avgHitChance = Math.min(95, Math.max(5, PARTY_COMBAT_CONFIG.baseHitChance +
      (def.stats.agility || 10) - (enemyStats.agility || 10))) / 100;
    const avgDamage = rawAttack * (1 - defenseReduction);
    const critContrib = (PARTY_COMBAT_CONFIG.critChance / 100) * avgDamage * (PARTY_COMBAT_CONFIG.critMultiplier - 1);
    // Healer spends ~healerHealChance% turns healing, not attacking
    const attackRatio = def.role === 'healer'
      ? 1 - (PARTY_COMBAT_CONFIG.healerHealChance / 100)
      : 1.0;
    totalDps += (avgDamage + critContrib) * avgHitChance * attackRatio;
  }
  return Math.floor(totalDps);
}

module.exports = {
  PARTY_MEMBERS,
  PARTY_ENEMIES,
  PARTY_COMBAT_CONFIG,
  simulatePartyCombat,
  runPartySimulation,
  validatePartyComposition,
  validateEnemyDefinition,
  calculatePartyDPS,
  selectAggroTarget
};
