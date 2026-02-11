/**
 * Experience Boost Service
 * Manages experience boost items and buffs that increase XP gain
 * Integrates with experienceGainService for experience multipliers
 */

const db = require('../database');

// ============================================
// Constants
// ============================================

// Experience boost types
const BOOST_TYPES = {
  SCROLL: 'scroll',           // Consumable item, single use
  POTION: 'potion',           // Consumable item, single use
  BUFF: 'buff',               // Temporary buff (from spell, NPC, etc.)
  ITEM: 'item',               // Equipped item bonus
  EVENT: 'event',             // Server-wide event bonus
  VIP: 'vip'                  // VIP/premium status bonus
};

// Boost tiers with multiplier values
const BOOST_TIERS = {
  minor: {
    name: 'Minor',
    multiplier: 0.10,    // +10% XP
    duration: 1800,      // 30 minutes
    color: 'gray'
  },
  lesser: {
    name: 'Lesser',
    multiplier: 0.25,    // +25% XP
    duration: 3600,      // 1 hour
    color: 'green'
  },
  standard: {
    name: 'Standard',
    multiplier: 0.50,    // +50% XP
    duration: 3600,      // 1 hour
    color: 'blue'
  },
  greater: {
    name: 'Greater',
    multiplier: 0.75,    // +75% XP
    duration: 3600,      // 1 hour
    color: 'purple'
  },
  superior: {
    name: 'Superior',
    multiplier: 1.00,    // +100% XP (double)
    duration: 3600,      // 1 hour
    color: 'orange'
  },
  legendary: {
    name: 'Legendary',
    multiplier: 1.50,    // +150% XP
    duration: 1800,      // 30 minutes (shorter due to power)
    color: 'gold'
  }
};

// Predefined experience boost items
const EXP_BOOST_ITEMS = {
  // Scrolls - single use, various tiers
  'scroll_of_minor_experience': {
    id: 'scroll_of_minor_experience',
    name: 'Scroll of Minor Experience',
    description: 'A faded scroll that grants a small boost to experience gain for 30 minutes.',
    type: BOOST_TYPES.SCROLL,
    tier: 'minor',
    stackable: true,
    maxStack: 10,
    tradeable: true,
    rarity: 'common'
  },
  'scroll_of_lesser_experience': {
    id: 'scroll_of_lesser_experience',
    name: 'Scroll of Lesser Experience',
    description: 'An old scroll containing knowledge-enhancing enchantments. +25% XP for 1 hour.',
    type: BOOST_TYPES.SCROLL,
    tier: 'lesser',
    stackable: true,
    maxStack: 10,
    tradeable: true,
    rarity: 'uncommon'
  },
  'scroll_of_experience': {
    id: 'scroll_of_experience',
    name: 'Scroll of Experience',
    description: 'A well-preserved scroll imbued with the wisdom of ancient scholars. +50% XP for 1 hour.',
    type: BOOST_TYPES.SCROLL,
    tier: 'standard',
    stackable: true,
    maxStack: 5,
    tradeable: true,
    rarity: 'rare'
  },
  'scroll_of_greater_experience': {
    id: 'scroll_of_greater_experience',
    name: 'Scroll of Greater Experience',
    description: 'A powerful scroll crackling with arcane energy. +75% XP for 1 hour.',
    type: BOOST_TYPES.SCROLL,
    tier: 'greater',
    stackable: true,
    maxStack: 3,
    tradeable: true,
    rarity: 'epic'
  },

  // Potions - single use, various tiers
  'elixir_of_learning': {
    id: 'elixir_of_learning',
    name: 'Elixir of Learning',
    description: 'A shimmering blue potion that enhances your ability to learn from combat. +25% XP for 1 hour.',
    type: BOOST_TYPES.POTION,
    tier: 'lesser',
    stackable: true,
    maxStack: 10,
    tradeable: true,
    rarity: 'uncommon'
  },
  'potion_of_enlightenment': {
    id: 'potion_of_enlightenment',
    name: 'Potion of Enlightenment',
    description: 'A golden potion brewed from rare herbs. Doubles your experience gain for 1 hour!',
    type: BOOST_TYPES.POTION,
    tier: 'superior',
    stackable: true,
    maxStack: 3,
    tradeable: true,
    rarity: 'epic'
  },
  'legendary_experience_elixir': {
    id: 'legendary_experience_elixir',
    name: 'Legendary Experience Elixir',
    description: 'A mythical elixir said to contain the essence of a thousand battles. +150% XP for 30 minutes!',
    type: BOOST_TYPES.POTION,
    tier: 'legendary',
    stackable: false,
    maxStack: 1,
    tradeable: false,
    rarity: 'legendary'
  },

  // Special items
  'tome_of_swift_learning': {
    id: 'tome_of_swift_learning',
    name: 'Tome of Swift Learning',
    description: 'An ancient tome that permanently grants +10% XP while in your inventory. Does not stack with itself.',
    type: BOOST_TYPES.ITEM,
    tier: 'minor',
    permanent: true,
    requiresEquip: false,
    stackable: false,
    tradeable: false,
    rarity: 'legendary'
  },
  'ring_of_the_scholar': {
    id: 'ring_of_the_scholar',
    name: 'Ring of the Scholar',
    description: 'When equipped, this ring grants +25% bonus experience from all sources.',
    type: BOOST_TYPES.ITEM,
    tier: 'lesser',
    permanent: true,
    requiresEquip: true,
    stackable: false,
    tradeable: true,
    rarity: 'epic'
  }
};

// Boost stacking rules
const STACKING_RULES = {
  // Maximum total XP bonus multiplier (1.0 = +100%)
  maxTotalBonus: 3.0,

  // Whether different types can stack
  typeStacking: {
    [BOOST_TYPES.SCROLL]: { stacksWithOthers: true, stacksWithSelf: false },
    [BOOST_TYPES.POTION]: { stacksWithOthers: true, stacksWithSelf: false },
    [BOOST_TYPES.BUFF]: { stacksWithOthers: true, stacksWithSelf: true },
    [BOOST_TYPES.ITEM]: { stacksWithOthers: true, stacksWithSelf: false },
    [BOOST_TYPES.EVENT]: { stacksWithOthers: true, stacksWithSelf: false },
    [BOOST_TYPES.VIP]: { stacksWithOthers: true, stacksWithSelf: false }
  },

  // Priority order for non-stacking same-type boosts (higher tier replaces lower)
  tierPriority: ['minor', 'lesser', 'standard', 'greater', 'superior', 'legendary']
};

// ============================================
// In-Memory Active Boosts Tracking
// ============================================

// Map of character ID to active boosts
// In production, this would be persisted to database
const activeBoosts = new Map();

// ============================================
// Helper Functions
// ============================================

/**
 * Get boost tier data
 * @param {string} tier - Tier name
 * @returns {Object|null} Tier data or null
 */
function getBoostTier(tier) {
  return BOOST_TIERS[tier] || null;
}

/**
 * Get experience boost item definition
 * @param {string} itemId - Item ID
 * @returns {Object|null} Item definition or null
 */
function getExpBoostItem(itemId) {
  return EXP_BOOST_ITEMS[itemId] || null;
}

/**
 * Get all experience boost item definitions
 * @returns {Object} All item definitions
 */
function getAllExpBoostItems() {
  return { ...EXP_BOOST_ITEMS };
}

/**
 * Check if an item is an experience boost item
 * @param {string} itemId - Item ID to check
 * @returns {boolean} True if it's an exp boost item
 */
function isExpBoostItem(itemId) {
  return itemId in EXP_BOOST_ITEMS;
}

/**
 * Get tier priority (higher = better)
 * @param {string} tier - Tier name
 * @returns {number} Priority value
 */
function getTierPriority(tier) {
  return STACKING_RULES.tierPriority.indexOf(tier);
}

/**
 * Generate unique boost ID
 * @returns {string} Unique ID
 */
function generateBoostId() {
  return `boost_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// ============================================
// Active Boost Management
// ============================================

/**
 * Get active boosts for a character
 * @param {number} characterId - Character ID
 * @returns {Array} Array of active boosts
 */
function getActiveBoosts(characterId) {
  if (!activeBoosts.has(characterId)) {
    return [];
  }

  const boosts = activeBoosts.get(characterId);
  const now = Date.now();

  // Filter out expired boosts
  const validBoosts = boosts.filter(boost => {
    if (boost.permanent) return true;
    return boost.expiresAt > now;
  });

  // Update the map with valid boosts only
  if (validBoosts.length !== boosts.length) {
    if (validBoosts.length === 0) {
      activeBoosts.delete(characterId);
    } else {
      activeBoosts.set(characterId, validBoosts);
    }
  }

  return validBoosts;
}

/**
 * Apply an experience boost to a character
 * @param {number} characterId - Character ID
 * @param {Object} boostData - Boost data
 * @param {string} boostData.type - Boost type (scroll, potion, buff, etc.)
 * @param {string} boostData.tier - Boost tier (minor, lesser, standard, etc.)
 * @param {string} [boostData.source] - Source of the boost (item ID, spell name, etc.)
 * @param {string} [boostData.name] - Display name
 * @param {number} [boostData.duration] - Custom duration in seconds
 * @param {number} [boostData.multiplier] - Custom multiplier (overrides tier)
 * @param {boolean} [boostData.permanent=false] - Whether boost is permanent
 * @returns {Object} Result of applying the boost
 */
function applyBoost(characterId, boostData) {
  if (!characterId || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!boostData || !boostData.type || !boostData.tier) {
    return {
      success: false,
      error: 'Boost data must include type and tier',
      errorCode: 'INVALID_BOOST_DATA'
    };
  }

  const tierData = getBoostTier(boostData.tier);
  if (!tierData) {
    return {
      success: false,
      error: `Unknown boost tier: ${boostData.tier}`,
      errorCode: 'INVALID_TIER'
    };
  }

  const currentBoosts = getActiveBoosts(characterId);
  const stackingRule = STACKING_RULES.typeStacking[boostData.type] || {
    stacksWithOthers: true,
    stacksWithSelf: false
  };

  // Check for same-type conflicts
  const sameTypeBoosts = currentBoosts.filter(b => b.type === boostData.type);

  if (sameTypeBoosts.length > 0 && !stackingRule.stacksWithSelf) {
    // Check if new boost has higher priority
    const existingBoost = sameTypeBoosts[0];
    const existingPriority = getTierPriority(existingBoost.tier);
    const newPriority = getTierPriority(boostData.tier);

    if (newPriority <= existingPriority) {
      return {
        success: false,
        error: `You already have an active ${existingBoost.name || boostData.type} boost`,
        errorCode: 'BOOST_ALREADY_ACTIVE',
        existingBoost: {
          name: existingBoost.name,
          tier: existingBoost.tier,
          remainingTime: existingBoost.permanent ? null : Math.ceil((existingBoost.expiresAt - Date.now()) / 1000)
        }
      };
    }

    // Replace with higher tier boost - remove old one
    const updatedBoosts = currentBoosts.filter(b => b.type !== boostData.type);
    activeBoosts.set(characterId, updatedBoosts);
  }

  // Create the new boost
  const now = Date.now();
  const duration = boostData.duration || tierData.duration;
  const multiplier = boostData.multiplier !== undefined ? boostData.multiplier : tierData.multiplier;

  const newBoost = {
    id: generateBoostId(),
    type: boostData.type,
    tier: boostData.tier,
    name: boostData.name || `${tierData.name} Experience Boost`,
    source: boostData.source || null,
    multiplier: multiplier,
    permanent: boostData.permanent || false,
    appliedAt: now,
    expiresAt: boostData.permanent ? null : now + (duration * 1000),
    duration: boostData.permanent ? null : duration
  };

  // Add to active boosts
  const boosts = activeBoosts.get(characterId) || [];
  boosts.push(newBoost);
  activeBoosts.set(characterId, boosts);

  return {
    success: true,
    boost: newBoost,
    message: newBoost.permanent
      ? `${newBoost.name} applied! (+${Math.round(multiplier * 100)}% XP permanently)`
      : `${newBoost.name} applied! (+${Math.round(multiplier * 100)}% XP for ${formatDuration(duration)})`
  };
}

/**
 * Remove a specific boost from a character
 * @param {number} characterId - Character ID
 * @param {string} boostId - Boost ID to remove
 * @returns {Object} Result
 */
function removeBoost(characterId, boostId) {
  if (!activeBoosts.has(characterId)) {
    return {
      success: false,
      error: 'No active boosts found',
      errorCode: 'NO_BOOSTS'
    };
  }

  const boosts = activeBoosts.get(characterId);
  const boostIndex = boosts.findIndex(b => b.id === boostId);

  if (boostIndex === -1) {
    return {
      success: false,
      error: 'Boost not found',
      errorCode: 'BOOST_NOT_FOUND'
    };
  }

  const removedBoost = boosts.splice(boostIndex, 1)[0];

  if (boosts.length === 0) {
    activeBoosts.delete(characterId);
  } else {
    activeBoosts.set(characterId, boosts);
  }

  return {
    success: true,
    removedBoost,
    message: `${removedBoost.name} has been removed.`
  };
}

/**
 * Remove all boosts of a specific type from a character
 * @param {number} characterId - Character ID
 * @param {string} type - Boost type to remove
 * @returns {Object} Result
 */
function removeBoostsByType(characterId, type) {
  if (!activeBoosts.has(characterId)) {
    return {
      success: true,
      removedCount: 0
    };
  }

  const boosts = activeBoosts.get(characterId);
  const remaining = boosts.filter(b => b.type !== type);
  const removedCount = boosts.length - remaining.length;

  if (remaining.length === 0) {
    activeBoosts.delete(characterId);
  } else {
    activeBoosts.set(characterId, remaining);
  }

  return {
    success: true,
    removedCount
  };
}

/**
 * Clear all boosts for a character
 * @param {number} characterId - Character ID
 * @returns {Object} Result
 */
function clearAllBoosts(characterId) {
  const boosts = activeBoosts.get(characterId) || [];
  activeBoosts.delete(characterId);

  return {
    success: true,
    clearedCount: boosts.length
  };
}

/**
 * Clean up expired boosts (call periodically)
 */
function cleanupExpiredBoosts() {
  const now = Date.now();

  for (const [characterId, boosts] of activeBoosts.entries()) {
    const validBoosts = boosts.filter(boost => {
      if (boost.permanent) return true;
      return boost.expiresAt > now;
    });

    if (validBoosts.length === 0) {
      activeBoosts.delete(characterId);
    } else if (validBoosts.length !== boosts.length) {
      activeBoosts.set(characterId, validBoosts);
    }
  }
}

// ============================================
// Experience Multiplier Calculation
// ============================================

/**
 * Calculate total experience boost multiplier for a character
 * This value is used as customBonus in experienceGainService.calculateGlobalBonus
 * @param {number} characterId - Character ID
 * @returns {Object} Multiplier calculation result
 */
function calculateExpBoostMultiplier(characterId) {
  const currentBoosts = getActiveBoosts(characterId);

  if (currentBoosts.length === 0) {
    return {
      totalMultiplier: 0,
      activeBoosts: [],
      breakdown: []
    };
  }

  let totalMultiplier = 0;
  const breakdown = [];

  // Group boosts by type for stacking calculation
  const byType = {};
  for (const boost of currentBoosts) {
    if (!byType[boost.type]) {
      byType[boost.type] = [];
    }
    byType[boost.type].push(boost);
  }

  // Calculate contribution from each type
  for (const [type, typeBoosts] of Object.entries(byType)) {
    const stackingRule = STACKING_RULES.typeStacking[type] || {
      stacksWithOthers: true,
      stacksWithSelf: false
    };

    let typeContribution = 0;

    if (stackingRule.stacksWithSelf) {
      // Sum all boosts of this type
      for (const boost of typeBoosts) {
        typeContribution += boost.multiplier;
        breakdown.push({
          name: boost.name,
          type: boost.type,
          tier: boost.tier,
          multiplier: boost.multiplier,
          stacked: true
        });
      }
    } else {
      // Use only the highest tier boost
      const bestBoost = typeBoosts.reduce((best, current) =>
        getTierPriority(current.tier) > getTierPriority(best.tier) ? current : best
      );
      typeContribution = bestBoost.multiplier;
      breakdown.push({
        name: bestBoost.name,
        type: bestBoost.type,
        tier: bestBoost.tier,
        multiplier: bestBoost.multiplier,
        stacked: false
      });
    }

    totalMultiplier += typeContribution;
  }

  // Apply cap
  const cappedMultiplier = Math.min(totalMultiplier, STACKING_RULES.maxTotalBonus);
  const wasCapped = totalMultiplier > STACKING_RULES.maxTotalBonus;

  return {
    totalMultiplier: cappedMultiplier,
    uncappedMultiplier: totalMultiplier,
    wasCapped,
    activeBoosts: currentBoosts,
    breakdown
  };
}

/**
 * Get the customBonus value for experienceGainService integration
 * @param {number} characterId - Character ID
 * @returns {number} Custom bonus value (0 if no boosts)
 */
function getExpBoostBonusForCharacter(characterId) {
  const result = calculateExpBoostMultiplier(characterId);
  return result.totalMultiplier;
}

// ============================================
// Item Use Integration
// ============================================

/**
 * Use an experience boost item
 * @param {number} characterId - Character ID
 * @param {string} itemId - Item ID to use
 * @returns {Object} Result
 */
function useExpBoostItem(characterId, itemId) {
  const item = getExpBoostItem(itemId);

  if (!item) {
    return {
      success: false,
      error: 'Unknown experience boost item',
      errorCode: 'UNKNOWN_ITEM'
    };
  }

  // For equipped items, don't "use" them - they provide passive bonus
  if (item.type === BOOST_TYPES.ITEM && item.requiresEquip) {
    return {
      success: false,
      error: 'This item provides a passive bonus when equipped',
      errorCode: 'REQUIRES_EQUIP'
    };
  }

  // Apply the boost
  const result = applyBoost(characterId, {
    type: item.type,
    tier: item.tier,
    source: itemId,
    name: item.name,
    permanent: item.permanent || false
  });

  if (result.success) {
    result.itemConsumed = item.type === BOOST_TYPES.SCROLL || item.type === BOOST_TYPES.POTION;
    result.itemId = itemId;
  }

  return result;
}

/**
 * Check if a character has an equipped exp boost item
 * This would be called when calculating boosts to add passive item bonuses
 * @param {number} characterId - Character ID
 * @param {string} itemId - Item ID that is equipped
 */
function registerEquippedExpBoostItem(characterId, itemId) {
  const item = getExpBoostItem(itemId);

  if (!item || item.type !== BOOST_TYPES.ITEM) {
    return { success: false, error: 'Not an equipment exp boost item' };
  }

  return applyBoost(characterId, {
    type: BOOST_TYPES.ITEM,
    tier: item.tier,
    source: itemId,
    name: item.name,
    permanent: true
  });
}

/**
 * Remove equipped exp boost item bonus
 * @param {number} characterId - Character ID
 * @param {string} itemId - Item ID that was unequipped
 */
function unregisterEquippedExpBoostItem(characterId, itemId) {
  const boosts = getActiveBoosts(characterId);
  const boost = boosts.find(b => b.source === itemId && b.type === BOOST_TYPES.ITEM);

  if (boost) {
    return removeBoost(characterId, boost.id);
  }

  return { success: true };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format duration in human-readable form
 * @param {number} seconds - Duration in seconds
 * @returns {string} Formatted duration
 */
function formatDuration(seconds) {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes < 60) {
    return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  return `${hours}h`;
}

/**
 * Format active boosts for display
 * @param {number} characterId - Character ID
 * @returns {string} Formatted boost list
 */
function formatActiveBoosts(characterId) {
  const boosts = getActiveBoosts(characterId);

  if (boosts.length === 0) {
    return 'No active experience boosts.';
  }

  const lines = ['=== Active Experience Boosts ===', ''];
  const now = Date.now();

  for (const boost of boosts) {
    const multiplierText = `+${Math.round(boost.multiplier * 100)}% XP`;

    if (boost.permanent) {
      lines.push(`[${boost.tier.toUpperCase()}] ${boost.name}: ${multiplierText} (Permanent)`);
    } else {
      const remainingSeconds = Math.ceil((boost.expiresAt - now) / 1000);
      lines.push(`[${boost.tier.toUpperCase()}] ${boost.name}: ${multiplierText} (${formatDuration(remainingSeconds)} remaining)`);
    }
  }

  // Show total
  const result = calculateExpBoostMultiplier(characterId);
  lines.push('');
  lines.push(`Total Bonus: +${Math.round(result.totalMultiplier * 100)}% XP`);

  if (result.wasCapped) {
    lines.push(`(Capped at +${Math.round(STACKING_RULES.maxTotalBonus * 100)}%)`);
  }

  return lines.join('\n');
}

/**
 * Format boost notification for when a boost is applied
 * @param {Object} boost - The applied boost
 * @returns {string} Notification message
 */
function formatBoostAppliedNotification(boost) {
  const lines = [];

  lines.push('╔══════════════════════════════════════╗');
  lines.push('║       EXPERIENCE BOOST ACTIVE!       ║');
  lines.push('╚══════════════════════════════════════╝');
  lines.push('');
  lines.push(`${boost.name}`);
  lines.push(`Bonus: +${Math.round(boost.multiplier * 100)}% Experience`);

  if (boost.permanent) {
    lines.push('Duration: Permanent');
  } else {
    lines.push(`Duration: ${formatDuration(boost.duration)}`);
  }

  return lines.join('\n');
}

/**
 * Format boost expiration notification
 * @param {Object} boost - The expired boost
 * @returns {string} Notification message
 */
function formatBoostExpiredNotification(boost) {
  return `Your ${boost.name} has expired. (+${Math.round(boost.multiplier * 100)}% XP bonus ended)`;
}

// ============================================
// Database Persistence (Optional)
// ============================================

/**
 * Save active boosts to database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function saveBoostsToDatabase(characterId) {
  const boosts = getActiveBoosts(characterId);

  try {
    await db.query(
      `UPDATE characters SET exp_boosts_json = ? WHERE id = ?`,
      [JSON.stringify(boosts), characterId]
    );

    return { success: true, savedCount: boosts.length };
  } catch (error) {
    console.error('[ExpBoostService] Error saving boosts:', error);
    return { success: false, error: 'Database error' };
  }
}

/**
 * Load active boosts from database
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function loadBoostsFromDatabase(characterId) {
  try {
    const character = await db.queryOne(
      'SELECT exp_boosts_json FROM characters WHERE id = ?',
      [characterId]
    );

    if (!character) {
      return { success: false, error: 'Character not found' };
    }

    if (character.exp_boosts_json) {
      let boosts;
      try {
        boosts = JSON.parse(character.exp_boosts_json);
      } catch (e) {
        boosts = [];
      }

      // Filter expired boosts
      const now = Date.now();
      const validBoosts = boosts.filter(boost => {
        if (boost.permanent) return true;
        return boost.expiresAt > now;
      });

      if (validBoosts.length > 0) {
        activeBoosts.set(characterId, validBoosts);
      }

      return { success: true, loadedCount: validBoosts.length };
    }

    return { success: true, loadedCount: 0 };
  } catch (error) {
    console.error('[ExpBoostService] Error loading boosts:', error);
    return { success: false, error: 'Database error' };
  }
}

// ============================================
// Event Boost Management
// ============================================

/**
 * Apply a server-wide event experience boost
 * @param {string} eventName - Name of the event
 * @param {string} tier - Boost tier
 * @param {number} duration - Duration in seconds
 * @returns {Object} Event boost data
 */
function createEventBoost(eventName, tier, duration) {
  const tierData = getBoostTier(tier);

  if (!tierData) {
    return { success: false, error: 'Invalid tier' };
  }

  return {
    success: true,
    eventBoost: {
      name: eventName,
      tier: tier,
      multiplier: tierData.multiplier,
      duration: duration,
      type: BOOST_TYPES.EVENT
    }
  };
}

/**
 * Apply event boost to a character
 * @param {number} characterId - Character ID
 * @param {Object} eventBoost - Event boost data
 * @returns {Object} Result
 */
function applyEventBoost(characterId, eventBoost) {
  return applyBoost(characterId, {
    type: BOOST_TYPES.EVENT,
    tier: eventBoost.tier,
    source: 'event',
    name: eventBoost.name,
    duration: eventBoost.duration,
    multiplier: eventBoost.multiplier
  });
}

// ============================================
// Registration Functions
// ============================================

/**
 * Register a character for boost tracking (called on login)
 * @param {number} characterId - Character ID
 */
async function registerCharacter(characterId) {
  return loadBoostsFromDatabase(characterId);
}

/**
 * Unregister a character from boost tracking (called on logout)
 * @param {number} characterId - Character ID
 */
async function unregisterCharacter(characterId) {
  await saveBoostsToDatabase(characterId);
  activeBoosts.delete(characterId);
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  BOOST_TYPES,
  BOOST_TIERS,
  EXP_BOOST_ITEMS,
  STACKING_RULES,

  // Item functions
  getBoostTier,
  getExpBoostItem,
  getAllExpBoostItems,
  isExpBoostItem,

  // Active boost management
  getActiveBoosts,
  applyBoost,
  removeBoost,
  removeBoostsByType,
  clearAllBoosts,
  cleanupExpiredBoosts,

  // Multiplier calculation
  calculateExpBoostMultiplier,
  getExpBoostBonusForCharacter,

  // Item use integration
  useExpBoostItem,
  registerEquippedExpBoostItem,
  unregisterEquippedExpBoostItem,

  // Formatting
  formatDuration,
  formatActiveBoosts,
  formatBoostAppliedNotification,
  formatBoostExpiredNotification,

  // Event boosts
  createEventBoost,
  applyEventBoost,

  // Database persistence
  saveBoostsToDatabase,
  loadBoostsFromDatabase,

  // Registration
  registerCharacter,
  unregisterCharacter
};
