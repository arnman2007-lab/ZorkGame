/**
 * Examine Command
 * Parses and executes the "examine" command for detailed object inspection
 */

const db = require('../database');
const visibilityService = require('../services/visibilityService');
const locationService = require('../services/locationService');
const playerPositionService = require('../services/playerPositionService');

// Examine command aliases (single words that mean examine)
const EXAMINE_ALIASES = [
  'examine',
  'ex',
  'x',
  'inspect',
  'study',
  'check'
];

// Examine prefixes (with trailing space to require a target)
const EXAMINE_PREFIXES = [
  'examine ',
  'ex ',
  'x ',
  'inspect ',
  'study ',
  'check ',
  'look at ',
  'look in ',
  'look inside ',
  'look on ',
  'look under ',
  'look behind ',
  'look through '
];

// Target types
const TARGET_TYPES = {
  ITEM: 'item',
  NPC: 'npc',
  PLAYER: 'player',
  EXIT: 'exit',
  PORTAL: 'portal',
  SPECIAL_CONNECTION: 'special_connection',
  SELF: 'self',
  UNKNOWN: 'unknown'
};

/**
 * Check if input is an examine command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is an examine command
 */
function isExamineCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();

  // Check for examine aliases followed by target
  for (const prefix of EXAMINE_PREFIXES) {
    if (normalized.startsWith(prefix) && normalized.length > prefix.length) {
      return true;
    }
  }

  // Check for just the alias (will need a target, but is an examine attempt)
  for (const alias of EXAMINE_ALIASES) {
    if (normalized === alias) {
      return true;
    }
  }

  return false;
}

/**
 * Parse an examine command to determine what to examine
 * @param {string} input - Player input string
 * @returns {Object} Parse result with target information
 */
function parseExamineCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isExamine: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isExamine: false,
      error: 'Empty input'
    };
  }

  // Check for prefixed commands (examine [target])
  for (const prefix of EXAMINE_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const target = normalized.slice(prefix.length).trim();

      if (target.length === 0) {
        return {
          isExamine: true,
          hasTarget: false,
          error: 'What do you want to examine?',
          originalInput: input
        };
      }

      // Extract the prefix type (at, in, inside, etc.)
      const prefixType = prefix.replace('look ', '').replace('examine ', '')
        .replace('inspect ', '').replace('study ', '').replace('check ', '')
        .replace('ex ', '').replace('x ', '').trim();

      return {
        isExamine: true,
        hasTarget: true,
        target: target,
        prefix: prefixType || null,
        originalInput: input
      };
    }
  }

  // Check for just the alias (no target)
  for (const alias of EXAMINE_ALIASES) {
    if (normalized === alias) {
      return {
        isExamine: true,
        hasTarget: false,
        error: 'What do you want to examine?',
        originalInput: input
      };
    }
  }

  // Not an examine command
  return {
    isExamine: false,
    originalInput: input
  };
}

/**
 * Find an item at the location by name
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Name of the item to find
 * @returns {Promise<Object|null>} Item data or null
 */
async function findItemAtLocation(locationId, targetName) {
  const items = await visibilityService.getVisibleItems(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Try exact match first
  let item = items.find(i => i.itemName.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!item) {
    item = items.find(i => i.itemName.toLowerCase().includes(normalizedTarget));
  }

  return item || null;
}

/**
 * Find an item in the character's inventory by name
 * @param {number} characterId - ID of the character
 * @param {string} targetName - Name of the item to find
 * @returns {Promise<Object|null>} Item data or null
 */
async function findItemInInventory(characterId, targetName) {
  const normalizedTarget = targetName.toLowerCase();

  const items = await db.query(
    `SELECT inv.id as inventory_id, inv.quantity, inv.equipped, inv.slot_position,
            i.id as item_id, i.name, i.description, i.type, i.weight, i.value_copper, i.stats_json
     FROM inventory inv
     JOIN items i ON inv.item_id = i.id
     WHERE inv.character_id = ?
     ORDER BY i.name`,
    [characterId]
  );

  // Try exact match first
  let item = items.find(i => i.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!item) {
    item = items.find(i => i.name.toLowerCase().includes(normalizedTarget));
  }

  if (item) {
    // Parse stats_json if needed
    let stats = item.stats_json;
    if (typeof stats === 'string') {
      try {
        stats = JSON.parse(stats);
      } catch (e) {
        stats = null;
      }
    }

    return {
      inventoryId: item.inventory_id,
      itemId: item.item_id,
      name: item.name,
      description: item.description,
      type: item.type,
      weight: parseFloat(item.weight),
      valueCopper: item.value_copper,
      stats: stats,
      quantity: item.quantity,
      equipped: Boolean(item.equipped),
      slotPosition: item.slot_position
    };
  }

  return null;
}

/**
 * Find an NPC at the location by name
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Name of the NPC to find
 * @returns {Promise<Object|null>} NPC data or null
 */
async function findNpcAtLocation(locationId, targetName) {
  const npcs = await visibilityService.getVisibleNpcs(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Try exact match first
  let npc = npcs.find(n => n.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!npc) {
    npc = npcs.find(n => n.name.toLowerCase().includes(normalizedTarget));
  }

  return npc || null;
}

/**
 * Find a player at the location by name
 * @param {number} locationId - ID of the location
 * @param {number} excludeCharacterId - ID of the examining character (to exclude from results)
 * @param {string} targetName - Name of the player to find
 * @returns {Promise<Object|null>} Player data or null
 */
async function findPlayerAtLocation(locationId, excludeCharacterId, targetName) {
  const players = await visibilityService.getVisiblePlayers(locationId, { excludeCharacterId });
  const normalizedTarget = targetName.toLowerCase();

  // Try exact match first
  let player = players.find(p => p.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!player) {
    player = players.find(p => p.name.toLowerCase().includes(normalizedTarget));
  }

  return player || null;
}

/**
 * Find an exit from the location by direction
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Direction of the exit
 * @returns {Promise<Object|null>} Exit data or null
 */
async function findExitAtLocation(locationId, targetName) {
  const exits = await locationService.getExitsFromLocation(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Check for direction match
  const exit = exits.find(e => {
    const dir = e.direction.toLowerCase();
    const dirName = locationService.getDirectionName(e.direction).toLowerCase();
    return dir === normalizedTarget || dirName === normalizedTarget ||
           normalizedTarget.includes(dir) || normalizedTarget.includes(dirName);
  });

  return exit || null;
}

/**
 * Find a portal at the location by name
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Name of the portal
 * @returns {Promise<Object|null>} Portal data or null
 */
async function findPortalAtLocation(locationId, targetName) {
  const portals = await locationService.getPortalsAtLocation(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Try exact match first
  let portal = portals.find(p => p.name.toLowerCase() === normalizedTarget);

  // Try partial match
  if (!portal) {
    portal = portals.find(p => p.name.toLowerCase().includes(normalizedTarget));
  }

  return portal || null;
}

/**
 * Find a special connection at the location by display name or keyword
 * @param {number} locationId - ID of the location
 * @param {string} targetName - Name or keyword of the connection
 * @returns {Promise<Object|null>} Special connection data or null
 */
async function findSpecialConnectionAtLocation(locationId, targetName) {
  const connections = await locationService.getSpecialConnectionsFromLocation(locationId);
  const normalizedTarget = targetName.toLowerCase();

  // Try display name match first
  let connection = connections.find(c => c.displayName.toLowerCase() === normalizedTarget);

  // Try keyword match
  if (!connection) {
    connection = connections.find(c => c.keyword.toLowerCase() === normalizedTarget);
  }

  // Try partial match on display name
  if (!connection) {
    connection = connections.find(c => c.displayName.toLowerCase().includes(normalizedTarget));
  }

  return connection || null;
}

/**
 * Get character's own details for self-examination
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object|null>} Character data or null
 */
async function getCharacterDetails(characterId) {
  const character = await db.queryOne(
    `SELECT id, name, race, class, level, exp, health, mana,
            strength, agility, intelligence, wisdom, constitution, charisma,
            current_map, x_coord, y_coord, rerolls_used, created_at
     FROM characters
     WHERE id = ?`,
    [characterId]
  );

  if (!character) {
    return null;
  }

  return {
    id: character.id,
    name: character.name,
    race: character.race,
    class: character.class,
    level: character.level,
    exp: character.exp,
    health: character.health,
    mana: character.mana,
    stats: {
      strength: character.strength,
      agility: character.agility,
      intelligence: character.intelligence,
      wisdom: character.wisdom,
      constitution: character.constitution,
      charisma: character.charisma
    },
    rerollsUsed: character.rerolls_used,
    createdAt: character.created_at
  };
}

/**
 * Check if target refers to self
 * @param {string} target - Target string
 * @param {string} characterName - Name of the examining character
 * @returns {boolean} True if target refers to self
 */
function isTargetSelf(target, characterName) {
  const normalizedTarget = target.toLowerCase();
  const normalizedName = characterName ? characterName.toLowerCase() : '';

  const selfWords = ['self', 'myself', 'me'];

  return selfWords.includes(normalizedTarget) || normalizedTarget === normalizedName;
}

/**
 * Execute an examine command for a character
 * @param {number} characterId - ID of the character examining
 * @param {string} targetName - Name of the thing to examine
 * @param {Object} [options] - Options for the examine command
 * @returns {Promise<Object>} Result containing the examination details
 */
async function executeExamine(characterId, targetName, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  if (!targetName || typeof targetName !== 'string' || targetName.trim().length === 0) {
    return {
      success: false,
      error: 'What do you want to examine?',
      errorCode: 'NO_TARGET'
    };
  }

  const target = targetName.trim();

  try {
    // Get character's current position
    const position = await playerPositionService.getCharacterPosition(characterId);

    if (!position) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    // Get the location ID for the current position
    const locationId = await playerPositionService.getCharacterLocationId(characterId);

    if (!locationId) {
      return {
        success: false,
        error: 'Character is not at a valid location',
        errorCode: 'INVALID_LOCATION'
      };
    }

    // Check if examining self
    if (isTargetSelf(target, position.characterName)) {
      const selfDetails = await getCharacterDetails(characterId);
      if (selfDetails) {
        return {
          success: true,
          targetType: TARGET_TYPES.SELF,
          target: selfDetails,
          description: formatSelfDescription(selfDetails)
        };
      }
    }

    // Try to find the target in various categories

    // 1. Check inventory first (items player is carrying)
    const inventoryItem = await findItemInInventory(characterId, target);
    if (inventoryItem) {
      return {
        success: true,
        targetType: TARGET_TYPES.ITEM,
        source: 'inventory',
        target: inventoryItem,
        description: formatItemDescription(inventoryItem)
      };
    }

    // 2. Check items on the ground
    const groundItem = await findItemAtLocation(locationId, target);
    if (groundItem) {
      return {
        success: true,
        targetType: TARGET_TYPES.ITEM,
        source: 'ground',
        target: groundItem,
        description: formatGroundItemDescription(groundItem)
      };
    }

    // 3. Check NPCs
    const npc = await findNpcAtLocation(locationId, target);
    if (npc) {
      return {
        success: true,
        targetType: TARGET_TYPES.NPC,
        target: npc,
        description: formatNpcDescription(npc)
      };
    }

    // 4. Check other players
    const player = await findPlayerAtLocation(locationId, characterId, target);
    if (player) {
      return {
        success: true,
        targetType: TARGET_TYPES.PLAYER,
        target: player,
        description: formatPlayerDescription(player)
      };
    }

    // 5. Check exits
    const exit = await findExitAtLocation(locationId, target);
    if (exit) {
      return {
        success: true,
        targetType: TARGET_TYPES.EXIT,
        target: exit,
        description: formatExitDescription(exit)
      };
    }

    // 6. Check portals
    const portal = await findPortalAtLocation(locationId, target);
    if (portal) {
      return {
        success: true,
        targetType: TARGET_TYPES.PORTAL,
        target: portal,
        description: formatPortalDescription(portal)
      };
    }

    // 7. Check special connections
    const connection = await findSpecialConnectionAtLocation(locationId, target);
    if (connection) {
      return {
        success: true,
        targetType: TARGET_TYPES.SPECIAL_CONNECTION,
        target: connection,
        description: formatSpecialConnectionDescription(connection)
      };
    }

    // Target not found
    return {
      success: false,
      error: `You don't see "${target}" here.`,
      errorCode: 'TARGET_NOT_FOUND',
      targetName: target
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while examining',
      errorCode: 'EXAMINE_ERROR'
    };
  }
}

/**
 * Execute an examine command for a character using parsed command
 * @param {number} characterId - ID of the character examining
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options for the examine command
 * @returns {Promise<Object>} Result containing the examination result or error
 */
async function executeExamineCommand(characterId, input, options = {}) {
  const parsed = parseExamineCommand(input);

  if (!parsed.isExamine) {
    return {
      success: false,
      isExamineCommand: false,
      error: 'Not an examine command',
      errorCode: 'NOT_EXAMINE_COMMAND'
    };
  }

  if (!parsed.hasTarget) {
    return {
      success: false,
      isExamineCommand: true,
      error: parsed.error || 'What do you want to examine?',
      errorCode: 'NO_TARGET'
    };
  }

  const result = await executeExamine(characterId, parsed.target, {
    ...options,
    prefix: parsed.prefix
  });

  return {
    ...result,
    isExamineCommand: true,
    originalInput: input,
    parsedTarget: parsed.target,
    prefix: parsed.prefix
  };
}

// ==========================================
// Formatting Functions
// ==========================================

/**
 * Format item description
 * @param {Object} item - Item data
 * @returns {string} Formatted description
 */
function formatItemDescription(item) {
  const lines = [];

  lines.push(`${item.name}`);
  lines.push(item.description);
  lines.push('');
  lines.push(`Type: ${item.type}`);
  lines.push(`Weight: ${item.weight} lbs`);

  if (item.valueCopper > 0) {
    lines.push(`Value: ${formatCurrency(item.valueCopper)}`);
  }

  if (item.quantity > 1) {
    lines.push(`Quantity: ${item.quantity}`);
  }

  if (item.equipped) {
    lines.push('[EQUIPPED]');
  }

  if (item.stats && Object.keys(item.stats).length > 0) {
    lines.push('');
    lines.push('Stats:');
    for (const [stat, value] of Object.entries(item.stats)) {
      const sign = value >= 0 ? '+' : '';
      lines.push(`  ${stat}: ${sign}${value}`);
    }
  }

  return lines.join('\n');
}

/**
 * Format ground item description
 * @param {Object} item - Item data from ground
 * @returns {string} Formatted description
 */
function formatGroundItemDescription(item) {
  const lines = [];

  lines.push(`${item.itemName}`);
  lines.push(item.itemDescription);
  lines.push('');
  lines.push(`Type: ${item.itemType}`);

  if (item.quantity > 1) {
    lines.push(`Quantity: ${item.quantity}`);
  }

  if (item.droppedByName) {
    lines.push(`Dropped by: ${item.droppedByName}`);
  }

  lines.push('');
  lines.push('This item is on the ground.');

  return lines.join('\n');
}

/**
 * Format NPC description
 * @param {Object} npc - NPC data
 * @returns {string} Formatted description
 */
function formatNpcDescription(npc) {
  const lines = [];

  lines.push(`${npc.name}`);
  lines.push(npc.description);

  if (npc.isHostile) {
    lines.push('');
    lines.push('This creature looks hostile!');
  }

  if (npc.isShopkeeper) {
    lines.push('');
    lines.push('This merchant has items for sale. Type "list" to see their wares.');
  }

  if (npc.hasDialogue && !npc.isHostile) {
    lines.push('');
    lines.push('They look like they might have something to say. Type "talk" to start a conversation.');
  }

  return lines.join('\n');
}

/**
 * Format player description
 * @param {Object} player - Player data
 * @returns {string} Formatted description
 */
function formatPlayerDescription(player) {
  const lines = [];

  lines.push(`${player.name}`);
  lines.push(`A level ${player.level} ${player.race} ${player.class}.`);

  return lines.join('\n');
}

/**
 * Format exit description
 * @param {Object} exit - Exit data
 * @returns {string} Formatted description
 */
function formatExitDescription(exit) {
  const lines = [];
  const dirName = locationService.getDirectionName(exit.direction);

  lines.push(`Exit: ${dirName}`);

  if (exit.targetTitle) {
    lines.push(`Leads to: ${exit.targetTitle}`);
  }

  if (exit.requiresKey) {
    lines.push('');
    lines.push('This exit appears to be locked. You need a key to pass.');
  }

  return lines.join('\n');
}

/**
 * Format portal description
 * @param {Object} portal - Portal data
 * @returns {string} Formatted description
 */
function formatPortalDescription(portal) {
  const lines = [];

  lines.push(`${portal.name}`);

  if (portal.description) {
    lines.push(portal.description);
  }

  if (!portal.isActive) {
    lines.push('');
    lines.push('This portal is currently inactive.');
  } else {
    lines.push('');
    lines.push('The portal shimmers with magical energy, ready for use.');

    if (portal.requiresLevel) {
      lines.push(`Requires level ${portal.requiresLevel} to use.`);
    }

    if (portal.requiresItemId) {
      lines.push('Requires a special item to activate.');
    }

    if (portal.requiresQuestId) {
      lines.push('Requires completing a quest to use.');
    }
  }

  return lines.join('\n');
}

/**
 * Format special connection description
 * @param {Object} connection - Special connection data
 * @returns {string} Formatted description
 */
function formatSpecialConnectionDescription(connection) {
  const lines = [];

  lines.push(`${connection.displayName}`);

  if (connection.description) {
    lines.push(connection.description);
  }

  lines.push('');
  lines.push(`Use "${connection.command} ${connection.keyword}" to use this.`);

  if (connection.requiresSkill) {
    lines.push(`Requires ${connection.requiresSkill} skill (level ${connection.requiresSkillLevel || 1}).`);
  }

  if (connection.requiresItemId) {
    lines.push('Requires a special item.');
  }

  if (connection.requiresQuestId) {
    lines.push('Requires completing a quest.');
  }

  return lines.join('\n');
}

/**
 * Format self description
 * @param {Object} character - Character data
 * @returns {string} Formatted description
 */
function formatSelfDescription(character) {
  const lines = [];

  lines.push(`${character.name}`);
  lines.push(`Level ${character.level} ${character.race} ${character.class}`);
  lines.push('');
  lines.push(`Health: ${character.health}`);
  lines.push(`Mana: ${character.mana}`);
  lines.push(`Experience: ${character.exp}`);
  lines.push('');
  lines.push('Stats:');

  if (character.stats) {
    if (character.stats.strength !== undefined) lines.push(`  Strength: ${character.stats.strength}`);
    if (character.stats.agility !== undefined) lines.push(`  Agility: ${character.stats.agility}`);
    if (character.stats.intelligence !== undefined) lines.push(`  Intelligence: ${character.stats.intelligence}`);
    if (character.stats.wisdom !== undefined) lines.push(`  Wisdom: ${character.stats.wisdom}`);
    if (character.stats.constitution !== undefined) lines.push(`  Constitution: ${character.stats.constitution}`);
    if (character.stats.charisma !== undefined) lines.push(`  Charisma: ${character.stats.charisma}`);
  }

  return lines.join('\n');
}

/**
 * Format copper value into readable currency
 * @param {number} copper - Amount in copper
 * @returns {string} Formatted currency string
 */
function formatCurrency(copper) {
  if (copper < 100) {
    return `${copper} copper`;
  } else if (copper < 10000) {
    const silver = Math.floor(copper / 100);
    const remainingCopper = copper % 100;
    if (remainingCopper > 0) {
      return `${silver} silver, ${remainingCopper} copper`;
    }
    return `${silver} silver`;
  } else {
    const gold = Math.floor(copper / 10000);
    const remainingSilver = Math.floor((copper % 10000) / 100);
    const remainingCopper = copper % 100;

    const parts = [];
    parts.push(`${gold} gold`);
    if (remainingSilver > 0) parts.push(`${remainingSilver} silver`);
    if (remainingCopper > 0) parts.push(`${remainingCopper} copper`);

    return parts.join(', ');
  }
}

/**
 * Format examine result for text output
 * @param {Object} examineResult - Result from executeExamine
 * @returns {string} Formatted text description
 */
function formatExamineResult(examineResult) {
  if (!examineResult || !examineResult.success) {
    return examineResult?.error || 'You see nothing special.';
  }

  return examineResult.description;
}

/**
 * Get all examine command aliases
 * @returns {Array<string>} Array of examine command aliases
 */
function getExamineAliases() {
  return [...EXAMINE_ALIASES];
}

/**
 * Get all examine prefixes
 * @returns {Array<string>} Array of examine prefixes
 */
function getExaminePrefixes() {
  return [...EXAMINE_PREFIXES];
}

/**
 * Add a custom examine alias
 * @param {string} alias - New alias to add
 * @returns {boolean} True if added successfully
 */
function addExamineAlias(alias) {
  if (!alias || typeof alias !== 'string') {
    return false;
  }

  const normalized = alias.toLowerCase().trim();
  if (normalized.length === 0) {
    return false;
  }

  if (!EXAMINE_ALIASES.includes(normalized)) {
    EXAMINE_ALIASES.push(normalized);
    // Also add prefix version
    const prefixVersion = normalized + ' ';
    if (!EXAMINE_PREFIXES.includes(prefixVersion)) {
      EXAMINE_PREFIXES.push(prefixVersion);
    }
    return true;
  }
  return false;
}

/**
 * Add a custom examine prefix
 * @param {string} prefix - New prefix to add
 * @returns {boolean} True if added successfully
 */
function addExaminePrefix(prefix) {
  if (!prefix || typeof prefix !== 'string') {
    return false;
  }

  let normalized = prefix.toLowerCase().trim();
  if (normalized.length === 0) {
    return false;
  }

  // Ensure prefix ends with space
  if (!normalized.endsWith(' ')) {
    normalized += ' ';
  }

  if (!EXAMINE_PREFIXES.includes(normalized)) {
    EXAMINE_PREFIXES.push(normalized);
    return true;
  }
  return false;
}

module.exports = {
  // Parsing functions
  isExamineCommand,
  parseExamineCommand,

  // Execution functions
  executeExamine,
  executeExamineCommand,

  // Finding functions (exported for testing)
  findItemAtLocation,
  findItemInInventory,
  findNpcAtLocation,
  findPlayerAtLocation,
  findExitAtLocation,
  findPortalAtLocation,
  findSpecialConnectionAtLocation,
  getCharacterDetails,
  isTargetSelf,

  // Formatting
  formatExamineResult,
  formatItemDescription,
  formatGroundItemDescription,
  formatNpcDescription,
  formatPlayerDescription,
  formatExitDescription,
  formatPortalDescription,
  formatSpecialConnectionDescription,
  formatSelfDescription,
  formatCurrency,

  // Alias management
  getExamineAliases,
  getExaminePrefixes,
  addExamineAlias,
  addExaminePrefix,

  // Constants
  EXAMINE_ALIASES,
  EXAMINE_PREFIXES,
  TARGET_TYPES
};
