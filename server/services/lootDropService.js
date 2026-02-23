/**
 * Loot Drop Generator Service
 * Handles loot table definitions and random loot generation for NPCs
 */

const db = require('../database');
const itemSpawningService = require('./itemSpawningService');

// Rarity tiers with drop rate modifiers
const RARITY_TIERS = {
  COMMON: 'common',
  UNCOMMON: 'uncommon',
  RARE: 'rare',
  EPIC: 'epic',
  LEGENDARY: 'legendary'
};

// Default drop chance modifiers by rarity
const RARITY_MODIFIERS = {
  [RARITY_TIERS.COMMON]: 1.0,
  [RARITY_TIERS.UNCOMMON]: 0.5,
  [RARITY_TIERS.RARE]: 0.2,
  [RARITY_TIERS.EPIC]: 0.05,
  [RARITY_TIERS.LEGENDARY]: 0.01
};

// Drop result types
const DROP_RESULT_TYPES = {
  ITEM: 'item',
  CURRENCY: 'currency',
  NOTHING: 'nothing'
};

// Loot table entry structure:
// {
//   itemId: number,          // ID of item to drop
//   dropChance: number,      // Base chance to drop (0-100)
//   minQuantity: number,     // Minimum quantity (default 1)
//   maxQuantity: number,     // Maximum quantity (default 1)
//   rarity: string,          // Rarity tier (optional)
//   conditions: object       // Future: conditional drops (level req, etc.)
// }

/**
 * Parse a loot table from JSON (supports string or object)
 * @param {string|Array|Object} lootData - Loot table data
 * @returns {Array} Parsed loot table entries
 */
function parseLootTable(lootData) {
  if (!lootData) {
    return [];
  }

  // Handle string JSON
  if (typeof lootData === 'string') {
    try {
      lootData = JSON.parse(lootData);
    } catch (e) {
      return [];
    }
  }

  // Handle object with items array
  if (lootData && typeof lootData === 'object' && !Array.isArray(lootData)) {
    if (lootData.items && Array.isArray(lootData.items)) {
      return lootData.items.map(normalizeEntry);
    }
    // Single item object
    return [normalizeEntry(lootData)];
  }

  // Handle array directly
  if (Array.isArray(lootData)) {
    return lootData.map(normalizeEntry);
  }

  return [];
}

/**
 * Normalize a loot table entry with defaults
 * @param {Object} entry - Raw loot entry
 * @returns {Object} Normalized entry
 */
function normalizeEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return null;
  }

  // Handle dropChance - must check for undefined/null explicitly since 0 is valid
  let dropChance = 100;
  if (entry.dropChance !== undefined && entry.dropChance !== null) {
    dropChance = parseFloat(entry.dropChance);
  } else if (entry.drop_chance !== undefined && entry.drop_chance !== null) {
    dropChance = parseFloat(entry.drop_chance);
  }

  // Handle minQuantity - 0 is not valid, so || works
  const minQuantity = parseInt(entry.minQuantity || entry.min_quantity || 1, 10);

  // Handle maxQuantity - 0 is not valid, so || works
  const maxQuantity = parseInt(entry.maxQuantity || entry.max_quantity || 1, 10);

  return {
    itemId: entry.itemId || entry.item_id || null,
    dropChance,
    minQuantity,
    maxQuantity,
    rarity: entry.rarity || RARITY_TIERS.COMMON,
    conditions: entry.conditions || null
  };
}

/**
 * Get effective drop chance after applying modifiers
 * @param {number} baseChance - Base drop chance (0-100)
 * @param {string} rarity - Rarity tier
 * @param {Object} modifiers - Additional modifiers
 * @returns {number} Effective drop chance (0-100)
 */
function getEffectiveDropChance(baseChance, rarity = RARITY_TIERS.COMMON, modifiers = {}) {
  let chance = baseChance;

  // Apply rarity modifier
  const rarityMod = RARITY_MODIFIERS[rarity] || 1.0;
  chance *= rarityMod;

  // Apply luck modifier if provided
  if (modifiers.luck && typeof modifiers.luck === 'number') {
    chance *= (1 + modifiers.luck / 100);
  }

  // Apply bonus drop rate if provided
  if (modifiers.bonusDropRate && typeof modifiers.bonusDropRate === 'number') {
    chance *= (1 + modifiers.bonusDropRate / 100);
  }

  // Clamp to 0-100
  return Math.min(100, Math.max(0, chance));
}

/**
 * Roll for a random quantity within a range
 * @param {number} min - Minimum quantity
 * @param {number} max - Maximum quantity
 * @returns {number} Random quantity
 */
function rollQuantity(min = 1, max = 1) {
  min = Math.max(1, Math.floor(min));
  max = Math.max(min, Math.floor(max));
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Roll for drop success based on chance
 * @param {number} chance - Drop chance percentage (0-100)
 * @returns {boolean} True if drop succeeds
 */
function rollDrop(chance) {
  if (chance <= 0) return false;
  if (chance >= 100) return true;
  return Math.random() * 100 < chance;
}

/**
 * Check if entry conditions are met
 * @param {Object} conditions - Condition requirements
 * @param {Object} context - Context for condition checking
 * @returns {boolean} True if conditions are met
 */
function checkConditions(conditions, context = {}) {
  if (!conditions || typeof conditions !== 'object') {
    return true; // No conditions = always valid
  }

  // Check minimum player level
  if (conditions.minLevel && context.playerLevel) {
    if (context.playerLevel < conditions.minLevel) {
      return false;
    }
  }

  // Check maximum player level
  if (conditions.maxLevel && context.playerLevel) {
    if (context.playerLevel > conditions.maxLevel) {
      return false;
    }
  }

  // Check required quest completion (future)
  if (conditions.requiresQuest && context.completedQuests) {
    if (!context.completedQuests.includes(conditions.requiresQuest)) {
      return false;
    }
  }

  // Check first kill bonus (future)
  if (conditions.firstKillOnly && context.previousKills) {
    if (context.previousKills > 0) {
      return false;
    }
  }

  return true;
}

/**
 * Generate loot from a loot table
 * @param {Array} lootTable - Array of loot table entries
 * @param {Object} options - Generation options
 * @param {Object} options.modifiers - Drop rate modifiers
 * @param {Object} options.context - Context for condition checking
 * @param {number} options.maxDrops - Maximum number of items to drop
 * @param {boolean} options.guaranteedDrop - Ensure at least one item drops
 * @returns {Array} Array of dropped items { itemId, quantity }
 */
function generateLoot(lootTable, options = {}) {
  const {
    modifiers = {},
    context = {},
    maxDrops = Infinity,
    guaranteedDrop = false
  } = options;

  const drops = [];
  const table = parseLootTable(lootTable);

  if (table.length === 0) {
    return drops;
  }

  // Filter entries that meet conditions
  const validEntries = table.filter(entry =>
    entry && entry.itemId && checkConditions(entry.conditions, context)
  );

  if (validEntries.length === 0) {
    return drops;
  }

  // Roll for each entry
  for (const entry of validEntries) {
    if (drops.length >= maxDrops) {
      break;
    }

    const effectiveChance = getEffectiveDropChance(
      entry.dropChance,
      entry.rarity,
      modifiers
    );

    if (rollDrop(effectiveChance)) {
      const quantity = rollQuantity(entry.minQuantity, entry.maxQuantity);
      drops.push({
        itemId: entry.itemId,
        quantity,
        rarity: entry.rarity
      });
    }
  }

  // Handle guaranteed drop if enabled and nothing dropped
  if (guaranteedDrop && drops.length === 0 && validEntries.length > 0) {
    // Sort by drop chance (highest first) and pick from top entries
    const sortedEntries = [...validEntries].sort((a, b) =>
      getEffectiveDropChance(b.dropChance, b.rarity, modifiers) -
      getEffectiveDropChance(a.dropChance, a.rarity, modifiers)
    );

    const fallback = sortedEntries[0];
    const quantity = rollQuantity(fallback.minQuantity, fallback.maxQuantity);
    drops.push({
      itemId: fallback.itemId,
      quantity,
      rarity: fallback.rarity,
      guaranteed: true
    });
  }

  return drops;
}

/**
 * Generate currency drop amount
 * @param {Object} currencyConfig - Currency drop configuration
 * @param {number} currencyConfig.minCopper - Minimum copper
 * @param {number} currencyConfig.maxCopper - Maximum copper
 * @param {number} currencyConfig.dropChance - Chance to drop currency
 * @param {Object} modifiers - Drop rate modifiers
 * @returns {number} Copper amount (0 if no drop)
 */
function generateCurrencyDrop(currencyConfig, modifiers = {}) {
  if (!currencyConfig || typeof currencyConfig !== 'object') {
    return 0;
  }

  const {
    minCopper = 0,
    maxCopper = 0,
    dropChance = 100
  } = currencyConfig;

  if (minCopper <= 0 && maxCopper <= 0) {
    return 0;
  }

  const effectiveChance = getEffectiveDropChance(dropChance, RARITY_TIERS.COMMON, modifiers);

  if (!rollDrop(effectiveChance)) {
    return 0;
  }

  return rollQuantity(Math.max(0, minCopper), Math.max(0, maxCopper));
}

/**
 * Get NPC by ID with loot table data
 * @param {number} npcId - NPC ID
 * @returns {Promise<Object|null>} NPC data or null
 */
async function getNpcById(npcId) {
  if (!npcId || typeof npcId !== 'number' || npcId <= 0) {
    return null;
  }

  let npc;
  try {
    npc = await db.queryOne(
      `SELECT id, location_id, name, description, dialogue_json, shop_inventory_json, is_hostile
       FROM npcs WHERE id = ?`,
      [npcId]
    );
  } catch (e) {
    return null;
  }

  if (!npc) {
    return null;
  }

  // Parse JSON fields
  if (typeof npc.dialogue_json === 'string') {
    try {
      npc.dialogue_json = JSON.parse(npc.dialogue_json);
    } catch (e) {
      npc.dialogue_json = null;
    }
  }

  if (typeof npc.shop_inventory_json === 'string') {
    try {
      npc.shop_inventory_json = JSON.parse(npc.shop_inventory_json);
    } catch (e) {
      npc.shop_inventory_json = null;
    }
  }

  return npc;
}

/**
 * Get loot table for an NPC (from dialogue_json.lootTable or default)
 * @param {number} npcId - NPC ID
 * @returns {Promise<Object>} Loot configuration
 */
async function getNpcLootConfig(npcId) {
  const npc = await getNpcById(npcId);

  if (!npc) {
    return { items: [], currency: null };
  }

  // Extract loot config from dialogue_json (or future dedicated field)
  const dialogueData = npc.dialogue_json || {};
  const lootConfig = dialogueData.loot || dialogueData.lootTable || {};

  return {
    npcId: npc.id,
    npcName: npc.name,
    items: lootConfig.items || [],
    currency: lootConfig.currency || null,
    guaranteedDrop: lootConfig.guaranteedDrop || false,
    maxDrops: lootConfig.maxDrops || Infinity
  };
}

/**
 * Generate loot drops for a defeated NPC
 * @param {number} npcId - Defeated NPC ID
 * @param {Object} options - Generation options
 * @param {Object} options.modifiers - Drop rate modifiers
 * @param {Object} options.context - Context (player level, etc.)
 * @returns {Promise<Object>} Generated loot result
 */
async function generateNpcLoot(npcId, options = {}) {
  const {
    modifiers = {},
    context = {}
  } = options;

  const lootConfig = await getNpcLootConfig(npcId);

  if (!lootConfig.npcId) {
    return {
      success: false,
      error: 'NPC not found',
      errorCode: 'NPC_NOT_FOUND',
      items: [],
      currency: 0
    };
  }

  // Generate item drops
  const items = generateLoot(lootConfig.items, {
    modifiers,
    context,
    maxDrops: lootConfig.maxDrops,
    guaranteedDrop: lootConfig.guaranteedDrop
  });

  // Generate currency drop
  const currency = generateCurrencyDrop(lootConfig.currency, modifiers);

  return {
    success: true,
    npcId: lootConfig.npcId,
    npcName: lootConfig.npcName,
    items,
    currency,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0)
  };
}

/**
 * Generate and spawn loot at a location (for corpse loot)
 * @param {number} npcId - Defeated NPC ID
 * @param {number} locationId - Location to spawn loot
 * @param {Object} options - Generation options
 * @returns {Promise<Object>} Spawn result
 */
async function generateAndSpawnLoot(npcId, locationId, options = {}) {
  const lootResult = await generateNpcLoot(npcId, options);

  if (!lootResult.success) {
    return lootResult;
  }

  if (lootResult.items.length === 0 && lootResult.currency === 0) {
    return {
      ...lootResult,
      spawned: [],
      spawnFailed: [],
      message: 'No loot dropped'
    };
  }

  const spawned = [];
  const spawnFailed = [];

  // Spawn items to location
  for (const drop of lootResult.items) {
    const spawnResult = await itemSpawningService.spawnToLocation(
      locationId,
      drop.itemId,
      drop.quantity,
      {
        source: itemSpawningService.SPAWN_SOURCES.NPC_LOOT,
        sourceId: npcId
      }
    );

    if (spawnResult.success) {
      spawned.push({
        itemId: drop.itemId,
        itemName: spawnResult.itemName,
        quantity: drop.quantity,
        rarity: drop.rarity
      });
    } else {
      spawnFailed.push({
        itemId: drop.itemId,
        quantity: drop.quantity,
        error: spawnResult.error
      });
    }
  }

  return {
    ...lootResult,
    locationId,
    spawned,
    spawnFailed,
    message: spawned.length > 0 ? 'Loot spawned successfully' : 'Failed to spawn loot'
  };
}

/**
 * Generate and add loot directly to a character's inventory
 * @param {number} npcId - Defeated NPC ID
 * @param {number} characterId - Character to receive loot
 * @param {Object} options - Generation options
 * @returns {Promise<Object>} Result
 */
async function generateAndGrantLoot(npcId, characterId, options = {}) {
  const lootResult = await generateNpcLoot(npcId, options);

  if (!lootResult.success) {
    return lootResult;
  }

  if (lootResult.items.length === 0 && lootResult.currency === 0) {
    return {
      ...lootResult,
      granted: [],
      grantFailed: [],
      message: 'No loot dropped'
    };
  }

  const granted = [];
  const grantFailed = [];

  // Add items to inventory
  for (const drop of lootResult.items) {
    const spawnResult = await itemSpawningService.spawnToInventory(
      characterId,
      drop.itemId,
      drop.quantity,
      {
        source: itemSpawningService.SPAWN_SOURCES.NPC_LOOT,
        sourceId: npcId,
        checkWeight: true // Respect weight limits for auto-loot
      }
    );

    if (spawnResult.success) {
      granted.push({
        itemId: drop.itemId,
        itemName: spawnResult.itemName,
        quantity: drop.quantity,
        rarity: drop.rarity
      });
    } else {
      grantFailed.push({
        itemId: drop.itemId,
        quantity: drop.quantity,
        error: spawnResult.error
      });
    }
  }

  return {
    ...lootResult,
    characterId,
    granted,
    grantFailed,
    message: granted.length > 0 ? 'Loot added to inventory' : 'Failed to grant loot'
  };
}

/**
 * Create a loot table entry
 * @param {number} itemId - Item ID
 * @param {Object} config - Entry configuration
 * @returns {Object} Loot table entry
 */
function createLootEntry(itemId, config = {}) {
  return {
    itemId,
    dropChance: config.dropChance ?? 100,
    minQuantity: config.minQuantity ?? 1,
    maxQuantity: config.maxQuantity ?? 1,
    rarity: config.rarity ?? RARITY_TIERS.COMMON,
    conditions: config.conditions ?? null
  };
}

/**
 * Create a currency drop configuration
 * @param {number} minCopper - Minimum copper
 * @param {number} maxCopper - Maximum copper
 * @param {number} dropChance - Drop chance (0-100)
 * @returns {Object} Currency config
 */
function createCurrencyConfig(minCopper, maxCopper, dropChance = 100) {
  return {
    minCopper: Math.max(0, minCopper),
    maxCopper: Math.max(0, maxCopper),
    dropChance: Math.min(100, Math.max(0, dropChance))
  };
}

/**
 * Create a complete loot table configuration
 * @param {Array} entries - Array of loot entries
 * @param {Object} options - Table options
 * @returns {Object} Complete loot table config
 */
function createLootTable(entries = [], options = {}) {
  return {
    items: entries,
    currency: options.currency || null,
    guaranteedDrop: options.guaranteedDrop || false,
    maxDrops: options.maxDrops || Infinity
  };
}

/**
 * Format loot drops for display
 * @param {Array} drops - Array of dropped items
 * @param {number} currency - Currency dropped
 * @returns {string} Formatted loot string
 */
function formatLootDrops(drops, currency = 0) {
  const lines = [];

  if (drops.length === 0 && currency === 0) {
    return 'Nothing dropped.';
  }

  if (drops.length > 0) {
    for (const drop of drops) {
      const name = drop.itemName || `Item #${drop.itemId}`;
      const qty = drop.quantity > 1 ? ` x${drop.quantity}` : '';
      const rarity = drop.rarity && drop.rarity !== RARITY_TIERS.COMMON
        ? ` [${drop.rarity}]`
        : '';
      lines.push(`  - ${name}${qty}${rarity}`);
    }
  }

  if (currency > 0) {
    lines.push(`  - ${currency} copper`);
  }

  return 'Loot:\n' + lines.join('\n');
}

/**
 * Validate a loot table configuration
 * @param {Object} lootTable - Loot table to validate
 * @returns {Object} Validation result
 */
function validateLootTable(lootTable) {
  const errors = [];
  const warnings = [];
  const table = parseLootTable(lootTable);

  if (table.length === 0) {
    warnings.push('Loot table is empty');
    return { valid: true, errors, warnings };
  }

  for (let i = 0; i < table.length; i++) {
    const entry = table[i];

    if (!entry) {
      errors.push(`Entry ${i}: Invalid entry`);
      continue;
    }

    if (!entry.itemId || typeof entry.itemId !== 'number' || entry.itemId <= 0) {
      errors.push(`Entry ${i}: Missing or invalid itemId`);
    }

    if (entry.dropChance < 0 || entry.dropChance > 100) {
      errors.push(`Entry ${i}: dropChance must be 0-100, got ${entry.dropChance}`);
    }

    if (entry.minQuantity < 1) {
      errors.push(`Entry ${i}: minQuantity must be >= 1, got ${entry.minQuantity}`);
    }

    if (entry.maxQuantity < entry.minQuantity) {
      errors.push(`Entry ${i}: maxQuantity (${entry.maxQuantity}) < minQuantity (${entry.minQuantity})`);
    }

    if (entry.rarity && !Object.values(RARITY_TIERS).includes(entry.rarity)) {
      warnings.push(`Entry ${i}: Unknown rarity "${entry.rarity}"`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    entryCount: table.length
  };
}

module.exports = {
  // Constants
  RARITY_TIERS,
  RARITY_MODIFIERS,
  DROP_RESULT_TYPES,

  // Core functions
  parseLootTable,
  normalizeEntry,
  getEffectiveDropChance,
  rollQuantity,
  rollDrop,
  checkConditions,
  generateLoot,
  generateCurrencyDrop,

  // NPC functions
  getNpcById,
  getNpcLootConfig,
  generateNpcLoot,
  generateAndSpawnLoot,
  generateAndGrantLoot,

  // Builder functions
  createLootEntry,
  createCurrencyConfig,
  createLootTable,

  // Utility functions
  formatLootDrops,
  validateLootTable
};
