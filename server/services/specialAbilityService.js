/**
 * Special Ability Service
 * Handles class-based special abilities that can be used in combat
 * Each class has unique abilities with mana costs, cooldowns, and effects
 */

const db = require('../database');
const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');

// ============================================
// Constants
// ============================================

// Ability types
const ABILITY_TYPES = {
  DAMAGE: 'damage',           // Deals damage to target
  HEAL: 'heal',               // Restores health
  BUFF: 'buff',               // Applies positive effect to self
  DEBUFF: 'debuff',           // Applies negative effect to target
  DAMAGE_OVER_TIME: 'dot',    // Deals damage over multiple turns
  HEAL_OVER_TIME: 'hot'       // Heals over multiple turns
};

// Damage types for abilities
const ABILITY_DAMAGE_TYPES = {
  PHYSICAL: 'physical',
  MAGICAL: 'magical',
  FIRE: 'fire',
  ICE: 'ice',
  LIGHTNING: 'lightning',
  HOLY: 'holy',
  DARK: 'dark',
  POISON: 'poison'
};

// Target types
const TARGET_TYPES = {
  SELF: 'self',
  ENEMY: 'enemy',
  ALLY: 'ally'
};

// Class-based special abilities definition
const CLASS_ABILITIES = {
  // Warrior abilities - physical damage and tanky
  Warrior: [
    {
      id: 'warrior_power_strike',
      name: 'Power Strike',
      description: 'A powerful melee attack that deals 150% weapon damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 15,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        damageMultiplier: 1.5,
        bonusDamage: 5
      }
    },
    {
      id: 'warrior_battle_cry',
      name: 'Battle Cry',
      description: 'Increases attack power by 25% for 3 turns.',
      type: ABILITY_TYPES.BUFF,
      target: TARGET_TYPES.SELF,
      manaCost: 20,
      cooldown: 5,
      levelRequired: 3,
      effects: {
        attackBonus: 0.25,
        duration: 3
      }
    },
    {
      id: 'warrior_shield_bash',
      name: 'Shield Bash',
      description: 'Stuns the enemy for 1 turn and deals minor damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 25,
      cooldown: 4,
      levelRequired: 5,
      effects: {
        damageMultiplier: 0.5,
        stun: 1
      }
    }
  ],

  // Mage abilities - magical damage
  Mage: [
    {
      id: 'mage_fireball',
      name: 'Fireball',
      description: 'Hurls a ball of fire at the enemy dealing magical fire damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.FIRE,
      target: TARGET_TYPES.ENEMY,
      manaCost: 20,
      cooldown: 1,
      levelRequired: 1,
      effects: {
        baseDamage: 25,
        intelligenceScaling: 0.8
      }
    },
    {
      id: 'mage_frost_nova',
      name: 'Frost Nova',
      description: 'Freezes the enemy, reducing their agility by 30% for 2 turns.',
      type: ABILITY_TYPES.DEBUFF,
      damageType: ABILITY_DAMAGE_TYPES.ICE,
      target: TARGET_TYPES.ENEMY,
      manaCost: 30,
      cooldown: 4,
      levelRequired: 3,
      effects: {
        baseDamage: 15,
        agilityReduction: 0.30,
        duration: 2
      }
    },
    {
      id: 'mage_arcane_blast',
      name: 'Arcane Blast',
      description: 'Channels pure arcane energy for massive magical damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.MAGICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 45,
      cooldown: 3,
      levelRequired: 5,
      effects: {
        baseDamage: 50,
        intelligenceScaling: 1.2
      }
    }
  ],

  // Rogue abilities - high damage, debuffs
  Rogue: [
    {
      id: 'rogue_backstab',
      name: 'Backstab',
      description: 'Strike from the shadows for 200% damage with high crit chance.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 15,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        damageMultiplier: 2.0,
        critBonus: 25
      }
    },
    {
      id: 'rogue_poison_blade',
      name: 'Poison Blade',
      description: 'Coats weapon with poison, dealing damage over 3 turns.',
      type: ABILITY_TYPES.DAMAGE_OVER_TIME,
      damageType: ABILITY_DAMAGE_TYPES.POISON,
      target: TARGET_TYPES.ENEMY,
      manaCost: 20,
      cooldown: 4,
      levelRequired: 3,
      effects: {
        initialDamage: 10,
        dotDamage: 8,
        duration: 3
      }
    },
    {
      id: 'rogue_evasion',
      name: 'Evasion',
      description: 'Increases dodge chance by 50% for 2 turns.',
      type: ABILITY_TYPES.BUFF,
      target: TARGET_TYPES.SELF,
      manaCost: 25,
      cooldown: 5,
      levelRequired: 5,
      effects: {
        dodgeBonus: 50,
        duration: 2
      }
    }
  ],

  // Cleric abilities - healing and holy damage
  Cleric: [
    {
      id: 'cleric_heal',
      name: 'Heal',
      description: 'Restores health to yourself.',
      type: ABILITY_TYPES.HEAL,
      target: TARGET_TYPES.SELF,
      manaCost: 20,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        baseHeal: 30,
        wisdomScaling: 0.6
      }
    },
    {
      id: 'cleric_smite',
      name: 'Smite',
      description: 'Calls down holy light to damage undead and evil creatures.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.HOLY,
      target: TARGET_TYPES.ENEMY,
      manaCost: 25,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        baseDamage: 20,
        wisdomScaling: 0.7,
        bonusVsUndead: 1.5
      }
    },
    {
      id: 'cleric_divine_shield',
      name: 'Divine Shield',
      description: 'Grants a shield that absorbs damage for 2 turns.',
      type: ABILITY_TYPES.BUFF,
      target: TARGET_TYPES.SELF,
      manaCost: 35,
      cooldown: 5,
      levelRequired: 5,
      effects: {
        shieldAmount: 40,
        wisdomScaling: 0.5,
        duration: 2
      }
    }
  ],

  // Ranger abilities - ranged damage and nature
  Ranger: [
    {
      id: 'ranger_aimed_shot',
      name: 'Aimed Shot',
      description: 'A carefully aimed arrow dealing 175% damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 15,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        damageMultiplier: 1.75,
        hitBonus: 15
      }
    },
    {
      id: 'ranger_hunters_mark',
      name: "Hunter's Mark",
      description: 'Marks the target, increasing all damage they take by 20% for 3 turns.',
      type: ABILITY_TYPES.DEBUFF,
      target: TARGET_TYPES.ENEMY,
      manaCost: 20,
      cooldown: 4,
      levelRequired: 3,
      effects: {
        damageVulnerability: 0.20,
        duration: 3
      }
    },
    {
      id: 'ranger_rapid_fire',
      name: 'Rapid Fire',
      description: 'Fires 3 quick arrows dealing 60% damage each.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 30,
      cooldown: 4,
      levelRequired: 5,
      effects: {
        damageMultiplier: 0.6,
        hits: 3
      }
    }
  ],

  // Paladin abilities - hybrid healing and holy damage
  Paladin: [
    {
      id: 'paladin_holy_strike',
      name: 'Holy Strike',
      description: 'Strikes with divine power, dealing holy damage.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.HOLY,
      target: TARGET_TYPES.ENEMY,
      manaCost: 18,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        damageMultiplier: 1.3,
        bonusDamage: 10
      }
    },
    {
      id: 'paladin_lay_on_hands',
      name: 'Lay on Hands',
      description: 'Heals a significant amount of health.',
      type: ABILITY_TYPES.HEAL,
      target: TARGET_TYPES.SELF,
      manaCost: 40,
      cooldown: 6,
      levelRequired: 3,
      effects: {
        baseHeal: 60,
        wisdomScaling: 0.8
      }
    },
    {
      id: 'paladin_consecration',
      name: 'Consecration',
      description: 'Consecrates the ground, dealing holy damage over 3 turns.',
      type: ABILITY_TYPES.DAMAGE_OVER_TIME,
      damageType: ABILITY_DAMAGE_TYPES.HOLY,
      target: TARGET_TYPES.ENEMY,
      manaCost: 35,
      cooldown: 5,
      levelRequired: 5,
      effects: {
        initialDamage: 15,
        dotDamage: 12,
        duration: 3
      }
    }
  ],

  // Necromancer abilities - dark magic and life drain
  Necromancer: [
    {
      id: 'necro_life_drain',
      name: 'Life Drain',
      description: 'Drains life from the enemy, healing yourself.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.DARK,
      target: TARGET_TYPES.ENEMY,
      manaCost: 22,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        baseDamage: 18,
        intelligenceScaling: 0.5,
        lifeSteal: 0.5
      }
    },
    {
      id: 'necro_curse',
      name: 'Curse of Weakness',
      description: 'Curses the enemy, reducing their attack by 25% for 3 turns.',
      type: ABILITY_TYPES.DEBUFF,
      damageType: ABILITY_DAMAGE_TYPES.DARK,
      target: TARGET_TYPES.ENEMY,
      manaCost: 25,
      cooldown: 4,
      levelRequired: 3,
      effects: {
        attackReduction: 0.25,
        duration: 3
      }
    },
    {
      id: 'necro_shadow_bolt',
      name: 'Shadow Bolt',
      description: 'Fires a bolt of dark energy.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.DARK,
      target: TARGET_TYPES.ENEMY,
      manaCost: 30,
      cooldown: 2,
      levelRequired: 5,
      effects: {
        baseDamage: 35,
        intelligenceScaling: 0.9
      }
    }
  ],

  // Bard abilities - buffs and debuffs
  Bard: [
    {
      id: 'bard_inspire',
      name: 'Inspire',
      description: 'Increases your attack and defense by 15% for 3 turns.',
      type: ABILITY_TYPES.BUFF,
      target: TARGET_TYPES.SELF,
      manaCost: 18,
      cooldown: 3,
      levelRequired: 1,
      effects: {
        attackBonus: 0.15,
        defenseBonus: 0.15,
        duration: 3
      }
    },
    {
      id: 'bard_discordant_note',
      name: 'Discordant Note',
      description: 'Deals sonic damage and reduces enemy defense.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.MAGICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 20,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        baseDamage: 15,
        charismaScaling: 0.6,
        defenseReduction: 0.15,
        duration: 2
      }
    },
    {
      id: 'bard_song_of_rest',
      name: 'Song of Rest',
      description: 'Heals over time for 3 turns.',
      type: ABILITY_TYPES.HEAL_OVER_TIME,
      target: TARGET_TYPES.SELF,
      manaCost: 30,
      cooldown: 5,
      levelRequired: 5,
      effects: {
        initialHeal: 10,
        hotHeal: 15,
        charismaScaling: 0.4,
        duration: 3
      }
    }
  ],

  // Monk abilities - physical combat with chi/mana
  Monk: [
    {
      id: 'monk_flurry',
      name: 'Flurry of Blows',
      description: 'Strikes rapidly for 2 hits at 80% damage each.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 15,
      cooldown: 2,
      levelRequired: 1,
      effects: {
        damageMultiplier: 0.8,
        hits: 2
      }
    },
    {
      id: 'monk_inner_peace',
      name: 'Inner Peace',
      description: 'Restores mana and increases agility for 2 turns.',
      type: ABILITY_TYPES.BUFF,
      target: TARGET_TYPES.SELF,
      manaCost: 0, // Costs no mana, restores some
      cooldown: 5,
      levelRequired: 3,
      effects: {
        manaRestore: 25,
        agilityBonus: 0.20,
        duration: 2
      }
    },
    {
      id: 'monk_chi_strike',
      name: 'Chi Strike',
      description: 'Focuses inner energy into a powerful strike.',
      type: ABILITY_TYPES.DAMAGE,
      damageType: ABILITY_DAMAGE_TYPES.PHYSICAL,
      target: TARGET_TYPES.ENEMY,
      manaCost: 30,
      cooldown: 3,
      levelRequired: 5,
      effects: {
        damageMultiplier: 2.5,
        ignoreDef: 0.3 // Ignores 30% of defense
      }
    }
  ]
};

// Active cooldowns per character
// Map<characterId, Map<abilityId, turnsRemaining>>
const activeCooldowns = new Map();

// Active buffs/debuffs per combat
// Map<combatId, { player: [], npc: [] }>
const activeEffects = new Map();

// ============================================
// Ability Lookup Functions
// ============================================

/**
 * Get all abilities for a class
 * @param {string} className - Class name
 * @returns {Array} Array of ability definitions
 */
function getClassAbilities(className) {
  if (!className || typeof className !== 'string') {
    return [];
  }

  // Normalize class name (capitalize first letter)
  const normalizedName = className.charAt(0).toUpperCase() + className.slice(1).toLowerCase();
  return CLASS_ABILITIES[normalizedName] || [];
}

/**
 * Get a specific ability by ID
 * @param {string} abilityId - Ability ID
 * @returns {Object|null} Ability definition or null
 */
function getAbilityById(abilityId) {
  if (!abilityId) return null;

  for (const className of Object.keys(CLASS_ABILITIES)) {
    const ability = CLASS_ABILITIES[className].find(a => a.id === abilityId);
    if (ability) {
      return { ...ability, className };
    }
  }
  return null;
}

/**
 * Get ability by name (case-insensitive)
 * @param {string} className - Class name
 * @param {string} abilityName - Ability name to search
 * @returns {Object|null} Ability definition or null
 */
function getAbilityByName(className, abilityName) {
  if (!className || !abilityName) return null;

  const abilities = getClassAbilities(className);
  const normalizedName = abilityName.toLowerCase().trim();

  // Try exact match first
  let ability = abilities.find(a => a.name.toLowerCase() === normalizedName);

  // Try partial match
  if (!ability) {
    ability = abilities.find(a => a.name.toLowerCase().includes(normalizedName));
  }

  // Try by id
  if (!ability) {
    ability = abilities.find(a => a.id.toLowerCase().includes(normalizedName));
  }

  return ability || null;
}

/**
 * Get available abilities for a character (based on level)
 * @param {string} className - Character's class
 * @param {number} level - Character's level
 * @returns {Array} Available abilities
 */
function getAvailableAbilities(className, level = 1) {
  const abilities = getClassAbilities(className);
  return abilities.filter(a => a.levelRequired <= level);
}

/**
 * Check if character has access to an ability
 * @param {string} className - Character's class
 * @param {string} abilityId - Ability ID
 * @param {number} level - Character's level
 * @returns {boolean} True if ability is available
 */
function hasAbility(className, abilityId, level = 1) {
  const ability = getAbilityById(abilityId);
  if (!ability) return false;
  if (ability.className.toLowerCase() !== className.toLowerCase()) return false;
  return ability.levelRequired <= level;
}

// ============================================
// Cooldown Management
// ============================================

/**
 * Get cooldown status for a character
 * @param {number} characterId - Character ID
 * @param {string} abilityId - Ability ID
 * @returns {number} Turns remaining (0 = ready)
 */
function getCooldown(characterId, abilityId) {
  const charCooldowns = activeCooldowns.get(characterId);
  if (!charCooldowns) return 0;
  return charCooldowns.get(abilityId) || 0;
}

/**
 * Set cooldown for an ability
 * @param {number} characterId - Character ID
 * @param {string} abilityId - Ability ID
 * @param {number} turns - Turns until ready
 */
function setCooldown(characterId, abilityId, turns) {
  if (!activeCooldowns.has(characterId)) {
    activeCooldowns.set(characterId, new Map());
  }
  activeCooldowns.get(characterId).set(abilityId, turns);
}

/**
 * Reduce all cooldowns by 1 turn
 * @param {number} characterId - Character ID
 */
function tickCooldowns(characterId) {
  const charCooldowns = activeCooldowns.get(characterId);
  if (!charCooldowns) return;

  for (const [abilityId, turns] of charCooldowns) {
    if (turns > 0) {
      charCooldowns.set(abilityId, turns - 1);
    }
  }
}

/**
 * Clear all cooldowns for a character
 * @param {number} characterId - Character ID
 */
function clearCooldowns(characterId) {
  activeCooldowns.delete(characterId);
}

/**
 * Get all cooldowns for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Map of abilityId -> turnsRemaining
 */
function getAllCooldowns(characterId) {
  const charCooldowns = activeCooldowns.get(characterId);
  if (!charCooldowns) return {};

  const result = {};
  for (const [abilityId, turns] of charCooldowns) {
    if (turns > 0) {
      result[abilityId] = turns;
    }
  }
  return result;
}

// ============================================
// Active Effects Management
// ============================================

/**
 * Add an active effect to a combat participant
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @param {Object} effect - Effect to add
 */
function addActiveEffect(combatId, participantType, effect) {
  if (!activeEffects.has(combatId)) {
    activeEffects.set(combatId, { player: [], npc: [] });
  }

  const effects = activeEffects.get(combatId);
  effects[participantType].push({
    ...effect,
    turnsRemaining: effect.duration || 1,
    appliedAt: Date.now()
  });
}

/**
 * Get active effects for a participant
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {Array} Active effects
 */
function getActiveEffects(combatId, participantType) {
  const effects = activeEffects.get(combatId);
  if (!effects) return [];
  return effects[participantType] || [];
}

/**
 * Process effects at turn start (apply DoT/HoT, reduce durations)
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {Object} Results of processing
 */
function processEffectsOnTurnStart(combatId, participantType) {
  const effects = activeEffects.get(combatId);
  if (!effects) return { damage: 0, healing: 0, expired: [] };

  const participantEffects = effects[participantType];
  let totalDamage = 0;
  let totalHealing = 0;
  const expired = [];
  const messages = [];

  // Process each effect
  for (let i = participantEffects.length - 1; i >= 0; i--) {
    const effect = participantEffects[i];

    // Apply DoT damage
    if (effect.dotDamage) {
      totalDamage += effect.dotDamage;
      messages.push(`${effect.name} deals ${effect.dotDamage} damage.`);
    }

    // Apply HoT healing
    if (effect.hotHeal) {
      totalHealing += effect.hotHeal;
      messages.push(`${effect.name} heals for ${effect.hotHeal}.`);
    }

    // Reduce duration
    effect.turnsRemaining--;

    // Remove expired effects
    if (effect.turnsRemaining <= 0) {
      expired.push(effect);
      participantEffects.splice(i, 1);
      messages.push(`${effect.name} has worn off.`);
    }
  }

  return { damage: totalDamage, healing: totalHealing, expired, messages };
}

/**
 * Get stat modifiers from active effects
 * @param {string} combatId - Combat ID
 * @param {string} participantType - 'player' or 'npc'
 * @returns {Object} Stat modifiers
 */
function getEffectModifiers(combatId, participantType) {
  const effects = getActiveEffects(combatId, participantType);

  const modifiers = {
    attackBonus: 0,
    defenseBonus: 0,
    agilityBonus: 0,
    dodgeBonus: 0,
    damageReduction: 0,
    damageVulnerability: 0,
    shield: 0
  };

  for (const effect of effects) {
    if (effect.attackBonus) modifiers.attackBonus += effect.attackBonus;
    if (effect.defenseBonus) modifiers.defenseBonus += effect.defenseBonus;
    if (effect.attackReduction) modifiers.attackBonus -= effect.attackReduction;
    if (effect.agilityBonus) modifiers.agilityBonus += effect.agilityBonus;
    if (effect.agilityReduction) modifiers.agilityBonus -= effect.agilityReduction;
    if (effect.dodgeBonus) modifiers.dodgeBonus += effect.dodgeBonus;
    if (effect.defenseReduction) modifiers.defenseBonus -= effect.defenseReduction;
    if (effect.damageVulnerability) modifiers.damageVulnerability += effect.damageVulnerability;
    if (effect.shieldAmount) modifiers.shield += effect.shieldAmount;
  }

  return modifiers;
}

/**
 * Clear all effects for a combat
 * @param {string} combatId - Combat ID
 */
function clearCombatEffects(combatId) {
  activeEffects.delete(combatId);
}

// ============================================
// Ability Execution
// ============================================

/**
 * Calculate ability damage
 * @param {Object} ability - Ability definition
 * @param {Object} caster - Caster stats
 * @param {Object} target - Target stats (for debuffs)
 * @returns {number} Calculated damage
 */
function calculateAbilityDamage(ability, caster, target = null) {
  const effects = ability.effects || {};
  let damage = 0;

  // Base damage
  if (effects.baseDamage) {
    damage += effects.baseDamage;
  }

  // Damage multiplier (for weapon-based abilities)
  if (effects.damageMultiplier) {
    const attackStat = caster.attack || caster.strength || 10;
    damage += Math.floor(attackStat * effects.damageMultiplier);
  }

  // Bonus flat damage
  if (effects.bonusDamage) {
    damage += effects.bonusDamage;
  }

  // Intelligence scaling (for magic)
  if (effects.intelligenceScaling) {
    const intel = caster.intelligence || 10;
    damage += Math.floor(intel * effects.intelligenceScaling);
  }

  // Wisdom scaling (for holy/cleric)
  if (effects.wisdomScaling) {
    const wisdom = caster.wisdom || 10;
    damage += Math.floor(wisdom * effects.wisdomScaling);
  }

  // Charisma scaling (for bard)
  if (effects.charismaScaling) {
    const charisma = caster.charisma || 10;
    damage += Math.floor(charisma * effects.charismaScaling);
  }

  // Multiple hits
  if (effects.hits && effects.hits > 1) {
    damage *= effects.hits;
  }

  // Vulnerability bonus from target
  if (target) {
    const modifiers = getEffectModifiers(target.combatId, target.type);
    if (modifiers.damageVulnerability > 0) {
      damage = Math.floor(damage * (1 + modifiers.damageVulnerability));
    }
  }

  return Math.max(1, Math.floor(damage));
}

/**
 * Calculate ability healing
 * @param {Object} ability - Ability definition
 * @param {Object} caster - Caster stats
 * @returns {number} Calculated healing
 */
function calculateAbilityHealing(ability, caster) {
  const effects = ability.effects || {};
  let healing = 0;

  // Base heal
  if (effects.baseHeal) {
    healing += effects.baseHeal;
  }

  // Initial heal for HoT
  if (effects.initialHeal) {
    healing += effects.initialHeal;
  }

  // Wisdom scaling
  if (effects.wisdomScaling) {
    const wisdom = caster.wisdom || 10;
    healing += Math.floor(wisdom * effects.wisdomScaling);
  }

  // Charisma scaling
  if (effects.charismaScaling) {
    const charisma = caster.charisma || 10;
    healing += Math.floor(charisma * effects.charismaScaling);
  }

  return Math.max(1, Math.floor(healing));
}

/**
 * Use a special ability in combat
 * @param {number} characterId - Character ID
 * @param {string} abilityIdOrName - Ability ID or name
 * @returns {Promise<Object>} Result of ability use
 */
async function useAbility(characterId, abilityIdOrName) {
  // Validate character ID
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Get character's combat
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      success: false,
      error: 'You are not in combat. Special abilities can only be used during combat.',
      errorCode: 'NOT_IN_COMBAT'
    };
  }

  // Check if combat is active
  if (combat.state === combatStateManager.COMBAT_STATES.COMPLETED) {
    return {
      success: false,
      error: 'Combat has ended.',
      errorCode: 'COMBAT_ENDED'
    };
  }

  // Check if it's player's turn
  if (!combatStateManager.isPlayerTurn(combat.id, characterId)) {
    return {
      success: false,
      error: `It is not your turn. Waiting for ${combat.npc.npcName} to act.`,
      errorCode: 'NOT_YOUR_TURN'
    };
  }

  // Get character data for class info
  let characterClass = combat.player.class;
  let characterLevel = combat.player.level || 1;
  let characterStats = combat.player.stats || {};

  // If class not in combat data, try to fetch from database
  if (!characterClass) {
    try {
      const charData = await db.queryOne(
        'SELECT class, level FROM characters WHERE id = ?',
        [characterId]
      );
      if (charData) {
        characterClass = charData.class;
        characterLevel = charData.level || 1;
      }
    } catch (error) {
      // Continue with what we have
    }
  }

  if (!characterClass) {
    return {
      success: false,
      error: 'Unable to determine your class.',
      errorCode: 'CLASS_NOT_FOUND'
    };
  }

  // Find the ability
  let ability = getAbilityById(abilityIdOrName);
  if (!ability) {
    ability = getAbilityByName(characterClass, abilityIdOrName);
  }

  if (!ability) {
    return {
      success: false,
      error: `Unknown ability: "${abilityIdOrName}". Use "abilities" to see your available abilities.`,
      errorCode: 'ABILITY_NOT_FOUND'
    };
  }

  // Check class match
  if (ability.className && ability.className.toLowerCase() !== characterClass.toLowerCase()) {
    return {
      success: false,
      error: `${ability.name} is not available to your class (${characterClass}).`,
      errorCode: 'WRONG_CLASS'
    };
  }

  // Check level requirement
  if (ability.levelRequired > characterLevel) {
    return {
      success: false,
      error: `You need to be level ${ability.levelRequired} to use ${ability.name}. You are level ${characterLevel}.`,
      errorCode: 'LEVEL_TOO_LOW'
    };
  }

  // Check cooldown
  const cooldownRemaining = getCooldown(characterId, ability.id);
  if (cooldownRemaining > 0) {
    return {
      success: false,
      error: `${ability.name} is on cooldown for ${cooldownRemaining} more turn(s).`,
      errorCode: 'ON_COOLDOWN'
    };
  }

  // Check mana cost
  const currentMana = combat.player.currentMana || 0;
  if (ability.manaCost > currentMana) {
    return {
      success: false,
      error: `Not enough mana. ${ability.name} costs ${ability.manaCost} mana, you have ${currentMana}.`,
      errorCode: 'NOT_ENOUGH_MANA'
    };
  }

  // Deduct mana
  combatStateManager.updateMana(combat.id, 'player', currentMana - ability.manaCost);

  // Set cooldown
  setCooldown(characterId, ability.id, ability.cooldown);

  // Execute ability based on type
  const result = await executeAbilityEffect(combat, ability, characterStats);

  // Add to combat log
  combatStateManager.addLogEntry(combat.id, {
    action: 'ability',
    abilityId: ability.id,
    abilityName: ability.name,
    abilityType: ability.type,
    ...result
  });

  // Check for combat end
  if (result.targetHealth !== undefined && result.targetHealth <= 0) {
    result.combatEnded = true;
    result.endReason = combatStateManager.END_REASONS.PLAYER_VICTORY;
  }

  // Advance turn if combat continues
  if (!result.combatEnded) {
    combatStateManager.advanceTurn(combat.id);
  }

  return {
    success: true,
    combatId: combat.id,
    ability: {
      id: ability.id,
      name: ability.name,
      type: ability.type
    },
    manaCost: ability.manaCost,
    cooldown: ability.cooldown,
    ...result
  };
}

/**
 * Execute an ability's effect
 * @param {Object} combat - Combat state
 * @param {Object} ability - Ability definition
 * @param {Object} casterStats - Caster's stats
 * @returns {Promise<Object>} Effect result
 */
async function executeAbilityEffect(combat, ability, casterStats) {
  const effects = ability.effects || {};
  const result = {
    abilityName: ability.name,
    type: ability.type,
    messages: []
  };

  switch (ability.type) {
    case ABILITY_TYPES.DAMAGE: {
      const damage = calculateAbilityDamage(ability, casterStats, {
        combatId: combat.id,
        type: 'npc'
      });

      // Apply damage to NPC
      const newHealth = combat.npc.currentHealth - damage;
      combatStateManager.updateHealth(combat.id, 'npc', newHealth);

      result.damage = damage;
      result.targetHealth = Math.max(0, newHealth);
      result.targetMaxHealth = combat.npc.maxHealth;
      result.damageType = ability.damageType;
      result.messages.push(`You use ${ability.name} on ${combat.npc.npcName} for ${damage} ${ability.damageType || 'physical'} damage!`);

      // Life steal
      if (effects.lifeSteal) {
        const healAmount = Math.floor(damage * effects.lifeSteal);
        const newPlayerHealth = Math.min(
          combat.player.maxHealth,
          combat.player.currentHealth + healAmount
        );
        combatStateManager.updateHealth(combat.id, 'player', newPlayerHealth);
        result.healing = healAmount;
        result.messages.push(`You drain ${healAmount} health from ${combat.npc.npcName}.`);
      }

      // Multiple hits message
      if (effects.hits && effects.hits > 1) {
        const perHit = Math.floor(damage / effects.hits);
        result.messages[0] = `You use ${ability.name}, hitting ${combat.npc.npcName} ${effects.hits} times for ${perHit} damage each (${damage} total)!`;
      }
      break;
    }

    case ABILITY_TYPES.HEAL: {
      const healing = calculateAbilityHealing(ability, casterStats);
      const newHealth = Math.min(combat.player.maxHealth, combat.player.currentHealth + healing);
      combatStateManager.updateHealth(combat.id, 'player', newHealth);

      result.healing = healing;
      result.playerHealth = newHealth;
      result.playerMaxHealth = combat.player.maxHealth;
      result.messages.push(`You use ${ability.name} and restore ${healing} health!`);
      break;
    }

    case ABILITY_TYPES.BUFF: {
      const buffEffect = {
        name: ability.name,
        type: 'buff',
        source: ability.id,
        duration: effects.duration || 1,
        attackBonus: effects.attackBonus || 0,
        defenseBonus: effects.defenseBonus || 0,
        agilityBonus: effects.agilityBonus || 0,
        dodgeBonus: effects.dodgeBonus || 0,
        shieldAmount: effects.shieldAmount ? calculateAbilityHealing(ability, casterStats) : 0
      };

      addActiveEffect(combat.id, 'player', buffEffect);

      result.buff = buffEffect;
      result.duration = effects.duration;
      result.messages.push(`You use ${ability.name}! Effect lasts ${effects.duration} turns.`);

      // Mana restore
      if (effects.manaRestore) {
        const newMana = Math.min(combat.player.maxMana, combat.player.currentMana + effects.manaRestore);
        combatStateManager.updateMana(combat.id, 'player', newMana);
        result.manaRestored = effects.manaRestore;
        result.messages.push(`You restore ${effects.manaRestore} mana.`);
      }
      break;
    }

    case ABILITY_TYPES.DEBUFF: {
      const debuffEffect = {
        name: ability.name,
        type: 'debuff',
        source: ability.id,
        duration: effects.duration || 1,
        attackReduction: effects.attackReduction || 0,
        defenseReduction: effects.defenseReduction || 0,
        agilityReduction: effects.agilityReduction || 0,
        damageVulnerability: effects.damageVulnerability || 0
      };

      addActiveEffect(combat.id, 'npc', debuffEffect);

      // Apply initial damage if any
      if (effects.baseDamage) {
        const damage = calculateAbilityDamage(ability, casterStats);
        const newHealth = combat.npc.currentHealth - damage;
        combatStateManager.updateHealth(combat.id, 'npc', newHealth);
        result.damage = damage;
        result.targetHealth = Math.max(0, newHealth);
        result.targetMaxHealth = combat.npc.maxHealth;
      }

      result.debuff = debuffEffect;
      result.duration = effects.duration;
      result.messages.push(`You use ${ability.name} on ${combat.npc.npcName}! Effect lasts ${effects.duration} turns.`);
      break;
    }

    case ABILITY_TYPES.DAMAGE_OVER_TIME: {
      // Apply initial damage
      let initialDamage = effects.initialDamage || 0;
      if (initialDamage > 0) {
        const newHealth = combat.npc.currentHealth - initialDamage;
        combatStateManager.updateHealth(combat.id, 'npc', newHealth);
        result.damage = initialDamage;
        result.targetHealth = Math.max(0, newHealth);
        result.targetMaxHealth = combat.npc.maxHealth;
      }

      // Apply DoT effect
      const dotEffect = {
        name: ability.name,
        type: 'dot',
        source: ability.id,
        duration: effects.duration || 1,
        dotDamage: effects.dotDamage || 0,
        damageType: ability.damageType
      };

      addActiveEffect(combat.id, 'npc', dotEffect);

      result.dot = dotEffect;
      result.duration = effects.duration;
      result.messages.push(`You use ${ability.name} on ${combat.npc.npcName}!`);
      if (initialDamage > 0) {
        result.messages.push(`${combat.npc.npcName} takes ${initialDamage} damage!`);
      }
      result.messages.push(`${combat.npc.npcName} will take ${effects.dotDamage} damage per turn for ${effects.duration} turns.`);
      break;
    }

    case ABILITY_TYPES.HEAL_OVER_TIME: {
      // Apply initial heal
      let initialHeal = 0;
      if (effects.initialHeal) {
        initialHeal = calculateAbilityHealing({ effects: { baseHeal: effects.initialHeal } }, casterStats);
        const newHealth = Math.min(combat.player.maxHealth, combat.player.currentHealth + initialHeal);
        combatStateManager.updateHealth(combat.id, 'player', newHealth);
        result.healing = initialHeal;
        result.playerHealth = newHealth;
      }

      // Apply HoT effect
      const hotEffect = {
        name: ability.name,
        type: 'hot',
        source: ability.id,
        duration: effects.duration || 1,
        hotHeal: effects.hotHeal || 0
      };

      addActiveEffect(combat.id, 'player', hotEffect);

      result.hot = hotEffect;
      result.duration = effects.duration;
      result.messages.push(`You use ${ability.name}!`);
      if (initialHeal > 0) {
        result.messages.push(`You heal for ${initialHeal}.`);
      }
      result.messages.push(`You will heal for ${effects.hotHeal} per turn for ${effects.duration} turns.`);
      break;
    }

    default:
      result.messages.push(`You use ${ability.name}!`);
  }

  return result;
}

// ============================================
// Display Formatting
// ============================================

/**
 * Format ability for display
 * @param {Object} ability - Ability definition
 * @param {number} characterId - Character ID (for cooldown)
 * @returns {string} Formatted ability string
 */
function formatAbility(ability, characterId = null) {
  const lines = [];

  lines.push(`${ability.name}`);
  lines.push(`  ${ability.description}`);
  lines.push(`  Mana: ${ability.manaCost} | Cooldown: ${ability.cooldown} turns | Level Req: ${ability.levelRequired}`);

  if (characterId) {
    const cd = getCooldown(characterId, ability.id);
    if (cd > 0) {
      lines.push(`  [ON COOLDOWN: ${cd} turns remaining]`);
    } else {
      lines.push(`  [READY]`);
    }
  }

  return lines.join('\n');
}

/**
 * Format all abilities for a class
 * @param {string} className - Class name
 * @param {number} level - Character level
 * @param {number} characterId - Character ID (for cooldowns)
 * @returns {string} Formatted abilities list
 */
function formatClassAbilities(className, level = 1, characterId = null) {
  const abilities = getClassAbilities(className);

  if (abilities.length === 0) {
    return `No special abilities found for ${className}.`;
  }

  const lines = [`=== ${className} Special Abilities ===`, ''];

  for (const ability of abilities) {
    const available = ability.levelRequired <= level;
    const prefix = available ? '' : '[LOCKED] ';

    lines.push(`${prefix}${ability.name}`);
    lines.push(`  ${ability.description}`);
    lines.push(`  Mana: ${ability.manaCost} | Cooldown: ${ability.cooldown} turns`);

    if (!available) {
      lines.push(`  Requires Level ${ability.levelRequired}`);
    } else if (characterId) {
      const cd = getCooldown(characterId, ability.id);
      if (cd > 0) {
        lines.push(`  [ON COOLDOWN: ${cd} turns]`);
      }
    }

    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format ability use result
 * @param {Object} result - Ability use result
 * @returns {string} Formatted result
 */
function formatAbilityResult(result) {
  if (!result || !result.success) {
    return result?.error || 'Ability use failed.';
  }

  const lines = [...(result.messages || [])];

  // Add mana cost info
  if (result.manaCost > 0) {
    lines.push(`(-${result.manaCost} mana)`);
  }

  // Add cooldown info
  if (result.cooldown > 0) {
    lines.push(`(${result.ability.name} is now on cooldown for ${result.cooldown} turns)`);
  }

  // Add health status if damage was dealt
  if (result.targetHealth !== undefined) {
    const healthPercent = Math.round((result.targetHealth / result.targetMaxHealth) * 100);
    if (result.targetHealth <= 0) {
      lines.push('');
      lines.push('*** VICTORY! ***');
      lines.push('Your enemy has been defeated!');
    } else {
      lines.push(`Target has ${result.targetHealth}/${result.targetMaxHealth} HP (${healthPercent}%)`);
    }
  }

  return lines.join('\n');
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get all class names that have abilities
 * @returns {string[]} Array of class names
 */
function getClassesWithAbilities() {
  return Object.keys(CLASS_ABILITIES);
}

/**
 * Check if a class has abilities
 * @param {string} className - Class name
 * @returns {boolean} True if class has abilities
 */
function classHasAbilities(className) {
  return getClassAbilities(className).length > 0;
}

/**
 * Reset service state (for testing)
 */
function reset() {
  activeCooldowns.clear();
  activeEffects.clear();
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  ABILITY_TYPES,
  ABILITY_DAMAGE_TYPES,
  TARGET_TYPES,
  CLASS_ABILITIES,

  // Ability lookup
  getClassAbilities,
  getAbilityById,
  getAbilityByName,
  getAvailableAbilities,
  hasAbility,

  // Cooldown management
  getCooldown,
  setCooldown,
  tickCooldowns,
  clearCooldowns,
  getAllCooldowns,

  // Active effects
  addActiveEffect,
  getActiveEffects,
  processEffectsOnTurnStart,
  getEffectModifiers,
  clearCombatEffects,

  // Ability execution
  calculateAbilityDamage,
  calculateAbilityHealing,
  useAbility,
  executeAbilityEffect,

  // Formatting
  formatAbility,
  formatClassAbilities,
  formatAbilityResult,

  // Utilities
  getClassesWithAbilities,
  classHasAbilities,
  reset
};
