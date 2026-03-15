'use strict';

/**
 * Automated Ban System
 *
 * Evaluates flagged entities from suspiciousActivityDetector and automatically
 * bans accounts or IPs that exceed configurable thresholds.
 *
 * Ban criteria (in order of precedence):
 *  1. Flag reason contains a permanent-ban trigger phrase → permanent ban
 *  2. Flag count >= EXCESSIVE_FLAGS_THRESHOLD (any severity) → 7-day ban
 *  3. High-severity flag count >= HIGH_SEVERITY_THRESHOLD → 24-hour ban
 *
 * IP keys (no 'user:' prefix) are also passed to ipBanMiddleware.
 * Account keys (e.g. 'user:42') are stored in the internal bannedAccounts map.
 *
 * Usage:
 *   const { evaluateFlag, processFlaggedEntities, isBanned } = require('./automatedBanService');
 *   // After reporting suspicious activity:
 *   const flagInfo = getFlagInfo(key);
 *   evaluateFlag(key, flagInfo);
 */

const { listFlagged, clearFlag } = require('../middleware/suspiciousActivityDetector');
const { banIp } = require('../middleware/ipBanMiddleware');

// ─── Configuration ────────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  // Auto-ban after this many high-severity flags
  highSeverityThreshold: 3,
  // Auto-ban after this many flags of any severity
  excessiveFlagsThreshold: 10,
  // Duration for high-severity auto-bans (24 hours)
  highSeverityBanDurationMs: 24 * 60 * 60 * 1000,
  // Duration for excessive-flags bans (7 days)
  excessiveFlagsBanDurationMs: 7 * 24 * 60 * 60 * 1000,
  // Reason substrings that trigger an immediate permanent ban (case-insensitive)
  permanentBanTriggers: [
    'item duplication',
    'speed hack',
    'teleport hack',
    'currency manipulation',
  ],
};

let config = { ...DEFAULT_CONFIG };

// ─── Internal State ───────────────────────────────────────────────────────────

// Map<key, { reason, bannedAt, expiresAt: number|null, autoBanned: boolean, severity: string }>
const bannedAccounts = new Map();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns true if the key looks like an IP address (no 'user:' prefix).
 * @param {string} key
 * @returns {boolean}
 */
function isIpKey(key) {
  return typeof key === 'string' && !key.startsWith('user:');
}

/**
 * Checks whether a ban record has expired.
 * @param {{ expiresAt: number|null }} ban
 * @returns {boolean}
 */
function isBanExpired(ban) {
  return ban.expiresAt !== null && Date.now() >= ban.expiresAt;
}

/**
 * Determine if any reason in the flag matches a permanent-ban trigger.
 * @param {string[]} reasons
 * @returns {string|null} matched trigger phrase or null
 */
function matchesPermanentBanTrigger(reasons) {
  for (const reason of reasons) {
    const lower = reason.toLowerCase();
    for (const trigger of config.permanentBanTriggers) {
      if (lower.includes(trigger)) return trigger;
    }
  }
  return null;
}

// ─── Core Logic ───────────────────────────────────────────────────────────────

/**
 * Evaluate a flagged entity and apply an automatic ban if thresholds are met.
 *
 * @param {string} key - IP address or 'user:ID' string
 * @param {{ count: number, severity: string, reasons: string[] }} flagInfo
 * @returns {{ banned: boolean, reason: string|null, durationMs: number|null }}
 */
function evaluateFlag(key, flagInfo) {
  if (!key || !flagInfo) return { banned: false, reason: null, durationMs: null };

  const { count = 0, severity = 'low', reasons = [] } = flagInfo;

  let banReason = null;
  let durationMs = null;

  // Priority 1: permanent-ban triggers in reasons
  const permanentTrigger = matchesPermanentBanTrigger(reasons);
  if (permanentTrigger) {
    banReason = `Auto-ban: permanent trigger matched (${permanentTrigger})`;
    durationMs = null; // permanent
  }
  // Priority 2: excessive flags threshold
  else if (count >= config.excessiveFlagsThreshold) {
    banReason = `Auto-ban: excessive flags (${count} flags)`;
    durationMs = config.excessiveFlagsBanDurationMs;
  }
  // Priority 3: high-severity threshold
  else if (severity === 'high' && count >= config.highSeverityThreshold) {
    banReason = `Auto-ban: ${count} high-severity flags`;
    durationMs = config.highSeverityBanDurationMs;
  }

  if (!banReason) return { banned: false, reason: null, durationMs: null };

  // Apply the ban
  banAccount(key, banReason, durationMs);
  return { banned: true, reason: banReason, durationMs };
}

/**
 * Scan all currently flagged entities and auto-ban those meeting thresholds.
 * Returns an array of newly banned keys.
 *
 * @returns {Array<{ key: string, reason: string, durationMs: number|null }>}
 */
function processFlaggedEntities() {
  const flagged = listFlagged();
  const newBans = [];

  for (const flagInfo of flagged) {
    const key = flagInfo.key;
    // Skip if already banned
    if (isBanned(key)) continue;

    const result = evaluateFlag(key, flagInfo);
    if (result.banned) {
      newBans.push({ key, reason: result.reason, durationMs: result.durationMs });
    }
  }

  return newBans;
}

// ─── Ban Management ───────────────────────────────────────────────────────────

/**
 * Ban an account or IP.
 *
 * @param {string} key - IP or 'user:ID'
 * @param {string} [reason='']
 * @param {number|null} [durationMs=null] - null = permanent
 * @param {boolean} [autoBanned=true]
 */
function banAccount(key, reason = '', durationMs = null, autoBanned = true) {
  const now = Date.now();
  bannedAccounts.set(key, {
    key,
    reason: reason || '',
    bannedAt: now,
    expiresAt: durationMs != null ? now + durationMs : null,
    autoBanned,
  });

  // For IP keys, also delegate to ipBanMiddleware
  if (isIpKey(key)) {
    banIp(key, reason, durationMs);
  }
}

/**
 * Remove a ban by key.
 * @param {string} key
 * @returns {boolean} true if a ban was removed
 */
function unbanAccount(key) {
  return bannedAccounts.delete(key);
}

/**
 * Get ban information for a key, or null if not banned / ban expired.
 * @param {string} key
 * @returns {object|null}
 */
function getBanInfo(key) {
  if (!bannedAccounts.has(key)) return null;
  const ban = bannedAccounts.get(key);
  if (isBanExpired(ban)) {
    bannedAccounts.delete(key);
    return null;
  }
  return { ...ban };
}

/**
 * Check whether a key is currently banned.
 * @param {string} key
 * @returns {boolean}
 */
function isBanned(key) {
  return getBanInfo(key) !== null;
}

/**
 * List all active (non-expired) bans.
 * Expired bans are pruned as a side-effect.
 *
 * @returns {object[]}
 */
function listBannedAccounts() {
  const result = [];
  for (const key of bannedAccounts.keys()) {
    const info = getBanInfo(key); // also prunes expired
    if (info) result.push(info);
  }
  return result.sort((a, b) => b.bannedAt - a.bannedAt);
}

/**
 * Clear all bans (for testing).
 */
function clearAll() {
  bannedAccounts.clear();
}

// ─── Configuration ────────────────────────────────────────────────────────────

/**
 * Update configuration (merges with current config).
 * @param {object} partial
 */
function updateConfig(partial) {
  config = { ...config, ...partial };
}

/**
 * Reset to default configuration.
 */
function resetConfig() {
  config = { ...DEFAULT_CONFIG };
}

/**
 * Return a copy of the current configuration.
 * @returns {object}
 */
function getConfig() {
  return { ...config };
}

module.exports = {
  evaluateFlag,
  processFlaggedEntities,
  banAccount,
  unbanAccount,
  getBanInfo,
  isBanned,
  listBannedAccounts,
  clearAll,
  updateConfig,
  resetConfig,
  getConfig,
  DEFAULT_CONFIG,
};
