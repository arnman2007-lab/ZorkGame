'use strict';

/**
 * IP Banning System
 *
 * Maintains an in-memory store of banned IPs.
 * Supports permanent bans and temporary bans with expiry.
 * Provides Express middleware to block banned IPs before they hit routes.
 * Provides admin functions: banIp, unbanIp, getBanInfo, listBans, clearAll.
 */

// Map<ip, { reason: string, bannedAt: number, expiresAt: number|null }>
const bannedIps = new Map();

/**
 * Get the client IP from a request (same logic as bruteForceProtection).
 * @param {object} req - Express request
 * @returns {string}
 */
function getClientIp(req) {
  return (
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    (req.socket && req.socket.remoteAddress) ||
    'unknown'
  );
}

/**
 * Normalise an IP string for consistent map keying.
 * @param {string} ip
 * @returns {string}
 */
function normaliseIp(ip) {
  return (typeof ip === 'string' ? ip.trim() : '') || 'unknown';
}

/**
 * Ban an IP address.
 *
 * @param {string} ip - The IP to ban
 * @param {string} [reason=''] - Human-readable reason
 * @param {number|null} [durationMs=null] - Ban duration in ms; null = permanent
 */
function banIp(ip, reason = '', durationMs = null) {
  const key = normaliseIp(ip);
  const now = Date.now();
  bannedIps.set(key, {
    reason: reason || '',
    bannedAt: now,
    expiresAt: durationMs != null ? now + durationMs : null
  });
}

/**
 * Remove an IP ban.
 * @param {string} ip
 * @returns {boolean} true if a ban was removed, false if no ban existed
 */
function unbanIp(ip) {
  const key = normaliseIp(ip);
  return bannedIps.delete(key);
}

/**
 * Get ban information for an IP.
 * Returns null if not banned (or if a temporary ban has expired — also removes it).
 *
 * @param {string} ip
 * @returns {{ reason: string, bannedAt: number, expiresAt: number|null }|null}
 */
function getBanInfo(ip) {
  const key = normaliseIp(ip);
  if (!bannedIps.has(key)) return null;

  const ban = bannedIps.get(key);

  // Expire temporary bans automatically
  if (ban.expiresAt !== null && Date.now() >= ban.expiresAt) {
    bannedIps.delete(key);
    return null;
  }

  return { ...ban };
}

/**
 * Check whether an IP is currently banned.
 * @param {string} ip
 * @returns {boolean}
 */
function isIpBanned(ip) {
  return getBanInfo(ip) !== null;
}

/**
 * List all active (non-expired) bans.
 * Expired temporary bans are pruned as a side-effect.
 *
 * @returns {Array<{ ip: string, reason: string, bannedAt: number, expiresAt: number|null }>}
 */
function listBans() {
  const result = [];
  for (const [ip] of bannedIps) {
    const info = getBanInfo(ip); // also prunes expired
    if (info) {
      result.push({ ip, ...info });
    }
  }
  return result;
}

/**
 * Clear all bans (useful for testing).
 */
function clearAll() {
  bannedIps.clear();
}

/**
 * Express middleware that blocks requests from banned IPs.
 * Apply before route handlers that should be protected.
 *
 * Responds with HTTP 403 and a JSON error body when an IP is banned.
 */
function ipBanMiddleware(req, res, next) {
  const ip = getClientIp(req);
  const ban = getBanInfo(ip);

  if (ban) {
    return res.status(403).json({
      status: 'error',
      error: {
        message: 'Your IP address has been banned.',
        code: 'IP_BANNED',
        reason: ban.reason || undefined
      }
    });
  }

  next();
}

module.exports = {
  ipBanMiddleware,
  banIp,
  unbanIp,
  getBanInfo,
  isIpBanned,
  listBans,
  clearAll
};
