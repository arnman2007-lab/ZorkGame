/**
 * Broadcast Filter Service
 * Manages a registry of muted character IDs.
 * Other broadcast services call isPlayerMuted() to skip delivery to muted players.
 */

/**
 * Set of muted character IDs (numbers)
 * @type {Set<number>}
 */
const mutedPlayers = new Set();

/**
 * Mute a player by character ID.
 * @param {number} characterId - Character to mute
 * @returns {boolean} True if the player was newly muted, false if already muted
 */
function mutePlayer(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return false;
  }
  if (mutedPlayers.has(characterId)) {
    return false;
  }
  mutedPlayers.add(characterId);
  return true;
}

/**
 * Unmute a player by character ID.
 * @param {number} characterId - Character to unmute
 * @returns {boolean} True if the player was unmuted, false if they were not muted
 */
function unmutePlayer(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return false;
  }
  return mutedPlayers.delete(characterId);
}

/**
 * Check whether a player is currently muted.
 * @param {number} characterId - Character ID to check
 * @returns {boolean} True if muted
 */
function isPlayerMuted(characterId) {
  if (!characterId || typeof characterId !== 'number') {
    return false;
  }
  return mutedPlayers.has(characterId);
}

/**
 * Get an array of all currently muted character IDs.
 * @returns {number[]} Array of muted character IDs
 */
function getMutedPlayers() {
  return Array.from(mutedPlayers);
}

/**
 * Filter an array of character IDs, removing any that are muted.
 * @param {number[]} characterIds - Array of character IDs to filter
 * @returns {number[]} Array with muted players removed
 */
function filterRecipients(characterIds) {
  if (!Array.isArray(characterIds)) {
    return [];
  }
  return characterIds.filter(id => !isPlayerMuted(id));
}

/**
 * Clear all mutes. Useful for testing or server resets.
 */
function clearAllMutes() {
  mutedPlayers.clear();
}

/**
 * Get the number of currently muted players.
 * @returns {number} Muted player count
 */
function getMutedCount() {
  return mutedPlayers.size;
}

module.exports = {
  mutePlayer,
  unmutePlayer,
  isPlayerMuted,
  getMutedPlayers,
  filterRecipients,
  clearAllMutes,
  getMutedCount
};
