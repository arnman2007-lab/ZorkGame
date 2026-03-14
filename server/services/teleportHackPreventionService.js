/**
 * Teleport Hack Prevention Service
 * Validates movement requests to ensure players cannot teleport to arbitrary locations.
 *
 * Protections:
 * 1. Rate limiting: prevents speed hacks (moving too fast)
 * 2. Position authority: server is the source of truth; client-claimed positions are verified
 * 3. Destination integrity: destination must match the actual exit target, not an arbitrary ID
 * 4. Sequential movement: each move must start from the server-confirmed position
 */

const { reportSuspiciousActivity } = require('../middleware/suspiciousActivityDetector');

// Minimum milliseconds between movement actions per character
const MIN_MOVE_INTERVAL_MS = 500;

// Maximum number of rapid moves before flagging as suspicious
const SPEED_HACK_THRESHOLD = 10;
const SPEED_HACK_WINDOW_MS = 3000;

// In-memory tracking: characterId -> { lastMoveAt, serverLocationId, recentMoves[] }
const characterMovementState = new Map();

/**
 * Get or initialise movement state for a character.
 * @param {number} characterId
 * @returns {Object}
 */
function getState(characterId) {
  if (!characterMovementState.has(characterId)) {
    characterMovementState.set(characterId, {
      lastMoveAt: 0,
      serverLocationId: null,
      recentMoves: [] // timestamps of recent moves (for speed-hack detection)
    });
  }
  return characterMovementState.get(characterId);
}

/**
 * Set the authoritative server-side location for a character.
 * Should be called after a confirmed move or on login/respawn.
 *
 * @param {number} characterId
 * @param {number} locationId
 */
function setServerLocation(characterId, locationId) {
  const state = getState(characterId);
  state.serverLocationId = locationId;
}

/**
 * Get the server-authoritative location for a character.
 * Returns null if no tracking state exists (no side effects).
 *
 * @param {number} characterId
 * @returns {number|null}
 */
function getServerLocation(characterId) {
  if (!characterMovementState.has(characterId)) {
    return null;
  }
  return characterMovementState.get(characterId).serverLocationId;
}

/**
 * Validate a movement request against teleport-hack rules.
 *
 * @param {Object} params
 * @param {number}  params.characterId         - Character attempting to move
 * @param {number}  params.claimedLocationId   - Location ID the client claims to be at
 * @param {number}  params.intendedDestination - Location ID the client wants to move to
 * @param {number}  params.exitTargetLocationId- The actual exit's target location ID (from DB/exit resolver)
 * @param {number}  [params.nowMs]             - Override current time (for testing)
 * @returns {{ valid: boolean, errorCode: string|null, error: string|null }}
 */
function validateMovementRequest({
  characterId,
  claimedLocationId,
  intendedDestination,
  exitTargetLocationId,
  nowMs = Date.now()
}) {
  if (!characterId || typeof characterId !== 'number') {
    return { valid: false, errorCode: 'INVALID_CHARACTER', error: 'Invalid character ID' };
  }

  const state = getState(characterId);

  // ------------------------------------------------------------------
  // 1. Rate limiting: enforce minimum interval between moves
  // ------------------------------------------------------------------
  const elapsed = nowMs - state.lastMoveAt;
  if (state.lastMoveAt > 0 && elapsed < MIN_MOVE_INTERVAL_MS) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Speed hack suspected: moved ${elapsed}ms after last move (min ${MIN_MOVE_INTERVAL_MS}ms)`,
      'medium'
    );
    return {
      valid: false,
      errorCode: 'MOVE_TOO_FAST',
      error: 'You are moving too fast'
    };
  }

  // ------------------------------------------------------------------
  // 2. Speed hack burst detection: many moves in a short window
  // ------------------------------------------------------------------
  // Prune old entries outside window
  const windowStart = nowMs - SPEED_HACK_WINDOW_MS;
  state.recentMoves = state.recentMoves.filter(t => t > windowStart);

  if (state.recentMoves.length >= SPEED_HACK_THRESHOLD) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Speed hack burst: ${state.recentMoves.length} moves in ${SPEED_HACK_WINDOW_MS}ms`,
      'high'
    );
    return {
      valid: false,
      errorCode: 'SPEED_HACK_DETECTED',
      error: 'Abnormal movement speed detected'
    };
  }

  // ------------------------------------------------------------------
  // 3. Position authority: client-claimed location must match server state
  // ------------------------------------------------------------------
  if (
    state.serverLocationId !== null &&
    claimedLocationId !== undefined &&
    claimedLocationId !== state.serverLocationId
  ) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Position mismatch: client claims location ${claimedLocationId}, server has ${state.serverLocationId}`,
      'high'
    );
    return {
      valid: false,
      errorCode: 'POSITION_MISMATCH',
      error: 'Position mismatch – please reconnect'
    };
  }

  // ------------------------------------------------------------------
  // 4. Destination integrity: intended destination must match exit target
  // ------------------------------------------------------------------
  if (
    intendedDestination !== undefined &&
    exitTargetLocationId !== undefined &&
    intendedDestination !== exitTargetLocationId
  ) {
    reportSuspiciousActivity(
      `character:${characterId}`,
      `Teleport attempt: intended destination ${intendedDestination} does not match exit target ${exitTargetLocationId}`,
      'high'
    );
    return {
      valid: false,
      errorCode: 'DESTINATION_MISMATCH',
      error: 'Invalid movement destination'
    };
  }

  return { valid: true, errorCode: null, error: null };
}

/**
 * Confirm that a movement completed successfully.
 * Updates timestamps and position state.
 *
 * @param {number} characterId
 * @param {number} newLocationId  - The location the character actually moved to
 * @param {number} [nowMs]        - Override current time (for testing)
 */
function confirmMovement(characterId, newLocationId, nowMs = Date.now()) {
  const state = getState(characterId);
  state.lastMoveAt = nowMs;
  state.serverLocationId = newLocationId;
  state.recentMoves.push(nowMs);
}

/**
 * Reset tracking state for a character (e.g. on logout or respawn).
 *
 * @param {number} characterId
 */
function resetCharacterState(characterId) {
  characterMovementState.delete(characterId);
}

/**
 * Clear all tracking state (useful for tests).
 */
function clearAll() {
  characterMovementState.clear();
}

/**
 * Get current tracking info for a character (read-only, for debugging/admin).
 *
 * @param {number} characterId
 * @returns {Object|null}
 */
function getTrackingInfo(characterId) {
  if (!characterMovementState.has(characterId)) {
    return null;
  }
  const state = characterMovementState.get(characterId);
  return {
    characterId,
    lastMoveAt: state.lastMoveAt,
    serverLocationId: state.serverLocationId,
    recentMoveCount: state.recentMoves.length
  };
}

// Exported config values for tests / integration code
const config = {
  MIN_MOVE_INTERVAL_MS,
  SPEED_HACK_THRESHOLD,
  SPEED_HACK_WINDOW_MS
};

module.exports = {
  setServerLocation,
  getServerLocation,
  validateMovementRequest,
  confirmMovement,
  resetCharacterState,
  clearAll,
  getTrackingInfo,
  config
};
