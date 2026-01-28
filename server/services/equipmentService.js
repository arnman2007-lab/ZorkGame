/**
 * Equipment Service
 * Handles equipping and unequipping items on characters
 */

const db = require('../database');
const inventoryService = require('./inventoryService');
const itemPropertiesParser = require('./itemPropertiesParser');

// ============================================
// Equipment Slot Constants
// ============================================

// Valid equipment slots
const EQUIPMENT_SLOTS = {
  MAIN_HAND: 'main_hand',
  OFF_HAND: 'off_hand',
  HEAD: 'head',
  CHEST: 'chest',
  HANDS: 'hands',
  LEGS: 'legs',
  FEET: 'feet',
  NECK: 'neck',
  RING_1: 'ring_1',
  RING_2: 'ring_2',
  BACK: 'back',
  WAIST: 'waist'
};

// Human-readable slot names
const SLOT_DISPLAY_NAMES = {
  main_hand: 'Main Hand',
  off_hand: 'Off Hand',
  head: 'Head',
  chest: 'Chest',
  hands: 'Hands',
  legs: 'Legs',
  feet: 'Feet',
  neck: 'Neck',
  ring_1: 'Ring (Left)',
  ring_2: 'Ring (Right)',
  back: 'Back',
  waist: 'Waist'
};

// Map item types to allowed slots
const ITEM_TYPE_TO_SLOTS = {
  weapon: ['main_hand', 'off_hand'],
  sword: ['main_hand', 'off_hand'],
  dagger: ['main_hand', 'off_hand'],
  axe: ['main_hand', 'off_hand'],
  mace: ['main_hand', 'off_hand'],
  staff: ['main_hand'],
  wand: ['main_hand'],
  bow: ['main_hand'],
  shield: ['off_hand'],
  helmet: ['head'],
  hat: ['head'],
  crown: ['head'],
  hood: ['head'],
  armor: ['chest'],
  robe: ['chest'],
  chainmail: ['chest'],
  leather: ['chest'],
  gloves: ['hands'],
  gauntlets: ['hands'],
  bracers: ['hands'],
  pants: ['legs'],
  leggings: ['legs'],
  greaves: ['legs'],
  boots: ['feet'],
  shoes: ['feet'],
  sandals: ['feet'],
  necklace: ['neck'],
  amulet: ['neck'],
  pendant: ['neck'],
  ring: ['ring_1', 'ring_2'],
  cloak: ['back'],
  cape: ['back'],
  belt: ['waist'],
  sash: ['waist']
};

// Two-handed weapon types (occupy both main_hand and off_hand)
const TWO_HANDED_TYPES = ['staff', 'bow', 'two_handed_sword', 'two_handed_axe'];

// ============================================
// Helper Functions
// ============================================

/**
 * Check if a slot name is valid
 * @param {string} slot - Slot name to validate
 * @returns {boolean} True if valid slot
 */
function isValidSlot(slot) {
  if (!slot || typeof slot !== 'string') {
    return false;
  }
  return Object.values(EQUIPMENT_SLOTS).includes(slot.toLowerCase());
}

/**
 * Get the display name for a slot
 * @param {string} slot - Slot name
 * @returns {string} Display name
 */
function getSlotDisplayName(slot) {
  if (!slot) return 'Unknown';
  return SLOT_DISPLAY_NAMES[slot.toLowerCase()] || slot;
}

/**
 * Get valid slots for an item type
 * @param {string} itemType - Item type
 * @returns {Array<string>} Array of valid slot names
 */
function getSlotsForItemType(itemType) {
  if (!itemType || typeof itemType !== 'string') {
    return [];
  }
  return ITEM_TYPE_TO_SLOTS[itemType.toLowerCase()] || [];
}

/**
 * Check if an item type can be equipped in a specific slot
 * @param {string} itemType - Item type
 * @param {string} slot - Slot to check
 * @returns {boolean} True if item can be equipped in slot
 */
function canEquipInSlot(itemType, slot) {
  const validSlots = getSlotsForItemType(itemType);
  return validSlots.includes(slot.toLowerCase());
}

/**
 * Check if an item type is two-handed
 * @param {string} itemType - Item type
 * @returns {boolean} True if two-handed
 */
function isTwoHanded(itemType) {
  if (!itemType) return false;
  return TWO_HANDED_TYPES.includes(itemType.toLowerCase());
}

/**
 * Parse inventory item with full item details
 * @param {Object} item - Raw item from database
 * @returns {Object} Parsed item
 */
function parseEquipmentItem(item) {
  if (!item) return null;

  // Parse JSON fields
  let stats = null;
  let effects = null;
  let requirements = null;

  try {
    stats = typeof item.stats_json === 'string'
      ? JSON.parse(item.stats_json)
      : item.stats_json || null;
  } catch (e) {
    stats = null;
  }

  try {
    effects = typeof item.effects_json === 'string'
      ? JSON.parse(item.effects_json)
      : item.effects_json || null;
  } catch (e) {
    effects = null;
  }

  try {
    requirements = typeof item.requirements_json === 'string'
      ? JSON.parse(item.requirements_json)
      : item.requirements_json || null;
  } catch (e) {
    requirements = null;
  }

  return {
    inventoryId: item.inventory_id || item.id,
    itemId: item.item_id,
    name: item.name,
    description: item.description,
    type: item.type,
    quantity: item.quantity || 1,
    equipped: Boolean(item.equipped),
    equipmentSlot: item.equipment_slot,
    slotPosition: item.slot_position,
    weight: parseFloat(item.weight) || 0,
    valueCopperEach: item.value_copper || 0,
    stats,
    effects,
    requirements
  };
}

// ============================================
// Core Equipment Functions
// ============================================

/**
 * Get item currently equipped in a slot
 * @param {number} characterId - Character ID
 * @param {string} slot - Equipment slot
 * @returns {Promise<Object|null>} Equipped item or null
 */
async function getItemInSlot(characterId, slot) {
  if (!isValidSlot(slot)) {
    return null;
  }

  const item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper,
            i.stats_json, i.effects_json, i.requirements_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipment_slot = ?`,
    [characterId, slot.toLowerCase()]
  );

  return item ? parseEquipmentItem(item) : null;
}

/**
 * Get all equipped items for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Object with items keyed by slot
 */
async function getAllEquippedItems(characterId) {
  const items = await db.query(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper,
            i.stats_json, i.effects_json, i.requirements_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = TRUE`,
    [characterId]
  );

  const equipped = {};
  for (const item of items) {
    const parsed = parseEquipmentItem(item);
    if (parsed.equipmentSlot) {
      equipped[parsed.equipmentSlot] = parsed;
    }
  }

  return equipped;
}

/**
 * Get character data for requirement checking
 * @param {number} characterId - Character ID
 * @returns {Promise<Object|null>} Character data
 */
async function getCharacterData(characterId) {
  const character = await db.queryOne(
    `SELECT id, user_id, name, race, class, level,
            strength, agility, intelligence, wisdom, constitution, charisma
     FROM characters WHERE id = ?`,
    [characterId]
  );

  return character;
}

/**
 * Get character skills for requirement checking
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Skills object keyed by skill name
 */
async function getCharacterSkills(characterId) {
  const skills = await db.query(
    'SELECT skill_name, skill_level FROM skills WHERE character_id = ?',
    [characterId]
  );

  const skillsObj = {};
  for (const skill of skills) {
    skillsObj[skill.skill_name.toLowerCase()] = skill.skill_level;
  }
  return skillsObj;
}

/**
 * Get completed quests for requirement checking
 * @param {number} characterId - Character ID
 * @returns {Promise<Array<number>>} Array of completed quest IDs
 */
async function getCompletedQuests(characterId) {
  const quests = await db.query(
    `SELECT quest_id FROM character_quests
     WHERE character_id = ? AND status = 'completed'`,
    [characterId]
  );

  return quests.map(q => q.quest_id);
}

/**
 * Check if a character can equip an item
 * @param {number} characterId - Character ID
 * @param {Object} item - Item to check (parsed)
 * @param {string} targetSlot - Target equipment slot
 * @returns {Promise<Object>} Result with canEquip and reasons
 */
async function canEquipItem(characterId, item, targetSlot) {
  const result = {
    canEquip: true,
    reasons: []
  };

  // Check if item type can go in slot
  const validSlots = getSlotsForItemType(item.type);
  if (validSlots.length === 0) {
    result.canEquip = false;
    result.reasons.push(`${item.name} cannot be equipped`);
    return result;
  }

  if (!validSlots.includes(targetSlot.toLowerCase())) {
    result.canEquip = false;
    result.reasons.push(`${item.name} cannot be equipped in ${getSlotDisplayName(targetSlot)}`);
    return result;
  }

  // Check requirements if item has them
  if (item.requirements) {
    const parsedReqs = itemPropertiesParser.parseRequirements(item.requirements);

    if (parsedReqs.success && itemPropertiesParser.hasRequirements(parsedReqs.requirements)) {
      const character = await getCharacterData(characterId);
      const skills = await getCharacterSkills(characterId);
      const completedQuests = await getCompletedQuests(characterId);

      const reqCheck = itemPropertiesParser.checkRequirements(
        parsedReqs.requirements,
        character,
        { skills, completedQuests }
      );

      if (!reqCheck.canEquip) {
        result.canEquip = false;
        result.reasons.push(...reqCheck.unmetRequirements);
      }
    }
  }

  return result;
}

/**
 * Equip an item from inventory
 * @param {number} characterId - Character ID
 * @param {number} inventoryId - Inventory entry ID
 * @param {string} targetSlot - Target equipment slot (optional, auto-detect if not provided)
 * @param {number} userId - User ID for ownership validation
 * @returns {Promise<Object>} Result with success status and details
 */
async function equipItem(characterId, inventoryId, targetSlot = null, userId = null) {
  // Get the inventory item
  const item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.character_id, inv.item_id, inv.quantity,
            inv.equipped, inv.equipment_slot, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper,
            i.stats_json, i.effects_json, i.requirements_json,
            c.user_id
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     JOIN characters c ON inv.character_id = c.id
     WHERE inv.id = ? AND inv.character_id = ?`,
    [inventoryId, characterId]
  );

  if (!item) {
    return {
      success: false,
      error: 'Item not found in inventory',
      errorCode: 'NOT_FOUND'
    };
  }

  // Ownership validation if userId provided
  if (userId !== null && item.user_id !== userId) {
    return {
      success: false,
      error: 'Not authorized to equip items for this character',
      errorCode: 'FORBIDDEN'
    };
  }

  // Check if already equipped
  if (item.equipped) {
    return {
      success: false,
      error: `${item.name} is already equipped`,
      errorCode: 'ALREADY_EQUIPPED'
    };
  }

  const parsedItem = parseEquipmentItem(item);

  // Determine target slot
  const validSlots = getSlotsForItemType(parsedItem.type);

  if (validSlots.length === 0) {
    return {
      success: false,
      error: `${parsedItem.name} cannot be equipped`,
      errorCode: 'NOT_EQUIPPABLE'
    };
  }

  // If no target slot specified, use first available valid slot
  let slot = targetSlot ? targetSlot.toLowerCase() : null;

  if (!slot) {
    // Find first empty slot for this item type
    for (const validSlot of validSlots) {
      const existing = await getItemInSlot(characterId, validSlot);
      if (!existing) {
        slot = validSlot;
        break;
      }
    }
    // If all slots occupied, use the first valid slot (will swap)
    if (!slot) {
      slot = validSlots[0];
    }
  }

  // Validate slot
  if (!isValidSlot(slot)) {
    return {
      success: false,
      error: `${slot} is not a valid equipment slot`,
      errorCode: 'INVALID_SLOT'
    };
  }

  // Check if item can be equipped in this slot
  const canEquipResult = await canEquipItem(characterId, parsedItem, slot);
  if (!canEquipResult.canEquip) {
    return {
      success: false,
      error: canEquipResult.reasons[0] || 'Cannot equip item',
      errorCode: 'CANNOT_EQUIP',
      reasons: canEquipResult.reasons
    };
  }

  // Check for existing item in slot
  const existingItem = await getItemInSlot(characterId, slot);
  let unequippedItem = null;

  // Use transaction
  await db.query('START TRANSACTION');

  try {
    // If slot is occupied, unequip existing item first
    if (existingItem) {
      await db.query(
        `UPDATE inventory SET equipped = FALSE, equipment_slot = NULL
         WHERE id = ?`,
        [existingItem.inventoryId]
      );
      unequippedItem = existingItem;
    }

    // Handle two-handed weapons
    if (isTwoHanded(parsedItem.type)) {
      // Clear off-hand if equipping to main hand
      if (slot === EQUIPMENT_SLOTS.MAIN_HAND) {
        const offHandItem = await getItemInSlot(characterId, EQUIPMENT_SLOTS.OFF_HAND);
        if (offHandItem) {
          await db.query(
            `UPDATE inventory SET equipped = FALSE, equipment_slot = NULL
             WHERE id = ?`,
            [offHandItem.inventoryId]
          );
          // Note: In a real game you might want to return both unequipped items
        }
      }
    }

    // Equip the new item
    await db.query(
      `UPDATE inventory SET equipped = TRUE, equipment_slot = ?
       WHERE id = ?`,
      [slot, inventoryId]
    );

    await db.query('COMMIT');

    return {
      success: true,
      equipped: {
        inventoryId,
        itemId: parsedItem.itemId,
        itemName: parsedItem.name,
        slot,
        slotDisplayName: getSlotDisplayName(slot)
      },
      unequipped: unequippedItem ? {
        inventoryId: unequippedItem.inventoryId,
        itemId: unequippedItem.itemId,
        itemName: unequippedItem.name,
        slot: unequippedItem.equipmentSlot
      } : null,
      message: unequippedItem
        ? `You equip ${parsedItem.name} in ${getSlotDisplayName(slot)}, replacing ${unequippedItem.name}.`
        : `You equip ${parsedItem.name} in ${getSlotDisplayName(slot)}.`
    };
  } catch (error) {
    await db.query('ROLLBACK');
    return {
      success: false,
      error: 'Failed to equip item',
      errorCode: 'EQUIP_FAILED',
      details: error.message
    };
  }
}

/**
 * Unequip an item
 * @param {number} characterId - Character ID
 * @param {string|number} slotOrInventoryId - Either slot name or inventory ID
 * @param {number} userId - User ID for ownership validation
 * @returns {Promise<Object>} Result with success status
 */
async function unequipItem(characterId, slotOrInventoryId, userId = null) {
  let item;

  // Determine if we're looking up by slot or inventory ID
  if (typeof slotOrInventoryId === 'string' && isValidSlot(slotOrInventoryId)) {
    // Lookup by slot
    item = await db.queryOne(
      `SELECT inv.id AS inventory_id, inv.character_id, inv.item_id, inv.quantity,
              inv.equipped, inv.equipment_slot, inv.slot_position,
              i.name, i.description, i.type,
              c.user_id
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       JOIN characters c ON inv.character_id = c.id
       WHERE inv.character_id = ? AND inv.equipment_slot = ?`,
      [characterId, slotOrInventoryId.toLowerCase()]
    );
  } else {
    // Lookup by inventory ID
    const inventoryId = parseInt(slotOrInventoryId, 10);
    if (isNaN(inventoryId)) {
      return {
        success: false,
        error: 'Invalid slot or inventory ID',
        errorCode: 'VALIDATION_ERROR'
      };
    }

    item = await db.queryOne(
      `SELECT inv.id AS inventory_id, inv.character_id, inv.item_id, inv.quantity,
              inv.equipped, inv.equipment_slot, inv.slot_position,
              i.name, i.description, i.type,
              c.user_id
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       JOIN characters c ON inv.character_id = c.id
       WHERE inv.id = ? AND inv.character_id = ?`,
      [inventoryId, characterId]
    );
  }

  if (!item) {
    return {
      success: false,
      error: 'No item found in that slot',
      errorCode: 'NOT_FOUND'
    };
  }

  // Ownership validation
  if (userId !== null && item.user_id !== userId) {
    return {
      success: false,
      error: 'Not authorized to unequip items for this character',
      errorCode: 'FORBIDDEN'
    };
  }

  if (!item.equipped) {
    return {
      success: false,
      error: `${item.name} is not equipped`,
      errorCode: 'NOT_EQUIPPED'
    };
  }

  const slot = item.equipment_slot;

  // Unequip
  await db.query(
    `UPDATE inventory SET equipped = FALSE, equipment_slot = NULL
     WHERE id = ?`,
    [item.inventory_id]
  );

  return {
    success: true,
    unequipped: {
      inventoryId: item.inventory_id,
      itemId: item.item_id,
      itemName: item.name,
      slot,
      slotDisplayName: getSlotDisplayName(slot)
    },
    message: `You unequip ${item.name} from ${getSlotDisplayName(slot)}.`
  };
}

/**
 * Get equipment summary for a character
 * @param {number} characterId - Character ID
 * @returns {Promise<Object>} Equipment summary with slots and stats
 */
async function getEquipmentSummary(characterId) {
  const equipped = await getAllEquippedItems(characterId);

  // Calculate combined stats from all equipped items
  const combinedStats = {};
  const items = [];

  for (const [slot, item] of Object.entries(equipped)) {
    items.push({
      slot,
      slotDisplayName: getSlotDisplayName(slot),
      ...item
    });

    // Combine stats
    if (item.stats) {
      const parsedStats = itemPropertiesParser.parseStats(item.stats);
      if (parsedStats.success) {
        for (const [stat, value] of Object.entries(parsedStats.stats)) {
          combinedStats[stat] = (combinedStats[stat] || 0) + value;
        }
      }
    }
  }

  // Build slot status
  const slotStatus = {};
  for (const slot of Object.values(EQUIPMENT_SLOTS)) {
    slotStatus[slot] = {
      displayName: getSlotDisplayName(slot),
      equipped: equipped[slot] ? equipped[slot].name : null,
      isEmpty: !equipped[slot]
    };
  }

  return {
    characterId,
    items,
    itemCount: items.length,
    slotStatus,
    combinedStats,
    formattedStats: itemPropertiesParser.formatStats(combinedStats)
  };
}

/**
 * Find equippable item in inventory by name
 * @param {number} characterId - Character ID
 * @param {string} itemName - Item name to search for
 * @returns {Promise<Object|null>} Found item or null
 */
async function findEquippableItem(characterId, itemName) {
  if (!itemName || typeof itemName !== 'string') {
    return null;
  }

  const normalizedName = itemName.toLowerCase().trim();

  // First try exact match
  let item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper,
            i.stats_json, i.effects_json, i.requirements_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = FALSE
       AND LOWER(i.name) = ?
     LIMIT 1`,
    [characterId, normalizedName]
  );

  // If no exact match, try partial match
  if (!item) {
    item = await db.queryOne(
      `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
              inv.equipment_slot, inv.slot_position,
              i.name, i.description, i.type, i.weight, i.value_copper,
              i.stats_json, i.effects_json, i.requirements_json
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.character_id = ? AND inv.equipped = FALSE
         AND LOWER(i.name) LIKE ?
       LIMIT 1`,
      [characterId, `%${normalizedName}%`]
    );
  }

  return item ? parseEquipmentItem(item) : null;
}

/**
 * Find equipped item by name
 * @param {number} characterId - Character ID
 * @param {string} itemName - Item name to search for
 * @returns {Promise<Object|null>} Found item or null
 */
async function findEquippedItem(characterId, itemName) {
  if (!itemName || typeof itemName !== 'string') {
    return null;
  }

  const normalizedName = itemName.toLowerCase().trim();

  // First try exact match
  let item = await db.queryOne(
    `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
            inv.equipment_slot, inv.slot_position,
            i.name, i.description, i.type, i.weight, i.value_copper,
            i.stats_json, i.effects_json, i.requirements_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ? AND inv.equipped = TRUE
       AND LOWER(i.name) = ?
     LIMIT 1`,
    [characterId, normalizedName]
  );

  // If no exact match, try partial match
  if (!item) {
    item = await db.queryOne(
      `SELECT inv.id AS inventory_id, inv.item_id, inv.quantity, inv.equipped,
              inv.equipment_slot, inv.slot_position,
              i.name, i.description, i.type, i.weight, i.value_copper,
              i.stats_json, i.effects_json, i.requirements_json
       FROM inventory inv
       JOIN items i ON inv.item_id = i.id
       WHERE inv.character_id = ? AND inv.equipped = TRUE
         AND LOWER(i.name) LIKE ?
       LIMIT 1`,
      [characterId, `%${normalizedName}%`]
    );
  }

  return item ? parseEquipmentItem(item) : null;
}

module.exports = {
  // Constants
  EQUIPMENT_SLOTS,
  SLOT_DISPLAY_NAMES,
  ITEM_TYPE_TO_SLOTS,
  TWO_HANDED_TYPES,

  // Helper functions
  isValidSlot,
  getSlotDisplayName,
  getSlotsForItemType,
  canEquipInSlot,
  isTwoHanded,
  parseEquipmentItem,

  // Core functions
  getItemInSlot,
  getAllEquippedItems,
  canEquipItem,
  equipItem,
  unequipItem,
  getEquipmentSummary,

  // Search functions
  findEquippableItem,
  findEquippedItem,

  // Character data helpers (exposed for testing)
  getCharacterData,
  getCharacterSkills,
  getCompletedQuests
};
