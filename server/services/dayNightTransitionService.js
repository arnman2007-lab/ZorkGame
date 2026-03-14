/**
 * Day/Night Transition Service
 * Manages gameplay mechanics that change when the time of day transitions between
 * day and night periods. Listens to timeOfDayService period changes and exposes
 * visibility, monster spawn, and shop state transitions with player-facing messages.
 */

const timeSvc = require('./timeOfDayService');

const { TIME_PERIODS, TIME_EVENTS, PERIOD_EFFECTS } = timeSvc;

// ==========================================
// Transition messages (from -> to)
// ==========================================

/**
 * Per-transition atmospheric messages shown to players.
 * Key format: `${fromPeriod}->${toPeriod}`
 */
const TRANSITION_MESSAGES = {
  [`${TIME_PERIODS.MIDNIGHT}->${TIME_PERIODS.DAWN}`]:
    'A faint glow appears at the edge of the horizon. Dawn is breaking.',
  [`${TIME_PERIODS.DAWN}->${TIME_PERIODS.MORNING}`]:
    'The sun rises and chases the shadows away. It is morning.',
  [`${TIME_PERIODS.MORNING}->${TIME_PERIODS.AFTERNOON}`]:
    'The sun climbs to its peak. The afternoon heat settles over the land.',
  [`${TIME_PERIODS.AFTERNOON}->${TIME_PERIODS.EVENING}`]:
    'The sun begins to descend toward the horizon. Evening approaches.',
  [`${TIME_PERIODS.EVENING}->${TIME_PERIODS.NIGHT}`]:
    'Darkness falls as the last light of day fades. Night has come.',
  [`${TIME_PERIODS.NIGHT}->${TIME_PERIODS.MIDNIGHT}`]:
    'The world plunges into the dead of night. Only the stars remain.',
};

/**
 * Gameplay notifications attached to specific transitions.
 * Each entry is an array of strings announced to players in the area.
 */
const TRANSITION_GAMEPLAY_NOTES = {
  [`${TIME_PERIODS.AFTERNOON}->${TIME_PERIODS.EVENING}`]: [
    'Shops will be closing soon.',
    'Monsters begin to stir as the light fades.',
  ],
  [`${TIME_PERIODS.EVENING}->${TIME_PERIODS.NIGHT}`]: [
    'All shops are now closed.',
    'Beware — creatures of the night roam more freely in the darkness.',
    'Visibility is reduced.',
  ],
  [`${TIME_PERIODS.NIGHT}->${TIME_PERIODS.MIDNIGHT}`]: [
    'The world is at its most dangerous. Monster activity is at its peak.',
    'Visibility is severely reduced.',
    'Stealth is greatly enhanced by the darkness.',
  ],
  [`${TIME_PERIODS.MIDNIGHT}->${TIME_PERIODS.DAWN}`]: [
    'Dawn is near. Monsters begin to retreat.',
  ],
  [`${TIME_PERIODS.DAWN}->${TIME_PERIODS.MORNING}`]: [
    'Shops are opening. It is safe to travel again.',
    'Monster activity has decreased significantly.',
    'Full visibility restored.',
  ],
  [`${TIME_PERIODS.MORNING}->${TIME_PERIODS.AFTERNOON}`]: [],
};

// ==========================================
// Transition classification
// ==========================================

/**
 * Periods considered "dark" (nighttime gameplay effects active)
 */
const DARK_PERIODS = new Set([
  TIME_PERIODS.NIGHT,
  TIME_PERIODS.MIDNIGHT,
]);

/**
 * Periods considered "dim" (partial visibility reduction)
 */
const DIM_PERIODS = new Set([
  TIME_PERIODS.DAWN,
  TIME_PERIODS.EVENING,
]);

/**
 * Periods considered "bright" (full daytime visibility)
 */
const BRIGHT_PERIODS = new Set([
  TIME_PERIODS.MORNING,
  TIME_PERIODS.AFTERNOON,
]);

// ==========================================
// Transition type classification
// ==========================================

const TRANSITION_TYPES = {
  DAY_TO_NIGHT: 'day_to_night',
  NIGHT_TO_DAY: 'night_to_day',
  DAY_PROGRESSION: 'day_progression',
  NIGHT_PROGRESSION: 'night_progression',
};

/**
 * Classify a period transition by its gameplay impact.
 * @param {string} fromPeriod
 * @param {string} toPeriod
 * @returns {string} TRANSITION_TYPES constant
 */
function classifyTransition(fromPeriod, toPeriod) {
  const fromDark = DARK_PERIODS.has(fromPeriod) || DIM_PERIODS.has(fromPeriod);
  const toDark   = DARK_PERIODS.has(toPeriod)   || DIM_PERIODS.has(toPeriod);
  const fromBright = BRIGHT_PERIODS.has(fromPeriod);
  const toBright   = BRIGHT_PERIODS.has(toPeriod);

  if (fromBright && toDark)   return TRANSITION_TYPES.DAY_TO_NIGHT;
  if (fromDark   && toBright) return TRANSITION_TYPES.NIGHT_TO_DAY;
  if (BRIGHT_PERIODS.has(fromPeriod) && BRIGHT_PERIODS.has(toPeriod)) return TRANSITION_TYPES.DAY_PROGRESSION;
  return TRANSITION_TYPES.NIGHT_PROGRESSION;
}

// ==========================================
// Public mechanics helpers
// ==========================================

/**
 * Get the current visibility multiplier from the time of day.
 * 1.0 = full visibility, < 1.0 = reduced.
 * @returns {number}
 */
function getVisibilityMultiplier() {
  return timeSvc.getCurrentEffects().visibilityModifier;
}

/**
 * Get the current monster spawn rate multiplier.
 * 1.0 = normal, > 1.0 = more monsters.
 * @returns {number}
 */
function getMonsterSpawnMultiplier() {
  return timeSvc.getCurrentEffects().monsterSpawnRate;
}

/**
 * Get the current XP multiplier.
 * @returns {number}
 */
function getXpMultiplier() {
  return timeSvc.getCurrentEffects().xpModifier;
}

/**
 * Get the current stealth bonus multiplier.
 * @returns {number}
 */
function getStealthBonus() {
  return timeSvc.getCurrentEffects().stealthBonus;
}

/**
 * Check if it is currently nighttime (dark or midnight).
 * @returns {boolean}
 */
function isNighttime() {
  return DARK_PERIODS.has(timeSvc.getCurrentPeriod());
}

/**
 * Check if it is currently a dim period (dawn or evening).
 * @returns {boolean}
 */
function isDimLight() {
  return DIM_PERIODS.has(timeSvc.getCurrentPeriod());
}

/**
 * Check if it is currently bright daytime.
 * @returns {boolean}
 */
function isBrightDay() {
  return BRIGHT_PERIODS.has(timeSvc.getCurrentPeriod());
}

// ==========================================
// Transition message helpers
// ==========================================

/**
 * Get the atmospheric transition message for a period change.
 * @param {string} fromPeriod
 * @param {string} toPeriod
 * @returns {string|null}
 */
function getTransitionMessage(fromPeriod, toPeriod) {
  return TRANSITION_MESSAGES[`${fromPeriod}->${toPeriod}`] || null;
}

/**
 * Get the gameplay notes for a period transition.
 * @param {string} fromPeriod
 * @param {string} toPeriod
 * @returns {string[]}
 */
function getTransitionGameplayNotes(fromPeriod, toPeriod) {
  return TRANSITION_GAMEPLAY_NOTES[`${fromPeriod}->${toPeriod}`] || [];
}

/**
 * Build a full formatted transition announcement for players.
 * Returns an object with the main message and gameplay notes.
 * @param {string} fromPeriod
 * @param {string} toPeriod
 * @returns {{ message: string|null, notes: string[], type: string, effects: Object }}
 */
function buildTransitionAnnouncement(fromPeriod, toPeriod) {
  const message = getTransitionMessage(fromPeriod, toPeriod);
  const notes   = getTransitionGameplayNotes(fromPeriod, toPeriod);
  const type    = classifyTransition(fromPeriod, toPeriod);
  const effects = PERIOD_EFFECTS[toPeriod];

  return { message, notes, type, effects };
}

/**
 * Format a transition announcement as a player-readable string.
 * @param {string} fromPeriod
 * @param {string} toPeriod
 * @returns {string}
 */
function formatTransitionAnnouncement(fromPeriod, toPeriod) {
  const { message, notes } = buildTransitionAnnouncement(fromPeriod, toPeriod);
  if (!message) return '';

  const lines = [message];
  if (notes.length > 0) {
    lines.push('');
    notes.forEach(n => lines.push(`  • ${n}`));
  }
  return lines.join('\n');
}

// ==========================================
// Event listener management
// ==========================================

/**
 * Internal registry for transition callbacks.
 * @type {Set<Function>}
 */
const transitionCallbacks = new Set();

/**
 * Register a callback to be called on every period transition.
 * The callback receives: { fromPeriod, toPeriod, announcement, effects }
 * @param {Function} callback
 */
function onTransition(callback) {
  transitionCallbacks.add(callback);
}

/**
 * Remove a previously registered transition callback.
 * @param {Function} callback
 */
function offTransition(callback) {
  transitionCallbacks.delete(callback);
}

/**
 * Internal handler wired into timeOfDayService PERIOD_CHANGED event.
 * @param {{ oldPeriod: string, newPeriod: string, effects: Object }} data
 */
function _handlePeriodChanged({ oldPeriod, newPeriod, effects }) {
  const announcement = buildTransitionAnnouncement(oldPeriod, newPeriod);
  const payload = {
    fromPeriod: oldPeriod,
    toPeriod: newPeriod,
    announcement,
    effects,
  };
  for (const cb of transitionCallbacks) {
    try { cb(payload); } catch (e) { /* ignore */ }
  }
}

// Wire into timeOfDayService
timeSvc.on(TIME_EVENTS.PERIOD_CHANGED, _handlePeriodChanged);

// ==========================================
// Reset (for testing)
// ==========================================

function reset() {
  transitionCallbacks.clear();
  timeSvc.off(TIME_EVENTS.PERIOD_CHANGED, _handlePeriodChanged);
  // Re-register after clearing so the module stays functional
  timeSvc.on(TIME_EVENTS.PERIOD_CHANGED, _handlePeriodChanged);
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  // Constants
  TRANSITION_MESSAGES,
  TRANSITION_GAMEPLAY_NOTES,
  TRANSITION_TYPES,
  DARK_PERIODS,
  DIM_PERIODS,
  BRIGHT_PERIODS,
  // Classification
  classifyTransition,
  // Mechanics helpers
  getVisibilityMultiplier,
  getMonsterSpawnMultiplier,
  getXpMultiplier,
  getStealthBonus,
  isNighttime,
  isDimLight,
  isBrightDay,
  // Transition messages
  getTransitionMessage,
  getTransitionGameplayNotes,
  buildTransitionAnnouncement,
  formatTransitionAnnouncement,
  // Events
  onTransition,
  offTransition,
  // Testing
  reset,
};
