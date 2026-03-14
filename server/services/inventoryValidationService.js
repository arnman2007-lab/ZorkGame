/**
 * Inventory Validation Service
 * Prevents item duplication exploits through:
 *
 * 1. Operation locking: only one inventory operation per character at a time
 *    (blocks race conditions where two simultaneous requests duplicate an item)
 * 2. Quantity validation: requested quantity must be a positive integer within bounds
 * 3. Claimed-vs-available check: the claimed available quantity must be >= requested
 * 4. Rapid operation detection: flag suspiciously high operation rates
 */

const { reportSuspiciousActivity } = require('../middleware/suspiciousActivityDetector');

// Maximum valid quantity for any single inventory stack
const MAX_QUANTITY = 9999;

// Lock expiry: auto-release after this many ms (prevents deadlocks from crashes)
const LOCK_EXPIRY_MS = 5000;

// Rapid-op detection thresholds
const MAX_OPS_PER_WINDOW = 30;
const OP_WINDOW_MS = 5000;

// Per-character state: { locked, lockedAt, lockedBy, recentOps[] }
const characterInventoryState = new Map();

/**
 * Get or create tracking state for a character.
 * @param {number} characterId
 * @returns {Object}
 */
function getState(characterId) {
  if (!characterInventoryState.has(characterId)) {
    characterInventoryState.set(characterId, {
      locked: false,
      lockedAt: 0,
      lockedBy: null,
      recentOps: []
    });
  }
  return characterInventoryState.get(characterId);
}

/**
 * Try to acquire an exclusive lock for a character's inventory.
 * Call this before any inventory mutation; call releaseOperationLock when done.
 *
 * @param {number} characterId
 * @param {string} [operationName]  - Label for debugging (e.g. 'drop', 'trade')
 * @param {number} [nowMs]          - Override current time (for testing)
 * @returns {{ acquired: boolean, errorCode: string|null, error: string|null }}
 */
function acquireOperationLock(characterId, operationName = 'unknown', nowMs = Date.now()) {
  if (!characterId || typeof characterId !== 'number') {
    return { acquired: false, errorCode: 'INVALID_CHARACTER', error: 'Invalid character ID' };
  }

  const state = getState(characterId);

  // Auto-expire stale locks (prevents deadlocks if a previous handler crashed)
  if (state.locked && nowMs - state.lockedAt > LOCK_EXPIRY_MS) {
    state.locked = false;
    state.lockedBy = null;
  }

  if (state.locked) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Concurrent inventory operation attempt while locked (current: ${state.lockedBy}, new: ${operationName})`,
      'medium'
    );
    return {
      acquired: false,
      errorCode: 'INVENTORY_LOCKED',
      error: 'Another inventory operation is already in progress'
    };
  }

  state.locked = true;
  state.lockedAt = nowMs;
  state.lockedBy = operationName;
  return { acquired: true, errorCode: null, error: null };
}

/**
 * Release the inventory lock for a character.
 * Must be called after every acquireOperationLock (success or failure).
 *
 * @param {number} characterId
 */
function releaseOperationLock(characterId) {
  if (!characterInventoryState.has(characterId)) return;
  const state = characterInventoryState.get(characterId);
  state.locked = false;
  state.lockedBy = null;
}

/**
 * Validate an inventory operation before executing it.
 * Checks quantity bounds and claimed-vs-available quantity.
 * Also detects suspiciously rapid operation rates.
 *
 * @param {Object} params
 * @param {number}  params.characterId             - Character performing the operation
 * @param {number}  params.requestedQuantity       - How many units the player wants to move/use/drop
 * @param {number}  params.claimedAvailableQuantity- How many units the player claims to have
 * @param {string}  [params.operation]             - Operation label (e.g. 'drop', 'trade', 'sell')
 * @param {number}  [params.nowMs]                 - Override current time (for testing)
 * @returns {{ valid: boolean, errorCode: string|null, error: string|null }}
 */
function validateInventoryOperation({
  characterId,
  requestedQuantity,
  claimedAvailableQuantity,
  operation = 'unknown',
  nowMs = Date.now()
}) {
  if (!characterId || typeof characterId !== 'number') {
    return { valid: false, errorCode: 'INVALID_CHARACTER', error: 'Invalid character ID' };
  }

  // -----------------------------------------------------------------------
  // 1. Quantity type validation
  // -----------------------------------------------------------------------
  if (
    typeof requestedQuantity !== 'number' ||
    !Number.isInteger(requestedQuantity) ||
    isNaN(requestedQuantity)
  ) {
    return { valid: false, errorCode: 'INVALID_QUANTITY', error: 'Quantity must be an integer' };
  }

  // -----------------------------------------------------------------------
  // 2. Quantity bounds
  // -----------------------------------------------------------------------
  if (requestedQuantity <= 0) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Zero or negative quantity in ${operation} operation: ${requestedQuantity}`,
      'medium'
    );
    return {
      valid: false,
      errorCode: 'QUANTITY_OUT_OF_BOUNDS',
      error: 'Quantity must be greater than zero'
    };
  }

  if (requestedQuantity > MAX_QUANTITY) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Quantity exceeds maximum in ${operation} operation: ${requestedQuantity}`,
      'high'
    );
    return {
      valid: false,
      errorCode: 'QUANTITY_OUT_OF_BOUNDS',
      error: `Quantity cannot exceed ${MAX_QUANTITY}`
    };
  }

  // -----------------------------------------------------------------------
  // 3. Claimed-vs-available check (duplication prevention)
  //    The player cannot request more than they claim to have, and they
  //    cannot claim to have a negative amount.
  // -----------------------------------------------------------------------
  if (claimedAvailableQuantity !== undefined) {
    if (
      typeof claimedAvailableQuantity !== 'number' ||
      !Number.isInteger(claimedAvailableQuantity) ||
      isNaN(claimedAvailableQuantity)
    ) {
      return {
        valid: false,
        errorCode: 'INVALID_QUANTITY',
        error: 'Available quantity must be an integer'
      };
    }

    if (claimedAvailableQuantity < 0) {
      reportSuspiciousActivity(
        `character:${characterId}`,
        `Negative claimed available quantity in ${operation}: ${claimedAvailableQuantity}`,
        'high'
      );
      return {
        valid: false,
        errorCode: 'NEGATIVE_CLAIMED_QUANTITY',
        error: 'Available quantity cannot be negative'
      };
    }

    if (requestedQuantity > claimedAvailableQuantity) {
      reportSuspiciousActivity(
        `character:${characterId}`,
        `Item duplication attempt in ${operation}: requested ${requestedQuantity} but only ${claimedAvailableQuantity} claimed available`,
        'high'
      );
      return {
        valid: false,
        errorCode: 'INSUFFICIENT_QUANTITY',
        error: 'Requested quantity exceeds available quantity'
      };
    }
  }

  // -----------------------------------------------------------------------
  // 4. Rapid operation detection
  // -----------------------------------------------------------------------
  const state = getState(characterId);
  const windowStart = nowMs - OP_WINDOW_MS;
  state.recentOps = state.recentOps.filter(t => t > windowStart);

  if (state.recentOps.length >= MAX_OPS_PER_WINDOW) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Rapid inventory operations: ${state.recentOps.length} ops in ${OP_WINDOW_MS}ms (${operation})`,
      'high'
    );
    return {
      valid: false,
      errorCode: 'TOO_MANY_OPERATIONS',
      error: 'Too many inventory operations in a short period'
    };
  }

  return { valid: true, errorCode: null, error: null };
}

/**
 * Record a successfully completed inventory operation.
 * Call this after the database write succeeds to track operation rate.
 *
 * @param {number} characterId
 * @param {number} [nowMs] - Override current time (for testing)
 */
function recordCompletedOperation(characterId, nowMs = Date.now()) {
  const state = getState(characterId);
  state.recentOps.push(nowMs);
}

/**
 * Check whether a character's inventory is currently locked.
 *
 * @param {number} characterId
 * @returns {boolean}
 */
function isInventoryLocked(characterId) {
  if (!characterInventoryState.has(characterId)) return false;
  const state = characterInventoryState.get(characterId);
  // Auto-expire check
  if (state.locked && Date.now() - state.lockedAt > LOCK_EXPIRY_MS) {
    state.locked = false;
    state.lockedBy = null;
    return false;
  }
  return state.locked;
}

/**
 * Get tracking info for a character (read-only, for debugging/admin).
 *
 * @param {number} characterId
 * @returns {Object|null}
 */
function getTrackingInfo(characterId) {
  if (!characterInventoryState.has(characterId)) return null;
  const state = characterInventoryState.get(characterId);
  return {
    characterId,
    locked: state.locked,
    lockedBy: state.lockedBy,
    lockedAt: state.lockedAt,
    recentOpCount: state.recentOps.length
  };
}

/**
 * Reset tracking state for a character (e.g. on logout).
 *
 * @param {number} characterId
 */
function resetCharacterState(characterId) {
  characterInventoryState.delete(characterId);
}

/**
 * Clear all state (for tests).
 */
function clearAll() {
  characterInventoryState.clear();
}

// Exported config values for tests / integration code
const config = {
  MAX_QUANTITY,
  LOCK_EXPIRY_MS,
  MAX_OPS_PER_WINDOW,
  OP_WINDOW_MS
};

module.exports = {
  acquireOperationLock,
  releaseOperationLock,
  validateInventoryOperation,
  recordCompletedOperation,
  isInventoryLocked,
  getTrackingInfo,
  resetCharacterState,
  clearAll,
  config
};
