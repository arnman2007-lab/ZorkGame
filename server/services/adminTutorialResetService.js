/**
 * Admin Tutorial Reset Service
 * Allows admins to reset a character's tutorial progress.
 *
 * Workflow:
 *   1. Admin calls resetTutorialProgress(actorAdminId, characterId, options)
 *   2. Service validates inputs and records the reset in an audit log
 *   3. Emits TUTORIAL_RESET event for downstream handlers (e.g. progress/reward services)
 *   4. Caller is responsible for also clearing tutorialProgressService and
 *      tutorialCompletionRewardService state for the character if running in-process.
 *
 * Options:
 *   resetReward {boolean} - also reset the completion reward claim (default: true)
 *   reason      {string}  - optional admin note for audit purposes
 */

'use strict';

const EventEmitter = require('events');

// ─── Constants ───────────────────────────────────────────────────────────────

const RESET_ERRORS = {
  MISSING_ACTOR: 'actor_required',
  INVALID_CHARACTER: 'invalid_character_id',
  REASON_TOO_LONG: 'reason_too_long'
};

const EVENTS = {
  TUTORIAL_RESET: 'TUTORIAL_RESET'
};

const MAX_REASON_LENGTH = 500;

// ─── State ───────────────────────────────────────────────────────────────────

/** @type {Array<Object>} Ordered list of all reset actions (oldest first) */
let resetLog = [];
let nextLogId = 1;

const emitter = new EventEmitter();

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Return true if characterId is a positive integer.
 * @param {*} characterId
 * @returns {boolean}
 */
function isValidCharacterId(characterId) {
  return (
    characterId !== null &&
    characterId !== undefined &&
    typeof characterId === 'number' &&
    Number.isInteger(characterId) &&
    characterId > 0
  );
}

// ─── Core API ─────────────────────────────────────────────────────────────────

/**
 * Reset a character's tutorial progress.
 *
 * @param {string|number} actorAdminId - ID of the admin performing the reset
 * @param {number}        characterId  - ID of the character whose progress is reset
 * @param {Object}        [options]
 * @param {boolean}       [options.resetReward=true]  - also reset completion reward claim
 * @param {string}        [options.reason]             - optional admin note
 * @returns {{ success: boolean, reset?: Object, error?: string }}
 */
function resetTutorialProgress(actorAdminId, characterId, options = {}) {
  // Validate actor
  if (
    actorAdminId === null ||
    actorAdminId === undefined ||
    actorAdminId === '' ||
    actorAdminId === 0
  ) {
    return { success: false, error: RESET_ERRORS.MISSING_ACTOR };
  }

  // Validate characterId
  if (!isValidCharacterId(characterId)) {
    return { success: false, error: RESET_ERRORS.INVALID_CHARACTER };
  }

  // Validate reason length
  const reason = options.reason !== undefined ? options.reason : null;
  if (reason !== null && typeof reason === 'string' && reason.length > MAX_REASON_LENGTH) {
    return { success: false, error: RESET_ERRORS.REASON_TOO_LONG };
  }
  if (reason !== null && typeof reason !== 'string') {
    return { success: false, error: RESET_ERRORS.REASON_TOO_LONG };
  }

  const resetReward = options.resetReward !== false; // default true

  const entry = {
    id: nextLogId++,
    characterId,
    actorAdminId: String(actorAdminId),
    resetAt: new Date().toISOString(),
    resetReward,
    reason: reason || null
  };

  resetLog.push(entry);

  emitter.emit(EVENTS.TUTORIAL_RESET, {
    characterId,
    actorAdminId: String(actorAdminId),
    resetReward,
    reason: entry.reason
  });

  return { success: true, reset: entry };
}

/**
 * Retrieve the audit log of tutorial resets.
 *
 * @param {number} [characterId] - if provided, filter to resets for this character
 * @returns {Object[]} Array of reset log entries (oldest first)
 */
function getResetLog(characterId) {
  if (characterId !== undefined) {
    return resetLog.filter(e => e.characterId === characterId);
  }
  return [...resetLog];
}

/**
 * Check whether a character's tutorial has ever been reset by an admin.
 *
 * @param {number} characterId
 * @returns {boolean}
 */
function wasReset(characterId) {
  return resetLog.some(e => e.characterId === characterId);
}

/**
 * Return the most recent reset entry for a character, or null if never reset.
 *
 * @param {number} characterId
 * @returns {Object|null}
 */
function getLastReset(characterId) {
  const entries = resetLog.filter(e => e.characterId === characterId);
  return entries.length > 0 ? entries[entries.length - 1] : null;
}

/**
 * Count total tutorial resets (optionally filtered by characterId).
 *
 * @param {number} [characterId]
 * @returns {number}
 */
function countResets(characterId) {
  if (characterId !== undefined) {
    return resetLog.filter(e => e.characterId === characterId).length;
  }
  return resetLog.length;
}

/**
 * Reset module state. Used in tests.
 */
function reset() {
  resetLog = [];
  nextLogId = 1;
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  RESET_ERRORS,
  EVENTS,
  MAX_REASON_LENGTH,
  resetTutorialProgress,
  getResetLog,
  wasReset,
  getLastReset,
  countResets,
  reset,
  on,
  off
};
