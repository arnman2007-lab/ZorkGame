/**
 * Action Timing Validation Service
 * Prevents speed hacks by enforcing minimum cooldown intervals between game actions.
 *
 * Each action type has a minimum cooldown (ms). If a character submits the same
 * action type faster than allowed, the request is rejected and suspicious activity
 * is reported. A burst counter tracks how many violations have occurred in a
 * sliding window — repeated violations trigger a higher-severity report.
 */

const { reportSuspiciousActivity } = require('../middleware/suspiciousActivityDetector');

// ---------------------------------------------------------------------------
// Action cooldowns (milliseconds)
// ---------------------------------------------------------------------------
const ACTION_COOLDOWNS = {
  movement:  500,   // moving between rooms
  attack:    800,   // attacking an NPC or player
  flee:     1000,   // fleeing combat
  defend:    800,   // defend command
  skill:    1000,   // using a class skill
  craft:    2000,   // crafting an item
  trade:     500,   // trade operations
  shop:      300,   // buy/sell at a shop
  chat:      200,   // sending a chat message
  inventory: 300,   // inventory mutations (take/drop/equip)
  quest:     500,   // quest acceptance / abandonment
  use:       500,   // using an item
  default:   300    // fallback for unrecognised action types
};

// Sliding window (ms) for burst violation tracking
const BURST_WINDOW_MS = 10000;

// How many violations within the window triggers a HIGH severity report
const HIGH_SEVERITY_THRESHOLD = 5;

// Lock-expiry guard: auto-clear per-action cooldown after this many ms
// (safety net in case a crash leaves a stale timestamp)
const MAX_COOLDOWN_SAFETY_CAP_MS = 10000;

// Per-character state:
//   lastActionTime: Map<actionType, timestampMs>
//   violations:     Array<timestampMs>  — recent violation times
const characterState = new Map();

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function getState(characterId) {
  if (!characterState.has(characterId)) {
    characterState.set(characterId, {
      lastActionTime: new Map(),
      violations: []
    });
  }
  return characterState.get(characterId);
}

function getCooldown(actionType) {
  return ACTION_COOLDOWNS[actionType] !== undefined
    ? ACTION_COOLDOWNS[actionType]
    : ACTION_COOLDOWNS.default;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validate whether a character is allowed to perform an action right now.
 *
 * @param {Object} params
 * @param {number}  params.characterId  - Character performing the action
 * @param {string}  params.actionType   - Action category (e.g. 'movement', 'attack')
 * @param {number}  [params.nowMs]      - Override current time (for testing)
 * @returns {{ allowed: boolean, errorCode: string|null, error: string|null,
 *             remainingCooldownMs: number }}
 */
function validateActionTiming({ characterId, actionType, nowMs = Date.now() }) {
  if (!characterId || typeof characterId !== 'number') {
    return {
      allowed: false,
      errorCode: 'INVALID_CHARACTER',
      error: 'Invalid character ID',
      remainingCooldownMs: 0
    };
  }

  if (!actionType || typeof actionType !== 'string') {
    return {
      allowed: false,
      errorCode: 'INVALID_ACTION_TYPE',
      error: 'Invalid action type',
      remainingCooldownMs: 0
    };
  }

  const cooldownMs = getCooldown(actionType);
  const state = getState(characterId);
  const lastTime = state.lastActionTime.get(actionType) || 0;

  // Safety cap: if the stored timestamp is impossibly old treat it as 0
  const elapsed = nowMs - lastTime;
  const effectiveLastTime = elapsed > MAX_COOLDOWN_SAFETY_CAP_MS ? 0 : lastTime;
  const effectiveElapsed = nowMs - effectiveLastTime;

  if (effectiveElapsed < cooldownMs) {
    const remaining = cooldownMs - effectiveElapsed;

    // Record violation and compute severity
    state.violations.push(nowMs);
    const windowStart = nowMs - BURST_WINDOW_MS;
    state.violations = state.violations.filter(t => t > windowStart);

    const severity = state.violations.length >= HIGH_SEVERITY_THRESHOLD ? 'high' : 'medium';

    reportSuspiciousActivity(
      `character:${characterId}`,
      `Speed hack attempt: action '${actionType}' submitted ${effectiveElapsed}ms after last (cooldown: ${cooldownMs}ms). Violations in window: ${state.violations.length}`,
      severity
    );

    return {
      allowed: false,
      errorCode: 'ACTION_TOO_FAST',
      error: `Action '${actionType}' is on cooldown`,
      remainingCooldownMs: remaining
    };
  }

  return {
    allowed: true,
    errorCode: null,
    error: null,
    remainingCooldownMs: 0
  };
}

/**
 * Record that a character successfully performed an action.
 * Must be called after the action is accepted and executed.
 *
 * @param {number} characterId
 * @param {string} actionType
 * @param {number} [nowMs]
 */
function recordAction(characterId, actionType, nowMs = Date.now()) {
  if (!characterId || typeof characterId !== 'number') return;
  if (!actionType || typeof actionType !== 'string') return;

  const state = getState(characterId);
  state.lastActionTime.set(actionType, nowMs);
}

/**
 * Get the remaining cooldown for a character's action type.
 *
 * @param {number} characterId
 * @param {string} actionType
 * @param {number} [nowMs]
 * @returns {number} Remaining ms (0 if action is ready)
 */
function getRemainingCooldown(characterId, actionType, nowMs = Date.now()) {
  if (!characterId || !actionType) return 0;
  const state = getState(characterId);
  const lastTime = state.lastActionTime.get(actionType) || 0;
  const cooldownMs = getCooldown(actionType);
  const elapsed = nowMs - lastTime;
  return elapsed >= cooldownMs ? 0 : cooldownMs - elapsed;
}

/**
 * Check whether a character currently has any active violations in the burst window.
 *
 * @param {number} characterId
 * @param {number} [nowMs]
 * @returns {{ violationCount: number, isBursting: boolean }}
 */
function getViolationStatus(characterId, nowMs = Date.now()) {
  if (!characterState.has(characterId)) {
    return { violationCount: 0, isBursting: false };
  }
  const state = characterState.get(characterId);
  const windowStart = nowMs - BURST_WINDOW_MS;
  const recent = state.violations.filter(t => t > windowStart);
  return {
    violationCount: recent.length,
    isBursting: recent.length >= HIGH_SEVERITY_THRESHOLD
  };
}

/**
 * Reset all timing state for a character (e.g. on logout).
 *
 * @param {number} characterId
 */
function resetCharacterState(characterId) {
  characterState.delete(characterId);
}

/**
 * Clear all state (for tests).
 */
function clearAll() {
  characterState.clear();
}

// Exported config for tests / integration code
const config = {
  ACTION_COOLDOWNS,
  BURST_WINDOW_MS,
  HIGH_SEVERITY_THRESHOLD,
  MAX_COOLDOWN_SAFETY_CAP_MS
};

module.exports = {
  validateActionTiming,
  recordAction,
  getRemainingCooldown,
  getViolationStatus,
  resetCharacterState,
  clearAll,
  config
};
