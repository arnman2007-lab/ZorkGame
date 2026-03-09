/**
 * PvP Leaderboard Service
 * Tracks top 100 players by PvP kills (leaderboard_type: 'pvp').
 * Uses in-memory storage; persisted to the leaderboards table by a sync layer.
 * Note: PvP combat is a future feature — this service is a placeholder that
 * records kill counts as they become available.
 */

const EventEmitter = require('events');

const LEADERBOARD_TYPE = 'pvp';
const MAX_ENTRIES = 100;

const ERRORS = {
  INVALID_CHARACTER_ID: 'invalid_character_id',
  INVALID_CHARACTER_NAME: 'invalid_character_name',
  INVALID_SCORE: 'invalid_score',
  INVALID_SEASON: 'invalid_season'
};

const EVENTS = {
  ENTRY_UPDATED: 'ENTRY_UPDATED',
  ENTRY_REMOVED: 'ENTRY_REMOVED'
};

const emitter = new EventEmitter();

// Map: `${season}:${characterId}` → entry object
const entries = new Map();

/**
 * Validate upsert parameters.
 * @returns {string|null} error code or null
 */
function validateParams(characterId, characterName, kills, season) {
  if (!characterId || (typeof characterId !== 'string' && typeof characterId !== 'number')) {
    return ERRORS.INVALID_CHARACTER_ID;
  }
  if (!characterName || typeof characterName !== 'string' || !characterName.trim()) {
    return ERRORS.INVALID_CHARACTER_NAME;
  }
  if (typeof kills !== 'number' || !Number.isFinite(kills) || kills < 0 || !Number.isInteger(kills)) {
    return ERRORS.INVALID_SCORE;
  }
  if (!season || typeof season !== 'string' || !season.trim()) {
    return ERRORS.INVALID_SEASON;
  }
  return null;
}

/**
 * Upsert a character's PvP kill count entry for a season.
 * @param {string|number} characterId
 * @param {string} characterName
 * @param {number} kills - total PvP kills (non-negative integer)
 * @param {string} [season='all-time']
 * @returns {{success: boolean, entry?: Object, error?: string}}
 */
function upsertEntry(characterId, characterName, kills, season = 'all-time') {
  const err = validateParams(characterId, characterName, kills, season);
  if (err) return { success: false, error: err };

  const key = `${season}:${String(characterId)}`;
  const now = new Date().toISOString();
  const existing = entries.get(key);

  const entry = {
    leaderboard_type: LEADERBOARD_TYPE,
    character_id: String(characterId),
    character_name: characterName.trim(),
    score: kills,
    season: season.trim(),
    updated_at: now,
    rank: null
  };

  if (existing) {
    entry.rank = existing.rank;
  }

  entries.set(key, entry);
  _recalculateRanks(season.trim());

  emitter.emit(EVENTS.ENTRY_UPDATED, {
    character_id: entry.character_id,
    character_name: entry.character_name,
    score: entry.score,
    season: entry.season
  });

  return { success: true, entry: entries.get(key) };
}

/**
 * Get top 100 entries for a season, sorted by kills descending.
 * @param {string} [season='all-time']
 * @returns {Object[]}
 */
function getTopPlayers(season = 'all-time') {
  const seasonEntries = [];
  for (const entry of entries.values()) {
    if (entry.season === season) {
      seasonEntries.push({ ...entry });
    }
  }
  seasonEntries.sort((a, b) => b.score - a.score);
  return seasonEntries.slice(0, MAX_ENTRIES);
}

/**
 * Get the leaderboard rank and entry for a specific character.
 * Returns null if character is not in top 100.
 * @param {string|number} characterId
 * @param {string} [season='all-time']
 * @returns {Object|null}
 */
function getPlayerRank(characterId, season = 'all-time') {
  const key = `${season}:${String(characterId)}`;
  const entry = entries.get(key);
  if (!entry) return null;

  if (entry.rank === null || entry.rank > MAX_ENTRIES) return null;

  return { ...entry };
}

/**
 * Remove a character's entry from the leaderboard.
 * @param {string|number} characterId
 * @param {string} [season='all-time']
 * @returns {{success: boolean}}
 */
function removeEntry(characterId, season = 'all-time') {
  const key = `${season}:${String(characterId)}`;
  if (!entries.has(key)) return { success: false };
  entries.delete(key);
  _recalculateRanks(season);
  emitter.emit(EVENTS.ENTRY_REMOVED, { character_id: String(characterId), season });
  return { success: true };
}

/**
 * Recalculate and cache rank values for all entries in a season.
 * Only top MAX_ENTRIES get a numeric rank; others get null.
 * @param {string} season
 */
function _recalculateRanks(season) {
  const seasonEntries = [];
  for (const [key, entry] of entries) {
    if (entry.season === season) {
      seasonEntries.push({ key, entry });
    }
  }
  seasonEntries.sort((a, b) => b.entry.score - a.entry.score);

  seasonEntries.forEach(({ key, entry }, index) => {
    entry.rank = index < MAX_ENTRIES ? index + 1 : null;
  });
}

/**
 * Get count of tracked entries for a season.
 * @param {string} [season='all-time']
 * @returns {number}
 */
function getEntryCount(season = 'all-time') {
  let count = 0;
  for (const entry of entries.values()) {
    if (entry.season === season) count++;
  }
  return count;
}

/** Reset in-memory state (for testing). */
function reset() {
  entries.clear();
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  LEADERBOARD_TYPE,
  MAX_ENTRIES,
  ERRORS,
  EVENTS,
  upsertEntry,
  getTopPlayers,
  getPlayerRank,
  removeEntry,
  getEntryCount,
  reset,
  on,
  off
};
