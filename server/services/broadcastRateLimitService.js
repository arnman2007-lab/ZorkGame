/**
 * Broadcast Rate Limit Service
 * Prevents broadcast spam by enforcing per-character message rate limits.
 * Uses a sliding window algorithm: each character may send at most `limit`
 * messages within a rolling `windowMs` millisecond window.
 */

/** Default maximum broadcasts allowed per window */
const DEFAULT_LIMIT = 10;

/** Default sliding window size in milliseconds (10 seconds) */
const DEFAULT_WINDOW_MS = 10000;

/**
 * Map of characterId -> array of timestamp numbers (ms since epoch).
 * Each entry records when a broadcast was sent.
 * @type {Map<number, number[]>}
 */
const broadcastLog = new Map();

/**
 * Purge timestamps that have fallen outside the current window.
 * @param {number[]} timestamps - Mutable array of timestamps for a character
 * @param {number} now - Current time in ms
 * @param {number} windowMs - Window size in ms
 */
function pruneOld(timestamps, now, windowMs) {
  const cutoff = now - windowMs;
  let i = 0;
  while (i < timestamps.length && timestamps[i] <= cutoff) {
    i++;
  }
  if (i > 0) {
    timestamps.splice(0, i);
  }
}

/**
 * Check whether a character is currently rate-limited.
 * Does NOT record a new broadcast event.
 * @param {number} characterId - The character to check
 * @param {number} [limit=DEFAULT_LIMIT] - Max broadcasts allowed per window
 * @param {number} [windowMs=DEFAULT_WINDOW_MS] - Window size in ms
 * @returns {boolean} True if the character has hit the rate limit
 */
function isRateLimited(characterId, limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS) {
  if (!characterId || typeof characterId !== 'number') {
    return false;
  }
  const now = Date.now();
  const timestamps = broadcastLog.get(characterId);
  if (!timestamps || timestamps.length === 0) {
    return false;
  }
  pruneOld(timestamps, now, windowMs);
  return timestamps.length >= limit;
}

/**
 * Attempt to record a broadcast for a character.
 * If the character is under the limit, the event is recorded and the broadcast
 * is allowed. If they are at or over the limit, the event is NOT recorded and
 * the broadcast is denied.
 * @param {number} characterId - The character sending a broadcast
 * @param {number} [limit=DEFAULT_LIMIT] - Max broadcasts allowed per window
 * @param {number} [windowMs=DEFAULT_WINDOW_MS] - Window size in ms
 * @returns {{ allowed: boolean, remaining: number, resetAt: number|null }}
 *   - allowed: whether this broadcast should be delivered
 *   - remaining: how many more broadcasts are allowed in the current window
 *   - resetAt: timestamp (ms) when the oldest message expires, or null if unlimited
 */
function recordBroadcast(characterId, limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS) {
  if (!characterId || typeof characterId !== 'number') {
    return { allowed: false, remaining: 0, resetAt: null };
  }

  const now = Date.now();

  if (!broadcastLog.has(characterId)) {
    broadcastLog.set(characterId, []);
  }
  const timestamps = broadcastLog.get(characterId);
  pruneOld(timestamps, now, windowMs);

  if (timestamps.length >= limit) {
    const resetAt = timestamps[0] + windowMs;
    return { allowed: false, remaining: 0, resetAt };
  }

  timestamps.push(now);
  const remaining = limit - timestamps.length;
  const resetAt = timestamps.length > 0 ? timestamps[0] + windowMs : null;
  return { allowed: true, remaining, resetAt };
}

/**
 * Get the number of broadcasts a character has sent in the current window.
 * @param {number} characterId
 * @param {number} [windowMs=DEFAULT_WINDOW_MS]
 * @returns {number}
 */
function getBroadcastCount(characterId, windowMs = DEFAULT_WINDOW_MS) {
  if (!characterId || typeof characterId !== 'number') {
    return 0;
  }
  const timestamps = broadcastLog.get(characterId);
  if (!timestamps) {
    return 0;
  }
  pruneOld(timestamps, Date.now(), windowMs);
  return timestamps.length;
}

/**
 * Get remaining allowed broadcasts for a character in the current window.
 * @param {number} characterId
 * @param {number} [limit=DEFAULT_LIMIT]
 * @param {number} [windowMs=DEFAULT_WINDOW_MS]
 * @returns {number}
 */
function getRemainingLimit(characterId, limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS) {
  if (!characterId || typeof characterId !== 'number') {
    return 0;
  }
  const count = getBroadcastCount(characterId, windowMs);
  return Math.max(0, limit - count);
}

/**
 * Clear rate limit data for a specific character.
 * @param {number} characterId
 */
function clearRateLimitData(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return;
  }
  broadcastLog.delete(characterId);
}

/**
 * Clear all rate limit data. Useful for testing or server resets.
 */
function clearAllRateLimitData() {
  broadcastLog.clear();
}

/**
 * Get the number of characters currently tracked.
 * @returns {number}
 */
function getTrackedCount() {
  return broadcastLog.size;
}

module.exports = {
  isRateLimited,
  recordBroadcast,
  getBroadcastCount,
  getRemainingLimit,
  clearRateLimitData,
  clearAllRateLimitData,
  getTrackedCount,
  DEFAULT_LIMIT,
  DEFAULT_WINDOW_MS
};
