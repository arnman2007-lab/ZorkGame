'use strict';

/**
 * Auto-Loot Service
 * Manages per-character auto-loot preference and automatic loot collection after combat victory.
 * When auto-loot is enabled for a character, loot generated from NPC kills is automatically
 * collected rather than dropped to the ground.
 */

const npcLootTableService = require('./npcLootTableService');

// ─── Constants ────────────────────────────────────────────────────────────────

const ERRORS = {
  INVALID_CHARACTER: 'invalid_character',
  INVALID_NPC: 'invalid_npc',
  AUTO_LOOT_DISABLED: 'auto_loot_disabled'
};

const EVENTS = {
  AUTO_LOOT_ENABLED: 'auto_loot_enabled',
  AUTO_LOOT_DISABLED: 'auto_loot_disabled',
  LOOT_COLLECTED: 'loot_collected'
};

// ─── State ────────────────────────────────────────────────────────────────────

/** @type {Set<number>} character IDs with auto-loot enabled */
let enabledCharacters = new Set();

/** @type {Map<string, Set<Function>>} event listeners */
let eventListeners = new Map();

// ─── Internal helpers ─────────────────────────────────────────────────────────

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(data); } catch (_) { /* swallow */ }
    }
  }
}

function isValidCharacterId(id) {
  return Number.isInteger(id) && id > 0;
}

// ─── Event API ────────────────────────────────────────────────────────────────

function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ─── Preference management ────────────────────────────────────────────────────

/**
 * Enable auto-loot for a character.
 * @param {number} characterId
 * @returns {{ success: boolean, characterId?: number, enabled?: boolean, error?: string }}
 */
function enableAutoLoot(characterId) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  enabledCharacters.add(characterId);
  emitEvent(EVENTS.AUTO_LOOT_ENABLED, { characterId });
  return { success: true, characterId, enabled: true };
}

/**
 * Disable auto-loot for a character.
 * @param {number} characterId
 * @returns {{ success: boolean, characterId?: number, enabled?: boolean, error?: string }}
 */
function disableAutoLoot(characterId) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  enabledCharacters.delete(characterId);
  emitEvent(EVENTS.AUTO_LOOT_DISABLED, { characterId });
  return { success: true, characterId, enabled: false };
}

/**
 * Toggle auto-loot for a character.
 * @param {number} characterId
 * @returns {{ success: boolean, characterId?: number, enabled?: boolean, error?: string }}
 */
function toggleAutoLoot(characterId) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (enabledCharacters.has(characterId)) {
    return disableAutoLoot(characterId);
  }
  return enableAutoLoot(characterId);
}

/**
 * Check if auto-loot is enabled for a character.
 * @param {number} characterId
 * @returns {boolean}
 */
function isAutoLootEnabled(characterId) {
  if (!isValidCharacterId(characterId)) return false;
  return enabledCharacters.has(characterId);
}

// ─── Loot collection ──────────────────────────────────────────────────────────

/**
 * Process auto-loot after an NPC kill.
 * Generates loot from the NPC's loot table and returns it as collected items.
 * Only collects if auto-loot is enabled for the character.
 *
 * @param {number} characterId
 * @param {number} npcId
 * @param {Object} [options={}]
 * @param {Function} [options.rng] - injectable RNG (0-1)
 * @param {number} [options.luckMultiplier] - multiplies loot drop chances
 * @returns {{ success: boolean, collected?: boolean, drops?: Array, currency?: number, error?: string }}
 */
function processAutoLoot(characterId, npcId, options = {}) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (!Number.isInteger(npcId) || npcId <= 0) {
    return { success: false, error: ERRORS.INVALID_NPC };
  }
  if (!enabledCharacters.has(characterId)) {
    return { success: false, error: ERRORS.AUTO_LOOT_DISABLED, collected: false };
  }

  const lootResult = npcLootTableService.generateLoot(npcId, options);
  if (!lootResult.success) {
    // generateLoot returns success:true even for no-table NPCs; this path is for hard errors
    return { success: false, error: lootResult.reason || 'loot_generation_failed' };
  }

  const { drops, currency } = lootResult;

  emitEvent(EVENTS.LOOT_COLLECTED, { characterId, npcId, drops, currency });

  return {
    success: true,
    collected: true,
    drops,
    currency,
    message: formatLootMessage(drops, currency)
  };
}

// ─── Formatting ───────────────────────────────────────────────────────────────

/**
 * Format a loot collection result as a human-readable string.
 * @param {Array} drops
 * @param {number} currency
 * @returns {string}
 */
function formatLootMessage(drops, currency) {
  const parts = [];
  if (Array.isArray(drops)) {
    for (const drop of drops) {
      parts.push(`${drop.itemType} x${drop.qty}`);
    }
  }
  if (typeof currency === 'number' && currency > 0) {
    parts.push(`${currency} copper`);
  }
  if (parts.length === 0) return 'Auto-loot: nothing to collect.';
  return `Auto-loot collected: ${parts.join(', ')}.`;
}

// ─── Testing ──────────────────────────────────────────────────────────────────

/**
 * Reset all state (for testing).
 */
function reset() {
  enabledCharacters.clear();
  eventListeners.clear();
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  ERRORS,
  EVENTS,
  on,
  off,
  enableAutoLoot,
  disableAutoLoot,
  toggleAutoLoot,
  isAutoLootEnabled,
  processAutoLoot,
  formatLootMessage,
  reset
};
