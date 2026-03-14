/**
 * Visibility Service
 * Handles location visibility rules - what a player can see in their current location
 */

const db = require('../database');
const locationService = require('./locationService');
const weatherService = require('./weatherService');

// ==========================================
// Item Visibility Functions
// ==========================================

/**
 * Parse location item data from database format to application format
 * @param {Object} item - Raw item data from database
 * @returns {Object} Parsed item object
 */
function parseLocationItemData(item) {
  return {
    id: item.id,
    locationId: item.location_id,
    itemId: item.item_id,
    itemName: item.item_name,
    itemDescription: item.item_description,
    itemType: item.item_type,
    quantity: item.quantity,
    droppedByCharacterId: item.dropped_by_character_id,
    droppedByName: item.dropped_by_name || null,
    droppedAt: item.dropped_at,
    expiresAt: item.expires_at
  };
}

/**
 * Get all visible items at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.includeExpired=false] - Include expired items
 * @returns {Promise<Array>} Array of item objects at the location
 */
async function getVisibleItems(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  const includeExpired = options.includeExpired || false;

  let whereClause = 'li.location_id = ?';
  const params = [locationId];

  if (!includeExpired) {
    whereClause += ' AND (li.expires_at IS NULL OR li.expires_at > NOW())';
  }

  const items = await db.query(
    `SELECT li.id, li.location_id, li.item_id, li.quantity,
            li.dropped_by_character_id, li.dropped_at, li.expires_at,
            i.name as item_name, i.description as item_description, i.type as item_type,
            c.name as dropped_by_name
     FROM location_items li
     JOIN items i ON li.item_id = i.id
     LEFT JOIN characters c ON li.dropped_by_character_id = c.id
     WHERE ${whereClause}
     ORDER BY li.dropped_at DESC`,
    params
  );

  return items.map(item => parseLocationItemData(item));
}

/**
 * Get count of visible items at a location
 * @param {number} locationId - ID of the location
 * @returns {Promise<number>} Count of items
 */
async function getVisibleItemCount(locationId) {
  if (!locationId || typeof locationId !== 'number') {
    return 0;
  }

  const result = await db.queryOne(
    `SELECT COUNT(*) as count FROM location_items
     WHERE location_id = ? AND (expires_at IS NULL OR expires_at > NOW())`,
    [locationId]
  );

  return result ? result.count : 0;
}

// ==========================================
// NPC Visibility Functions
// ==========================================

/**
 * Parse NPC data from database format to application format
 * @param {Object} npc - Raw NPC data from database
 * @returns {Object} Parsed NPC object
 */
function parseNpcData(npc) {
  let dialogueJson = npc.dialogue_json;
  let shopInventoryJson = npc.shop_inventory_json;

  // Handle JSON parsing if needed
  if (typeof dialogueJson === 'string') {
    try {
      dialogueJson = JSON.parse(dialogueJson);
    } catch (e) {
      dialogueJson = null;
    }
  }

  if (typeof shopInventoryJson === 'string') {
    try {
      shopInventoryJson = JSON.parse(shopInventoryJson);
    } catch (e) {
      shopInventoryJson = null;
    }
  }

  return {
    id: npc.id,
    locationId: npc.location_id,
    name: npc.name,
    description: npc.description,
    dialogue: dialogueJson,
    shopInventory: shopInventoryJson,
    isHostile: Boolean(npc.is_hostile),
    isShopkeeper: shopInventoryJson !== null && shopInventoryJson !== undefined,
    hasDialogue: dialogueJson !== null && dialogueJson !== undefined
  };
}

/**
 * Get all visible NPCs at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.hostileOnly=false] - Only return hostile NPCs
 * @param {boolean} [options.friendlyOnly=false] - Only return friendly NPCs
 * @param {boolean} [options.shopkeepersOnly=false] - Only return shopkeepers
 * @returns {Promise<Array>} Array of NPC objects at the location
 */
async function getVisibleNpcs(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  let whereClause = 'location_id = ?';
  const params = [locationId];

  if (options.hostileOnly) {
    whereClause += ' AND is_hostile = TRUE';
  } else if (options.friendlyOnly) {
    whereClause += ' AND is_hostile = FALSE';
  }

  if (options.shopkeepersOnly) {
    whereClause += ' AND shop_inventory_json IS NOT NULL';
  }

  const npcs = await db.query(
    `SELECT id, location_id, name, description, dialogue_json, shop_inventory_json, is_hostile
     FROM npcs
     WHERE ${whereClause}
     ORDER BY name`,
    params
  );

  return npcs.map(npc => parseNpcData(npc));
}

/**
 * Get count of visible NPCs at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.hostileOnly=false] - Only count hostile NPCs
 * @returns {Promise<number>} Count of NPCs
 */
async function getVisibleNpcCount(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return 0;
  }

  let whereClause = 'location_id = ?';
  const params = [locationId];

  if (options.hostileOnly) {
    whereClause += ' AND is_hostile = TRUE';
  }

  const result = await db.queryOne(
    `SELECT COUNT(*) as count FROM npcs WHERE ${whereClause}`,
    params
  );

  return result ? result.count : 0;
}

// ==========================================
// Player Visibility Functions
// ==========================================

/**
 * Parse character data from database format to application format (for visibility)
 * @param {Object} character - Raw character data from database
 * @returns {Object} Parsed character object for visibility
 */
function parseCharacterVisibilityData(character) {
  return {
    id: character.id,
    name: character.name,
    race: character.race,
    class: character.class,
    level: character.level,
    userId: character.user_id
  };
}

/**
 * Get all visible players at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Exclude this character from results (usually the viewing player)
 * @returns {Promise<Array>} Array of character objects at the location
 */
async function getVisiblePlayers(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return [];
  }

  // Get the map_id, x_coord, y_coord for this location
  const location = await locationService.getLocationById(locationId);
  if (!location) {
    return [];
  }

  let whereClause = 'current_map = ? AND x_coord = ? AND y_coord = ?';
  const params = [location.mapId, location.x, location.y];

  if (options.excludeCharacterId && typeof options.excludeCharacterId === 'number') {
    whereClause += ' AND id != ?';
    params.push(options.excludeCharacterId);
  }

  const characters = await db.query(
    `SELECT id, user_id, name, race, class, level
     FROM characters
     WHERE ${whereClause}
     ORDER BY name`,
    params
  );

  return characters.map(char => parseCharacterVisibilityData(char));
}

/**
 * Get count of visible players at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {number} [options.excludeCharacterId] - Exclude this character from count
 * @returns {Promise<number>} Count of players
 */
async function getVisiblePlayerCount(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return 0;
  }

  // Get the map_id, x_coord, y_coord for this location
  const location = await locationService.getLocationById(locationId);
  if (!location) {
    return 0;
  }

  let whereClause = 'current_map = ? AND x_coord = ? AND y_coord = ?';
  const params = [location.mapId, location.x, location.y];

  if (options.excludeCharacterId && typeof options.excludeCharacterId === 'number') {
    whereClause += ' AND id != ?';
    params.push(options.excludeCharacterId);
  }

  const result = await db.queryOne(
    `SELECT COUNT(*) as count FROM characters WHERE ${whereClause}`,
    params
  );

  return result ? result.count : 0;
}

// ==========================================
// Exit & Portal Visibility Functions
// ==========================================

/**
 * Get all visible exits from a location
 * @param {number} locationId - ID of the location
 * @returns {Promise<Array>} Array of exit objects
 */
async function getVisibleExits(locationId) {
  return locationService.getExitsFromLocation(locationId);
}

/**
 * Get all visible portals at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.activeOnly=true] - Only return active portals
 * @returns {Promise<Array>} Array of portal objects
 */
async function getVisiblePortals(locationId, options = {}) {
  return locationService.getPortalsAtLocation(locationId, options);
}

/**
 * Get all visible special connections from a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {boolean} [options.includeHidden=false] - Include hidden connections (for admins/discovery)
 * @returns {Promise<Array>} Array of special connection objects
 */
async function getVisibleSpecialConnections(locationId, options = {}) {
  return locationService.getSpecialConnectionsFromLocation(locationId, options);
}

// ==========================================
// Comprehensive Location View Function
// ==========================================

/**
 * Get everything visible at a location (full location view)
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {number} [options.viewingCharacterId] - The character viewing the location (excluded from player list)
 * @param {boolean} [options.includeHiddenConnections=false] - Include hidden special connections
 * @param {boolean} [options.includeExpiredItems=false] - Include expired items
 * @returns {Promise<Object>} Complete location visibility data
 */
async function getLocationView(locationId, options = {}) {
  if (!locationId || typeof locationId !== 'number') {
    return null;
  }

  // Get the base location data
  const location = await locationService.getLocationById(locationId);

  if (!location) {
    return null;
  }

  // Gather all visible elements in parallel for efficiency
  const [
    items,
    npcs,
    players,
    exits,
    portals,
    specialConnections
  ] = await Promise.all([
    getVisibleItems(locationId, { includeExpired: options.includeExpiredItems }),
    getVisibleNpcs(locationId),
    getVisiblePlayers(locationId, { excludeCharacterId: options.viewingCharacterId }),
    getVisibleExits(locationId),
    getVisiblePortals(locationId),
    getVisibleSpecialConnections(locationId, { includeHidden: options.includeHiddenConnections })
  ]);

  // Build the comprehensive view
  return {
    location: {
      id: location.id,
      mapId: location.mapId,
      x: location.x,
      y: location.y,
      title: location.title,
      description: location.description,
      isSafeZone: location.isSafeZone
    },
    items: {
      list: items,
      count: items.length
    },
    npcs: {
      list: npcs,
      count: npcs.length,
      hostileCount: npcs.filter(npc => npc.isHostile).length,
      friendlyCount: npcs.filter(npc => !npc.isHostile).length,
      shopkeeperCount: npcs.filter(npc => npc.isShopkeeper).length
    },
    players: {
      list: players,
      count: players.length
    },
    exits: {
      list: exits,
      count: exits.length,
      directions: exits.map(e => e.direction)
    },
    portals: {
      list: portals,
      count: portals.length
    },
    specialConnections: {
      list: specialConnections,
      count: specialConnections.length
    }
  };
}

/**
 * Get a simplified text description of what's visible at a location
 * @param {number} locationId - ID of the location
 * @param {Object} [options] - Filter options
 * @param {number} [options.viewingCharacterId] - The character viewing the location
 * @returns {Promise<Object>} Text-based location view
 */
async function getLocationDescription(locationId, options = {}) {
  const view = await getLocationView(locationId, options);

  if (!view) {
    return null;
  }

  const descriptions = [];

  // Location description
  descriptions.push(view.location.title);
  descriptions.push(view.location.description);

  // Weather display
  const regionId = options.regionId || weatherService.GLOBAL_REGION;
  descriptions.push(weatherService.getWeatherLocationLine(regionId));

  // Items on ground
  if (view.items.count > 0) {
    if (view.items.count === 1) {
      descriptions.push(`You see ${view.items.list[0].itemName} on the ground.`);
    } else if (view.items.count <= 3) {
      const itemNames = view.items.list.map(i => i.itemName).join(', ');
      descriptions.push(`You see ${itemNames} on the ground.`);
    } else {
      descriptions.push(`You see ${view.items.count} items scattered on the ground.`);
    }
  }

  // NPCs present
  if (view.npcs.count > 0) {
    const npcNames = view.npcs.list.map(n => n.name).join(', ');
    if (view.npcs.hostileCount > 0 && view.npcs.friendlyCount > 0) {
      descriptions.push(`${npcNames} ${view.npcs.count === 1 ? 'is' : 'are'} here. Some look hostile.`);
    } else if (view.npcs.hostileCount > 0) {
      descriptions.push(`${npcNames} ${view.npcs.count === 1 ? 'is' : 'are'} here, looking hostile!`);
    } else {
      descriptions.push(`${npcNames} ${view.npcs.count === 1 ? 'is' : 'are'} here.`);
    }
  }

  // Other players present
  if (view.players.count > 0) {
    const playerNames = view.players.list.map(p => p.name).join(', ');
    if (view.players.count === 1) {
      descriptions.push(`${playerNames} is also here.`);
    } else {
      descriptions.push(`${playerNames} are also here.`);
    }
  }

  // Exits
  if (view.exits.count > 0) {
    const exitDirs = view.exits.list.map(e => locationService.getDirectionName(e.direction));
    descriptions.push(`Exits: ${exitDirs.join(', ')}`);
  } else {
    descriptions.push('There are no obvious exits.');
  }

  // Portals
  if (view.portals.count > 0) {
    const portalNames = view.portals.list.map(p => p.name).join(', ');
    descriptions.push(`Portals: ${portalNames}`);
  }

  // Special connections (visible ones)
  if (view.specialConnections.count > 0) {
    const connectionNames = view.specialConnections.list.map(c => c.displayName).join(', ');
    descriptions.push(`You also notice: ${connectionNames}`);
  }

  // Safe zone indicator
  if (view.location.isSafeZone) {
    descriptions.push('This is a safe zone - no combat is allowed here.');
  }

  return {
    title: view.location.title,
    fullDescription: descriptions.join('\n'),
    sections: {
      locationDescription: view.location.description,
      weather: weatherService.getWeatherLocationLine(regionId),
      items: view.items.count > 0 ? descriptions.find(d => d.includes('ground')) : null,
      npcs: view.npcs.count > 0 ? descriptions.find(d => d.includes('hostile') || d.includes('here.')) : null,
      players: view.players.count > 0 ? descriptions.find(d => d.includes('also here')) : null,
      exits: descriptions.find(d => d.startsWith('Exits:')),
      portals: view.portals.count > 0 ? descriptions.find(d => d.startsWith('Portals:')) : null,
      specialConnections: view.specialConnections.count > 0 ? descriptions.find(d => d.includes('also notice')) : null,
      safeZone: view.location.isSafeZone ? 'This is a safe zone - no combat is allowed here.' : null
    },
    raw: view
  };
}

/**
 * Check if a player can see a specific item at a location
 * @param {number} locationId - ID of the location
 * @param {number} itemId - ID of the item to check
 * @returns {Promise<boolean>} True if item is visible
 */
async function canSeeItem(locationId, itemId) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!itemId || typeof itemId !== 'number') {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM location_items
     WHERE location_id = ? AND item_id = ? AND (expires_at IS NULL OR expires_at > NOW())`,
    [locationId, itemId]
  );

  return result !== null;
}

/**
 * Check if a player can see a specific NPC at a location
 * @param {number} locationId - ID of the location
 * @param {number} npcId - ID of the NPC to check
 * @returns {Promise<boolean>} True if NPC is visible
 */
async function canSeeNpc(locationId, npcId) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!npcId || typeof npcId !== 'number') {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM npcs WHERE id = ? AND location_id = ?`,
    [npcId, locationId]
  );

  return result !== null;
}

/**
 * Check if a player can see another player at a location
 * @param {number} locationId - ID of the location
 * @param {number} characterId - ID of the character to check
 * @returns {Promise<boolean>} True if player is visible
 */
async function canSeePlayer(locationId, characterId) {
  if (!locationId || typeof locationId !== 'number') {
    return false;
  }

  if (!characterId || typeof characterId !== 'number') {
    return false;
  }

  const location = await locationService.getLocationById(locationId);
  if (!location) {
    return false;
  }

  const result = await db.queryOne(
    `SELECT 1 FROM characters
     WHERE id = ? AND current_map = ? AND x_coord = ? AND y_coord = ?`,
    [characterId, location.mapId, location.x, location.y]
  );

  return result !== null;
}

module.exports = {
  // Item visibility
  getVisibleItems,
  getVisibleItemCount,
  parseLocationItemData,
  canSeeItem,

  // NPC visibility
  getVisibleNpcs,
  getVisibleNpcCount,
  parseNpcData,
  canSeeNpc,

  // Player visibility
  getVisiblePlayers,
  getVisiblePlayerCount,
  parseCharacterVisibilityData,
  canSeePlayer,

  // Exit & portal visibility
  getVisibleExits,
  getVisiblePortals,
  getVisibleSpecialConnections,

  // Comprehensive view
  getLocationView,
  getLocationDescription
};
