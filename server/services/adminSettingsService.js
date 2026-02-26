/**
 * Admin Settings Service
 * Manage server configuration: character limit, exp rates, and other tunable settings.
 */

const EventEmitter = require('events');

const SETTINGS_ERRORS = {
  INVALID_CHARACTER_LIMIT: 'invalid_character_limit',
  INVALID_EXP_RATE: 'invalid_exp_rate',
  UNKNOWN_SETTING: 'unknown_setting'
};

const EVENTS = {
  SETTINGS_UPDATED: 'SETTINGS_UPDATED'
};

const DEFAULTS = {
  character_limit: 5,
  exp_rate_combat: 1.0,
  exp_rate_quest: 1.0,
  exp_rate_crafting: 1.0
};

const CHARACTER_LIMIT_MIN = 1;
const CHARACTER_LIMIT_MAX = 20;

const EXP_RATE_KEYS = ['exp_rate_combat', 'exp_rate_quest', 'exp_rate_crafting'];
const ALLOWED_KEYS = Object.keys(DEFAULTS);

let settings = { ...DEFAULTS };

const emitter = new EventEmitter();

/**
 * Validate a settings update object.
 * @param {Object} data
 * @returns {string|null} Error code or null if valid
 */
function validateSettings(data) {
  for (const key of Object.keys(data)) {
    if (!ALLOWED_KEYS.includes(key)) {
      return SETTINGS_ERRORS.UNKNOWN_SETTING;
    }
  }

  if ('character_limit' in data) {
    const v = data.character_limit;
    if (!Number.isInteger(v) || v < CHARACTER_LIMIT_MIN || v > CHARACTER_LIMIT_MAX) {
      return SETTINGS_ERRORS.INVALID_CHARACTER_LIMIT;
    }
  }

  for (const key of EXP_RATE_KEYS) {
    if (key in data) {
      const v = data[key];
      if (typeof v !== 'number' || !isFinite(v) || v <= 0) {
        return SETTINGS_ERRORS.INVALID_EXP_RATE;
      }
    }
  }

  return null;
}

/**
 * Get current server settings.
 * @returns {Object}
 */
function getSettings() {
  return { ...settings };
}

/**
 * Update one or more settings.
 * @param {string|number} actorAdminId
 * @param {Object} changes - Keys/values to update
 * @returns {{success: boolean, settings?: Object, error?: string}}
 */
function updateSettings(actorAdminId, changes) {
  const err = validateSettings(changes);
  if (err) return { success: false, error: err };

  for (const key of Object.keys(changes)) {
    settings[key] = changes[key];
  }

  emitter.emit(EVENTS.SETTINGS_UPDATED, {
    changes: { ...changes },
    actorAdminId: String(actorAdminId)
  });

  return { success: true, settings: { ...settings } };
}

function reset() {
  settings = { ...DEFAULTS };
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  SETTINGS_ERRORS,
  EVENTS,
  DEFAULTS,
  CHARACTER_LIMIT_MIN,
  CHARACTER_LIMIT_MAX,
  EXP_RATE_KEYS,
  getSettings,
  updateSettings,
  reset,
  on,
  off
};
