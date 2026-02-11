/**
 * Level Milestone Rewards Service
 * Handles granting special rewards (abilities, passive bonuses) at milestone levels
 * Milestone levels: 10, 25, 50, 75, 100
 */

const db = require('../database');

// ============================================
// Reward Types
// ============================================

const REWARD_TYPES = {
  ABILITY: 'ability',           // Unlocks a new combat ability
  PASSIVE_BONUS: 'passive_bonus', // Permanent stat/combat bonus
  STAT_BOOST: 'stat_boost',     // One-time stat increase
  SPECIAL_UNLOCK: 'special_unlock' // Unlocks special feature/content
};

// ============================================
// Milestone Definitions
// ============================================

// Milestone levels matching levelUpHandler.js
const MILESTONE_LEVELS = [10, 25, 50, 75, 100];

// Class-specific milestone abilities (unlocked at these levels)
const CLASS_MILESTONE_ABILITIES = {
  // Warrior milestone abilities
  Warrior: {
    10: {
      id: 'warrior_cleave',
      name: 'Cleave',
      description: 'A sweeping attack that can hit multiple enemies for 80% damage each.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 25,
      cooldown: 3,
      effects: {
        damageMultiplier: 0.8,
        aoeTargets: 2
      }
    },
    25: {
      id: 'warrior_berserker_rage',
      name: 'Berserker Rage',
      description: 'Enter a rage, increasing damage by 40% but reducing defense by 20% for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 30,
      cooldown: 6,
      effects: {
        attackBonus: 0.40,
        defenseReduction: 0.20,
        duration: 4
      }
    },
    50: {
      id: 'warrior_execute',
      name: 'Execute',
      description: 'A devastating blow that deals 300% damage to enemies below 25% health.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 35,
      cooldown: 5,
      effects: {
        damageMultiplier: 3.0,
        requiresLowHealth: 0.25
      }
    },
    75: {
      id: 'warrior_battle_stance',
      name: 'Battle Stance',
      description: 'Assume a perfect combat stance, gaining 25% attack and 25% defense for 5 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 40,
      cooldown: 8,
      effects: {
        attackBonus: 0.25,
        defenseBonus: 0.25,
        duration: 5
      }
    },
    100: {
      id: 'warrior_titans_grip',
      name: "Titan's Grip",
      description: 'Channel the power of the ancient titans, dealing 400% damage and stunning for 2 turns.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 60,
      cooldown: 10,
      effects: {
        damageMultiplier: 4.0,
        stun: 2
      }
    }
  },

  // Mage milestone abilities
  Mage: {
    10: {
      id: 'mage_ice_lance',
      name: 'Ice Lance',
      description: 'Piercing ice shard that deals increased damage to frozen targets.',
      type: 'damage',
      damageType: 'ice',
      target: 'enemy',
      manaCost: 22,
      cooldown: 2,
      effects: {
        baseDamage: 30,
        intelligenceScaling: 0.6,
        frozenBonus: 1.5
      }
    },
    25: {
      id: 'mage_mana_shield',
      name: 'Mana Shield',
      description: 'Converts damage to mana cost, absorbing damage equal to remaining mana.',
      type: 'buff',
      target: 'self',
      manaCost: 0,
      cooldown: 8,
      effects: {
        manaShield: true,
        duration: 3
      }
    },
    50: {
      id: 'mage_meteor',
      name: 'Meteor',
      description: 'Call down a devastating meteor dealing massive fire damage.',
      type: 'damage',
      damageType: 'fire',
      target: 'enemy',
      manaCost: 55,
      cooldown: 6,
      effects: {
        baseDamage: 80,
        intelligenceScaling: 1.5
      }
    },
    75: {
      id: 'mage_time_warp',
      name: 'Time Warp',
      description: 'Bend time, resetting all ability cooldowns and gaining an extra turn.',
      type: 'buff',
      target: 'self',
      manaCost: 50,
      cooldown: 12,
      effects: {
        resetCooldowns: true,
        extraTurn: true
      }
    },
    100: {
      id: 'mage_arcane_apocalypse',
      name: 'Arcane Apocalypse',
      description: 'Unleash pure arcane destruction, dealing damage based on total mana.',
      type: 'damage',
      damageType: 'magical',
      target: 'enemy',
      manaCost: 80,
      cooldown: 10,
      effects: {
        baseDamage: 100,
        intelligenceScaling: 2.0,
        manaScaling: 0.5
      }
    }
  },

  // Rogue milestone abilities
  Rogue: {
    10: {
      id: 'rogue_shadow_step',
      name: 'Shadow Step',
      description: 'Teleport behind the enemy, guaranteeing a critical hit on your next attack.',
      type: 'buff',
      target: 'self',
      manaCost: 20,
      cooldown: 4,
      effects: {
        guaranteedCrit: true,
        duration: 1
      }
    },
    25: {
      id: 'rogue_kidney_shot',
      name: 'Kidney Shot',
      description: 'A precise strike that stuns the enemy for 2 turns.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 30,
      cooldown: 5,
      effects: {
        damageMultiplier: 0.8,
        stun: 2
      }
    },
    50: {
      id: 'rogue_death_mark',
      name: 'Death Mark',
      description: 'Mark target for death, dealing 50% of all damage taken again after 3 turns.',
      type: 'debuff',
      target: 'enemy',
      manaCost: 40,
      cooldown: 8,
      effects: {
        deathMark: true,
        duration: 3,
        damageReflect: 0.5
      }
    },
    75: {
      id: 'rogue_cloak_of_shadows',
      name: 'Cloak of Shadows',
      description: 'Become invisible, dodging all attacks and doubling damage for 2 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 35,
      cooldown: 8,
      effects: {
        invisibility: true,
        dodgeBonus: 100,
        damageMultiplier: 2.0,
        duration: 2
      }
    },
    100: {
      id: 'rogue_assassination',
      name: 'Assassination',
      description: 'A perfect assassination attempt. Instantly kills enemies below 15% health, otherwise deals 500% damage.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 70,
      cooldown: 10,
      effects: {
        executeThreshold: 0.15,
        damageMultiplier: 5.0
      }
    }
  },

  // Cleric milestone abilities
  Cleric: {
    10: {
      id: 'cleric_prayer_of_healing',
      name: 'Prayer of Healing',
      description: 'A powerful prayer that heals over 4 turns.',
      type: 'heal_over_time',
      target: 'self',
      manaCost: 30,
      cooldown: 5,
      effects: {
        initialHeal: 20,
        hotHeal: 15,
        wisdomScaling: 0.4,
        duration: 4
      }
    },
    25: {
      id: 'cleric_holy_fire',
      name: 'Holy Fire',
      description: 'Sacred flames that burn undead and heal the caster.',
      type: 'damage',
      damageType: 'holy',
      target: 'enemy',
      manaCost: 35,
      cooldown: 4,
      effects: {
        baseDamage: 35,
        wisdomScaling: 0.8,
        selfHeal: 0.3
      }
    },
    50: {
      id: 'cleric_resurrection',
      name: 'Divine Intervention',
      description: 'Upon taking fatal damage, survive with 25% health. Once per combat.',
      type: 'buff',
      target: 'self',
      manaCost: 50,
      cooldown: 0,
      effects: {
        deathSave: true,
        survivalHealth: 0.25
      }
    },
    75: {
      id: 'cleric_angelic_form',
      name: 'Angelic Form',
      description: 'Transform into an angel, doubling healing and holy damage for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 45,
      cooldown: 10,
      effects: {
        healingBonus: 1.0,
        holyDamageBonus: 1.0,
        duration: 4
      }
    },
    100: {
      id: 'cleric_wrath_of_god',
      name: 'Wrath of God',
      description: 'Call down divine judgment, dealing massive holy damage based on wisdom.',
      type: 'damage',
      damageType: 'holy',
      target: 'enemy',
      manaCost: 75,
      cooldown: 10,
      effects: {
        baseDamage: 60,
        wisdomScaling: 2.5
      }
    }
  },

  // Ranger milestone abilities
  Ranger: {
    10: {
      id: 'ranger_multi_shot',
      name: 'Multi-Shot',
      description: 'Fire multiple arrows, hitting 3 times for 50% damage each.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 25,
      cooldown: 3,
      effects: {
        damageMultiplier: 0.5,
        hits: 3
      }
    },
    25: {
      id: 'ranger_camouflage',
      name: 'Camouflage',
      description: 'Blend into surroundings, increasing dodge by 40% and next attack by 50%.',
      type: 'buff',
      target: 'self',
      manaCost: 25,
      cooldown: 5,
      effects: {
        dodgeBonus: 40,
        nextAttackBonus: 0.5,
        duration: 3
      }
    },
    50: {
      id: 'ranger_piercing_arrow',
      name: 'Piercing Arrow',
      description: 'A powerful shot that ignores 50% of enemy armor.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 35,
      cooldown: 4,
      effects: {
        damageMultiplier: 2.0,
        armorPenetration: 0.5
      }
    },
    75: {
      id: 'ranger_beast_companion',
      name: 'Summon Beast',
      description: 'Summon a beast companion that attacks each turn for 3 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 40,
      cooldown: 8,
      effects: {
        summonBeast: true,
        beastDamage: 25,
        duration: 3
      }
    },
    100: {
      id: 'ranger_arrow_storm',
      name: 'Arrow Storm',
      description: 'Rain arrows from the sky, dealing damage over 5 turns.',
      type: 'damage_over_time',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 60,
      cooldown: 10,
      effects: {
        initialDamage: 40,
        dotDamage: 30,
        duration: 5
      }
    }
  },

  // Paladin milestone abilities
  Paladin: {
    10: {
      id: 'paladin_hammer_of_justice',
      name: 'Hammer of Justice',
      description: 'Stun enemy for 1 turn and deal holy damage.',
      type: 'damage',
      damageType: 'holy',
      target: 'enemy',
      manaCost: 25,
      cooldown: 4,
      effects: {
        damageMultiplier: 1.2,
        stun: 1
      }
    },
    25: {
      id: 'paladin_blessing_of_protection',
      name: 'Blessing of Protection',
      description: 'Become immune to physical damage for 2 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 35,
      cooldown: 8,
      effects: {
        physicalImmunity: true,
        duration: 2
      }
    },
    50: {
      id: 'paladin_avenging_wrath',
      name: 'Avenging Wrath',
      description: 'Become an avatar of vengeance, increasing all damage and healing by 30% for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 45,
      cooldown: 8,
      effects: {
        damageBonus: 0.30,
        healingBonus: 0.30,
        duration: 4
      }
    },
    75: {
      id: 'paladin_divine_storm',
      name: 'Divine Storm',
      description: 'Spin with divine energy, dealing holy damage and healing yourself.',
      type: 'damage',
      damageType: 'holy',
      target: 'enemy',
      manaCost: 50,
      cooldown: 6,
      effects: {
        damageMultiplier: 2.0,
        selfHeal: 0.4
      }
    },
    100: {
      id: 'paladin_guardian_of_ancient_kings',
      name: 'Guardian of Ancient Kings',
      description: 'Summon an ancient king to fight alongside you, doubling your damage and defense for 5 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 70,
      cooldown: 12,
      effects: {
        attackBonus: 1.0,
        defenseBonus: 1.0,
        duration: 5
      }
    }
  },

  // Necromancer milestone abilities
  Necromancer: {
    10: {
      id: 'necro_bone_shield',
      name: 'Bone Shield',
      description: 'Summon bones to shield you, absorbing damage.',
      type: 'buff',
      target: 'self',
      manaCost: 25,
      cooldown: 5,
      effects: {
        shieldAmount: 50,
        duration: 3
      }
    },
    25: {
      id: 'necro_soul_siphon',
      name: 'Soul Siphon',
      description: 'Drain the soul of your enemy, dealing dark damage and restoring mana.',
      type: 'damage',
      damageType: 'dark',
      target: 'enemy',
      manaCost: 20,
      cooldown: 3,
      effects: {
        baseDamage: 25,
        intelligenceScaling: 0.6,
        manaRestore: 15
      }
    },
    50: {
      id: 'necro_raise_dead',
      name: 'Raise Dead',
      description: 'Summon a skeleton to fight for you for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 45,
      cooldown: 8,
      effects: {
        summonSkeleton: true,
        skeletonDamage: 20,
        duration: 4
      }
    },
    75: {
      id: 'necro_plague',
      name: 'Plague',
      description: 'Infect enemy with deadly plague, dealing increasing damage over 5 turns.',
      type: 'damage_over_time',
      damageType: 'poison',
      target: 'enemy',
      manaCost: 40,
      cooldown: 8,
      effects: {
        initialDamage: 10,
        dotDamage: 15,
        dotIncrease: 5,
        duration: 5
      }
    },
    100: {
      id: 'necro_army_of_the_dead',
      name: 'Army of the Dead',
      description: 'Summon an undead army, dealing massive damage over 3 turns.',
      type: 'damage',
      damageType: 'dark',
      target: 'enemy',
      manaCost: 80,
      cooldown: 12,
      effects: {
        baseDamage: 150,
        intelligenceScaling: 2.0,
        hits: 3
      }
    }
  },

  // Bard milestone abilities
  Bard: {
    10: {
      id: 'bard_hymn_of_valor',
      name: 'Hymn of Valor',
      description: 'Sing a song of valor, increasing attack by 30% for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 25,
      cooldown: 5,
      effects: {
        attackBonus: 0.30,
        duration: 4
      }
    },
    25: {
      id: 'bard_lullaby',
      name: 'Lullaby',
      description: 'Put the enemy to sleep for 2 turns. Damage wakes them.',
      type: 'debuff',
      target: 'enemy',
      manaCost: 30,
      cooldown: 6,
      effects: {
        sleep: true,
        duration: 2
      }
    },
    50: {
      id: 'bard_battle_hymn',
      name: 'Battle Hymn',
      description: 'An inspiring battle song that boosts all stats by 20% for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 40,
      cooldown: 8,
      effects: {
        attackBonus: 0.20,
        defenseBonus: 0.20,
        agilityBonus: 0.20,
        duration: 4
      }
    },
    75: {
      id: 'bard_sonic_devastation',
      name: 'Sonic Devastation',
      description: 'Unleash a devastating sonic attack that shatters enemy defenses.',
      type: 'damage',
      damageType: 'magical',
      target: 'enemy',
      manaCost: 45,
      cooldown: 6,
      effects: {
        baseDamage: 50,
        charismaScaling: 1.2,
        defenseReduction: 0.30,
        duration: 2
      }
    },
    100: {
      id: 'bard_epic_finale',
      name: 'Epic Finale',
      description: 'Perform the ultimate song, dealing massive damage and healing yourself.',
      type: 'damage',
      damageType: 'magical',
      target: 'enemy',
      manaCost: 70,
      cooldown: 10,
      effects: {
        baseDamage: 80,
        charismaScaling: 2.0,
        selfHeal: 0.5
      }
    }
  },

  // Monk milestone abilities
  Monk: {
    10: {
      id: 'monk_stunning_fist',
      name: 'Stunning Fist',
      description: 'A precise strike that stuns for 1 turn.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 20,
      cooldown: 3,
      effects: {
        damageMultiplier: 1.0,
        stun: 1
      }
    },
    25: {
      id: 'monk_iron_skin',
      name: 'Iron Skin',
      description: 'Harden your body, reducing damage taken by 40% for 3 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 25,
      cooldown: 5,
      effects: {
        damageReduction: 0.40,
        duration: 3
      }
    },
    50: {
      id: 'monk_hundred_fists',
      name: 'Hundred Fists',
      description: 'Unleash a flurry of punches, hitting 5 times for 40% damage each.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 40,
      cooldown: 5,
      effects: {
        damageMultiplier: 0.4,
        hits: 5
      }
    },
    75: {
      id: 'monk_perfect_balance',
      name: 'Perfect Balance',
      description: 'Achieve perfect balance, restoring health and mana each turn for 4 turns.',
      type: 'buff',
      target: 'self',
      manaCost: 30,
      cooldown: 8,
      effects: {
        hotHeal: 20,
        manaRestore: 10,
        duration: 4
      }
    },
    100: {
      id: 'monk_quivering_palm',
      name: 'Quivering Palm',
      description: 'A legendary technique that deals damage based on enemy max health.',
      type: 'damage',
      damageType: 'physical',
      target: 'enemy',
      manaCost: 60,
      cooldown: 10,
      effects: {
        percentDamage: 0.25,
        damageMultiplier: 3.0
      }
    }
  }
};

// Universal milestone passive bonuses (apply to all classes)
const UNIVERSAL_MILESTONE_BONUSES = {
  10: {
    id: 'milestone_10_veteran',
    name: 'Veteran Adventurer',
    description: 'Your experience grants +5% bonus to all experience gained.',
    type: REWARD_TYPES.PASSIVE_BONUS,
    effects: {
      expBonus: 0.05
    }
  },
  25: {
    id: 'milestone_25_seasoned',
    name: 'Seasoned Warrior',
    description: '+5% to maximum health and mana.',
    type: REWARD_TYPES.PASSIVE_BONUS,
    effects: {
      maxHealthBonus: 0.05,
      maxManaBonus: 0.05
    }
  },
  50: {
    id: 'milestone_50_champion',
    name: 'Champion of the Realm',
    description: '+10% to critical strike chance in combat.',
    type: REWARD_TYPES.PASSIVE_BONUS,
    effects: {
      critBonus: 10
    }
  },
  75: {
    id: 'milestone_75_legend',
    name: 'Living Legend',
    description: '+5% to all damage dealt and 5% damage reduction.',
    type: REWARD_TYPES.PASSIVE_BONUS,
    effects: {
      damageBonus: 0.05,
      damageReduction: 0.05
    }
  },
  100: {
    id: 'milestone_100_immortal',
    name: 'Immortal Hero',
    description: '+10% to all stats. You have achieved the pinnacle of power.',
    type: REWARD_TYPES.PASSIVE_BONUS,
    effects: {
      allStatsBonus: 0.10
    }
  }
};

// ============================================
// Configuration
// ============================================

let config = {
  enableNotifications: true,
  enableBroadcast: true
};

// ============================================
// Reward Lookup Functions
// ============================================

/**
 * Get all milestone rewards for a character's class at a specific level
 * @param {string} className - Character's class
 * @param {number} milestoneLevel - The milestone level
 * @returns {Object[]} Array of rewards available at this milestone
 */
function getMilestoneRewards(className, milestoneLevel) {
  const rewards = [];

  // Add class-specific ability if exists
  const normalizedClass = className.charAt(0).toUpperCase() + className.slice(1).toLowerCase();
  if (CLASS_MILESTONE_ABILITIES[normalizedClass] && CLASS_MILESTONE_ABILITIES[normalizedClass][milestoneLevel]) {
    const ability = CLASS_MILESTONE_ABILITIES[normalizedClass][milestoneLevel];
    rewards.push({
      ...ability,
      rewardType: REWARD_TYPES.ABILITY,
      milestoneLevel
    });
  }

  // Add universal passive bonus
  if (UNIVERSAL_MILESTONE_BONUSES[milestoneLevel]) {
    const bonus = UNIVERSAL_MILESTONE_BONUSES[milestoneLevel];
    rewards.push({
      ...bonus,
      rewardType: bonus.type,
      milestoneLevel
    });
  }

  return rewards;
}

/**
 * Get all rewards for a class up to a specific level
 * @param {string} className - Character's class
 * @param {number} level - Character's current level
 * @returns {Object[]} All rewards up to this level
 */
function getAllAvailableRewards(className, level) {
  const rewards = [];

  for (const milestone of MILESTONE_LEVELS) {
    if (milestone <= level) {
      rewards.push(...getMilestoneRewards(className, milestone));
    }
  }

  return rewards;
}

/**
 * Get a milestone ability by ID
 * @param {string} abilityId - The ability ID
 * @returns {Object|null} The ability or null
 */
function getMilestoneAbilityById(abilityId) {
  for (const className of Object.keys(CLASS_MILESTONE_ABILITIES)) {
    for (const level of Object.keys(CLASS_MILESTONE_ABILITIES[className])) {
      const ability = CLASS_MILESTONE_ABILITIES[className][level];
      if (ability.id === abilityId) {
        return {
          ...ability,
          className,
          milestoneLevel: parseInt(level, 10)
        };
      }
    }
  }
  return null;
}

/**
 * Get all milestone abilities for a class
 * @param {string} className - Class name
 * @returns {Object[]} Array of milestone abilities
 */
function getClassMilestoneAbilities(className) {
  const normalizedClass = className.charAt(0).toUpperCase() + className.slice(1).toLowerCase();
  const classAbilities = CLASS_MILESTONE_ABILITIES[normalizedClass];

  if (!classAbilities) {
    return [];
  }

  return Object.entries(classAbilities).map(([level, ability]) => ({
    ...ability,
    milestoneLevel: parseInt(level, 10),
    rewardType: REWARD_TYPES.ABILITY
  }));
}

// ============================================
// Database Operations
// ============================================

/**
 * Check if a character has claimed a specific reward
 * @param {number} characterId - Character ID
 * @param {string} rewardId - Reward ID
 * @returns {Promise<boolean>} True if reward has been claimed
 */
async function hasClaimedReward(characterId, rewardId) {
  if (!characterId || !rewardId) {
    return false;
  }

  try {
    const result = await db.queryOne(
      'SELECT id FROM character_milestone_rewards WHERE character_id = ? AND reward_id = ?',
      [characterId, rewardId]
    );
    return !!result;
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error checking claimed reward:', error);
    return false;
  }
}

/**
 * Get all claimed rewards for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object[]>} Array of claimed rewards
 */
async function getClaimedRewards(characterId) {
  if (!characterId) {
    return [];
  }

  try {
    const results = await db.query(
      `SELECT reward_id, reward_type, milestone_level, claimed_at
       FROM character_milestone_rewards
       WHERE character_id = ?
       ORDER BY milestone_level ASC`,
      [characterId]
    );
    return results || [];
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error getting claimed rewards:', error);
    return [];
  }
}

/**
 * Record a claimed reward in the database
 * @param {number} characterId - Character ID
 * @param {string} rewardId - Reward ID
 * @param {string} rewardType - Type of reward
 * @param {number} milestoneLevel - Milestone level
 * @returns {Promise<boolean>} True if successfully recorded
 */
async function recordClaimedReward(characterId, rewardId, rewardType, milestoneLevel) {
  if (!characterId || !rewardId) {
    return false;
  }

  try {
    await db.query(
      `INSERT INTO character_milestone_rewards (character_id, reward_id, reward_type, milestone_level)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE claimed_at = CURRENT_TIMESTAMP`,
      [characterId, rewardId, rewardType, milestoneLevel]
    );
    return true;
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error recording claimed reward:', error);
    return false;
  }
}

// ============================================
// Reward Granting Functions
// ============================================

/**
 * Grant milestone rewards when a character reaches a new milestone
 * @param {number} characterId - Character ID
 * @param {string} className - Character's class
 * @param {number} oldLevel - Previous level
 * @param {number} newLevel - New level
 * @returns {Promise<Object>} Grant result with rewards granted
 */
async function grantMilestoneRewards(characterId, className, oldLevel, newLevel) {
  if (!characterId || !className || oldLevel >= newLevel) {
    return {
      success: false,
      error: 'Invalid parameters',
      rewardsGranted: []
    };
  }

  const rewardsGranted = [];
  const notifications = [];

  // Find all milestones crossed
  for (const milestoneLevel of MILESTONE_LEVELS) {
    if (milestoneLevel > oldLevel && milestoneLevel <= newLevel) {
      const rewards = getMilestoneRewards(className, milestoneLevel);

      for (const reward of rewards) {
        // Check if already claimed
        const alreadyClaimed = await hasClaimedReward(characterId, reward.id);
        if (alreadyClaimed) {
          continue;
        }

        // Record the claim
        const recorded = await recordClaimedReward(
          characterId,
          reward.id,
          reward.rewardType,
          milestoneLevel
        );

        if (recorded) {
          rewardsGranted.push({
            ...reward,
            milestoneLevel,
            grantedAt: new Date()
          });

          // Create notification
          notifications.push({
            type: 'milestone_reward',
            milestoneLevel,
            reward: {
              id: reward.id,
              name: reward.name,
              description: reward.description,
              type: reward.rewardType
            }
          });
        }
      }
    }
  }

  return {
    success: true,
    characterId,
    className,
    oldLevel,
    newLevel,
    rewardsGranted,
    notifications,
    milestonesReached: rewardsGranted
      .map(r => r.milestoneLevel)
      .filter((v, i, a) => a.indexOf(v) === i) // unique
  };
}

/**
 * Get unclaimed rewards for a character
 * @param {number} characterId - Character ID
 * @param {string} className - Character's class
 * @param {number} level - Character's current level
 * @returns {Promise<Object[]>} Array of unclaimed rewards
 */
async function getUnclaimedRewards(characterId, className, level) {
  const allRewards = getAllAvailableRewards(className, level);
  const claimedRewards = await getClaimedRewards(characterId);
  const claimedIds = new Set(claimedRewards.map(r => r.reward_id));

  return allRewards.filter(reward => !claimedIds.has(reward.id));
}

/**
 * Claim any missing rewards for a character (for retroactive claiming)
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Claim result
 */
async function claimMissingRewards(characterId) {
  if (!characterId) {
    return {
      success: false,
      error: 'Invalid character ID',
      rewardsClaimed: []
    };
  }

  try {
    // Get character info
    const character = await db.queryOne(
      'SELECT id, class, level FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        rewardsClaimed: []
      };
    }

    // Get unclaimed rewards
    const unclaimed = await getUnclaimedRewards(characterId, character.class, character.level);

    if (unclaimed.length === 0) {
      return {
        success: true,
        message: 'All rewards have been claimed',
        rewardsClaimed: []
      };
    }

    // Claim each reward
    const rewardsClaimed = [];
    for (const reward of unclaimed) {
      const recorded = await recordClaimedReward(
        characterId,
        reward.id,
        reward.rewardType,
        reward.milestoneLevel
      );

      if (recorded) {
        rewardsClaimed.push(reward);
      }
    }

    return {
      success: true,
      characterId,
      rewardsClaimed
    };
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error claiming missing rewards:', error);
    return {
      success: false,
      error: 'Failed to claim rewards',
      rewardsClaimed: []
    };
  }
}

// ============================================
// Ability Access Functions
// ============================================

/**
 * Check if a character has access to a milestone ability
 * @param {number} characterId - Character ID
 * @param {string} abilityId - Ability ID
 * @returns {Promise<Object>} Access check result
 */
async function hasAbilityAccess(characterId, abilityId) {
  if (!characterId || !abilityId) {
    return { hasAccess: false, error: 'Invalid parameters' };
  }

  try {
    // Get character info
    const character = await db.queryOne(
      'SELECT id, class, level FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return { hasAccess: false, error: 'Character not found' };
    }

    // Find the ability
    const ability = getMilestoneAbilityById(abilityId);
    if (!ability) {
      return { hasAccess: false, error: 'Ability not found' };
    }

    // Check class match
    if (ability.className.toLowerCase() !== character.class.toLowerCase()) {
      return {
        hasAccess: false,
        error: 'Wrong class',
        requiredClass: ability.className,
        characterClass: character.class
      };
    }

    // Check level requirement
    if (character.level < ability.milestoneLevel) {
      return {
        hasAccess: false,
        error: 'Level too low',
        requiredLevel: ability.milestoneLevel,
        characterLevel: character.level
      };
    }

    // Check if claimed
    const claimed = await hasClaimedReward(characterId, abilityId);
    if (!claimed) {
      // Try to claim it (retroactive)
      await recordClaimedReward(characterId, abilityId, REWARD_TYPES.ABILITY, ability.milestoneLevel);
    }

    return {
      hasAccess: true,
      ability: {
        id: ability.id,
        name: ability.name,
        description: ability.description,
        milestoneLevel: ability.milestoneLevel
      }
    };
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error checking ability access:', error);
    return { hasAccess: false, error: 'Database error' };
  }
}

/**
 * Get all milestone abilities available to a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Available abilities result
 */
async function getAvailableAbilities(characterId) {
  if (!characterId) {
    return { success: false, error: 'Invalid character ID', abilities: [] };
  }

  try {
    const character = await db.queryOne(
      'SELECT id, class, level FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return { success: false, error: 'Character not found', abilities: [] };
    }

    const allAbilities = getClassMilestoneAbilities(character.class);
    const availableAbilities = allAbilities.filter(a => a.milestoneLevel <= character.level);
    const lockedAbilities = allAbilities.filter(a => a.milestoneLevel > character.level);

    return {
      success: true,
      characterId,
      characterClass: character.class,
      characterLevel: character.level,
      availableAbilities,
      lockedAbilities,
      nextUnlock: lockedAbilities.length > 0
        ? lockedAbilities.reduce((min, a) => Math.min(min, a.milestoneLevel), Infinity)
        : null
    };
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error getting available abilities:', error);
    return { success: false, error: 'Database error', abilities: [] };
  }
}

// ============================================
// Passive Bonus Functions
// ============================================

/**
 * Get all active passive bonuses for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Passive bonuses
 */
async function getActivePassiveBonuses(characterId) {
  if (!characterId) {
    return { success: false, error: 'Invalid character ID', bonuses: {} };
  }

  try {
    const character = await db.queryOne(
      'SELECT id, level FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return { success: false, error: 'Character not found', bonuses: {} };
    }

    // Aggregate all passive bonuses up to current level
    const bonuses = {
      expBonus: 0,
      maxHealthBonus: 0,
      maxManaBonus: 0,
      critBonus: 0,
      damageBonus: 0,
      damageReduction: 0,
      allStatsBonus: 0
    };

    for (const milestoneLevel of MILESTONE_LEVELS) {
      if (milestoneLevel <= character.level) {
        const milestoneBonus = UNIVERSAL_MILESTONE_BONUSES[milestoneLevel];
        if (milestoneBonus && milestoneBonus.effects) {
          for (const [key, value] of Object.entries(milestoneBonus.effects)) {
            if (bonuses.hasOwnProperty(key)) {
              bonuses[key] += value;
            }
          }
        }
      }
    }

    return {
      success: true,
      characterId,
      level: character.level,
      bonuses
    };
  } catch (error) {
    console.error('[LevelMilestoneRewards] Error getting passive bonuses:', error);
    return { success: false, error: 'Database error', bonuses: {} };
  }
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format milestone rewards notification
 * @param {Object} grantResult - Result from grantMilestoneRewards
 * @returns {string} Formatted notification
 */
function formatMilestoneRewardsNotification(grantResult) {
  if (!grantResult || !grantResult.rewardsGranted || grantResult.rewardsGranted.length === 0) {
    return '';
  }

  const lines = [];
  lines.push('');
  lines.push('╔══════════════════════════════════════════════════════════╗');
  lines.push('║              MILESTONE REWARDS UNLOCKED!                  ║');
  lines.push('╚══════════════════════════════════════════════════════════╝');
  lines.push('');

  const byMilestone = {};
  for (const reward of grantResult.rewardsGranted) {
    if (!byMilestone[reward.milestoneLevel]) {
      byMilestone[reward.milestoneLevel] = [];
    }
    byMilestone[reward.milestoneLevel].push(reward);
  }

  for (const level of Object.keys(byMilestone).sort((a, b) => a - b)) {
    lines.push(`═══ Level ${level} Milestone ═══`);
    for (const reward of byMilestone[level]) {
      const typeLabel = reward.rewardType === REWARD_TYPES.ABILITY ? '★ NEW ABILITY' : '◆ PASSIVE BONUS';
      lines.push(`${typeLabel}: ${reward.name}`);
      lines.push(`   ${reward.description}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format ability for display
 * @param {Object} ability - Milestone ability
 * @returns {string} Formatted ability string
 */
function formatMilestoneAbility(ability) {
  const lines = [];
  lines.push(`[Level ${ability.milestoneLevel}] ${ability.name}`);
  lines.push(`  ${ability.description}`);

  if (ability.manaCost !== undefined) {
    lines.push(`  Mana: ${ability.manaCost} | Cooldown: ${ability.cooldown} turns`);
  }

  return lines.join('\n');
}

/**
 * Format all milestone abilities for a class
 * @param {string} className - Class name
 * @param {number} currentLevel - Character's current level
 * @returns {string} Formatted abilities list
 */
function formatClassMilestoneAbilities(className, currentLevel = 1) {
  const abilities = getClassMilestoneAbilities(className);

  if (abilities.length === 0) {
    return `No milestone abilities found for ${className}.`;
  }

  const lines = [`=== ${className} Milestone Abilities ===`, ''];

  for (const ability of abilities) {
    const unlocked = ability.milestoneLevel <= currentLevel;
    const prefix = unlocked ? '' : '[LOCKED] ';

    lines.push(`${prefix}[Level ${ability.milestoneLevel}] ${ability.name}`);
    lines.push(`  ${ability.description}`);

    if (ability.manaCost !== undefined) {
      lines.push(`  Mana: ${ability.manaCost} | Cooldown: ${ability.cooldown} turns`);
    }

    if (!unlocked) {
      lines.push(`  Requires Level ${ability.milestoneLevel}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format passive bonuses for display
 * @param {Object} bonusResult - Result from getActivePassiveBonuses
 * @returns {string} Formatted bonuses
 */
function formatPassiveBonuses(bonusResult) {
  if (!bonusResult || !bonusResult.success || !bonusResult.bonuses) {
    return 'No passive bonuses available.';
  }

  const lines = ['=== Milestone Passive Bonuses ===', ''];
  const b = bonusResult.bonuses;

  if (b.expBonus > 0) {
    lines.push(`  Experience Bonus: +${(b.expBonus * 100).toFixed(0)}%`);
  }
  if (b.maxHealthBonus > 0) {
    lines.push(`  Max Health Bonus: +${(b.maxHealthBonus * 100).toFixed(0)}%`);
  }
  if (b.maxManaBonus > 0) {
    lines.push(`  Max Mana Bonus: +${(b.maxManaBonus * 100).toFixed(0)}%`);
  }
  if (b.critBonus > 0) {
    lines.push(`  Critical Strike Chance: +${b.critBonus}%`);
  }
  if (b.damageBonus > 0) {
    lines.push(`  Damage Bonus: +${(b.damageBonus * 100).toFixed(0)}%`);
  }
  if (b.damageReduction > 0) {
    lines.push(`  Damage Reduction: ${(b.damageReduction * 100).toFixed(0)}%`);
  }
  if (b.allStatsBonus > 0) {
    lines.push(`  All Stats Bonus: +${(b.allStatsBonus * 100).toFixed(0)}%`);
  }

  if (lines.length === 2) {
    lines.push('  No passive bonuses unlocked yet.');
    lines.push('  Reach level 10 for your first passive bonus!');
  }

  return lines.join('\n');
}

// ============================================
// Configuration
// ============================================

/**
 * Configure the service
 * @param {Object} newConfig - Configuration options
 */
function configure(newConfig) {
  Object.assign(config, newConfig);
}

/**
 * Get current configuration
 * @returns {Object} Current configuration
 */
function getConfig() {
  return { ...config };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get all milestone levels
 * @returns {number[]} Array of milestone levels
 */
function getMilestoneLevels() {
  return [...MILESTONE_LEVELS];
}

/**
 * Check if a level is a milestone level
 * @param {number} level - Level to check
 * @returns {boolean} True if milestone level
 */
function isMilestoneLevel(level) {
  return MILESTONE_LEVELS.includes(level);
}

/**
 * Get the next milestone level for a given level
 * @param {number} currentLevel - Current level
 * @returns {number|null} Next milestone level or null if at max
 */
function getNextMilestoneLevel(currentLevel) {
  for (const milestone of MILESTONE_LEVELS) {
    if (milestone > currentLevel) {
      return milestone;
    }
  }
  return null;
}

/**
 * Get all classes that have milestone abilities
 * @returns {string[]} Array of class names
 */
function getClassesWithMilestoneAbilities() {
  return Object.keys(CLASS_MILESTONE_ABILITIES);
}

/**
 * Reset service (for testing)
 */
function reset() {
  config = {
    enableNotifications: true,
    enableBroadcast: true
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  REWARD_TYPES,
  MILESTONE_LEVELS,
  CLASS_MILESTONE_ABILITIES,
  UNIVERSAL_MILESTONE_BONUSES,

  // Reward lookup
  getMilestoneRewards,
  getAllAvailableRewards,
  getMilestoneAbilityById,
  getClassMilestoneAbilities,

  // Database operations
  hasClaimedReward,
  getClaimedRewards,
  recordClaimedReward,

  // Reward granting
  grantMilestoneRewards,
  getUnclaimedRewards,
  claimMissingRewards,

  // Ability access
  hasAbilityAccess,
  getAvailableAbilities,

  // Passive bonuses
  getActivePassiveBonuses,

  // Formatting
  formatMilestoneRewardsNotification,
  formatMilestoneAbility,
  formatClassMilestoneAbilities,
  formatPassiveBonuses,

  // Configuration
  configure,
  getConfig,

  // Utilities
  getMilestoneLevels,
  isMilestoneLevel,
  getNextMilestoneLevel,
  getClassesWithMilestoneAbilities,
  reset
};
