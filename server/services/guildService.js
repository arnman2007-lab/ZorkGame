/**
 * Guild Service
 * Handles guild creation, membership, and management (in-memory)
 * Guilds allow players to form persistent organisations
 */

/**
 * Guild states
 */
const GUILD_STATES = {
  ACTIVE: 'active',
  DISBANDED: 'disbanded'
};

/**
 * Guild result codes
 */
const GUILD_RESULTS = {
  SUCCESS: 'success',
  INVALID_CHARACTER: 'invalid_character',
  ALREADY_IN_GUILD: 'already_in_guild',
  NOT_IN_GUILD: 'not_in_guild',
  GUILD_NOT_FOUND: 'guild_not_found',
  NOT_GUILD_LEADER: 'not_guild_leader',
  INVALID_GUILD_NAME: 'invalid_guild_name',
  INVALID_GUILD_TAG: 'invalid_guild_tag',
  NAME_TAKEN: 'name_taken',
  TAG_TAKEN: 'tag_taken',
  INVALID_REQUIREMENTS: 'invalid_requirements',
  GUILD_FULL: 'guild_full',
  REQUIREMENTS_NOT_MET: 'requirements_not_met'
};

/**
 * Guild events
 */
const GUILD_EVENTS = {
  GUILD_CREATED: 'guild_created',
  GUILD_DISBANDED: 'guild_disbanded',
  MEMBER_JOINED: 'member_joined',
  MEMBER_LEFT: 'member_left',
  MEMBER_KICKED: 'member_kicked',
  LEADER_CHANGED: 'leader_changed',
  RANK_CHANGED: 'rank_changed'
};

/**
 * Default guild configuration
 */
const DEFAULT_MAX_MEMBERS = 100;
const DEFAULT_BANK_CAPACITY = 50;

/**
 * Name constraints
 */
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;

/**
 * Tag constraints
 */
const MIN_TAG_LENGTH = 2;
const MAX_TAG_LENGTH = 10;

/**
 * Default ranks created for every new guild
 */
const DEFAULT_RANKS = [
  {
    rankName: 'Guild Master',
    rankOrder: 0,
    permissions: {
      canInvite: true,
      canKick: true,
      canPromote: true,
      canDemote: true,
      canBank: true,
      canManage: true,
      canDisband: true
    }
  },
  {
    rankName: 'Officer',
    rankOrder: 1,
    permissions: {
      canInvite: true,
      canKick: true,
      canPromote: false,
      canDemote: false,
      canBank: true,
      canManage: false,
      canDisband: false
    }
  },
  {
    rankName: 'Member',
    rankOrder: 2,
    permissions: {
      canInvite: false,
      canKick: false,
      canPromote: false,
      canDemote: false,
      canBank: false,
      canManage: false,
      canDisband: false
    }
  }
];

/**
 * In-memory storage for active guilds
 * @type {Map<string, Object>}
 */
const activeGuilds = new Map();

/**
 * characterId -> guildId quick lookup
 * @type {Map<number, string>}
 */
const characterGuildMap = new Map();

/**
 * name (lowercased) -> guildId for uniqueness
 * @type {Map<string, string>}
 */
const guildNameIndex = new Map();

/**
 * tag (uppercased) -> guildId for uniqueness
 * @type {Map<string, string>}
 */
const guildTagIndex = new Map();

/**
 * Event listeners
 * @type {Map<string, Array<Function>>}
 */
const eventListeners = new Map();

/**
 * Guild ID counter
 * @type {number}
 */
let guildIdCounter = 0;

/**
 * Configuration
 */
let config = {
  maxMembers: DEFAULT_MAX_MEMBERS,
  bankCapacity: DEFAULT_BANK_CAPACITY
};

/**
 * Configure the guild service
 * @param {Object} options
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration
 * @returns {Object}
 */
function getConfig() {
  return { ...config };
}

/**
 * Generate a unique guild ID
 * @returns {string}
 */
function generateGuildId() {
  guildIdCounter++;
  return `guild_${Date.now()}_${guildIdCounter}`;
}

/**
 * Emit a guild event
 * @param {string} event
 * @param {Object} data
 */
function emitEvent(event, data) {
  const listeners = eventListeners.get(event) || [];
  for (const listener of listeners) {
    try {
      listener(data);
    } catch (err) {
      console.error('[GuildService] Event listener error:', err);
    }
  }
}

/**
 * Register an event listener
 * @param {string} event
 * @param {Function} callback
 */
function on(event, callback) {
  if (!eventListeners.has(event)) {
    eventListeners.set(event, []);
  }
  eventListeners.get(event).push(callback);
}

/**
 * Remove an event listener
 * @param {string} event
 * @param {Function} callback
 */
function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    const idx = listeners.indexOf(callback);
    if (idx !== -1) listeners.splice(idx, 1);
  }
}

/**
 * Validate a character ID
 * @param {number} characterId
 * @returns {boolean}
 */
function validateCharacterId(characterId) {
  return characterId && typeof characterId === 'number' && characterId > 0 && Number.isInteger(characterId);
}

/**
 * Validate guild name
 * @param {string} name
 * @returns {{ valid: boolean, error?: string }}
 */
function validateGuildName(name) {
  if (!name || typeof name !== 'string') {
    return { valid: false, error: 'Guild name is required' };
  }
  const trimmed = name.trim();
  if (trimmed.length < MIN_NAME_LENGTH) {
    return { valid: false, error: `Guild name must be at least ${MIN_NAME_LENGTH} characters` };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { valid: false, error: `Guild name must be at most ${MAX_NAME_LENGTH} characters` };
  }
  if (!/^[a-zA-Z0-9 '\-!?]+$/.test(trimmed)) {
    return { valid: false, error: 'Guild name contains invalid characters' };
  }
  return { valid: true };
}

/**
 * Validate guild tag
 * @param {string} tag
 * @returns {{ valid: boolean, error?: string }}
 */
function validateGuildTag(tag) {
  if (!tag || typeof tag !== 'string') {
    return { valid: false, error: 'Guild tag is required' };
  }
  const trimmed = tag.trim();
  if (trimmed.length < MIN_TAG_LENGTH) {
    return { valid: false, error: `Guild tag must be at least ${MIN_TAG_LENGTH} characters` };
  }
  if (trimmed.length > MAX_TAG_LENGTH) {
    return { valid: false, error: `Guild tag must be at most ${MAX_TAG_LENGTH} characters` };
  }
  if (!/^[a-zA-Z0-9]+$/.test(trimmed)) {
    return { valid: false, error: 'Guild tag must contain only letters and numbers' };
  }
  return { valid: true };
}

/**
 * Validate guild requirements object
 * @param {Object} requirements
 * @returns {{ valid: boolean, error?: string, requirements?: Object }}
 */
function validateRequirements(requirements) {
  if (requirements === null || requirements === undefined) {
    return { valid: true, requirements: null };
  }
  if (typeof requirements !== 'object' || Array.isArray(requirements)) {
    return { valid: false, error: 'Requirements must be an object' };
  }
  const parsed = {};

  if (requirements.minLevel !== undefined) {
    const lvl = requirements.minLevel;
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 9999) {
      return { valid: false, error: 'minLevel must be an integer between 1 and 9999' };
    }
    parsed.minLevel = lvl;
  }

  if (requirements.minExperience !== undefined) {
    const exp = requirements.minExperience;
    if (!Number.isInteger(exp) || exp < 0) {
      return { valid: false, error: 'minExperience must be a non-negative integer' };
    }
    parsed.minExperience = exp;
  }

  if (requirements.applicationRequired !== undefined) {
    if (typeof requirements.applicationRequired !== 'boolean') {
      return { valid: false, error: 'applicationRequired must be a boolean' };
    }
    parsed.applicationRequired = requirements.applicationRequired;
  }

  return { valid: true, requirements: Object.keys(parsed).length > 0 ? parsed : null };
}

/**
 * Check if a character is in a guild
 * @param {number} characterId
 * @returns {boolean}
 */
function isCharacterInGuild(characterId) {
  return characterGuildMap.has(characterId);
}

/**
 * Get guild for a character
 * @param {number} characterId
 * @returns {Object|null}
 */
function getCharacterGuild(characterId) {
  const guildId = characterGuildMap.get(characterId);
  return guildId ? activeGuilds.get(guildId) || null : null;
}

/**
 * Get guild by ID
 * @param {string} guildId
 * @returns {Object|null}
 */
function getGuildById(guildId) {
  return activeGuilds.get(guildId) || null;
}

/**
 * Get guild by name (case-insensitive)
 * @param {string} name
 * @returns {Object|null}
 */
function getGuildByName(name) {
  if (!name) return null;
  const guildId = guildNameIndex.get(name.trim().toLowerCase());
  return guildId ? activeGuilds.get(guildId) || null : null;
}

/**
 * Get guild by tag (case-insensitive)
 * @param {string} tag
 * @returns {Object|null}
 */
function getGuildByTag(tag) {
  if (!tag) return null;
  const guildId = guildTagIndex.get(tag.trim().toUpperCase());
  return guildId ? activeGuilds.get(guildId) || null : null;
}

/**
 * Get all active guilds (summary)
 * @returns {Array<Object>}
 */
function getActiveGuilds() {
  const guilds = [];
  for (const [guildId, guild] of activeGuilds) {
    guilds.push({
      id: guildId,
      name: guild.name,
      tag: guild.tag,
      state: guild.state,
      leader: { characterId: guild.leader.characterId, characterName: guild.leader.characterName },
      memberCount: guild.members.length,
      maxMembers: guild.maxMembers,
      level: guild.level,
      createdAt: guild.createdAt
    });
  }
  return guilds;
}

/**
 * Get count of active guilds
 * @returns {number}
 */
function getActiveGuildCount() {
  return activeGuilds.size;
}

/**
 * Get guild members
 * @param {string} guildId
 * @returns {Object} Result with members array or error
 */
function getGuildMembers(guildId) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  return {
    success: true,
    guildId,
    guildName: guild.name,
    members: guild.members.map(m => ({
      characterId: m.characterId,
      characterName: m.characterName,
      rankName: m.rankName,
      joinedAt: m.joinedAt
    })),
    memberCount: guild.members.length,
    maxMembers: guild.maxMembers
  };
}

/**
 * Create a new guild
 * @param {number} leaderId - Character ID of the founder
 * @param {Object} options
 * @param {string} options.name - Guild name (required)
 * @param {string} options.tag - Guild tag (required)
 * @param {string} [options.description] - Optional description
 * @param {Object} [options.requirements] - Joining requirements
 * @param {Object} [options.leaderData] - Pre-loaded leader data (for testing)
 * @returns {Object} Creation result
 */
function createGuild(leaderId, options = {}) {
  if (!validateCharacterId(leaderId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  if (isCharacterInGuild(leaderId)) {
    return { success: false, error: 'You are already in a guild', errorCode: GUILD_RESULTS.ALREADY_IN_GUILD };
  }

  // Validate name
  const nameValidation = validateGuildName(options.name);
  if (!nameValidation.valid) {
    return { success: false, error: nameValidation.error, errorCode: GUILD_RESULTS.INVALID_GUILD_NAME };
  }
  const guildName = options.name.trim();

  // Check name uniqueness
  if (guildNameIndex.has(guildName.toLowerCase())) {
    return { success: false, error: 'A guild with that name already exists', errorCode: GUILD_RESULTS.NAME_TAKEN };
  }

  // Validate tag
  const tagValidation = validateGuildTag(options.tag);
  if (!tagValidation.valid) {
    return { success: false, error: tagValidation.error, errorCode: GUILD_RESULTS.INVALID_GUILD_TAG };
  }
  const guildTag = options.tag.trim().toUpperCase();

  // Check tag uniqueness
  if (guildTagIndex.has(guildTag)) {
    return { success: false, error: 'A guild with that tag already exists', errorCode: GUILD_RESULTS.TAG_TAKEN };
  }

  // Validate requirements
  const reqValidation = validateRequirements(options.requirements);
  if (!reqValidation.valid) {
    return { success: false, error: reqValidation.error, errorCode: GUILD_RESULTS.INVALID_REQUIREMENTS };
  }

  const leaderName = (options.leaderData && options.leaderData.name) || `Character #${leaderId}`;
  const description = (options.description && typeof options.description === 'string')
    ? options.description.trim().slice(0, 500)
    : null;

  const guildId = generateGuildId();
  const now = Date.now();

  // Build default ranks
  const ranks = DEFAULT_RANKS.map(r => ({ ...r, permissions: { ...r.permissions } }));

  const guild = {
    id: guildId,
    name: guildName,
    tag: guildTag,
    description,
    state: GUILD_STATES.ACTIVE,
    leader: { characterId: leaderId, characterName: leaderName },
    members: [{
      characterId: leaderId,
      characterName: leaderName,
      rankName: 'Guild Master',
      joinedAt: now
    }],
    ranks,
    maxMembers: config.maxMembers,
    bankCapacity: config.bankCapacity,
    requirements: reqValidation.requirements,
    level: 1,
    experience: 0,
    createdAt: now,
    log: [{
      action: 'guild_created',
      message: `${leaderName} founded the guild.`,
      timestamp: now
    }]
  };

  activeGuilds.set(guildId, guild);
  characterGuildMap.set(leaderId, guildId);
  guildNameIndex.set(guildName.toLowerCase(), guildId);
  guildTagIndex.set(guildTag, guildId);

  emitEvent(GUILD_EVENTS.GUILD_CREATED, {
    guildId,
    guild,
    leaderId,
    leaderName
  });

  return {
    success: true,
    guildId,
    guild: _publicGuild(guild),
    message: `Guild "${guildName}" [${guildTag}] has been founded!`
  };
}

/**
 * Disband a guild (leader only)
 * @param {string} guildId
 * @param {number} characterId
 * @returns {Object}
 */
function disbandGuild(guildId, characterId) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  if (guild.leader.characterId !== characterId) {
    return { success: false, error: 'Only the Guild Master can disband the guild', errorCode: GUILD_RESULTS.NOT_GUILD_LEADER };
  }

  guild.state = GUILD_STATES.DISBANDED;
  guild.disbandedAt = Date.now();

  // Remove all member mappings
  for (const member of guild.members) {
    characterGuildMap.delete(member.characterId);
  }

  activeGuilds.delete(guildId);
  guildNameIndex.delete(guild.name.toLowerCase());
  guildTagIndex.delete(guild.tag);

  emitEvent(GUILD_EVENTS.GUILD_DISBANDED, { guildId, guild, disbandedBy: characterId });

  return {
    success: true,
    guildId,
    guildName: guild.name,
    message: `Guild "${guild.name}" has been disbanded.`
  };
}

/**
 * Format a guild object for public API output
 * @param {Object} guild
 * @returns {Object}
 */
function _publicGuild(guild) {
  return {
    id: guild.id,
    name: guild.name,
    tag: guild.tag,
    description: guild.description,
    state: guild.state,
    leader: { characterId: guild.leader.characterId, characterName: guild.leader.characterName },
    members: guild.members.map(m => ({
      characterId: m.characterId,
      characterName: m.characterName,
      rankName: m.rankName,
      joinedAt: m.joinedAt
    })),
    ranks: guild.ranks.map(r => ({ rankName: r.rankName, rankOrder: r.rankOrder })),
    memberCount: guild.members.length,
    maxMembers: guild.maxMembers,
    bankCapacity: guild.bankCapacity,
    requirements: guild.requirements,
    level: guild.level,
    experience: guild.experience,
    createdAt: guild.createdAt
  };
}

/**
 * Format guild status for display
 * @param {string} guildId
 * @returns {string}
 */
function formatGuildStatus(guildId) {
  const guild = activeGuilds.get(guildId);
  if (!guild) return 'No guild found.';
  const lines = [
    `=== [${guild.tag}] ${guild.name} ===`,
    `Level: ${guild.level}  Members: ${guild.members.length}/${guild.maxMembers}`,
    `Leader: ${guild.leader.characterName}`,
    ''
  ];
  if (guild.description) lines.splice(2, 0, guild.description, '');
  return lines.join('\n');
}

/**
 * Get operational stats
 * @returns {Object}
 */
function getStats() {
  return {
    activeGuilds: activeGuilds.size,
    playersInGuilds: characterGuildMap.size
  };
}

/**
 * Reset all state (for testing)
 */
function reset() {
  activeGuilds.clear();
  characterGuildMap.clear();
  guildNameIndex.clear();
  guildTagIndex.clear();
  eventListeners.clear();
  guildIdCounter = 0;
  config = { maxMembers: DEFAULT_MAX_MEMBERS, bankCapacity: DEFAULT_BANK_CAPACITY };
}

/**
 * Register a test guild directly (for testing)
 * @param {Object} guild
 */
function _registerTestGuild(guild) {
  if (!guild || !guild.id) throw new Error('Guild must have an id');
  activeGuilds.set(guild.id, guild);
  if (guild.members) {
    for (const member of guild.members) {
      characterGuildMap.set(member.characterId, guild.id);
    }
  }
  if (guild.name) guildNameIndex.set(guild.name.toLowerCase(), guild.id);
  if (guild.tag) guildTagIndex.set(guild.tag.toUpperCase(), guild.id);
}

module.exports = {
  // Constants
  GUILD_STATES,
  GUILD_RESULTS,
  GUILD_EVENTS,
  DEFAULT_MAX_MEMBERS,
  DEFAULT_BANK_CAPACITY,
  MIN_NAME_LENGTH,
  MAX_NAME_LENGTH,
  MIN_TAG_LENGTH,
  MAX_TAG_LENGTH,
  DEFAULT_RANKS,

  // Configuration
  configure,
  getConfig,

  // Core functions
  createGuild,
  disbandGuild,

  // Validation
  validateGuildName,
  validateGuildTag,
  validateRequirements,

  // Lookups
  isCharacterInGuild,
  getCharacterGuild,
  getGuildById,
  getGuildByName,
  getGuildByTag,
  getActiveGuilds,
  getActiveGuildCount,
  getGuildMembers,

  // Events
  on,
  off,

  // Utilities
  getStats,
  reset,
  formatGuildStatus,
  generateGuildId,
  _publicGuild,

  // Testing
  _registerTestGuild
};
