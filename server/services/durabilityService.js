/**
 * Durability Service
 * Handles item decay and durability management for equipment
 */

const db = require('../database');

// ============================================
// Constants
// ============================================

// Durability thresholds
const DURABILITY_THRESHOLDS = {
  PERFECT: 100,      // 100% - item in perfect condition
  GOOD: 75,          // 75%+ - item in good condition
  FAIR: 50,          // 50%+ - item showing wear
  POOR: 25,          // 25%+ - item in poor condition
  BROKEN: 0          // 0% - item is broken
};

// Condition names for display
const CONDITION_NAMES = {
  perfect: 'Perfect',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  broken: 'Broken'
};

// Default durability values
const DEFAULT_MAX_DURABILITY = 100;
const DEFAULT_DURABILITY_LOSS_RATE = 1.0;

// Item types that can have durability
const DURABLE_ITEM_TYPES = [
  'weapon',
  'sword',
  'dagger',
  'axe',
  'mace',
  'staff',
  'wand',
  'bow',
  'two_handed_sword',
  'two_handed_axe',
  'shield',
  'helmet',
  'hat',
  'crown',
  'hood',
  'armor',
  'robe',
  'chainmail',
  'leather',
  'gloves',
  'gauntlets',
  'bracers',
  'pants',
  'leggings',
  'greaves',
  'boots',
  'shoes',
  'sandals',
  'necklace',
  'amulet',
  'pendant',
  'ring',
  'cloak',
  'cape',
  'belt',
  'sash'
];

// Durability loss triggers
const DURABILITY_TRIGGERS = {
  COMBAT_ATTACK: 'combat_attack',   // Using weapon to attack
  COMBAT_DEFEND: 'combat_defend',   // Taking damage while wearing armor
  COMBAT_BLOCK: 'combat_block',     // Blocking with shield
  ITEM_USE: 'item_use',             // Using a usable item with durability
  TIME_DECAY: 'time_decay'          // Natural decay over time
};

// ============================================
// Helper Functions
// ============================================

/**
 * Check if an item type can have durability
 * @param {string} itemType - Item type
 * @returns {boolean} True if can have durability
 */
function canHaveDurability(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return false;
  }
  return DURABLE_ITEM_TYPES.includes(itemType.toLowerCase());
}

/**
 * Calculate durability percentage
 * @param {number} current - Current durability
 * @param {number} max - Maximum durability
 * @returns {number} Percentage (0-100)
 */
function calculateDurabilityPercent(current, max) {
  if (!max || max <= 0) {
    return 100; // Indestructible items are always at 100%
  }
  if (current === null || current === undefined) {
    return 100; // Uninitialized items are at full durability
  }
  return Math.round((current / max) * 100);
}

/**
 * Get condition name based on durability percentage
 * @param {number} percent - Durability percentage
 * @returns {string} Condition name
 */
function getCondition(percent) {
  if (percent >= DURABILITY_THRESHOLDS.PERFECT) return 'perfect';
  if (percent >= DURABILITY_THRESHOLDS.GOOD) return 'good';
  if (percent >= DURABILITY_THRESHOLDS.FAIR) return 'fair';
  if (percent >= DURABILITY_THRESHOLDS.POOR) return 'poor';
  return 'broken';
}

/**
 * Get display name for a condition
 * @param {string} condition - Condition key
 * @returns {string} Display name
 */
function getConditionDisplayName(condition) {
  return CONDITION_NAMES[condition] || 'Unknown';
}

/**
 * Check if an item is broken (0 durability)
 * @param {number} current - Current durability
 * @param {number} max - Maximum durability
 * @returns {boolean} True if broken
 */
function isBroken(current, max) {
  if (!max || max <= 0) {
    return false; // Indestructible items cannot break
  }
  return current <= 0;
}

/**
 * Calculate durability loss amount
 * @param {number} baseLoss - Base durability loss
 * @param {number} lossRate - Item's durability loss rate multiplier
 * @returns {number} Actual durability loss
 */
function calculateDurabilityLoss(baseLoss, lossRate = DEFAULT_DURABILITY_LOSS_RATE) {
  return Math.ceil(baseLoss * lossRate);
}

// ============================================
// Item Durability Functions
// ============================================

/**
 * Parse inventory item with durability info
 * @param {Object} item - Raw item from database
 * @returns {Object} Parsed item with durability data
 */
function parseItemWithDurability(item) {
  if (!item) return null;

  const maxDurability = item.max_durability || null;
  const currentDurability = item.durability_initialized
    ? item.current_durability
    : maxDurability;

  const percent = calculateDurabilityPercent(currentDurability, maxDurability);
  const condition = getCondition(percent);

  return {
    inventoryId: item.inventory_id || item.id,
    itemId: item.item_id,
    name: item.name,
    type: item.type,
    quantity: item.quantity || 1,
    equipped: Boolean(item.equipped),
    equipmentSlot: item.equipment_slot,
    durability: {
      current: currentDurability,
      max: maxDurability,
      percent,
      condition,
      conditionName: getConditionDisplayName(condition),
      isIndestructible: maxDurability === null,
      isBroken: isBroken(currentDurability, maxDurability),
      durabilityLossRate: parseFloat(item.durability_loss_rate) || DEFAULT_DURABILITY_LOSS_RATE
    }
  };
}

/**
 * Get durability info for an inventory item
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory entry ID
 * @returns {Promise<Object|null>} Durability info or null
 */
async function getItemDurability(characterId, inventoryId) {
  const item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.current_durability, inv.durability_initialized,
            i.name, i.type, i.max_durability, i.durability_loss_rate
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  return item ? parseItemWithDurability(item) : null;
}

/**
 * Get all equipped items with durability info
 * @param {number} characterId - Character ID
 * @returns {Promise<Array>} Array of items with durability info
 */
async function getEquippedItemsDurability(characterId) {
  const items = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.current_durability, inv.durability_initialized,
            i.name, i.type, i.max_durability, i.durability_loss_rate
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = TRUE`,
    [characterId]
  );

  return items.map(parseItemWithDurability);
}

/**
 * Get items that need repair (below a certain threshold)
 * @param {number} characterId - Character ID
 * @param {number} threshold - Percentage threshold (default 25%)
 * @returns {Promise<Array>} Array of items needing repair
 */
async function getItemsNeedingRepair(characterId, threshold = 25) {
  const items = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.current_durability, inv.durability_initialized,
            i.name, i.type, i.max_durability, i.durability_loss_rate
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
       AND i.max_durability IS NOT NULL
       AND inv.durability_initialized = TRUE
       AND (inv.current_durability * 100.0 / i.max_durability) <= ?
     ORDER BY (inv.current_durability * 100.0 / i.max_durability) ASC`,
    [characterId, threshold]
  );

  return items.map(parseItemWithDurability);
}

// ============================================
// Durability Modification Functions
// ============================================

/**
 * Initialize durability for an inventory item
 * @param {number} inventoryId - Inventory entry ID
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function initializeDurability(inventoryId, characterId) {
  // Get item info
  const item = await db.queryOne(
    `SELECT inv.id, inv.durability_initialized, inv.current_durability,
            i.max_durability
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'NOT_FOUND'
    };
  }

  if (item.durability_initialized) {
    return {
      success: true,
      alreadyInitialized: true,
      currentDurability: item.current_durability,
      maxDurability: item.max_durability
    };
  }

  // Initialize durability to max
  const maxDurability = item.max_durability;

  await db.query(
    `UPDATE inventory
     SET current_durability = ?, durability_initialized = TRUE
     WHERE id = ?`,
    [maxDurability, inventoryId]
  );

  return {
    success: true,
    alreadyInitialized: false,
    currentDurability: maxDurability,
    maxDurability: maxDurability
  };
}

/**
 * Reduce durability on an item
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory entry ID
 * @param {number} amount - Amount to reduce
 * @param {string} trigger - What triggered the durability loss
 * @returns {Promise<Object>} Result with new durability status
 */
async function reduceDurability(characterId, inventoryId, amount, trigger = DURABILITY_TRIGGERS.ITEM_USE) {
  if (amount <= 0) {
    return {
      success: true,
      noChange: true,
      message: 'No durability loss'
    };
  }

  // Get current item state
  const item = await db.queryOne(
    `SELECT inv.id, inv.current_durability, inv.durability_initialized,
            i.name, i.max_durability, i.durability_loss_rate
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'NOT_FOUND'
    };
  }

  // Check if item is indestructible
  if (item.max_durability === null) {
    return {
      success: true,
      noChange: true,
      indestructible: true,
      message: `${item.name} is indestructible`
    };
  }

  // Initialize durability if needed
  let currentDurability = item.current_durability;
  if (!item.durability_initialized) {
    currentDurability = item.max_durability;
    await db.query(
      `UPDATE inventory SET durability_initialized = TRUE, current_durability = ?
       WHERE id = ?`,
      [currentDurability, inventoryId]
    );
  }

  // Calculate actual loss
  const lossRate = parseFloat(item.durability_loss_rate) || DEFAULT_DURABILITY_LOSS_RATE;
  const actualLoss = calculateDurabilityLoss(amount, lossRate);

  // Calculate new durability
  const previousDurability = currentDurability;
  const newDurability = Math.max(0, currentDurability - actualLoss);

  // Update database
  await db.query(
    `UPDATE inventory SET current_durability = ? WHERE id = ?`,
    [newDurability, inventoryId]
  );

  const previousPercent = calculateDurabilityPercent(previousDurability, item.max_durability);
  const newPercent = calculateDurabilityPercent(newDurability, item.max_durability);
  const previousCondition = getCondition(previousPercent);
  const newCondition = getCondition(newPercent);
  const conditionChanged = previousCondition !== newCondition;
  const nowBroken = newDurability <= 0;

  return {
    success: true,
    itemName: item.name,
    trigger,
    durabilityLost: actualLoss,
    previous: {
      durability: previousDurability,
      percent: previousPercent,
      condition: previousCondition
    },
    current: {
      durability: newDurability,
      max: item.max_durability,
      percent: newPercent,
      condition: newCondition,
      conditionName: getConditionDisplayName(newCondition)
    },
    conditionChanged,
    nowBroken,
    message: buildDurabilityMessage(item.name, newPercent, conditionChanged, nowBroken, newCondition)
  };
}

/**
 * Reduce durability on equipped weapon(s) after an attack
 * @param {number} characterId - Character ID
 * @param {number} baseLoss - Base durability loss (default 1)
 * @returns {Promise<Object>} Result
 */
async function reduceCombatAttackDurability(characterId, baseLoss = 1) {
  // Get equipped weapons (main_hand, off_hand if weapon)
  const weapons = await db.query(
    `SELECT inv.id AS inventory_id, inv.equipment_slot
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
       AND inv.equipped = TRUE
       AND inv.equipment_slot IN ('main_hand', 'off_hand')
       AND i.type NOT IN ('shield')`,
    [characterId]
  );

  const results = [];
  for (const weapon of weapons) {
    const result = await reduceDurability(
      characterId,
      weapon.inventory_id,
      baseLoss,
      DURABILITY_TRIGGERS.COMBAT_ATTACK
    );
    results.push({
      slot: weapon.equipment_slot,
      ...result
    });
  }

  return {
    success: true,
    weaponsAffected: results.length,
    results
  };
}

/**
 * Reduce durability on equipped armor after taking damage
 * @param {number} characterId - Character ID
 * @param {number} baseLoss - Base durability loss (default 1)
 * @returns {Promise<Object>} Result
 */
async function reduceCombatDefendDurability(characterId, baseLoss = 1) {
  // Get all equipped armor pieces
  const armorSlots = ['head', 'chest', 'hands', 'legs', 'feet'];

  const armor = await db.query(
    `SELECT inv.id AS inventory_id, inv.equipment_slot
     FROM inventory inv
     WHERE inv.character_id = ?
       AND inv.equipped = TRUE
       AND inv.equipment_slot IN (?)`,
    [characterId, armorSlots]
  );

  const results = [];
  for (const piece of armor) {
    const result = await reduceDurability(
      characterId,
      piece.inventory_id,
      baseLoss,
      DURABILITY_TRIGGERS.COMBAT_DEFEND
    );
    results.push({
      slot: piece.equipment_slot,
      ...result
    });
  }

  return {
    success: true,
    armorAffected: results.length,
    results
  };
}

/**
 * Reduce durability on equipped shield after blocking
 * @param {number} characterId - Character ID
 * @param {number} baseLoss - Base durability loss (default 1)
 * @returns {Promise<Object>} Result
 */
async function reduceCombatBlockDurability(characterId, baseLoss = 1) {
  // Get equipped shield (off_hand with shield type)
  const shield = await db.queryOne(
    `SELECT inv.id AS inventory_id
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
       AND inv.equipped = TRUE
       AND inv.equipment_slot = 'off_hand'
       AND i.type = 'shield'`,
    [characterId]
  );

  if (!shield) {
    return {
      success: true,
      noShield: true,
      message: 'No shield equipped'
    };
  }

  return reduceDurability(
    characterId,
    shield.inventory_id,
    baseLoss,
    DURABILITY_TRIGGERS.COMBAT_BLOCK
  );
}

// ============================================
// Repair Functions
// ============================================

/**
 * Repair an item fully
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory entry ID
 * @returns {Promise<Object>} Result
 */
async function repairItem(characterId, inventoryId) {
  // Get item info
  const item = await db.queryOne(
    `SELECT inv.id, inv.current_durability, inv.durability_initialized,
            i.name, i.max_durability
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'NOT_FOUND'
    };
  }

  if (item.max_durability === null) {
    return {
      success: false,
      error: `${item.name} is indestructible and does not need repair`,
      errorCode: 'INDESTRUCTIBLE'
    };
  }

  const previousDurability = item.durability_initialized
    ? item.current_durability
    : item.max_durability;

  // Repair to max
  await db.query(
    `UPDATE inventory
     SET current_durability = ?, durability_initialized = TRUE
     WHERE id = ?`,
    [item.max_durability, inventoryId]
  );

  const repaired = item.max_durability - previousDurability;

  return {
    success: true,
    itemName: item.name,
    previous: {
      durability: previousDurability,
      percent: calculateDurabilityPercent(previousDurability, item.max_durability)
    },
    current: {
      durability: item.max_durability,
      max: item.max_durability,
      percent: 100
    },
    durabilityRestored: repaired,
    message: repaired > 0
      ? `${item.name} has been fully repaired (+${repaired} durability).`
      : `${item.name} is already at full durability.`
  };
}

/**
 * Repair an item partially
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory entry ID
 * @param {number} amount - Amount to repair
 * @returns {Promise<Object>} Result
 */
async function repairItemPartial(characterId, inventoryId, amount) {
  if (amount <= 0) {
    return {
      success: false,
      error: 'Repair amount must be positive',
      errorCode: 'INVALID_AMOUNT'
    };
  }

  // Get item info
  const item = await db.queryOne(
    `SELECT inv.id, inv.current_durability, inv.durability_initialized,
            i.name, i.max_durability
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found',
      errorCode: 'NOT_FOUND'
    };
  }

  if (item.max_durability === null) {
    return {
      success: false,
      error: `${item.name} is indestructible and does not need repair`,
      errorCode: 'INDESTRUCTIBLE'
    };
  }

  const previousDurability = item.durability_initialized
    ? item.current_durability
    : item.max_durability;

  const newDurability = Math.min(previousDurability + amount, item.max_durability);
  const actualRepair = newDurability - previousDurability;

  await db.query(
    `UPDATE inventory
     SET current_durability = ?, durability_initialized = TRUE
     WHERE id = ?`,
    [newDurability, inventoryId]
  );

  return {
    success: true,
    itemName: item.name,
    previous: {
      durability: previousDurability,
      percent: calculateDurabilityPercent(previousDurability, item.max_durability)
    },
    current: {
      durability: newDurability,
      max: item.max_durability,
      percent: calculateDurabilityPercent(newDurability, item.max_durability)
    },
    durabilityRestored: actualRepair,
    message: actualRepair > 0
      ? `${item.name} has been repaired (+${actualRepair} durability).`
      : `${item.name} is already at full durability.`
  };
}

/**
 * Repair all equipped items
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Result
 */
async function repairAllEquipped(characterId) {
  const items = await db.query(
    `SELECT inv.id AS inventory_id
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
       AND inv.equipped = TRUE
       AND i.max_durability IS NOT NULL`,
    [characterId]
  );

  const results = [];
  let totalRestored = 0;

  for (const item of items) {
    const result = await repairItem(characterId, item.inventory_id);
    if (result.success && result.durabilityRestored > 0) {
      results.push(result);
      totalRestored += result.durabilityRestored;
    }
  }

  return {
    success: true,
    itemsRepaired: results.length,
    totalDurabilityRestored: totalRestored,
    results,
    message: results.length > 0
      ? `Repaired ${results.length} item(s), restored ${totalRestored} total durability.`
      : 'All equipment is already at full durability.'
  };
}

// ============================================
// Formatting Functions
// ============================================

/**
 * Build durability loss message
 * @param {string} itemName - Item name
 * @param {number} percent - Current durability percentage
 * @param {boolean} conditionChanged - Whether condition changed
 * @param {boolean} nowBroken - Whether item is now broken
 * @param {string} condition - Current condition
 * @returns {string} Message
 */
function buildDurabilityMessage(itemName, percent, conditionChanged, nowBroken, condition) {
  if (nowBroken) {
    return `${itemName} has broken and is no longer usable!`;
  }
  if (conditionChanged) {
    return `${itemName} is now in ${getConditionDisplayName(condition)} condition (${percent}% durability).`;
  }
  return null; // No message for minor durability loss
}

/**
 * Format durability display string
 * @param {number} current - Current durability
 * @param {number} max - Maximum durability
 * @returns {string} Formatted string
 */
function formatDurability(current, max) {
  if (max === null || max === undefined) {
    return 'Indestructible';
  }
  const percent = calculateDurabilityPercent(current, max);
  const condition = getCondition(percent);
  return `${current}/${max} (${getConditionDisplayName(condition)})`;
}

/**
 * Format durability bar (visual representation)
 * @param {number} current - Current durability
 * @param {number} max - Maximum durability
 * @param {number} length - Bar length (default 10)
 * @returns {string} Visual bar
 */
function formatDurabilityBar(current, max, length = 10) {
  if (max === null || max === undefined) {
    return '[INDESTRUCTIBLE]';
  }

  const percent = calculateDurabilityPercent(current, max);
  const filled = Math.round((percent / 100) * length);
  const empty = length - filled;

  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${percent}%`;
}

// ============================================
// Exports
// ============================================

module.exports = {
  // Constants
  DURABILITY_THRESHOLDS,
  CONDITION_NAMES,
  DEFAULT_MAX_DURABILITY,
  DEFAULT_DURABILITY_LOSS_RATE,
  DURABLE_ITEM_TYPES,
  DURABILITY_TRIGGERS,

  // Helper functions
  canHaveDurability,
  calculateDurabilityPercent,
  getCondition,
  getConditionDisplayName,
  isBroken,
  calculateDurabilityLoss,

  // Item parsing
  parseItemWithDurability,

  // Item durability queries
  getItemDurability,
  getEquippedItemsDurability,
  getItemsNeedingRepair,

  // Durability modification
  initializeDurability,
  reduceDurability,
  reduceCombatAttackDurability,
  reduceCombatDefendDurability,
  reduceCombatBlockDurability,

  // Repair functions
  repairItem,
  repairItemPartial,
  repairAllEquipped,

  // Formatting functions
  formatDurability,
  formatDurabilityBar
};
