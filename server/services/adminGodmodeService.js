/**
 * Admin Godmode Service
 * Toggles and tracks godmode (invincibility/testing mode) for characters.
 *
 * Godmode effects (enforced by other systems that check isGodmode()):
 *   - Immune to all incoming damage
 *   - No resource costs (mana, stamina)
 *   - No movement restrictions
 *
 * This service maintains in-memory godmode state and a toggle log for auditing.
 */

const EventEmitter = require('events');

const GODMODE_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  MISSING_CHARACTER: 'character_id_required',
  INVALID_CHARACTER: 'invalid_character_id',
  ALREADY_ACTIVE: 'godmode_already_active',
  ALREADY_INACTIVE: 'godmode_already_inactive'
};

const EVENTS = {
  GODMODE_ENABLED: 'GODMODE_ENABLED',
  GODMODE_DISABLED: 'GODMODE_DISABLED'
};

// characterId (number) → godmode info record
const godmodeRegistry = new Map();

// Toggle log: array of log entries (oldest first)
const toggleLog = [];
let nextLogId = 1;

const emitter = new EventEmitter();

/**
 * Reset service state (used in tests).
 */
function reset() {
  godmodeRegistry.clear();
  toggleLog.length = 0;
  nextLogId = 1;
}

/**
 * Enable godmode for a character.
 *
 * @param {string|number} actorAdminId - Admin performing the action
 * @param {number} characterId         - Character to enable godmode for
 * @param {Object} [opts]
 * @param {string} [opts.characterName] - Display name (for log readability)
 * @param {string} [opts.reason]        - Optional admin note
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function enableGodmode(actorAdminId, characterId, opts = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: GODMODE_ERRORS.MISSING_ACTOR };
  }

  if (characterId === undefined || characterId === null) {
    return { success: false, error: GODMODE_ERRORS.MISSING_CHARACTER };
  }

  if (typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId < 1) {
    return { success: false, error: GODMODE_ERRORS.INVALID_CHARACTER };
  }

  if (godmodeRegistry.has(characterId)) {
    return { success: false, error: GODMODE_ERRORS.ALREADY_ACTIVE };
  }

  const now = new Date().toISOString();

  const record = {
    id: nextLogId++,
    characterId,
    characterName: opts.characterName || null,
    actorAdminId,
    action: 'enable',
    reason: opts.reason || null,
    toggledAt: now
  };

  godmodeRegistry.set(characterId, {
    characterId,
    characterName: opts.characterName || null,
    enabledBy: actorAdminId,
    enabledAt: now
  });

  toggleLog.push(record);
  emitter.emit(EVENTS.GODMODE_ENABLED, { characterId, actorAdminId, record });

  return { success: true, record };
}

/**
 * Disable godmode for a character.
 *
 * @param {string|number} actorAdminId
 * @param {number} characterId
 * @param {Object} [opts]
 * @param {string} [opts.characterName]
 * @param {string} [opts.reason]
 * @returns {{ success: boolean, record?: Object, error?: string }}
 */
function disableGodmode(actorAdminId, characterId, opts = {}) {
  if (!actorAdminId && actorAdminId !== 0) {
    return { success: false, error: GODMODE_ERRORS.MISSING_ACTOR };
  }

  if (characterId === undefined || characterId === null) {
    return { success: false, error: GODMODE_ERRORS.MISSING_CHARACTER };
  }

  if (typeof characterId !== 'number' || !Number.isInteger(characterId) || characterId < 1) {
    return { success: false, error: GODMODE_ERRORS.INVALID_CHARACTER };
  }

  if (!godmodeRegistry.has(characterId)) {
    return { success: false, error: GODMODE_ERRORS.ALREADY_INACTIVE };
  }

  const record = {
    id: nextLogId++,
    characterId,
    characterName: opts.characterName || null,
    actorAdminId,
    action: 'disable',
    reason: opts.reason || null,
    toggledAt: new Date().toISOString()
  };

  godmodeRegistry.delete(characterId);
  toggleLog.push(record);
  emitter.emit(EVENTS.GODMODE_DISABLED, { characterId, actorAdminId, record });

  return { success: true, record };
}

/**
 * Toggle godmode — enables if currently inactive, disables if active.
 *
 * @param {string|number} actorAdminId
 * @param {number} characterId
 * @param {Object} [opts]
 * @returns {{ success: boolean, active?: boolean, record?: Object, error?: string }}
 */
function toggleGodmode(actorAdminId, characterId, opts = {}) {
  if (isGodmode(characterId)) {
    const result = disableGodmode(actorAdminId, characterId, opts);
    if (result.success) return { ...result, active: false };
    return result;
  } else {
    const result = enableGodmode(actorAdminId, characterId, opts);
    if (result.success) return { ...result, active: true };
    return result;
  }
}

/**
 * Check whether a character currently has godmode active.
 *
 * @param {number} characterId
 * @returns {boolean}
 */
function isGodmode(characterId) {
  return godmodeRegistry.has(characterId);
}

/**
 * Get godmode status info for a character.
 *
 * @param {number} characterId
 * @returns {Object|null} Info record, or null if not in godmode
 */
function getGodmodeInfo(characterId) {
  return godmodeRegistry.get(characterId) || null;
}

/**
 * List all characters currently in godmode.
 *
 * @returns {Object[]}
 */
function listGodmodePlayers() {
  return Array.from(godmodeRegistry.values());
}

/**
 * Get toggle log entries with optional filtering.
 *
 * @param {Object} [opts]
 * @param {number}        [opts.characterId] - Filter by character
 * @param {string|number} [opts.adminId]     - Filter by acting admin
 * @param {string}        [opts.action]      - 'enable' | 'disable'
 * @param {number}        [opts.limit=50]
 * @param {number}        [opts.offset=0]
 * @returns {Object[]} Newest first
 */
function getToggleLog({ characterId, adminId, action, limit = 50, offset = 0 } = {}) {
  let entries = [...toggleLog].reverse();

  if (characterId !== undefined) {
    entries = entries.filter(e => e.characterId === characterId);
  }
  if (adminId !== undefined) {
    entries = entries.filter(e => String(e.actorAdminId) === String(adminId));
  }
  if (action !== undefined) {
    entries = entries.filter(e => e.action === action);
  }

  return entries.slice(offset, offset + limit);
}

/**
 * Count toggle log entries with optional filtering.
 *
 * @param {Object} [opts]
 * @returns {number}
 */
function countToggles({ characterId, adminId, action } = {}) {
  return getToggleLog({ characterId, adminId, action, limit: Infinity }).length;
}

module.exports = {
  GODMODE_ERRORS,
  EVENTS,

  reset,
  enableGodmode,
  disableGodmode,
  toggleGodmode,
  isGodmode,
  getGodmodeInfo,
  listGodmodePlayers,
  getToggleLog,
  countToggles,

  on: (event, cb) => emitter.on(event, cb),
  off: (event, cb) => emitter.off(event, cb)
};
