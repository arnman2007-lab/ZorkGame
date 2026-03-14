/**
 * Damage Calculation Service
 * Handles damage formulas, hit/miss calculations, and combat damage processing
 */

const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');
const durabilityService = require('./durabilityService');
const skillCombatService = require('./skillCombatService');
const nighttimeDifficultyService = require('./nighttimeDifficultyService');

// ============================================
// Constants
// ============================================

// Damage types
const DAMAGE_TYPES = {
  PHYSICAL: 'physical',
  MAGICAL: 'magical',
  TRUE: 'true',           // Bypasses all defenses
  FIRE: 'fire',
  ICE: 'ice',
  LIGHTNING: 'lightning',
  POISON: 'poison',
  HOLY: 'holy',
  DARK: 'dark'
};

// Attack types
const ATTACK_TYPES = {
  MELEE: 'melee',
  RANGED: 'ranged',
  SPELL: 'spell'
};

// Hit result types
const HIT_RESULTS = {
  HIT: 'hit',
  MISS: 'miss',
  CRITICAL: 'critical',
  GLANCING: 'glancing',   // Reduced damage
  BLOCKED: 'blocked',
  DODGED: 'dodged'
};

// Default combat stats
const DEFAULT_STATS = {
  attack: 10,
  defense: 5,
  strength: 10,
  agility: 10,
  intelligence: 10,
  luck: 5,
  critChance: 5,      // 5% base crit chance
  critMultiplier: 1.5, // 150% damage on crit
  hitChance: 95,      // 95% base hit chance
  dodgeChance: 5,     // 5% base dodge chance
  blockChance: 0      // 0% base block chance (needs shield)
};

// Damage calculation config
const DAMAGE_CONFIG = {
  baseVariance: 0.1,              // +/- 10% base damage variance
  minDamage: 1,                   // Minimum damage dealt (non-zero)
  maxDamage: 9999,                // Maximum damage cap
  defenseScalingConstant: 50,     // Defense diminishing returns constant (D / (D + K))
  levelDifferenceBonus: 0.05,     // 5% damage per level difference
  maxLevelBonus: 0.5,             // Max 50% bonus/penalty from level difference
  glancingDamageMultiplier: 0.4,  // 40% damage on glancing blow
  criticalDamageMultiplier: 2.0   // 200% damage on critical hit
};

// ============================================
// Stat Calculation Functions
// ============================================

/**
 * Get effective attack stat
 * @param {Object} stats - Participant stats
 * @param {Object} options - Options
 * @returns {number} Effective attack value
 */
function getEffectiveAttack(stats, options = {}) {
  const base = stats.attack || DEFAULT_STATS.attack;
  const strength = stats.strength || DEFAULT_STATS.strength;

  // Attack = base attack + strength bonus
  let effective = base + Math.floor(strength / 2);

  // Apply equipment bonuses if provided
  if (options.equipmentBonus) {
    effective += options.equipmentBonus;
  }

  // Apply buff/debuff modifiers
  if (options.attackModifier) {
    effective = Math.floor(effective * (1 + options.attackModifier));
  }

  return Math.max(1, effective);
}

/**
 * Get effective defense stat
 * @param {Object} stats - Participant stats
 * @param {Object} options - Options
 * @returns {number} Effective defense value
 */
function getEffectiveDefense(stats, options = {}) {
  const base = stats.defense || DEFAULT_STATS.defense;
  const constitution = stats.constitution || stats.strength || DEFAULT_STATS.strength;

  // Defense = base defense + constitution bonus
  let effective = base + Math.floor(constitution / 4);

  // Apply equipment bonuses if provided
  if (options.equipmentBonus) {
    effective += options.equipmentBonus;
  }

  // Apply buff/debuff modifiers
  if (options.defenseModifier) {
    effective = Math.floor(effective * (1 + options.defenseModifier));
  }

  return Math.max(0, effective);
}

/**
 * Calculate hit chance
 * @param {Object} attacker - Attacker stats
 * @param {Object} defender - Defender stats
 * @param {Object} options - Options
 * @returns {number} Hit chance percentage (0-100)
 */
function calculateHitChance(attacker, defender, options = {}) {
  const baseHit = attacker.hitChance || DEFAULT_STATS.hitChance;
  const attackerAgility = attacker.agility || DEFAULT_STATS.agility;
  const defenderAgility = defender.agility || DEFAULT_STATS.agility;

  // Base hit chance adjusted by agility difference
  let hitChance = baseHit + (attackerAgility - defenderAgility);

  // Apply attack type modifier
  if (options.attackType === ATTACK_TYPES.RANGED) {
    hitChance -= 5; // Ranged slightly harder to hit
  } else if (options.attackType === ATTACK_TYPES.SPELL) {
    hitChance += 5; // Spells slightly easier to hit
  }

  // Apply skill bonus to hit chance
  if (options.hitChanceBonus) {
    hitChance += options.hitChanceBonus;
  }

  // Clamp between 5% and 99%
  return Math.max(5, Math.min(99, hitChance));
}

/**
 * Calculate critical hit chance
 * @param {Object} attacker - Attacker stats
 * @param {Object} options - Options
 * @returns {number} Crit chance percentage (0-100)
 */
function calculateCritChance(attacker, options = {}) {
  const baseCrit = attacker.critChance || DEFAULT_STATS.critChance;
  const luck = attacker.luck || DEFAULT_STATS.luck;

  // Base crit + luck bonus
  let critChance = baseCrit + Math.floor(luck / 2);

  // Apply equipment/buff bonuses
  if (options.critBonus) {
    critChance += options.critBonus;
  }

  // Clamp between 0% and 75% (can't guarantee crit)
  return Math.max(0, Math.min(75, critChance));
}

/**
 * Calculate dodge chance
 * @param {Object} defender - Defender stats
 * @param {Object} options - Options
 * @returns {number} Dodge chance percentage (0-100)
 */
function calculateDodgeChance(defender, options = {}) {
  const baseDodge = defender.dodgeChance || DEFAULT_STATS.dodgeChance;
  const agility = defender.agility || DEFAULT_STATS.agility;

  // Base dodge + agility bonus
  let dodgeChance = baseDodge + Math.floor(agility / 3);

  // Apply equipment/buff bonuses
  if (options.dodgeBonus) {
    dodgeChance += options.dodgeBonus;
  }

  // Clamp between 0% and 50% (can't guarantee dodge)
  return Math.max(0, Math.min(50, dodgeChance));
}

/**
 * Calculate block chance (requires shield)
 * @param {Object} defender - Defender stats
 * @param {Object} options - Options
 * @returns {number} Block chance percentage (0-100)
 */
function calculateBlockChance(defender, options = {}) {
  // Base block is 0 unless defender has shield
  if (!options.hasShield) {
    return 0;
  }

  const baseBlock = defender.blockChance || DEFAULT_STATS.blockChance;
  const strength = defender.strength || DEFAULT_STATS.strength;

  // Block chance with shield + strength bonus
  let blockChance = 15 + baseBlock + Math.floor(strength / 5);

  // Apply equipment/buff bonuses
  if (options.blockBonus) {
    blockChance += options.blockBonus;
  }

  // Clamp between 0% and 60%
  return Math.max(0, Math.min(60, blockChance));
}

// ============================================
// Hit Resolution
// ============================================

/**
 * Resolve whether an attack hits
 * @param {Object} attacker - Attacker data with stats
 * @param {Object} defender - Defender data with stats
 * @param {Object} options - Attack options
 * @returns {Object} Hit resolution result
 */
function resolveHit(attacker, defender, options = {}) {
  const attackerStats = attacker.stats || attacker;
  const defenderStats = defender.stats || defender;

  const hitChance = calculateHitChance(attackerStats, defenderStats, options);
  const critChance = calculateCritChance(attackerStats, options);
  const dodgeChance = calculateDodgeChance(defenderStats, options);
  const blockChance = calculateBlockChance(defenderStats, options);

  // Roll for hit
  const hitRoll = Math.random() * 100;

  if (hitRoll > hitChance) {
    return {
      result: HIT_RESULTS.MISS,
      hitRoll,
      hitChance,
      message: 'The attack misses!'
    };
  }

  // Hit succeeded - check for dodge
  const dodgeRoll = Math.random() * 100;
  if (dodgeRoll < dodgeChance) {
    return {
      result: HIT_RESULTS.DODGED,
      hitRoll,
      hitChance,
      dodgeRoll,
      dodgeChance,
      message: 'The attack is dodged!'
    };
  }

  // Check for block (if defender has shield)
  if (blockChance > 0) {
    const blockRoll = Math.random() * 100;
    if (blockRoll < blockChance) {
      return {
        result: HIT_RESULTS.BLOCKED,
        hitRoll,
        hitChance,
        blockRoll,
        blockChance,
        message: 'The attack is blocked!'
      };
    }
  }

  // Check for critical hit
  const critRoll = Math.random() * 100;
  if (critRoll < critChance) {
    return {
      result: HIT_RESULTS.CRITICAL,
      hitRoll,
      hitChance,
      critRoll,
      critChance,
      isCritical: true,
      message: 'Critical hit!'
    };
  }

  // Normal hit
  return {
    result: HIT_RESULTS.HIT,
    hitRoll,
    hitChance,
    isCritical: false,
    message: 'The attack hits!'
  };
}

// ============================================
// Damage Calculation
// ============================================

/**
 * Calculate base damage
 * @param {Object} attacker - Attacker data with stats
 * @param {Object} options - Attack options
 * @returns {number} Base damage before defense reduction
 */
function calculateBaseDamage(attacker, options = {}) {
  const attackerStats = attacker.stats || attacker;
  const effectiveAttack = getEffectiveAttack(attackerStats, options);

  // Base damage = attack stat with variance
  const variance = DAMAGE_CONFIG.baseVariance;
  const varianceRange = effectiveAttack * variance;
  const randomVariance = (Math.random() * 2 - 1) * varianceRange;

  let baseDamage = effectiveAttack + randomVariance;

  // Apply weapon damage if provided
  if (options.weaponDamage) {
    baseDamage += options.weaponDamage;
  }

  // Apply skill damage multiplier
  if (options.skillDamageMultiplier && options.skillDamageMultiplier > 0) {
    baseDamage *= options.skillDamageMultiplier;
  }

  return Math.max(DAMAGE_CONFIG.minDamage, Math.floor(baseDamage));
}

/**
 * Calculate damage after defense reduction using diminishing-returns formula.
 * Reduction = defense / (defense + K), so defense always matters but never
 * reaches 100%. At K=50: def=7 -> -12%, def=25 -> -33%, def=50 -> -50%,
 * def=100 -> -67%.
 * @param {number} baseDamage - Base damage
 * @param {Object} defender - Defender data with stats
 * @param {Object} options - Options
 * @returns {number} Damage after defense
 */
function applyDefenseReduction(baseDamage, defender, options = {}) {
  // True damage bypasses defense
  if (options.damageType === DAMAGE_TYPES.TRUE) {
    return Math.max(DAMAGE_CONFIG.minDamage, Math.floor(baseDamage));
  }

  const defenderStats = defender.stats || defender;
  const effectiveDefense = getEffectiveDefense(defenderStats, options);

  // Percentage-based reduction with diminishing returns
  const K = DAMAGE_CONFIG.defenseScalingConstant;
  const reductionPercent = effectiveDefense / (effectiveDefense + K);
  const finalDamage = baseDamage * (1 - reductionPercent);

  return Math.max(DAMAGE_CONFIG.minDamage, Math.floor(finalDamage));
}

/**
 * Apply level difference modifier
 * @param {number} damage - Current damage
 * @param {number} attackerLevel - Attacker level
 * @param {number} defenderLevel - Defender level
 * @returns {number} Modified damage
 */
function applyLevelModifier(damage, attackerLevel, defenderLevel) {
  const levelDiff = (attackerLevel || 1) - (defenderLevel || 1);
  const modifier = levelDiff * DAMAGE_CONFIG.levelDifferenceBonus;

  // Clamp modifier
  const clampedModifier = Math.max(
    -DAMAGE_CONFIG.maxLevelBonus,
    Math.min(DAMAGE_CONFIG.maxLevelBonus, modifier)
  );

  return Math.max(
    DAMAGE_CONFIG.minDamage,
    Math.floor(damage * (1 + clampedModifier))
  );
}

/**
 * Apply hit result modifiers (critical, glancing, etc.)
 * @param {number} damage - Current damage
 * @param {Object} hitResult - Result from resolveHit
 * @param {Object} options - Options
 * @returns {number} Modified damage
 */
function applyHitModifier(damage, hitResult, options = {}) {
  if (hitResult.result === HIT_RESULTS.CRITICAL) {
    const critMultiplier = options.critMultiplier || DAMAGE_CONFIG.criticalDamageMultiplier;
    return Math.floor(damage * critMultiplier);
  }

  if (hitResult.result === HIT_RESULTS.GLANCING) {
    return Math.floor(damage * DAMAGE_CONFIG.glancingDamageMultiplier);
  }

  if (hitResult.result === HIT_RESULTS.BLOCKED) {
    // Blocked attacks deal 25% damage
    return Math.floor(damage * 0.25);
  }

  return damage;
}

/**
 * Calculate final damage for an attack
 * @param {Object} attacker - Attacker data
 * @param {Object} defender - Defender data
 * @param {Object} options - Attack options
 * @returns {Object} Damage calculation result
 */
function calculateDamage(attacker, defender, options = {}) {
  // Resolve hit first
  const hitResult = resolveHit(attacker, defender, options);

  // If miss or dodge, no damage
  if (hitResult.result === HIT_RESULTS.MISS || hitResult.result === HIT_RESULTS.DODGED) {
    return {
      damage: 0,
      hitResult,
      skillInfo: options.skillInfo || null,
      breakdown: {
        baseDamage: 0,
        afterDefense: 0,
        afterLevel: 0,
        finalDamage: 0,
        skillDamageMultiplier: options.skillDamageMultiplier || 1
      }
    };
  }

  // Calculate damage
  const baseDamage = calculateBaseDamage(attacker, options);
  const afterDefense = applyDefenseReduction(baseDamage, defender, options);

  const attackerLevel = attacker.level || 1;
  const defenderLevel = defender.level || 1;
  const afterLevel = applyLevelModifier(afterDefense, attackerLevel, defenderLevel);

  const finalDamage = applyHitModifier(afterLevel, hitResult, options);

  // Clamp to max damage
  const clampedDamage = Math.min(DAMAGE_CONFIG.maxDamage, finalDamage);

  return {
    damage: clampedDamage,
    hitResult,
    skillInfo: options.skillInfo || null,
    breakdown: {
      baseDamage,
      afterDefense,
      afterLevel,
      finalDamage: clampedDamage,
      attackerAttack: getEffectiveAttack(attacker.stats || attacker, options),
      defenderDefense: getEffectiveDefense(defender.stats || defender, options),
      skillDamageMultiplier: options.skillDamageMultiplier || 1
    }
  };
}

// ============================================
// Combat Integration
// ============================================

/**
 * Process an attack in combat
 * @param {string} combatId - Combat ID
 * @param {string} attackerType - 'player' or 'npc'
 * @param {Object} options - Attack options
 * @returns {Object} Attack result
 */
function processAttack(combatId, attackerType, options = {}) {
  const combat = combatInitiationService.getCombatById(combatId);
  if (!combat) {
    return {
      success: false,
      error: 'Combat not found',
      errorCode: 'COMBAT_NOT_FOUND'
    };
  }

  // Determine attacker and defender
  const isPlayerAttacking = attackerType === 'player';
  const attacker = isPlayerAttacking ? combat.player : combat.npc;
  const defender = isPlayerAttacking ? combat.npc : combat.player;

  // Check if it's the attacker's turn
  const currentTurn = combat.currentTurn;
  if (currentTurn !== attackerType) {
    return {
      success: false,
      error: 'It is not your turn',
      errorCode: 'NOT_YOUR_TURN'
    };
  }

  // Check for defender's defensive stance and apply bonuses
  const defenderType = isPlayerAttacking ? 'npc' : 'player';
  let defenseApplied = false;
  let defenseType = null;
  let attackOptions = { ...options };

  // Apply nighttime difficulty: NPCs hit harder and are harder to damage at night
  if (!isPlayerAttacking) {
    attackOptions = nighttimeDifficultyService.applyNightDifficultyToNpcAttack(attackOptions);
  }
  if (isPlayerAttacking) {
    attackOptions = nighttimeDifficultyService.applyNightDifficultyToNpcDefense(attackOptions);
  }

  if (combat.defensiveStates && combat.defensiveStates[defenderType]) {
    const defenseState = combat.defensiveStates[defenderType];
    const bonuses = defenseState.bonuses || {};

    // Apply defense bonuses to attack options
    attackOptions.dodgeBonus = (attackOptions.dodgeBonus || 0) + (bonuses.dodgeBonus || 0);
    attackOptions.defenseModifier = (attackOptions.defenseModifier || 0) + (bonuses.defenseModifier || 0);
    attackOptions.blockBonus = (attackOptions.blockBonus || 0) + (bonuses.blockBonus || 0);

    defenseApplied = true;
    defenseType = defenseState.type;

    // Clear the defense state after it's been used
    delete combat.defensiveStates[defenderType];
  }

  // Calculate damage with defense bonuses applied
  const damageResult = calculateDamage(attacker, defender, attackOptions);

  // Update defender health
  const newHealth = defender.currentHealth - damageResult.damage;
  const healthResult = combatStateManager.updateHealth(
    combatId,
    isPlayerAttacking ? 'npc' : 'player',
    newHealth
  );

  // Build attack message
  const attackerName = isPlayerAttacking ? attacker.characterName : attacker.npcName;
  const defenderName = isPlayerAttacking ? defender.npcName : defender.characterName;

  let message = '';
  if (damageResult.hitResult.result === HIT_RESULTS.MISS) {
    message = `${attackerName} attacks ${defenderName} but misses!`;
  } else if (damageResult.hitResult.result === HIT_RESULTS.DODGED) {
    if (defenseApplied) {
      message = `${defenderName}'s defensive stance pays off - ${attackerName}'s attack is dodged!`;
    } else {
      message = `${attackerName} attacks but ${defenderName} dodges!`;
    }
  } else if (damageResult.hitResult.result === HIT_RESULTS.BLOCKED) {
    if (defenseApplied) {
      message = `${defenderName}'s guard holds - blocks the attack! (${damageResult.damage} damage)`;
    } else {
      message = `${defenderName} blocks the attack! (${damageResult.damage} damage)`;
    }
  } else if (damageResult.hitResult.result === HIT_RESULTS.CRITICAL) {
    message = `${attackerName} lands a critical hit on ${defenderName} for ${damageResult.damage} damage!`;
  } else {
    message = `${attackerName} attacks ${defenderName} for ${damageResult.damage} damage!`;
  }

  // Add to combat log
  combatStateManager.addLogEntry(combatId, {
    action: 'attack',
    attackerType,
    attackerName,
    defenderName,
    damage: damageResult.damage,
    hitResult: damageResult.hitResult.result,
    isCritical: damageResult.hitResult.isCritical || false,
    defenseApplied,
    defenseType,
    message
  });

  // Check for combat end
  if (healthResult.combatEnded) {
    return {
      success: true,
      combatId,
      attackerType,
      attackerName,
      defenderName,
      damage: damageResult.damage,
      hitResult: damageResult.hitResult,
      breakdown: damageResult.breakdown,
      message,
      combatEnded: true,
      endReason: healthResult.reason,
      defenderHealth: 0,
      defenderMaxHealth: defender.maxHealth,
      defenseApplied,
      defenseType
    };
  }

  return {
    success: true,
    combatId,
    attackerType,
    attackerName,
    defenderName,
    damage: damageResult.damage,
    hitResult: damageResult.hitResult,
    breakdown: damageResult.breakdown,
    message,
    combatEnded: false,
    defenderHealth: newHealth,
    defenderMaxHealth: defender.maxHealth,
    defenseApplied,
    defenseType
  };
}

/**
 * Execute a player attack
 * @param {number} characterId - Character ID
 * @param {Object} options - Attack options
 * @returns {Object|Promise<Object>} Attack result
 */
async function executePlayerAttack(characterId, options = {}) {
  // Get combat for character
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      success: false,
      error: 'You are not in combat',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // Check if it's player's turn
  if (!combatStateManager.isPlayerTurn(combat.id, characterId)) {
    return {
      success: false,
      error: 'It is not your turn',
      errorCode: 'NOT_YOUR_TURN'
    };
  }

  // Get skill bonuses for the player's equipped weapon
  let attackOptions = { ...options };
  let skillBonuses = null;

  try {
    skillBonuses = await skillCombatService.getCharacterWeaponBonuses(characterId);
    attackOptions = skillCombatService.applySkillBonusesToAttack(attackOptions, skillBonuses);
  } catch (error) {
    // Continue without skill bonuses if service fails
  }

  // Process the attack
  const attackResult = processAttack(combat.id, 'player', attackOptions);

  // Award skill experience if attack was successful
  if (attackResult.success && skillBonuses) {
    try {
      const expResult = await skillCombatService.awardCombatSkillExp(
        characterId,
        attackResult,
        combat.player.level || 1,
        combat.npc.level || 1
      );

      if (expResult.success && expResult.expGained > 0) {
        attackResult.skillExpGained = {
          skillName: expResult.skillName,
          expGained: expResult.expGained,
          leveledUp: expResult.leveledUp,
          newLevel: expResult.newLevel,
          rankUp: expResult.rankUp,
          newRankName: expResult.newRankName
        };
      }
    } catch (error) {
      // Continue without exp award if service fails
    }
  }

  // Add skill info to result
  if (skillBonuses) {
    attackResult.skillInfo = {
      skillName: skillBonuses.skillName,
      skillLevel: skillBonuses.skillLevel,
      rank: skillBonuses.rank,
      rankName: skillBonuses.rankName,
      weaponType: skillBonuses.weaponType,
      weaponName: skillBonuses.weaponName
    };
  }

  // If attack successful and combat continues, advance turn
  if (attackResult.success && !attackResult.combatEnded) {
    combatStateManager.advanceTurn(combat.id);
  }

  return attackResult;
}

/**
 * Execute an NPC attack
 * @param {number} npcId - NPC ID
 * @param {Object} options - Attack options
 * @returns {Object} Attack result
 */
function executeNpcAttack(npcId, options = {}) {
  // Get combat for NPC
  const combat = combatInitiationService.getNpcCombat(npcId);
  if (!combat) {
    return {
      success: false,
      error: 'NPC is not in combat',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // Process the attack
  const attackResult = processAttack(combat.id, 'npc', options);

  // If attack successful and combat continues, advance turn
  if (attackResult.success && !attackResult.combatEnded) {
    combatStateManager.advanceTurn(combat.id);
  }

  return attackResult;
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format attack result for display
 * @param {Object} result - Attack result
 * @returns {string} Formatted message
 */
function formatAttackResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Attack failed.';
  }

  const lines = [result.message];

  // Add health status
  if (!result.combatEnded) {
    const healthPercent = Math.round((result.defenderHealth / result.defenderMaxHealth) * 100);
    lines.push(`${result.defenderName} has ${result.defenderHealth}/${result.defenderMaxHealth} HP (${healthPercent}%)`);
  } else {
    if (result.endReason === combatStateManager.END_REASONS.PLAYER_VICTORY) {
      lines.push(`${result.defenderName} has been defeated!`);
    } else if (result.endReason === combatStateManager.END_REASONS.PLAYER_DEFEATED) {
      lines.push(`You have been defeated!`);
    }
  }

  // Add skill experience gain notification
  if (result.skillExpGained) {
    const skillExp = result.skillExpGained;
    lines.push(`(+${skillExp.expGained} ${skillExp.skillName} exp)`);

    if (skillExp.leveledUp) {
      lines.push(`*** Your ${skillExp.skillName} skill increased to level ${skillExp.newLevel}! ***`);
      if (skillExp.rankUp) {
        lines.push(`*** You have reached ${skillExp.newRankName} rank! ***`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Format damage breakdown for debugging/detailed view
 * @param {Object} result - Attack result
 * @returns {string} Formatted breakdown
 */
function formatDamageBreakdown(result) {
  if (!result || !result.breakdown) {
    return 'No damage breakdown available.';
  }

  const b = result.breakdown;
  const lines = [
    `=== Damage Breakdown ===`,
    `Attacker Attack: ${b.attackerAttack}`,
    `Defender Defense: ${b.defenderDefense}`,
    `Base Damage: ${b.baseDamage}`,
    `After Defense: ${b.afterDefense}`,
    `After Level Mod: ${b.afterLevel}`,
    `Final Damage: ${b.finalDamage}`,
    `Hit Result: ${result.hitResult?.result || 'unknown'}`
  ];

  if (result.hitResult?.isCritical) {
    lines.push(`Critical Hit!`);
  }

  // Add skill info if present
  if (result.skillInfo) {
    lines.push('');
    lines.push(`=== Weapon Skill ===`);
    lines.push(`Skill: ${result.skillInfo.skillName} (${result.skillInfo.rankName})`);
    if (b.skillDamageMultiplier && b.skillDamageMultiplier > 1) {
      lines.push(`Skill Damage Bonus: x${b.skillDamageMultiplier.toFixed(2)}`);
    }
  }

  return lines.join('\n');
}

// ============================================
// Configuration
// ============================================

let config = { ...DAMAGE_CONFIG };

/**
 * Get current config
 * @returns {Object} Current config
 */
function getConfig() {
  return { ...config };
}

/**
 * Set config
 * @param {Object} newConfig - New config values
 */
function setConfig(newConfig) {
  config = { ...config, ...newConfig };
}

/**
 * Reset config to defaults
 */
function resetConfig() {
  config = { ...DAMAGE_CONFIG };
}

module.exports = {
  // Constants
  DAMAGE_TYPES,
  ATTACK_TYPES,
  HIT_RESULTS,
  DEFAULT_STATS,
  DAMAGE_CONFIG,

  // Stat calculation
  getEffectiveAttack,
  getEffectiveDefense,
  calculateHitChance,
  calculateCritChance,
  calculateDodgeChance,
  calculateBlockChance,

  // Hit resolution
  resolveHit,

  // Damage calculation
  calculateBaseDamage,
  applyDefenseReduction,
  applyLevelModifier,
  applyHitModifier,
  calculateDamage,

  // Combat integration
  processAttack,
  executePlayerAttack,
  executeNpcAttack,

  // Formatting
  formatAttackResult,
  formatDamageBreakdown,

  // Configuration
  getConfig,
  setConfig,
  resetConfig
};
