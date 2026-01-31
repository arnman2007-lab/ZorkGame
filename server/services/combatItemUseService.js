/**
 * Combat Item Use Service
 * Handles using items (potions, scrolls, etc.) during combat
 * Integrates with combatStateManager and itemUseService
 */

const combatInitiationService = require('./combatInitiationService');
const combatStateManager = require('./combatStateManager');
const itemUseService = require('./itemUseService');
const db = require('../database');

// ============================================
// Constants
// ============================================

/**
 * Item types that can be used in combat
 */
const COMBAT_USABLE_TYPES = [
  'potion',
  'scroll',
  'consumable',
  'elixir',
  'tonic',
  'bandage'
];

/**
 * Item types that are "quick use" (don't end turn)
 * Most items end the player's turn when used
 */
const QUICK_USE_TYPES = [
  // Currently all combat items end the turn
  // Future: instant items like "Quick Potion" could be added here
];

/**
 * Combat item use result codes
 */
const USE_RESULT_CODES = {
  SUCCESS: 'success',
  NOT_IN_COMBAT: 'not_in_combat',
  NOT_YOUR_TURN: 'not_your_turn',
  COMBAT_ENDED: 'combat_ended',
  ITEM_NOT_FOUND: 'item_not_found',
  ITEM_NOT_USABLE: 'item_not_usable',
  ITEM_NOT_COMBAT_USABLE: 'item_not_combat_usable',
  ON_COOLDOWN: 'on_cooldown',
  REQUIREMENTS_NOT_MET: 'requirements_not_met'
};

// ============================================
// Helper Functions
// ============================================

/**
 * Check if an item type can be used in combat
 * @param {string} itemType - Item type
 * @returns {boolean} True if can be used in combat
 */
function isCombatUsableType(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return false;
  }
  return COMBAT_USABLE_TYPES.includes(itemType.toLowerCase());
}

/**
 * Check if an item type is quick use (doesn't end turn)
 * @param {string} itemType - Item type
 * @returns {boolean} True if quick use
 */
function isQuickUseType(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return false;
  }
  return QUICK_USE_TYPES.includes(itemType.toLowerCase());
}

/**
 * Get character data for combat item use
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacterForCombat(characterId) {
  const character = await db.queryOne(
    `SELECT c.id, c.user_id, c.name, c.level, c.class, c.race,
            c.health, c.mana, c.max_health, c.max_mana,
            c.strength, c.agility, c.intelligence,
            c.wisdom, c.constitution, c.charisma
     FROM characters c
     WHERE c.id = ?`,
    [characterId]
  );

  return character;
}

// ============================================
// Combat Item Use Validation
// ============================================

/**
 * Validate that a character can use items in combat
 * @param {number} characterId - Character ID
 * @returns {Object} Validation result
 */
function validateCombatItemUse(characterId) {
  // Check if in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      valid: false,
      error: 'You are not in combat.',
      errorCode: USE_RESULT_CODES.NOT_IN_COMBAT
    };
  }

  // Check combat state
  if (combat.state === combatStateManager.COMBAT_STATES.COMPLETED) {
    return {
      valid: false,
      error: 'Combat has ended.',
      errorCode: USE_RESULT_CODES.COMBAT_ENDED,
      combatId: combat.id
    };
  }

  // Check if it's the player's turn
  if (!combatStateManager.isPlayerTurn(combat.id, characterId)) {
    return {
      valid: false,
      error: `It is not your turn. Waiting for ${combat.npc.npcName} to act.`,
      errorCode: USE_RESULT_CODES.NOT_YOUR_TURN,
      combatId: combat.id
    };
  }

  return {
    valid: true,
    combat: combat,
    combatId: combat.id
  };
}

/**
 * Validate that a specific item can be used in combat
 * @param {Object} item - Item data
 * @returns {Object} Validation result
 */
function validateItemForCombat(item) {
  if (!item) {
    return {
      valid: false,
      error: 'Item not found in inventory.',
      errorCode: USE_RESULT_CODES.ITEM_NOT_FOUND
    };
  }

  // Check if item type is usable at all
  if (!itemUseService.isUsableType(item.type)) {
    return {
      valid: false,
      error: `${item.name} cannot be used.`,
      errorCode: USE_RESULT_CODES.ITEM_NOT_USABLE
    };
  }

  // Check if item type is combat-usable
  if (!isCombatUsableType(item.type)) {
    return {
      valid: false,
      error: `${item.name} cannot be used during combat.`,
      errorCode: USE_RESULT_CODES.ITEM_NOT_COMBAT_USABLE
    };
  }

  return {
    valid: true,
    item: item
  };
}

// ============================================
// Core Combat Item Use Functions
// ============================================

/**
 * Use an item during combat by name
 * @param {number} characterId - Character ID
 * @param {string} itemName - Name of item to use
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} Use result
 */
async function useItemInCombat(characterId, itemName, options = {}) {
  // Validate combat state
  const combatValidation = validateCombatItemUse(characterId);
  if (!combatValidation.valid) {
    return {
      success: false,
      error: combatValidation.error,
      errorCode: combatValidation.errorCode,
      combatId: combatValidation.combatId
    };
  }

  const combat = combatValidation.combat;

  // Find the item in inventory
  const item = await itemUseService.findUsableItem(characterId, itemName);

  // Validate item for combat use
  const itemValidation = validateItemForCombat(item);
  if (!itemValidation.valid) {
    return {
      success: false,
      error: itemValidation.error,
      errorCode: itemValidation.errorCode,
      combatId: combat.id
    };
  }

  // Get character data for use validation
  const character = await getCharacterForCombat(characterId);
  if (!character) {
    return {
      success: false,
      error: 'Character not found.',
      errorCode: 'CHARACTER_NOT_FOUND',
      combatId: combat.id
    };
  }

  // Check if item can be used (cooldown, requirements, etc.)
  const canUseCheck = itemUseService.canUseItem(item, character);
  if (!canUseCheck.canUse) {
    return {
      success: false,
      error: canUseCheck.reasons.join('. '),
      errorCode: USE_RESULT_CODES.REQUIREMENTS_NOT_MET,
      reasons: canUseCheck.reasons,
      combatId: combat.id
    };
  }

  // Use the item via itemUseService
  const useResult = await itemUseService.useItem(characterId, item.inventoryId, options.userId);

  if (!useResult.success) {
    return {
      ...useResult,
      combatId: combat.id,
      inCombat: true
    };
  }

  // Update combat state with new health/mana if applicable
  if (useResult.healthChange && useResult.healthChange !== 0) {
    const newHealth = Math.min(
      combat.player.maxHealth,
      combat.player.currentHealth + useResult.healthChange
    );
    combatStateManager.updateHealth(combat.id, 'player', newHealth);
  }

  if (useResult.manaChange && useResult.manaChange !== 0) {
    const newMana = Math.min(
      combat.player.maxMana || 100,
      (combat.player.currentMana || 0) + useResult.manaChange
    );
    combatStateManager.updateMana(combat.id, 'player', newMana);
  }

  // Log the item use in combat
  combatStateManager.addLogEntry(combat.id, {
    type: 'item_use',
    actor: 'player',
    itemName: item.name,
    itemType: item.type,
    effects: useResult.descriptions || [],
    healthChange: useResult.healthChange || 0,
    manaChange: useResult.manaChange || 0
  });

  // Check if this is a quick-use item (doesn't end turn)
  const endsTurn = !isQuickUseType(item.type);

  // If item use ends turn, advance to NPC turn
  if (endsTurn) {
    combatStateManager.advanceTurn(combat.id);
  }

  return {
    success: true,
    itemName: item.name,
    itemType: item.type,
    consumed: useResult.consumed,
    remainingQuantity: useResult.remainingQuantity,
    effectsApplied: useResult.effectsApplied,
    descriptions: useResult.descriptions,
    healthChange: useResult.healthChange || 0,
    manaChange: useResult.manaChange || 0,
    buffsApplied: useResult.buffsApplied || [],
    message: useResult.message,
    combatId: combat.id,
    inCombat: true,
    endsTurn: endsTurn,
    turnAdvanced: endsTurn
  };
}

/**
 * Get list of items usable in current combat
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result with usable items
 */
async function getCombatUsableItems(characterId) {
  // Check if in combat
  const combat = combatInitiationService.getCharacterCombat(characterId);
  if (!combat) {
    return {
      success: false,
      error: 'You are not in combat.',
      errorCode: USE_RESULT_CODES.NOT_IN_COMBAT,
      items: []
    };
  }

  // Get all usable items from inventory
  const allUsableItems = await itemUseService.getUsableItems(characterId);

  // Filter to only combat-usable items
  const combatUsableItems = allUsableItems.filter(item =>
    isCombatUsableType(item.type)
  );

  return {
    success: true,
    items: combatUsableItems,
    combatId: combat.id,
    inCombat: true,
    isPlayerTurn: combatStateManager.isPlayerTurn(combat.id, characterId)
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Format combat item use result for display
 * @param {Object} result - Use result
 * @returns {string} Formatted message
 */
function formatCombatItemUseResult(result) {
  if (!result.success) {
    return result.error || 'Failed to use item.';
  }

  const lines = [];

  // Main use message
  lines.push(`You use ${result.itemName}.`);

  // Effect descriptions
  if (result.descriptions && result.descriptions.length > 0) {
    for (const desc of result.descriptions) {
      lines.push(`  ${desc}`);
    }
  }

  // Health/mana changes
  if (result.healthChange > 0) {
    lines.push(`  Restored ${result.healthChange} health.`);
  } else if (result.healthChange < 0) {
    lines.push(`  Lost ${Math.abs(result.healthChange)} health.`);
  }

  if (result.manaChange > 0) {
    lines.push(`  Restored ${result.manaChange} mana.`);
  } else if (result.manaChange < 0) {
    lines.push(`  Lost ${Math.abs(result.manaChange)} mana.`);
  }

  // Consumption message
  if (result.consumed) {
    if (result.remainingQuantity > 0) {
      lines.push(`  (${result.remainingQuantity} remaining)`);
    } else {
      lines.push(`  (None remaining)`);
    }
  }

  // Turn advancement
  if (result.turnAdvanced) {
    lines.push('');
    lines.push('Your turn ends.');
  }

  return lines.join('\n');
}

/**
 * Format combat usable items list
 * @param {Object} result - Result from getCombatUsableItems
 * @returns {string} Formatted list
 */
function formatCombatUsableItemsList(result) {
  if (!result.success) {
    return result.error || 'Unable to list items.';
  }

  if (result.items.length === 0) {
    return 'You have no items that can be used in combat.';
  }

  const lines = ['=== Combat Usable Items ==='];

  for (const item of result.items) {
    let line = `  ${item.name}`;

    if (item.quantity > 1) {
      line += ` (x${item.quantity})`;
    }

    if (item.onCooldown) {
      line += ` [Cooldown: ${item.cooldownRemaining}s]`;
    }

    // Add type hint
    line += ` [${item.type}]`;

    lines.push(line);
  }

  if (!result.isPlayerTurn) {
    lines.push('');
    lines.push('(Wait for your turn to use items)');
  }

  return lines.join('\n');
}

/**
 * Get full output for combat item use including combat status
 * @param {Object} result - Use result
 * @returns {string} Full formatted output
 */
function getFullCombatItemUseOutput(result) {
  const useOutput = formatCombatItemUseResult(result);

  if (!result.success || !result.combatId) {
    return useOutput;
  }

  // Get updated combat status
  const combat = combatInitiationService.getCombatById(result.combatId);
  if (!combat) {
    return useOutput;
  }

  const lines = [useOutput, ''];

  // Show updated stats
  lines.push(`Your HP: ${combat.player.currentHealth}/${combat.player.maxHealth}`);
  if (combat.player.currentMana !== undefined) {
    lines.push(`Your MP: ${combat.player.currentMana}/${combat.player.maxMana}`);
  }
  lines.push(`${combat.npc.npcName} HP: ${combat.npc.currentHealth}/${combat.npc.maxHealth}`);

  // Turn indicator
  if (result.turnAdvanced) {
    lines.push('');
    lines.push(`${combat.npc.npcName} prepares to attack...`);
  }

  return lines.join('\n');
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  COMBAT_USABLE_TYPES,
  QUICK_USE_TYPES,
  USE_RESULT_CODES,

  // Validation functions
  isCombatUsableType,
  isQuickUseType,
  validateCombatItemUse,
  validateItemForCombat,

  // Core functions
  useItemInCombat,
  getCombatUsableItems,

  // Formatting functions
  formatCombatItemUseResult,
  formatCombatUsableItemsList,
  getFullCombatItemUseOutput
};
