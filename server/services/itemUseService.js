/**
 * Item Use Service
 * Handles consuming potions, reading scrolls, and other usable items
 */

const db = require('../database');
const itemPropertiesParser = require('./itemPropertiesParser');

// ============================================
// Constants
// ============================================

// Item types that can be used (consumed)
const USABLE_ITEM_TYPES = [
  'consumable',
  'potion',
  'scroll',
  'food',
  'drink',
  'elixir',
  'tonic',
  'medicine',
  'bandage'
];

// Item types that are single-use (removed after use)
const SINGLE_USE_TYPES = [
  'consumable',
  'potion',
  'scroll',
  'elixir',
  'tonic',
  'medicine',
  'bandage',
  'food',
  'drink'
];

// Item types that have charges (use count before removal)
const CHARGED_TYPES = [
  'wand',
  'staff',
  'artifact'
];

// Cooldown tracking (in-memory for now, could be persisted)
const cooldowns = new Map();

// ============================================
// Helper Functions
// ============================================

/**
 * Check if an item type is usable
 * @param {string} itemType - Item type
 * @returns {boolean} True if usable
 */
function isUsableType(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return false;
  }
  return USABLE_ITEM_TYPES.includes(itemType.toLowerCase());
}

/**
 * Check if an item type is single-use (consumed on use)
 * @param {string} itemType - Item type
 * @returns {boolean} True if single-use
 */
function isSingleUseType(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return false;
  }
  return SINGLE_USE_TYPES.includes(itemType.toLowerCase());
}

/**
 * Check if an item has onUse effects
 * @param {Object} effects - Parsed effects object
 * @returns {boolean} True if has onUse effects
 */
function hasOnUseEffects(effects) {
  if (!effects || typeof effects !== 'object') {
    return false;
  }
  return Boolean(effects.onUse && Array.isArray(effects.onUse) && effects.onUse.length > 0);
}

/**
 * Get cooldown key for a character and item
 * @param {number} characterId - Character ID
 * @param {number} itemId - Item ID
 * @returns {string} Cooldown key
 */
function getCooldownKey(characterId, itemId) {
  return `${characterId}:${itemId}`;
}

/**
 * Check if an item is on cooldown
 * @param {number} characterId - Character ID
 * @param {number} itemId - Item ID
 * @returns {Object} { onCooldown, remainingSeconds }
 */
function checkCooldown(characterId, itemId) {
  const key = getCooldownKey(characterId, itemId);
  const cooldownEnd = cooldowns.get(key);

  if (!cooldownEnd) {
    return { onCooldown: false, remainingSeconds: 0 };
  }

  const now = Date.now();
  if (now >= cooldownEnd) {
    cooldowns.delete(key);
    return { onCooldown: false, remainingSeconds: 0 };
  }

  return {
    onCooldown: true,
    remainingSeconds: Math.ceil((cooldownEnd - now) / 1000)
  };
}

/**
 * Set cooldown for an item
 * @param {number} characterId - Character ID
 * @param {number} itemId - Item ID
 * @param {number} cooldownSeconds - Cooldown duration in seconds
 */
function setCooldown(characterId, itemId, cooldownSeconds) {
  if (cooldownSeconds <= 0) return;

  const key = getCooldownKey(characterId, itemId);
  const cooldownEnd = Date.now() + (cooldownSeconds * 1000);
  cooldowns.set(key, cooldownEnd);
}

/**
 * Clear all cooldowns for a character
 * @param {number} characterId - Character ID
 */
function clearCooldowns(characterId) {
  const prefix = `${characterId}:`;
  for (const key of cooldowns.keys()) {
    if (key.startsWith(prefix)) {
      cooldowns.delete(key);
    }
  }
}

// ============================================
// Item Lookup Functions
// ============================================

/**
 * Find a usable item in character's inventory by name
 * @param {number} characterId - Character ID
 * @param {string} itemName - Item name (partial match)
 * @returns {Promise<Object|null>} Item data or null
 */
async function findUsableItem(characterId, itemName) {
  if (!characterId || !itemName) {
    return null;
  }

  const normalizedName = itemName.toLowerCase().trim();

  // Find items matching the name that are not equipped
  const items = await db.query(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      i.name,
      i.description,
      i.type,
      i.effects_json,
      i.requirements_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.character_id = ? AND inv.equipped = FALSE
    ORDER BY i.name ASC`,
    [characterId]
  );

  // Find best match (exact match first, then starts with, then contains)
  let exactMatch = null;
  let startsWithMatch = null;
  let containsMatch = null;

  for (const item of items) {
    const name = item.name.toLowerCase();

    // Check if item type is usable or has onUse effects
    const effects = itemPropertiesParser.parseEffects(item.effects_json);
    const isUsable = isUsableType(item.type) || hasOnUseEffects(effects.effects);

    if (!isUsable) {
      continue;
    }

    if (name === normalizedName) {
      exactMatch = item;
      break;
    } else if (!startsWithMatch && name.startsWith(normalizedName)) {
      startsWithMatch = item;
    } else if (!containsMatch && name.includes(normalizedName)) {
      containsMatch = item;
    }
  }

  const match = exactMatch || startsWithMatch || containsMatch;

  if (!match) {
    return null;
  }

  return {
    inventoryId: match.inventory_id,
    itemId: match.item_id,
    name: match.name,
    description: match.description,
    type: match.type,
    quantity: match.quantity,
    effectsJson: match.effects_json,
    requirementsJson: match.requirements_json
  };
}

/**
 * Get full item details by inventory ID
 * @param {number} inventoryId - Inventory ID
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Item data or null
 */
async function getItemByInventoryId(inventoryId, characterId) {
  const item = await db.queryOne(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      inv.equipped,
      i.name,
      i.description,
      i.type,
      i.effects_json,
      i.requirements_json,
      i.stats_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return null;
  }

  return {
    inventoryId: item.inventory_id,
    itemId: item.item_id,
    name: item.name,
    description: item.description,
    type: item.type,
    quantity: item.quantity,
    equipped: Boolean(item.equipped),
    effectsJson: item.effects_json,
    requirementsJson: item.requirements_json,
    statsJson: item.stats_json
  };
}

// ============================================
// Effect Application Functions
// ============================================

/**
 * Apply an effect to a character
 * @param {Object} effect - Parsed effect object
 * @param {Object} character - Character data
 * @returns {Object} Result with changes made
 */
function applyEffect(effect, character) {
  const result = {
    applied: true,
    effectType: effect.type,
    changes: []
  };

  switch (effect.type) {
    case 'heal': {
      const currentHealth = character.health || 0;
      const maxHealth = character.max_health || 100;
      // Support percent-based healing (e.g. { type:'heal', percent:100 } = full heal)
      const healAmount = effect.percent != null
        ? Math.round(maxHealth * (effect.percent / 100))
        : (effect.value || 0);
      const newHealth = Math.min(currentHealth + healAmount, maxHealth);
      const actualHeal = newHealth - currentHealth;

      result.changes.push({
        stat: 'health',
        from: currentHealth,
        to: newHealth,
        change: actualHeal
      });
      result.description = effect.percent != null
        ? `Restored ${actualHeal} health (${effect.percent}%)`
        : `Restored ${actualHeal} health`;
      break;
    }

    case 'mana_restore': {
      const manaAmount = effect.value || 0;
      const currentMana = character.mana || 0;
      const maxMana = character.max_mana || 100;
      const newMana = Math.min(currentMana + manaAmount, maxMana);
      const actualRestore = newMana - currentMana;

      result.changes.push({
        stat: 'mana',
        from: currentMana,
        to: newMana,
        change: actualRestore
      });
      result.description = `Restored ${actualRestore} mana`;
      break;
    }

    case 'buff': {
      const stat = effect.stat || 'unknown';
      const value = effect.value || 0;
      const duration = effect.duration || null;

      result.changes.push({
        stat: stat,
        buffValue: value,
        duration: duration,
        type: 'buff'
      });
      result.description = `+${value} ${stat}${duration ? ` for ${duration}s` : ''}`;
      result.buffApplied = true;
      break;
    }

    case 'debuff': {
      const stat = effect.stat || 'unknown';
      const value = effect.value || 0;
      const duration = effect.duration || null;

      result.changes.push({
        stat: stat,
        buffValue: -value,
        duration: duration,
        type: 'debuff'
      });
      result.description = `-${value} ${stat}${duration ? ` for ${duration}s` : ''}`;
      result.debuffApplied = true;
      break;
    }

    case 'damage': {
      const damageAmount = effect.value || 0;
      const damageType = effect.damageType || 'physical';
      const currentHealth = character.health || 0;
      const newHealth = Math.max(0, currentHealth - damageAmount);

      result.changes.push({
        stat: 'health',
        from: currentHealth,
        to: newHealth,
        change: -damageAmount,
        damageType: damageType
      });
      result.description = `Took ${damageAmount} ${damageType} damage`;
      break;
    }

    case 'shield': {
      const shieldAmount = effect.value || 0;
      const duration = effect.duration || 60;

      result.changes.push({
        stat: 'shield',
        value: shieldAmount,
        duration: duration,
        type: 'shield'
      });
      result.description = `Gained ${shieldAmount} point shield for ${duration}s`;
      result.shieldApplied = true;
      break;
    }

    case 'regen': {
      const stat = effect.stat || 'health';
      const value = effect.value || 1;
      const interval = effect.interval || 5;
      const duration = effect.duration || 60;

      result.changes.push({
        stat: stat,
        regenValue: value,
        interval: interval,
        duration: duration,
        type: 'regen'
      });
      result.description = `Regenerate ${value} ${stat} every ${interval}s for ${duration}s`;
      result.regenApplied = true;
      break;
    }

    case 'poison':
    case 'mana_drain': {
      const stat = effect.type === 'poison' ? 'health' : 'mana';
      const value = effect.value || 1;
      const duration = effect.duration || 10;

      result.changes.push({
        stat: stat,
        dotValue: -value,
        duration: duration,
        type: effect.type
      });
      result.description = `${value} ${stat} drain over ${duration}s`;
      result.dotApplied = true;
      break;
    }

    case 'teleport': {
      const targetLocation = effect.target || effect.location;
      result.changes.push({
        type: 'teleport',
        destination: targetLocation
      });
      result.description = `Teleported to ${targetLocation || 'unknown location'}`;
      result.teleportApplied = true;
      break;
    }

    default:
      result.applied = false;
      result.description = `Unknown effect type: ${effect.type}`;
      break;
  }

  return result;
}

/**
 * Apply all onUse effects to a character
 * @param {Array} effects - Array of effect objects
 * @param {Object} character - Character data
 * @returns {Object} Combined results
 */
function applyAllEffects(effects, character) {
  const results = {
    success: true,
    effectsApplied: [],
    totalHealthChange: 0,
    totalManaChange: 0,
    buffsApplied: [],
    descriptions: []
  };

  for (const effect of effects) {
    // Check chance (default 100%)
    const chance = effect.chance !== undefined ? effect.chance : 100;
    if (chance < 100) {
      const roll = Math.random() * 100;
      if (roll > chance) {
        results.descriptions.push(`${effect.type} failed to trigger (${chance}% chance)`);
        continue;
      }
    }

    const result = applyEffect(effect, character);
    results.effectsApplied.push(result);

    if (result.description) {
      results.descriptions.push(result.description);
    }

    // Track health/mana changes
    for (const change of result.changes) {
      if (change.stat === 'health' && change.change !== undefined) {
        results.totalHealthChange += change.change;
      }
      if (change.stat === 'mana' && change.change !== undefined) {
        results.totalManaChange += change.change;
      }
      if (change.type === 'buff' || change.type === 'debuff') {
        results.buffsApplied.push({
          stat: change.stat,
          value: change.buffValue,
          duration: change.duration
        });
      }
    }
  }

  return results;
}

// ============================================
// Core Use Functions
// ============================================

/**
 * Check if an item can be used
 * @param {Object} item - Item data from findUsableItem
 * @param {Object} character - Character data
 * @param {Object} options - Options
 * @returns {Object} { canUse, reasons }
 */
function canUseItem(item, character, options = {}) {
  const result = {
    canUse: true,
    reasons: []
  };

  if (!item) {
    result.canUse = false;
    result.reasons.push('Item not found');
    return result;
  }

  // Check if equipped
  if (item.equipped) {
    result.canUse = false;
    result.reasons.push('Cannot use equipped items - unequip first');
    return result;
  }

  // Parse effects and check for onUse
  const effectsResult = itemPropertiesParser.parseEffects(item.effectsJson);
  const onUseEffects = effectsResult.effects.onUse || [];

  if (!isUsableType(item.type) && onUseEffects.length === 0) {
    result.canUse = false;
    result.reasons.push(`${item.name} cannot be used`);
    return result;
  }

  // Check requirements
  if (item.requirementsJson) {
    const reqResult = itemPropertiesParser.parseRequirements(item.requirementsJson);
    if (reqResult.success) {
      const checkResult = itemPropertiesParser.checkRequirements(
        reqResult.requirements,
        character,
        options
      );
      if (!checkResult.canEquip) {
        result.canUse = false;
        result.reasons.push(...checkResult.unmetRequirements);
      }
    }
  }

  // Check cooldown
  const cooldownCheck = checkCooldown(character.id, item.itemId);
  if (cooldownCheck.onCooldown) {
    result.canUse = false;
    result.reasons.push(`${item.name} is on cooldown (${cooldownCheck.remainingSeconds}s remaining)`);
  }

  return result;
}

/**
 * Use an item from inventory
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory ID
 * @param {number} userId - User ID for validation
 * @returns {Promise<Object>} Use result
 */
async function useItem(characterId, inventoryId, userId = null) {
  // Validate character ownership
  const character = await db.queryOne(
    `SELECT c.id, c.user_id, c.name, c.level, c.class, c.race,
            c.health, c.max_health, c.mana, c.max_mana,
            c.strength, c.agility, c.intelligence,
            c.wisdom, c.constitution, c.charisma
     FROM characters c
     WHERE c.id = ?`,
    [characterId]
  );

  if (!character) {
    return {
      success: false,
      error: 'Character not found',
      errorCode: 'CHARACTER_NOT_FOUND'
    };
  }

  if (userId !== null && character.user_id !== userId) {
    return {
      success: false,
      error: 'Not authorized to use items for this character',
      errorCode: 'FORBIDDEN'
    };
  }

  // Get the item
  const item = await getItemByInventoryId(inventoryId, characterId);

  if (!item) {
    return {
      success: false,
      error: 'Item not found in inventory',
      errorCode: 'ITEM_NOT_FOUND'
    };
  }

  // Check if can use
  const canUseCheck = canUseItem(item, character);
  if (!canUseCheck.canUse) {
    return {
      success: false,
      error: canUseCheck.reasons.join('. '),
      errorCode: 'CANNOT_USE',
      reasons: canUseCheck.reasons
    };
  }

  // Parse effects — prefer effects_json; fall back to stats_json.effects (visual builder format)
  const effectsResult = itemPropertiesParser.parseEffects(item.effectsJson);
  let onUseEffects = effectsResult.effects.onUse || [];

  if (onUseEffects.length === 0 && item.statsJson) {
    const sj = typeof item.statsJson === 'string' ? JSON.parse(item.statsJson) : item.statsJson;
    if (Array.isArray(sj && sj.effects)) {
      // stats_json effects are already in applyEffect-compatible format, wrap as onUse
      onUseEffects = sj.effects.map(e => ({ ...e, trigger: 'onUse' }));
    }
  }

  // If no onUse effects, check if it's a simple consumable
  if (onUseEffects.length === 0 && isUsableType(item.type)) {
    // Simple consumable with no effects - just consume it
    await consumeItem(characterId, inventoryId, 1);

    return {
      success: true,
      itemName: item.name,
      itemType: item.type,
      consumed: true,
      message: `You use ${item.name}.`,
      effectsApplied: []
    };
  }

  // Apply effects
  const applicationResult = applyAllEffects(onUseEffects, character);

  // Update character stats in database
  const updates = [];
  const params = [];

  // Apply immediate health/mana changes
  if (applicationResult.totalHealthChange !== 0) {
    // Get max health (assume 100 if not set, could be from character stats)
    const maxHealth = character.max_health || 100;
    const newHealth = Math.min(
      Math.max(0, character.health + applicationResult.totalHealthChange),
      maxHealth
    );
    updates.push('health = ?');
    params.push(newHealth);
  }

  if (applicationResult.totalManaChange !== 0) {
    const maxMana = character.max_mana || 100;
    const newMana = Math.min(
      Math.max(0, character.mana + applicationResult.totalManaChange),
      maxMana
    );
    updates.push('mana = ?');
    params.push(newMana);
  }

  // Apply stat updates
  if (updates.length > 0) {
    params.push(characterId);
    await db.query(
      `UPDATE characters SET ${updates.join(', ')} WHERE id = ?`,
      params
    );
  }

  // Set cooldown if any effect has one
  let maxCooldown = 0;
  for (const effect of onUseEffects) {
    if (effect.cooldown && effect.cooldown > maxCooldown) {
      maxCooldown = effect.cooldown;
    }
  }
  if (maxCooldown > 0) {
    setCooldown(characterId, item.itemId, maxCooldown);
  }

  // Consume the item if single-use
  if (isSingleUseType(item.type)) {
    await consumeItem(characterId, inventoryId, 1);
  }

  return {
    success: true,
    itemName: item.name,
    itemType: item.type,
    consumed: isSingleUseType(item.type),
    remainingQuantity: isSingleUseType(item.type) ? item.quantity - 1 : item.quantity,
    effectsApplied: applicationResult.effectsApplied,
    descriptions: applicationResult.descriptions,
    healthChange: applicationResult.totalHealthChange,
    manaChange: applicationResult.totalManaChange,
    buffsApplied: applicationResult.buffsApplied,
    cooldown: maxCooldown > 0 ? maxCooldown : null,
    message: buildUseMessage(item.name, applicationResult)
  };
}

/**
 * Consume (reduce quantity or remove) an item
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory ID
 * @param {number} quantity - Quantity to consume
 * @returns {Promise<Object>} Result
 */
async function consumeItem(characterId, inventoryId, quantity = 1) {
  const item = await db.queryOne(
    'SELECT id, quantity FROM inventory WHERE id = ? AND character_id = ?',
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'NOT_FOUND'
    };
  }

  if (item.quantity <= quantity) {
    // Remove the item entirely
    await db.query('DELETE FROM inventory WHERE id = ?', [inventoryId]);
    return {
      success: true,
      removed: true,
      quantityConsumed: item.quantity
    };
  } else {
    // Reduce quantity
    await db.query(
      'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
      [quantity, inventoryId]
    );
    return {
      success: true,
      removed: false,
      quantityConsumed: quantity,
      remainingQuantity: item.quantity - quantity
    };
  }
}

/**
 * Build a use message from effect results
 * @param {string} itemName - Name of item used
 * @param {Object} effectResult - Result from applyAllEffects
 * @returns {string} Message
 */
function buildUseMessage(itemName, effectResult) {
  const parts = [`You use ${itemName}.`];

  if (effectResult.descriptions.length > 0) {
    parts.push(effectResult.descriptions.join('. ') + '.');
  }

  return parts.join(' ');
}

// ============================================
// Use By Name Function
// ============================================

/**
 * Use an item by name
 * @param {number} characterId - Character ID
 * @param {string} itemName - Item name to find and use
 * @param {number} userId - User ID for validation
 * @returns {Promise<Object>} Use result
 */
async function useItemByName(characterId, itemName, userId = null) {
  const item = await findUsableItem(characterId, itemName);

  if (!item) {
    return {
      success: false,
      error: `You don't have "${itemName}" or it cannot be used.`,
      errorCode: 'NOT_FOUND'
    };
  }

  return useItem(characterId, item.inventoryId, userId);
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get all usable items in character's inventory
 * @param {number} characterId - Character ID
 * @returns {Promise<Array>} Array of usable items
 */
async function getUsableItems(characterId) {
  const items = await db.query(
    `SELECT
      inv.id AS inventory_id,
      inv.item_id,
      inv.quantity,
      i.name,
      i.description,
      i.type,
      i.effects_json
    FROM inventory inv
    JOIN items i ON inv.item_id = i.id
    WHERE inv.character_id = ? AND inv.equipped = FALSE
    ORDER BY i.name ASC`,
    [characterId]
  );

  const usableItems = [];

  for (const item of items) {
    const effects = itemPropertiesParser.parseEffects(item.effects_json);
    const isUsable = isUsableType(item.type) || hasOnUseEffects(effects.effects);

    if (isUsable) {
      // Check cooldown
      const cooldownCheck = checkCooldown(characterId, item.item_id);

      usableItems.push({
        inventoryId: item.inventory_id,
        itemId: item.item_id,
        name: item.name,
        description: item.description,
        type: item.type,
        quantity: item.quantity,
        onCooldown: cooldownCheck.onCooldown,
        cooldownRemaining: cooldownCheck.remainingSeconds
      });
    }
  }

  return usableItems;
}

/**
 * Get remaining cooldown for an item
 * @param {number} characterId - Character ID
 * @param {number} itemId - Item ID
 * @returns {Object} Cooldown info
 */
function getCooldownRemaining(characterId, itemId) {
  return checkCooldown(characterId, itemId);
}

/**
 * Clear a specific item cooldown (admin function)
 * @param {number} characterId - Character ID
 * @param {number} itemId - Item ID
 */
function clearItemCooldown(characterId, itemId) {
  const key = getCooldownKey(characterId, itemId);
  cooldowns.delete(key);
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  USABLE_ITEM_TYPES,
  SINGLE_USE_TYPES,
  CHARGED_TYPES,

  // Type check functions
  isUsableType,
  isSingleUseType,
  hasOnUseEffects,

  // Cooldown functions
  checkCooldown,
  setCooldown,
  clearCooldowns,
  getCooldownRemaining,
  clearItemCooldown,

  // Item lookup functions
  findUsableItem,
  getItemByInventoryId,
  getUsableItems,

  // Effect functions
  applyEffect,
  applyAllEffects,

  // Core use functions
  canUseItem,
  useItem,
  useItemByName,
  consumeItem
};
