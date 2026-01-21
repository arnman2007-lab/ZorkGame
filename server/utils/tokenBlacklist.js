/**
 * Token Blacklist Utility
 * Provides in-memory storage for invalidated JWT tokens
 * Can be extended to use Redis or database for production
 */

// In-memory blacklist storage (token JTI -> expiration timestamp)
// Uses token expiration as TTL to auto-cleanup
let blacklist = new Map();

// Cleanup interval reference
let cleanupInterval = null;

// Default cleanup interval (5 minutes)
const DEFAULT_CLEANUP_INTERVAL = 5 * 60 * 1000;

/**
 * Add a token to the blacklist
 * @param {string} tokenId - Token JTI (JWT ID) or the token itself
 * @param {number} expiresAt - Unix timestamp when token expires (for auto-cleanup)
 */
function addToBlacklist(tokenId, expiresAt) {
  if (!tokenId || typeof tokenId !== 'string') {
    throw new Error('Token ID must be a non-empty string');
  }

  // If no expiration provided, default to 24 hours from now
  const expiration = expiresAt || Math.floor(Date.now() / 1000) + (24 * 60 * 60);

  blacklist.set(tokenId, expiration);
}

/**
 * Check if a token is blacklisted
 * @param {string} tokenId - Token JTI or the token itself
 * @returns {boolean} True if token is blacklisted
 */
function isBlacklisted(tokenId) {
  if (!tokenId || typeof tokenId !== 'string') {
    return false;
  }

  // Check if token exists in blacklist
  if (!blacklist.has(tokenId)) {
    return false;
  }

  // Check if token has expired (can be removed)
  const expiresAt = blacklist.get(tokenId);
  const now = Math.floor(Date.now() / 1000);

  if (now >= expiresAt) {
    // Token expired, remove from blacklist
    blacklist.delete(tokenId);
    return false;
  }

  return true;
}

/**
 * Remove a token from the blacklist
 * @param {string} tokenId - Token JTI or the token itself
 * @returns {boolean} True if token was in blacklist and removed
 */
function removeFromBlacklist(tokenId) {
  return blacklist.delete(tokenId);
}

/**
 * Clear all tokens from the blacklist
 */
function clearBlacklist() {
  blacklist.clear();
}

/**
 * Get the number of tokens in the blacklist
 * @returns {number} Number of blacklisted tokens
 */
function getBlacklistSize() {
  return blacklist.size;
}

/**
 * Clean up expired tokens from the blacklist
 * @returns {number} Number of tokens removed
 */
function cleanupExpiredTokens() {
  const now = Math.floor(Date.now() / 1000);
  let removed = 0;

  for (const [tokenId, expiresAt] of blacklist.entries()) {
    if (now >= expiresAt) {
      blacklist.delete(tokenId);
      removed++;
    }
  }

  return removed;
}

/**
 * Start automatic cleanup of expired tokens
 * @param {number} intervalMs - Cleanup interval in milliseconds (default: 5 minutes)
 */
function startCleanupInterval(intervalMs = DEFAULT_CLEANUP_INTERVAL) {
  stopCleanupInterval();
  cleanupInterval = setInterval(cleanupExpiredTokens, intervalMs);
}

/**
 * Stop automatic cleanup
 */
function stopCleanupInterval() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

/**
 * Reset the blacklist (for testing)
 */
function reset() {
  clearBlacklist();
  stopCleanupInterval();
}

/**
 * Get all blacklisted token IDs (for debugging/admin)
 * @returns {Array<{tokenId: string, expiresAt: number}>} List of blacklisted tokens
 */
function getBlacklistedTokens() {
  const tokens = [];
  for (const [tokenId, expiresAt] of blacklist.entries()) {
    tokens.push({ tokenId, expiresAt });
  }
  return tokens;
}

module.exports = {
  addToBlacklist,
  isBlacklisted,
  removeFromBlacklist,
  clearBlacklist,
  getBlacklistSize,
  cleanupExpiredTokens,
  startCleanupInterval,
  stopCleanupInterval,
  reset,
  getBlacklistedTokens
};
