'use strict';

/**
 * Quickslot Service
 * Manages per-character quickslot bars (10 slots) for frequently used items.
 * Slots are keyed 1-10; each slot stores an item name string.
 * Provides assign, clear, query, and use-command operations.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_SLOTS = 10;

const ERRORS = {
  INVALID_CHARACTER: 'invalid_character',
  INVALID_SLOT: 'invalid_slot',
  SLOT_EMPTY: 'slot_empty',
  INVALID_ITEM: 'invalid_item'
};

const EVENTS = {
  SLOT_SET: 'slot_set',
  SLOT_CLEARED: 'slot_cleared',
  SLOT_USED: 'slot_used'
};

// ─── State ────────────────────────────────────────────────────────────────────

/** @type {Map<number, Map<number, string>>} characterId -> (slot -> itemName) */
let characterSlots = new Map();

/** @type {Map<string, Set<Function>>} */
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

function isValidSlot(slot) {
  return Number.isInteger(slot) && slot >= 1 && slot <= MAX_SLOTS;
}

function getSlotsMap(characterId) {
  if (!characterSlots.has(characterId)) {
    characterSlots.set(characterId, new Map());
  }
  return characterSlots.get(characterId);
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

// ─── Slot Management ──────────────────────────────────────────────────────────

/**
 * Assign an item to a quickslot.
 * @param {number} characterId
 * @param {number} slot - 1 to MAX_SLOTS
 * @param {string} itemName
 * @returns {{ success: boolean, characterId?: number, slot?: number, itemName?: string, error?: string }}
 */
function setSlot(characterId, slot, itemName) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (!isValidSlot(slot)) {
    return { success: false, error: ERRORS.INVALID_SLOT };
  }
  if (typeof itemName !== 'string' || itemName.trim() === '') {
    return { success: false, error: ERRORS.INVALID_ITEM };
  }

  const name = itemName.trim();
  getSlotsMap(characterId).set(slot, name);
  emitEvent(EVENTS.SLOT_SET, { characterId, slot, itemName: name });
  return { success: true, characterId, slot, itemName: name };
}

/**
 * Clear a quickslot.
 * @param {number} characterId
 * @param {number} slot
 * @returns {{ success: boolean, characterId?: number, slot?: number, error?: string }}
 */
function clearSlot(characterId, slot) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (!isValidSlot(slot)) {
    return { success: false, error: ERRORS.INVALID_SLOT };
  }

  getSlotsMap(characterId).delete(slot);
  emitEvent(EVENTS.SLOT_CLEARED, { characterId, slot });
  return { success: true, characterId, slot };
}

/**
 * Get the item assigned to a slot.
 * @param {number} characterId
 * @param {number} slot
 * @returns {{ success: boolean, slot?: number, itemName?: string|null, error?: string }}
 */
function getSlot(characterId, slot) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (!isValidSlot(slot)) {
    return { success: false, error: ERRORS.INVALID_SLOT };
  }

  const itemName = getSlotsMap(characterId).get(slot) || null;
  return { success: true, slot, itemName };
}

/**
 * Get all quickslots for a character as a plain object (slot -> itemName).
 * Empty slots are omitted.
 * @param {number} characterId
 * @returns {{ success: boolean, slots?: Object, error?: string }}
 */
function getSlots(characterId) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }

  const map = getSlotsMap(characterId);
  const slots = {};
  for (const [slot, itemName] of map.entries()) {
    slots[slot] = itemName;
  }
  return { success: true, slots };
}

/**
 * Use a quickslot — returns the game command to execute for the assigned item.
 * Does NOT dispatch the command itself; callers submit it to the game.
 * @param {number} characterId
 * @param {number} slot
 * @returns {{ success: boolean, slot?: number, itemName?: string, command?: string, error?: string }}
 */
function useSlot(characterId, slot) {
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: ERRORS.INVALID_CHARACTER };
  }
  if (!isValidSlot(slot)) {
    return { success: false, error: ERRORS.INVALID_SLOT };
  }

  const itemName = getSlotsMap(characterId).get(slot) || null;
  if (!itemName) {
    return { success: false, error: ERRORS.SLOT_EMPTY };
  }

  const command = `use ${itemName}`;
  emitEvent(EVENTS.SLOT_USED, { characterId, slot, itemName, command });
  return { success: true, slot, itemName, command };
}

// ─── Testing ──────────────────────────────────────────────────────────────────

function reset() {
  characterSlots.clear();
  eventListeners.clear();
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  MAX_SLOTS,
  ERRORS,
  EVENTS,
  on,
  off,
  setSlot,
  clearSlot,
  getSlot,
  getSlots,
  useSlot,
  reset
};
