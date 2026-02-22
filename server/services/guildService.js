/**
 * Guild Service
 * Handles guild creation, membership, and management (in-memory)
 * Guilds allow players to form persistent organisations
 */

const profanityFilter = require('../utils/profanityFilter');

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
  REQUIREMENTS_NOT_MET: 'requirements_not_met',
  INVITATION_NOT_FOUND: 'invitation_not_found',
  INVITATION_EXPIRED: 'invitation_expired',
  ALREADY_INVITED: 'already_invited',
  CANNOT_INVITE_SELF: 'cannot_invite_self',
  NOT_INVITATION_RECIPIENT: 'not_invitation_recipient',
  NOT_INVITATION_SENDER: 'not_invitation_sender',
  NO_INVITE_PERMISSION: 'no_invite_permission',
  RANK_NOT_FOUND: 'rank_not_found',
  RANK_ALREADY_EXISTS: 'rank_already_exists',
  CANNOT_MODIFY_GUILD_MASTER: 'cannot_modify_guild_master',
  RANK_HAS_MEMBERS: 'rank_has_members',
  INVALID_RANK_ORDER: 'invalid_rank_order',
  INSUFFICIENT_RANK: 'insufficient_rank',
  INVALID_PERMISSIONS: 'invalid_permissions',
  NO_MANAGE_PERMISSION: 'no_manage_permission',
  NO_PROMOTE_PERMISSION: 'no_promote_permission',
  NO_DEMOTE_PERMISSION: 'no_demote_permission',
  NO_KICK_PERMISSION: 'no_kick_permission',
  CANNOT_TARGET_SELF: 'cannot_target_self',
  BANK_FULL: 'bank_full',
  BANK_SLOT_EMPTY: 'bank_slot_empty',
  NO_BANK_PERMISSION: 'no_bank_permission',
  INVALID_QUANTITY: 'invalid_quantity',
  INVALID_ITEM: 'invalid_item',
  SAME_SLOT: 'same_slot',
  MESSAGE_EMPTY: 'message_empty',
  MESSAGE_TOO_LONG: 'message_too_long',
  PROFANITY_DETECTED: 'profanity_detected',
  INVALID_MESSAGE_TYPE: 'invalid_message_type'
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
  RANK_CHANGED: 'rank_changed',
  RANK_CREATED: 'rank_created',
  RANK_DELETED: 'rank_deleted',
  RANK_UPDATED: 'rank_updated',
  INVITATION_SENT: 'invitation_sent',
  INVITATION_ACCEPTED: 'invitation_accepted',
  INVITATION_DECLINED: 'invitation_declined',
  INVITATION_CANCELLED: 'invitation_cancelled',
  INVITATION_EXPIRED: 'invitation_expired',
  ITEM_DEPOSITED: 'item_deposited',
  ITEM_WITHDRAWN: 'item_withdrawn',
  ITEM_MOVED: 'item_moved',
  MESSAGE_SENT: 'message_sent',
  SYSTEM_MESSAGE: 'system_message'
};

/**
 * Default guild configuration
 */
const DEFAULT_MAX_MEMBERS = 100;
const DEFAULT_BANK_CAPACITY = 50;
const DEFAULT_MAX_CHAT_MESSAGE_LENGTH = 500;
const DEFAULT_MAX_CHAT_LOG_SIZE = 200;
const VALID_MESSAGE_TYPES = ['chat', 'system', 'join', 'leave', 'kick', 'promote', 'demote'];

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
 * invitationId -> invitation data
 * @type {Map<string, Object>}
 */
const pendingInvitations = new Map();

/**
 * targetCharacterId -> Set of invitationIds for quick lookup
 * @type {Map<number, Set<string>>}
 */
const characterInvitations = new Map();

/**
 * Default invitation expiration time (5 minutes)
 */
const DEFAULT_INVITATION_EXPIRY_MS = 5 * 60 * 1000;

/**
 * Guild ID counter
 * @type {number}
 */
let guildIdCounter = 0;

/**
 * Invitation ID counter
 * @type {number}
 */
let invitationIdCounter = 0;

/**
 * Configuration
 */
let config = {
  maxMembers: DEFAULT_MAX_MEMBERS,
  bankCapacity: DEFAULT_BANK_CAPACITY,
  invitationExpiryMs: DEFAULT_INVITATION_EXPIRY_MS,
  maxChatMessageLength: DEFAULT_MAX_CHAT_MESSAGE_LENGTH,
  maxChatLogSize: DEFAULT_MAX_CHAT_LOG_SIZE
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
 * Generate a unique invitation ID
 * @returns {string}
 */
function generateInvitationId() {
  invitationIdCounter++;
  return `ginv_${Date.now()}_${invitationIdCounter}`;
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
    bank: [],
    chatLog: [],
    chatMessageCounter: 0,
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
 * Check if a character has an active (non-expired) invitation to a specific guild
 * @param {string} guildId
 * @param {number} characterId
 * @returns {boolean}
 */
function hasActiveGuildInvitation(guildId, characterId) {
  const invIds = characterInvitations.get(characterId);
  if (!invIds) return false;
  const now = Date.now();
  for (const invId of invIds) {
    const inv = pendingInvitations.get(invId);
    if (inv && inv.guildId === guildId && inv.expiresAt > now) return true;
  }
  return false;
}

/**
 * Remove a single invitation from all storage
 * @param {string} invitationId
 */
function removeGuildInvitation(invitationId) {
  const inv = pendingInvitations.get(invitationId);
  if (inv) {
    const invSet = characterInvitations.get(inv.targetId);
    if (invSet) {
      invSet.delete(invitationId);
      if (invSet.size === 0) characterInvitations.delete(inv.targetId);
    }
    pendingInvitations.delete(invitationId);
  }
}

/**
 * Remove all pending invitations for a character (used when they join or leave)
 * @param {number} characterId
 */
function removeAllCharacterGuildInvitations(characterId) {
  const invIds = characterInvitations.get(characterId);
  if (invIds) {
    for (const invId of invIds) pendingInvitations.delete(invId);
    characterInvitations.delete(characterId);
  }
}

/**
 * Send a guild invitation to a character
 * @param {string} guildId
 * @param {number} inviterId - must have canInvite permission (leader or officer)
 * @param {number} targetId
 * @param {Object} [options]
 * @param {Object} [options.targetData] - Pre-loaded target character data
 * @param {Object} [options.inviterData] - Pre-loaded inviter character data
 * @returns {Object} Result
 */
function sendGuildInvitation(guildId, inviterId, targetId, options = {}) {
  if (!validateCharacterId(inviterId)) {
    return { success: false, error: 'Invalid inviter character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (!validateCharacterId(targetId)) {
    return { success: false, error: 'Invalid target character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (inviterId === targetId) {
    return { success: false, error: 'You cannot invite yourself to a guild', errorCode: GUILD_RESULTS.CANNOT_INVITE_SELF };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  // Check inviter is a member with canInvite permission
  const inviterMember = guild.members.find(m => m.characterId === inviterId);
  if (!inviterMember) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  // Look up inviter's rank permissions
  const inviterRank = guild.ranks.find(r => r.rankName === inviterMember.rankName);
  if (!inviterRank || !inviterRank.permissions.canInvite) {
    return { success: false, error: 'You do not have permission to invite members', errorCode: GUILD_RESULTS.NO_INVITE_PERMISSION };
  }

  // Check guild capacity
  if (guild.members.length >= guild.maxMembers) {
    return { success: false, error: 'The guild is full', errorCode: GUILD_RESULTS.GUILD_FULL };
  }

  // Target must not already be in a guild
  if (isCharacterInGuild(targetId)) {
    return { success: false, error: 'That player is already in a guild', errorCode: GUILD_RESULTS.ALREADY_IN_GUILD };
  }

  // No duplicate active invite to this guild
  if (hasActiveGuildInvitation(guildId, targetId)) {
    return { success: false, error: 'That player already has a pending invitation to this guild', errorCode: GUILD_RESULTS.ALREADY_INVITED };
  }

  const inviterName = (options.inviterData && options.inviterData.name) || inviterMember.characterName;
  const targetName = (options.targetData && options.targetData.name) || `Character #${targetId}`;

  const invitationId = generateInvitationId();
  const expiresAt = Date.now() + config.invitationExpiryMs;

  const invitation = {
    id: invitationId,
    guildId,
    guildName: guild.name,
    guildTag: guild.tag,
    inviterId,
    inviterName,
    targetId,
    targetName,
    createdAt: Date.now(),
    expiresAt
  };

  pendingInvitations.set(invitationId, invitation);
  if (!characterInvitations.has(targetId)) characterInvitations.set(targetId, new Set());
  characterInvitations.get(targetId).add(invitationId);

  guild.log.push({
    action: 'invitation_sent',
    message: `${inviterName} invited ${targetName} to the guild.`,
    timestamp: Date.now()
  });

  emitEvent(GUILD_EVENTS.INVITATION_SENT, {
    invitationId, invitation, guildId,
    guildName: guild.name, guildTag: guild.tag,
    inviterId, inviterName, targetId, targetName, expiresAt
  });

  return {
    success: true,
    invitationId,
    invitation: { id: invitationId, guildId, guildName: guild.name, guildTag: guild.tag, inviterId, inviterName, targetId, targetName, expiresAt },
    message: `Invitation sent to ${targetName}.`
  };
}

/**
 * Accept a guild invitation
 * @param {string} invitationId
 * @param {number} characterId - must match invitation targetId
 * @param {Object} [options]
 * @param {Object} [options.characterData] - Pre-loaded character data
 * @returns {Object} Result
 */
function acceptGuildInvitation(invitationId, characterId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return { success: false, error: 'Invitation not found', errorCode: GUILD_RESULTS.INVITATION_NOT_FOUND };
  }

  if (invitation.targetId !== characterId) {
    return { success: false, error: 'This invitation is not for you', errorCode: GUILD_RESULTS.NOT_INVITATION_RECIPIENT };
  }

  if (invitation.expiresAt <= Date.now()) {
    removeGuildInvitation(invitationId);
    return { success: false, error: 'Invitation has expired', errorCode: GUILD_RESULTS.INVITATION_EXPIRED };
  }

  const guild = activeGuilds.get(invitation.guildId);
  if (!guild) {
    removeGuildInvitation(invitationId);
    return { success: false, error: 'Guild no longer exists', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  if (guild.members.length >= guild.maxMembers) {
    return { success: false, error: 'The guild is now full', errorCode: GUILD_RESULTS.GUILD_FULL };
  }

  if (isCharacterInGuild(characterId)) {
    removeGuildInvitation(invitationId);
    return { success: false, error: 'You are already in a guild', errorCode: GUILD_RESULTS.ALREADY_IN_GUILD };
  }

  const characterName = (options.characterData && options.characterData.name) || invitation.targetName;

  const member = {
    characterId,
    characterName,
    rankName: 'Member',
    joinedAt: Date.now()
  };

  guild.members.push(member);
  characterGuildMap.set(characterId, invitation.guildId);

  guild.log.push({
    action: 'member_joined',
    message: `${characterName} joined the guild.`,
    timestamp: Date.now()
  });

  // Remove all invitations for this character
  removeAllCharacterGuildInvitations(characterId);

  emitEvent(GUILD_EVENTS.INVITATION_ACCEPTED, {
    invitationId, guildId: invitation.guildId, guildName: guild.name,
    characterId, characterName, inviterId: invitation.inviterId
  });
  emitEvent(GUILD_EVENTS.MEMBER_JOINED, {
    guildId: invitation.guildId, guildName: guild.name, member, characterId, characterName
  });

  return {
    success: true,
    guildId: invitation.guildId,
    guild: _publicGuild(guild),
    message: `You have joined [${guild.tag}] ${guild.name}!`
  };
}

/**
 * Decline a guild invitation
 * @param {string} invitationId
 * @param {number} characterId - must match invitation targetId
 * @returns {Object} Result
 */
function declineGuildInvitation(invitationId, characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return { success: false, error: 'Invitation not found', errorCode: GUILD_RESULTS.INVITATION_NOT_FOUND };
  }

  if (invitation.targetId !== characterId) {
    return { success: false, error: 'This invitation is not for you', errorCode: GUILD_RESULTS.NOT_INVITATION_RECIPIENT };
  }

  const guild = activeGuilds.get(invitation.guildId);
  if (guild) {
    guild.log.push({
      action: 'invitation_declined',
      message: `${invitation.targetName} declined the guild invitation.`,
      timestamp: Date.now()
    });
  }

  emitEvent(GUILD_EVENTS.INVITATION_DECLINED, {
    invitationId, guildId: invitation.guildId, guildName: invitation.guildName,
    targetId: invitation.targetId, targetName: invitation.targetName, inviterId: invitation.inviterId
  });

  removeGuildInvitation(invitationId);

  return {
    success: true,
    guildId: invitation.guildId,
    guildName: invitation.guildName,
    message: `You declined the invitation to [${invitation.guildTag}] ${invitation.guildName}.`
  };
}

/**
 * Cancel a guild invitation (by the inviter or a guild leader)
 * @param {string} invitationId
 * @param {number} characterId - must be inviterId or guild leader
 * @returns {Object} Result
 */
function cancelGuildInvitation(invitationId, characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const invitation = pendingInvitations.get(invitationId);
  if (!invitation) {
    return { success: false, error: 'Invitation not found', errorCode: GUILD_RESULTS.INVITATION_NOT_FOUND };
  }

  // Must be the original inviter OR the guild leader
  const guild = activeGuilds.get(invitation.guildId);
  const isLeader = guild && guild.leader.characterId === characterId;

  if (invitation.inviterId !== characterId && !isLeader) {
    return { success: false, error: 'You cannot cancel this invitation', errorCode: GUILD_RESULTS.NOT_INVITATION_SENDER };
  }

  if (guild) {
    guild.log.push({
      action: 'invitation_cancelled',
      message: `Invitation to ${invitation.targetName} was cancelled.`,
      timestamp: Date.now()
    });
  }

  emitEvent(GUILD_EVENTS.INVITATION_CANCELLED, {
    invitationId, guildId: invitation.guildId, guildName: invitation.guildName,
    targetId: invitation.targetId, targetName: invitation.targetName,
    inviterId: invitation.inviterId, cancelledBy: characterId
  });

  removeGuildInvitation(invitationId);

  return {
    success: true,
    guildId: invitation.guildId,
    guildName: invitation.guildName,
    targetId: invitation.targetId,
    targetName: invitation.targetName,
    message: `Invitation to ${invitation.targetName} has been cancelled.`
  };
}

/**
 * Get pending guild invitations for a character (as recipient)
 * @param {number} characterId
 * @returns {Array<Object>}
 */
function getCharacterGuildInvitations(characterId) {
  const invIds = characterInvitations.get(characterId);
  if (!invIds) return [];
  const now = Date.now();
  const result = [];
  for (const invId of invIds) {
    const inv = pendingInvitations.get(invId);
    if (inv && inv.expiresAt > now) {
      result.push({
        id: inv.id,
        guildId: inv.guildId,
        guildName: inv.guildName,
        guildTag: inv.guildTag,
        inviterId: inv.inviterId,
        inviterName: inv.inviterName,
        expiresAt: inv.expiresAt,
        expiresIn: inv.expiresAt - now
      });
    }
  }
  return result;
}

/**
 * Get all pending invitations for a guild
 * @param {string} guildId
 * @returns {Array<Object>}
 */
function getGuildPendingInvitations(guildId) {
  const now = Date.now();
  const result = [];
  for (const [, inv] of pendingInvitations) {
    if (inv.guildId === guildId && inv.expiresAt > now) {
      result.push({
        id: inv.id,
        targetId: inv.targetId,
        targetName: inv.targetName,
        inviterId: inv.inviterId,
        inviterName: inv.inviterName,
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
        expiresIn: inv.expiresAt - now
      });
    }
  }
  return result;
}

/**
 * Get an invitation by ID
 * @param {string} invitationId
 * @returns {Object|null}
 */
function getGuildInvitationById(invitationId) {
  return pendingInvitations.get(invitationId) || null;
}

/**
 * Get total count of pending guild invitations
 * @returns {number}
 */
function getPendingGuildInvitationCount() {
  return pendingInvitations.size;
}

/**
 * Clean up expired guild invitations
 * @returns {number} Number of invitations removed
 */
function cleanupExpiredGuildInvitations() {
  const now = Date.now();
  let count = 0;
  for (const [invId, inv] of pendingInvitations) {
    if (inv.expiresAt <= now) {
      emitEvent(GUILD_EVENTS.INVITATION_EXPIRED, {
        invitationId: invId,
        guildId: inv.guildId,
        guildName: inv.guildName,
        targetId: inv.targetId,
        targetName: inv.targetName,
        inviterId: inv.inviterId
      });
      removeGuildInvitation(invId);
      count++;
    }
  }
  return count;
}

// ─────────────────────────────────────────
// Rank / Role System
// ─────────────────────────────────────────

/**
 * All valid permission keys for a rank
 */
const VALID_PERMISSIONS = ['canInvite', 'canKick', 'canPromote', 'canDemote', 'canBank', 'canManage', 'canDisband'];

/**
 * Validate a permissions object
 * @param {Object} permissions
 * @returns {{ valid: boolean, error?: string, permissions?: Object }}
 */
function validatePermissions(permissions) {
  if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) {
    return { valid: false, error: 'Permissions must be an object' };
  }
  const out = {};
  for (const key of Object.keys(permissions)) {
    if (!VALID_PERMISSIONS.includes(key)) {
      return { valid: false, error: `Unknown permission key: "${key}". Valid keys: ${VALID_PERMISSIONS.join(', ')}` };
    }
    if (typeof permissions[key] !== 'boolean') {
      return { valid: false, error: `Permission "${key}" must be a boolean` };
    }
    out[key] = permissions[key];
  }
  return { valid: true, permissions: out };
}

/**
 * Get a member's rank object within a guild
 * @param {Object} guild
 * @param {number} characterId
 * @returns {{ member: Object|null, rank: Object|null }}
 */
function _getMemberAndRank(guild, characterId) {
  const member = guild.members.find(m => m.characterId === characterId) || null;
  if (!member) return { member: null, rank: null };
  const rank = guild.ranks.find(r => r.rankName === member.rankName) || null;
  return { member, rank };
}

/**
 * Check if a character has a specific permission in a guild
 * @param {string} guildId
 * @param {number} characterId
 * @param {string} permission
 * @returns {boolean}
 */
function hasPermission(guildId, characterId, permission) {
  const guild = activeGuilds.get(guildId);
  if (!guild) return false;
  const { rank } = _getMemberAndRank(guild, characterId);
  if (!rank) return false;
  return rank.permissions[permission] === true;
}

/**
 * Get all ranks for a guild
 * @param {string} guildId
 * @returns {Object} Result
 */
function getGuildRanks(guildId) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  return {
    success: true,
    guildId,
    ranks: guild.ranks.map(r => ({
      rankName: r.rankName,
      rankOrder: r.rankOrder,
      permissions: { ...r.permissions },
      memberCount: guild.members.filter(m => m.rankName === r.rankName).length
    }))
  };
}

/**
 * Get a single rank by name
 * @param {string} guildId
 * @param {string} rankName
 * @returns {Object} Result
 */
function getGuildRank(guildId, rankName) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const rank = guild.ranks.find(r => r.rankName === rankName);
  if (!rank) {
    return { success: false, error: `Rank "${rankName}" not found`, errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
  }
  return {
    success: true,
    rank: {
      rankName: rank.rankName,
      rankOrder: rank.rankOrder,
      permissions: { ...rank.permissions },
      memberCount: guild.members.filter(m => m.rankName === rank.rankName).length
    }
  };
}

/**
 * Create a new custom rank in a guild (requires canManage)
 * @param {string} guildId
 * @param {number} characterId - must have canManage permission
 * @param {string} rankName - must be unique within the guild
 * @param {number} rankOrder - must not conflict with existing ranks and must be > 0
 * @param {Object} [permissions] - permission overrides (defaults to all false)
 * @returns {Object} Result
 */
function createGuildRank(guildId, characterId, rankName, rankOrder, permissions = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canManage) {
    return { success: false, error: 'You do not have permission to manage ranks', errorCode: GUILD_RESULTS.NO_MANAGE_PERMISSION };
  }

  if (!rankName || typeof rankName !== 'string' || !rankName.trim()) {
    return { success: false, error: 'Rank name is required', errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
  }
  const trimmedName = rankName.trim();

  if (guild.ranks.some(r => r.rankName.toLowerCase() === trimmedName.toLowerCase())) {
    return { success: false, error: `A rank named "${trimmedName}" already exists`, errorCode: GUILD_RESULTS.RANK_ALREADY_EXISTS };
  }

  if (!Number.isInteger(rankOrder) || rankOrder <= 0) {
    return { success: false, error: 'rankOrder must be a positive integer (0 is reserved for Guild Master)', errorCode: GUILD_RESULTS.INVALID_RANK_ORDER };
  }

  // rankOrder must be > actor's own rankOrder (cannot create rank equal to or above yourself)
  if (rankOrder <= actorRank.rankOrder) {
    return { success: false, error: 'You cannot create a rank with equal or higher authority than your own', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  if (guild.ranks.some(r => r.rankOrder === rankOrder)) {
    return { success: false, error: `A rank with order ${rankOrder} already exists`, errorCode: GUILD_RESULTS.INVALID_RANK_ORDER };
  }

  const permValidation = validatePermissions(permissions);
  if (!permValidation.valid) {
    return { success: false, error: permValidation.error, errorCode: GUILD_RESULTS.INVALID_PERMISSIONS };
  }

  // Build full permissions object (default false for unspecified keys)
  const fullPerms = {};
  for (const key of VALID_PERMISSIONS) fullPerms[key] = permValidation.permissions[key] || false;

  const newRank = { rankName: trimmedName, rankOrder, permissions: fullPerms };
  guild.ranks.push(newRank);
  guild.ranks.sort((a, b) => a.rankOrder - b.rankOrder);

  guild.log.push({ action: 'rank_created', message: `Rank "${trimmedName}" was created.`, timestamp: Date.now() });

  emitEvent(GUILD_EVENTS.RANK_CREATED, { guildId, rankName: trimmedName, rankOrder, createdBy: characterId });

  return {
    success: true,
    rank: { rankName: trimmedName, rankOrder, permissions: fullPerms },
    message: `Rank "${trimmedName}" has been created.`
  };
}

/**
 * Delete a custom rank from a guild (requires canManage; cannot delete Guild Master)
 * Members with the deleted rank are reassigned to 'Member'
 * @param {string} guildId
 * @param {number} characterId
 * @param {string} rankName
 * @returns {Object} Result
 */
function deleteGuildRank(guildId, characterId, rankName) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canManage) {
    return { success: false, error: 'You do not have permission to manage ranks', errorCode: GUILD_RESULTS.NO_MANAGE_PERMISSION };
  }

  const targetRank = guild.ranks.find(r => r.rankName === rankName);
  if (!targetRank) {
    return { success: false, error: `Rank "${rankName}" not found`, errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
  }

  if (targetRank.rankOrder === 0) {
    return { success: false, error: 'The Guild Master rank cannot be deleted', errorCode: GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER };
  }

  if (targetRank.rankOrder <= actorRank.rankOrder) {
    return { success: false, error: 'You cannot delete a rank with equal or higher authority than your own', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  // Reassign members of the deleted rank to 'Member'
  const reassigned = [];
  for (const m of guild.members) {
    if (m.rankName === rankName) {
      m.rankName = 'Member';
      reassigned.push(m.characterId);
    }
  }

  guild.ranks = guild.ranks.filter(r => r.rankName !== rankName);

  guild.log.push({ action: 'rank_deleted', message: `Rank "${rankName}" was deleted.`, timestamp: Date.now() });

  emitEvent(GUILD_EVENTS.RANK_DELETED, { guildId, rankName, deletedBy: characterId, reassigned });

  return {
    success: true,
    rankName,
    reassigned,
    message: `Rank "${rankName}" has been deleted.${reassigned.length > 0 ? ` ${reassigned.length} member(s) reassigned to Member.` : ''}`
  };
}

/**
 * Update an existing rank's name and/or permissions (requires canManage)
 * @param {string} guildId
 * @param {number} characterId
 * @param {string} rankName - current name
 * @param {Object} updates - { newName?, permissions? }
 * @returns {Object} Result
 */
function updateGuildRank(guildId, characterId, rankName, updates = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canManage) {
    return { success: false, error: 'You do not have permission to manage ranks', errorCode: GUILD_RESULTS.NO_MANAGE_PERMISSION };
  }

  const targetRank = guild.ranks.find(r => r.rankName === rankName);
  if (!targetRank) {
    return { success: false, error: `Rank "${rankName}" not found`, errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
  }

  if (targetRank.rankOrder === 0 && (updates.newName || (updates.permissions && updates.permissions.canDisband === false))) {
    // Allow permission changes to Guild Master only by the Guild Master themselves
    if (actorRank.rankOrder !== 0) {
      return { success: false, error: 'The Guild Master rank can only be modified by the Guild Master', errorCode: GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER };
    }
  }

  if (targetRank.rankOrder <= actorRank.rankOrder && actorRank.rankOrder !== 0) {
    return { success: false, error: 'You cannot modify a rank with equal or higher authority than your own', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  // Apply new name
  if (updates.newName !== undefined) {
    if (!updates.newName || typeof updates.newName !== 'string' || !updates.newName.trim()) {
      return { success: false, error: 'New rank name is invalid', errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
    }
    const newName = updates.newName.trim();
    if (newName.toLowerCase() !== rankName.toLowerCase() &&
        guild.ranks.some(r => r.rankName.toLowerCase() === newName.toLowerCase())) {
      return { success: false, error: `A rank named "${newName}" already exists`, errorCode: GUILD_RESULTS.RANK_ALREADY_EXISTS };
    }
    // Rename members
    for (const m of guild.members) {
      if (m.rankName === rankName) m.rankName = newName;
    }
    targetRank.rankName = newName;
  }

  // Apply permission changes (merge, not replace)
  if (updates.permissions !== undefined) {
    const permValidation = validatePermissions(updates.permissions);
    if (!permValidation.valid) {
      return { success: false, error: permValidation.error, errorCode: GUILD_RESULTS.INVALID_PERMISSIONS };
    }
    Object.assign(targetRank.permissions, permValidation.permissions);
  }

  guild.log.push({ action: 'rank_updated', message: `Rank "${targetRank.rankName}" was updated.`, timestamp: Date.now() });

  emitEvent(GUILD_EVENTS.RANK_UPDATED, { guildId, rankName: targetRank.rankName, updatedBy: characterId });

  return {
    success: true,
    rank: { rankName: targetRank.rankName, rankOrder: targetRank.rankOrder, permissions: { ...targetRank.permissions } },
    message: `Rank "${targetRank.rankName}" has been updated.`
  };
}

/**
 * Assign a rank to a member (promote/demote)
 * Actor must have canPromote (if raising rank authority) or canDemote (if lowering)
 * Actor cannot assign a rank equal to or above their own
 * @param {string} guildId
 * @param {number} characterId - actor
 * @param {number} targetId - character being reassigned
 * @param {string} newRankName
 * @returns {Object} Result
 */
function setMemberRank(guildId, characterId, targetId, newRankName) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (!validateCharacterId(targetId)) {
    return { success: false, error: 'Invalid target character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (characterId === targetId) {
    return { success: false, error: 'You cannot change your own rank', errorCode: GUILD_RESULTS.CANNOT_TARGET_SELF };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member: actor, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!actor) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  const { member: target, rank: targetCurrentRank } = _getMemberAndRank(guild, targetId);
  if (!target) {
    return { success: false, error: 'Target character is not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  const newRank = guild.ranks.find(r => r.rankName === newRankName);
  if (!newRank) {
    return { success: false, error: `Rank "${newRankName}" not found`, errorCode: GUILD_RESULTS.RANK_NOT_FOUND };
  }

  // Cannot assign Guild Master rank
  if (newRank.rankOrder === 0) {
    return { success: false, error: 'Guild Master rank is transferred via leadership change, not rank assignment', errorCode: GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER };
  }

  // Actor cannot assign a rank >= their own authority (lower rankOrder = higher auth)
  if (newRank.rankOrder <= actorRank.rankOrder) {
    return { success: false, error: 'You cannot assign a rank with equal or higher authority than your own', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  // Cannot change rank of someone >= your own authority
  if (targetCurrentRank && targetCurrentRank.rankOrder <= actorRank.rankOrder) {
    return { success: false, error: 'You cannot change the rank of a member with equal or higher authority than your own', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  const isPromotion = targetCurrentRank && newRank.rankOrder < targetCurrentRank.rankOrder;
  const isDemotion = targetCurrentRank && newRank.rankOrder > targetCurrentRank.rankOrder;

  if (isPromotion && !actorRank.permissions.canPromote) {
    return { success: false, error: 'You do not have permission to promote members', errorCode: GUILD_RESULTS.NO_PROMOTE_PERMISSION };
  }
  if (isDemotion && !actorRank.permissions.canDemote) {
    return { success: false, error: 'You do not have permission to demote members', errorCode: GUILD_RESULTS.NO_DEMOTE_PERMISSION };
  }

  const oldRankName = target.rankName;
  target.rankName = newRankName;

  guild.log.push({
    action: 'rank_changed',
    message: `${target.characterName}'s rank changed from ${oldRankName} to ${newRankName}.`,
    timestamp: Date.now()
  });

  emitEvent(GUILD_EVENTS.RANK_CHANGED, {
    guildId, characterId: targetId, characterName: target.characterName,
    oldRankName, newRankName, changedBy: characterId,
    isPromotion: !!isPromotion, isDemotion: !!isDemotion
  });

  return {
    success: true,
    characterId: targetId,
    characterName: target.characterName,
    oldRankName,
    newRankName,
    isPromotion: !!isPromotion,
    isDemotion: !!isDemotion,
    message: `${target.characterName} has been ${isPromotion ? 'promoted' : 'demoted'} to ${newRankName}.`
  };
}

/**
 * Get rank info for a specific member
 * @param {string} guildId
 * @param {number} characterId
 * @returns {Object} Result
 */
function getMemberRank(guildId, characterId) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const { member, rank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'Character is not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  return {
    success: true,
    characterId,
    characterName: member.characterName,
    rankName: member.rankName,
    rankOrder: rank ? rank.rankOrder : null,
    permissions: rank ? { ...rank.permissions } : {}
  };
}

// ==========================================
// Guild Management (kick, leave)
// ==========================================

/**
 * Kick a member from the guild
 * @param {string} guildId
 * @param {number} characterId - actor performing the kick
 * @param {number} targetId - character to kick
 * @returns {Object} { success, kickedName, message }
 */
function kickGuildMember(guildId, characterId, targetId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (!validateCharacterId(targetId)) {
    return { success: false, error: 'Invalid target character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  if (characterId === targetId) {
    return { success: false, error: 'You cannot kick yourself', errorCode: GUILD_RESULTS.CANNOT_TARGET_SELF };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member: actor, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!actor) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canKick) {
    return { success: false, error: 'You do not have permission to kick members', errorCode: GUILD_RESULTS.NO_KICK_PERMISSION };
  }

  const { member: target, rank: targetRank } = _getMemberAndRank(guild, targetId);
  if (!target) {
    return { success: false, error: 'Target is not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  // Cannot kick Guild Master
  if (targetRank && targetRank.rankOrder === 0) {
    return { success: false, error: 'The Guild Master cannot be kicked', errorCode: GUILD_RESULTS.CANNOT_MODIFY_GUILD_MASTER };
  }

  // Cannot kick someone of equal or higher authority
  if (targetRank && actorRank && targetRank.rankOrder <= actorRank.rankOrder) {
    return { success: false, error: 'You cannot kick a member with equal or higher authority', errorCode: GUILD_RESULTS.INSUFFICIENT_RANK };
  }

  const kickedName = target.characterName;

  guild.members = guild.members.filter(m => m.characterId !== targetId);
  characterGuildMap.delete(targetId);

  guild.log.push({
    action: 'member_kicked',
    message: `${kickedName} was kicked from the guild by ${actor.characterName}.`,
    timestamp: Date.now()
  });

  // Post system message to chat
  addSystemGuildMessage(guildId, `${kickedName} was kicked from the guild.`, 'kick', targetId);

  emitEvent(GUILD_EVENTS.MEMBER_KICKED, { guildId, kickedId: targetId, kickedName, kickedBy: characterId });

  return {
    success: true,
    kickedId: targetId,
    kickedName,
    message: `${kickedName} has been kicked from the guild.`
  };
}

/**
 * Leave a guild voluntarily
 * @param {string} guildId
 * @param {number} characterId
 * @returns {Object} { success, disbanded, message }
 */
function leaveGuild(guildId, characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }

  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member, rank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  // Guild Master cannot leave unless they are the only member
  if (rank && rank.rankOrder === 0 && guild.members.length > 1) {
    return {
      success: false,
      error: 'The Guild Master cannot leave while other members are present. Transfer leadership or disband the guild first.',
      errorCode: GUILD_RESULTS.NOT_GUILD_LEADER
    };
  }

  const leaverName = member.characterName;
  const wasGuildMaster = rank && rank.rankOrder === 0;

  guild.members = guild.members.filter(m => m.characterId !== characterId);
  characterGuildMap.delete(characterId);

  // If no members remain, disband
  if (guild.members.length === 0) {
    guild.state = GUILD_STATES.DISBANDED;
    activeGuilds.delete(guildId);
    guildNameIndex.delete(guild.name.toLowerCase());
    guildTagIndex.delete(guild.tag.toUpperCase());

    emitEvent(GUILD_EVENTS.GUILD_DISBANDED, { guildId, guildName: guild.name, reason: 'last_member_left' });

    return {
      success: true,
      disbanded: true,
      message: `You left the guild. The guild has been disbanded as it had no remaining members.`
    };
  }

  guild.log.push({
    action: 'member_left',
    message: `${leaverName} left the guild.`,
    timestamp: Date.now()
  });

  addSystemGuildMessage(guildId, `${leaverName} has left the guild.`, 'leave', characterId);

  emitEvent(GUILD_EVENTS.MEMBER_LEFT, { guildId, characterId, characterName: leaverName });

  return {
    success: true,
    disbanded: false,
    wasGuildMaster,
    message: `You have left the guild.`
  };
}

// ==========================================
// Guild Bank
// ==========================================

/**
 * View guild bank contents
 * @param {string} guildId
 * @param {number} characterId
 * @returns {Object} { success, bank, slotsUsed, capacity }
 */
function getGuildBank(guildId, characterId) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canBank) {
    return { success: false, error: 'You do not have permission to access the guild bank', errorCode: GUILD_RESULTS.NO_BANK_PERMISSION };
  }
  return {
    success: true,
    bank: guild.bank.map(s => ({ ...s })),
    slotsUsed: guild.bank.length,
    capacity: guild.bankCapacity
  };
}

/**
 * Deposit an item into the guild bank
 * @param {string} guildId
 * @param {number} characterId
 * @param {Object} itemData - { itemId, itemName, quantity? }
 * @returns {Object} { success, slotPosition, message }
 */
function depositToGuildBank(guildId, characterId, itemData) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canBank) {
    return { success: false, error: 'You do not have permission to deposit to the guild bank', errorCode: GUILD_RESULTS.NO_BANK_PERMISSION };
  }

  // Validate item data
  if (!itemData || typeof itemData !== 'object' || Array.isArray(itemData)) {
    return { success: false, error: 'Invalid item data', errorCode: GUILD_RESULTS.INVALID_ITEM };
  }
  if (!Number.isInteger(itemData.itemId) || itemData.itemId <= 0) {
    return { success: false, error: 'Invalid itemId', errorCode: GUILD_RESULTS.INVALID_ITEM };
  }
  if (!itemData.itemName || typeof itemData.itemName !== 'string' || !itemData.itemName.trim()) {
    return { success: false, error: 'Invalid itemName', errorCode: GUILD_RESULTS.INVALID_ITEM };
  }

  const quantity = itemData.quantity !== undefined ? itemData.quantity : 1;
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { success: false, error: 'Quantity must be a positive integer', errorCode: GUILD_RESULTS.INVALID_QUANTITY };
  }

  if (guild.bank.length >= guild.bankCapacity) {
    return { success: false, error: 'The guild bank is full', errorCode: GUILD_RESULTS.BANK_FULL };
  }

  // Find next available slot number
  const usedSlots = new Set(guild.bank.map(s => s.slotPosition));
  let slotPosition = 1;
  while (usedSlots.has(slotPosition)) slotPosition++;

  const slot = {
    slotPosition,
    itemId: itemData.itemId,
    itemName: itemData.itemName.trim(),
    quantity,
    depositedByCharacterId: characterId,
    depositedByName: member.characterName,
    depositedAt: Date.now()
  };

  guild.bank.push(slot);
  guild.bank.sort((a, b) => a.slotPosition - b.slotPosition);

  guild.log.push({
    action: 'bank_deposit',
    message: `${member.characterName} deposited ${quantity}x ${slot.itemName}.`,
    timestamp: Date.now()
  });

  emitEvent(GUILD_EVENTS.ITEM_DEPOSITED, {
    guildId, characterId, slotPosition,
    itemId: slot.itemId, itemName: slot.itemName, quantity
  });

  return {
    success: true,
    slotPosition,
    message: `Deposited ${quantity}x ${slot.itemName} to the guild bank (slot ${slotPosition}).`
  };
}

/**
 * Withdraw an item from the guild bank
 * @param {string} guildId
 * @param {number} characterId
 * @param {number} slotPosition
 * @param {number|null} quantity - null means withdraw all
 * @returns {Object} { success, item, message }
 */
function withdrawFromGuildBank(guildId, characterId, slotPosition, quantity = null) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canBank) {
    return { success: false, error: 'You do not have permission to withdraw from the guild bank', errorCode: GUILD_RESULTS.NO_BANK_PERMISSION };
  }

  const slotIndex = guild.bank.findIndex(s => s.slotPosition === slotPosition);
  if (slotIndex === -1) {
    return { success: false, error: `No item in slot ${slotPosition}`, errorCode: GUILD_RESULTS.BANK_SLOT_EMPTY };
  }

  const slot = guild.bank[slotIndex];
  const withdrawQty = (quantity === null) ? slot.quantity : quantity;

  if (!Number.isInteger(withdrawQty) || withdrawQty <= 0) {
    return { success: false, error: 'Quantity must be a positive integer', errorCode: GUILD_RESULTS.INVALID_QUANTITY };
  }
  if (withdrawQty > slot.quantity) {
    return { success: false, error: `Only ${slot.quantity} available in that slot`, errorCode: GUILD_RESULTS.INVALID_QUANTITY };
  }

  const item = { itemId: slot.itemId, itemName: slot.itemName, quantity: withdrawQty };

  if (withdrawQty === slot.quantity) {
    guild.bank.splice(slotIndex, 1);
  } else {
    slot.quantity -= withdrawQty;
  }

  guild.log.push({
    action: 'bank_withdraw',
    message: `${member.characterName} withdrew ${withdrawQty}x ${slot.itemName}.`,
    timestamp: Date.now()
  });

  emitEvent(GUILD_EVENTS.ITEM_WITHDRAWN, {
    guildId, characterId, slotPosition,
    itemId: item.itemId, itemName: item.itemName, quantity: withdrawQty
  });

  return {
    success: true,
    item,
    message: `Withdrew ${withdrawQty}x ${item.itemName} from guild bank slot ${slotPosition}.`
  };
}

/**
 * Move an item within the guild bank (swap or move to empty slot)
 * @param {string} guildId
 * @param {number} characterId
 * @param {number} fromSlot
 * @param {number} toSlot
 * @returns {Object} { success, message }
 */
function moveGuildBankItem(guildId, characterId, fromSlot, toSlot) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }
  const { member, rank: actorRank } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }
  if (!actorRank || !actorRank.permissions.canBank) {
    return { success: false, error: 'You do not have permission to manage the guild bank', errorCode: GUILD_RESULTS.NO_BANK_PERMISSION };
  }

  if (fromSlot === toSlot) {
    return { success: false, error: 'Source and destination slots are the same', errorCode: GUILD_RESULTS.SAME_SLOT };
  }

  const fromIndex = guild.bank.findIndex(s => s.slotPosition === fromSlot);
  if (fromIndex === -1) {
    return { success: false, error: `No item in slot ${fromSlot}`, errorCode: GUILD_RESULTS.BANK_SLOT_EMPTY };
  }

  const toIndex = guild.bank.findIndex(s => s.slotPosition === toSlot);

  if (toIndex === -1) {
    // Move to empty slot
    guild.bank[fromIndex].slotPosition = toSlot;
  } else {
    // Swap slots
    guild.bank[fromIndex].slotPosition = toSlot;
    guild.bank[toIndex].slotPosition = fromSlot;
  }

  guild.bank.sort((a, b) => a.slotPosition - b.slotPosition);

  emitEvent(GUILD_EVENTS.ITEM_MOVED, { guildId, characterId, fromSlot, toSlot });

  return { success: true, message: `Moved item from slot ${fromSlot} to slot ${toSlot}.` };
}

// ==========================================
// Guild Chat Channel
// ==========================================

/**
 * Add a system message to the guild chat log (internal use)
 * @param {string} guildId
 * @param {string} message
 * @param {string} messageType - one of VALID_MESSAGE_TYPES except 'chat'
 * @param {number|null} [characterId] - character associated with the event (if any)
 * @returns {Object} { success, messageId }
 */
function addSystemGuildMessage(guildId, message, messageType = 'system', characterId = null) {
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  if (!VALID_MESSAGE_TYPES.includes(messageType)) {
    return { success: false, error: `Invalid message type: ${messageType}`, errorCode: GUILD_RESULTS.INVALID_MESSAGE_TYPE };
  }

  guild.chatMessageCounter = (guild.chatMessageCounter || 0) + 1;
  const msgId = `gchat_${guild.id}_${guild.chatMessageCounter}`;

  const entry = {
    id: msgId,
    characterId: characterId || null,
    characterName: null,
    message: String(message),
    messageType,
    timestamp: Date.now()
  };

  // If character provided, try to resolve name
  if (characterId) {
    const member = guild.members.find(m => m.characterId === characterId);
    if (member) entry.characterName = member.characterName;
  }

  guild.chatLog.push(entry);

  // Trim log if over max size
  if (guild.chatLog.length > config.maxChatLogSize) {
    guild.chatLog.splice(0, guild.chatLog.length - config.maxChatLogSize);
  }

  emitEvent(GUILD_EVENTS.SYSTEM_MESSAGE, { guildId, messageId: msgId, messageType, message, characterId });

  return { success: true, messageId: msgId };
}

/**
 * Send a chat message to the guild channel
 * @param {string} guildId
 * @param {number} characterId
 * @param {string} message
 * @returns {Object} { success, messageId, message }
 */
function sendGuildMessage(guildId, characterId, message) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  // Validate message
  if (!message || typeof message !== 'string' || !message.trim()) {
    return { success: false, error: 'Message cannot be empty', errorCode: GUILD_RESULTS.MESSAGE_EMPTY };
  }

  const trimmed = message.trim();

  if (trimmed.length > config.maxChatMessageLength) {
    return {
      success: false,
      error: `Message exceeds maximum length of ${config.maxChatMessageLength} characters`,
      errorCode: GUILD_RESULTS.MESSAGE_TOO_LONG
    };
  }

  // Profanity check
  const profanityCheck = profanityFilter.checkProfanity(trimmed);
  if (!profanityCheck.clean) {
    return { success: false, error: 'Message contains inappropriate language', errorCode: GUILD_RESULTS.PROFANITY_DETECTED };
  }

  guild.chatMessageCounter = (guild.chatMessageCounter || 0) + 1;
  const msgId = `gchat_${guild.id}_${guild.chatMessageCounter}`;

  const entry = {
    id: msgId,
    characterId,
    characterName: member.characterName,
    message: trimmed,
    messageType: 'chat',
    timestamp: Date.now()
  };

  guild.chatLog.push(entry);

  // Trim log if over max size
  if (guild.chatLog.length > config.maxChatLogSize) {
    guild.chatLog.splice(0, guild.chatLog.length - config.maxChatLogSize);
  }

  emitEvent(GUILD_EVENTS.MESSAGE_SENT, { guildId, characterId, messageId: msgId, message: trimmed });

  return { success: true, messageId: msgId, message: trimmed };
}

/**
 * Get guild chat history
 * @param {string} guildId
 * @param {number} characterId - must be guild member
 * @param {Object} [options]
 * @param {number} [options.limit=50] - max messages to return
 * @param {number} [options.offset=0] - messages to skip from most recent
 * @param {string} [options.messageType] - filter by type
 * @returns {Object} { success, messages, total }
 */
function getGuildChatHistory(guildId, characterId, options = {}) {
  if (!validateCharacterId(characterId)) {
    return { success: false, error: 'Invalid character ID', errorCode: GUILD_RESULTS.INVALID_CHARACTER };
  }
  const guild = activeGuilds.get(guildId);
  if (!guild) {
    return { success: false, error: 'Guild not found', errorCode: GUILD_RESULTS.GUILD_NOT_FOUND };
  }

  const { member } = _getMemberAndRank(guild, characterId);
  if (!member) {
    return { success: false, error: 'You are not a member of this guild', errorCode: GUILD_RESULTS.NOT_IN_GUILD };
  }

  const limit = (Number.isInteger(options.limit) && options.limit > 0) ? options.limit : 50;
  const offset = (Number.isInteger(options.offset) && options.offset >= 0) ? options.offset : 0;
  const typeFilter = options.messageType || null;

  if (typeFilter && !VALID_MESSAGE_TYPES.includes(typeFilter)) {
    return { success: false, error: `Invalid message type: ${typeFilter}`, errorCode: GUILD_RESULTS.INVALID_MESSAGE_TYPE };
  }

  let messages = typeFilter
    ? guild.chatLog.filter(m => m.messageType === typeFilter)
    : [...guild.chatLog];

  const total = messages.length;

  // Return most recent first, with offset/limit
  messages = messages.slice(-(offset + limit), messages.length - offset || undefined);
  messages = messages.reverse();

  return {
    success: true,
    messages: messages.map(m => ({ ...m })),
    total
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
  pendingInvitations.clear();
  characterInvitations.clear();
  eventListeners.clear();
  guildIdCounter = 0;
  invitationIdCounter = 0;
  config = { maxMembers: DEFAULT_MAX_MEMBERS, bankCapacity: DEFAULT_BANK_CAPACITY, invitationExpiryMs: DEFAULT_INVITATION_EXPIRY_MS, maxChatMessageLength: DEFAULT_MAX_CHAT_MESSAGE_LENGTH, maxChatLogSize: DEFAULT_MAX_CHAT_LOG_SIZE };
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

  // Guild Management
  kickGuildMember,
  leaveGuild,

  // Guild Chat
  VALID_MESSAGE_TYPES,
  DEFAULT_MAX_CHAT_MESSAGE_LENGTH,
  DEFAULT_MAX_CHAT_LOG_SIZE,
  sendGuildMessage,
  getGuildChatHistory,
  addSystemGuildMessage,

  // Guild Bank
  getGuildBank,
  depositToGuildBank,
  withdrawFromGuildBank,
  moveGuildBankItem,

  // Rank / Role system
  VALID_PERMISSIONS,
  validatePermissions,
  hasPermission,
  getGuildRanks,
  getGuildRank,
  createGuildRank,
  deleteGuildRank,
  updateGuildRank,
  setMemberRank,
  getMemberRank,

  // Invitation functions
  sendGuildInvitation,
  acceptGuildInvitation,
  declineGuildInvitation,
  cancelGuildInvitation,
  getCharacterGuildInvitations,
  getGuildPendingInvitations,
  getGuildInvitationById,
  getPendingGuildInvitationCount,
  cleanupExpiredGuildInvitations,
  hasActiveGuildInvitation,
  DEFAULT_INVITATION_EXPIRY_MS,

  // Utilities
  getStats,
  reset,
  formatGuildStatus,
  generateGuildId,
  generateInvitationId,
  _publicGuild,

  // Testing
  _registerTestGuild
};
