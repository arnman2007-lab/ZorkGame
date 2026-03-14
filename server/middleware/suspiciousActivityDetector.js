/**
 * Suspicious Activity Detector
 *
 * Monitors HTTP requests for patterns that indicate malicious or automated behavior:
 *   - Rapid requests well above the normal rate limit (bot scanning)
 *   - Multiple distinct usernames tried from the same IP (credential stuffing)
 *   - Known scanner User-Agent strings
 *   - Very high error rates from a single IP (fuzzing/probing)
 *   - Requests with suspicious path patterns (SQL/path-traversal probing)
 *
 * When a threshold is crossed the IP/user is "flagged".  Flagged records are
 * stored in memory so admins can review them via the exported helpers.
 * The middleware itself never blocks (it only flags); integrate with ipBanMiddleware
 * or an alerting system to act on flags.
 */

// ─── Configuration ────────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  // Rapid-request detection: if an IP sends more than maxRequestsPerWindow
  // requests in windowMs it is flagged.
  windowMs: 60 * 1000,          // 1 minute rolling window
  maxRequestsPerWindow: 300,    // > 300 req/min is suspicious (rate limiter allows 100)

  // Credential-stuffing: flag IP when it tries > N distinct usernames in 15 min
  credentialStuffingWindowMs: 15 * 60 * 1000,
  maxUniqueUsernamesPerIp: 5,

  // Error-rate: flag IP when error responses (4xx/5xx) exceed threshold in window
  maxErrorsPerWindow: 100,

  // Auto-expire flagged records after this many milliseconds (default 24 h)
  flagTtlMs: 24 * 60 * 60 * 1000,

  // Path patterns that indicate scanning/probing (regex strings)
  suspiciousPathPatterns: [
    /\.\.\//,                          // path traversal
    /\/etc\/passwd/i,
    /\/proc\//i,
    /\beval\b/i,
    /<script/i,
    /union.*select/i,
    /\/wp-admin/i,
    /\/phpmyadmin/i,
    /\/\.git\//,
    /\/\.env$/,
  ],

  // UA substrings treated as known scanner tools
  suspiciousUserAgents: [
    'sqlmap',
    'nikto',
    'nmap',
    'masscan',
    'zgrab',
    'dirbuster',
    'gobuster',
    'nuclei',
    'burpsuite',
    'havij',
  ],
};

// ─── Internal State ───────────────────────────────────────────────────────────

let config = { ...DEFAULT_CONFIG };

// ip -> { requests: [timestamp, ...], errors: [timestamp, ...], usernames: Map<username, firstSeenTs> }
const ipRecords = new Map();

// ip or userId -> { flaggedAt, reasons: [string], severity: 'low'|'medium'|'high', count }
const flaggedEntities = new Map();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extract client IP from request.
 * @param {object} req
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
 * Prune timestamps older than windowMs from an array.
 * @param {number[]} arr
 * @param {number} windowMs
 * @param {number} now
 * @returns {number[]}
 */
function pruneWindow(arr, windowMs, now) {
  const cutoff = now - windowMs;
  return arr.filter(ts => ts > cutoff);
}

/**
 * Get or create an IP record.
 * @param {string} ip
 * @returns {object}
 */
function getIpRecord(ip) {
  if (!ipRecords.has(ip)) {
    ipRecords.set(ip, { requests: [], errors: [], usernames: new Map() });
  }
  return ipRecords.get(ip);
}

/**
 * Flag an entity (IP or userId) with a reason.
 * @param {string} key
 * @param {string} reason
 * @param {'low'|'medium'|'high'} severity
 */
function flagEntity(key, reason, severity) {
  const now = Date.now();
  if (flaggedEntities.has(key)) {
    const existing = flaggedEntities.get(key);
    existing.count += 1;
    existing.lastFlaggedAt = now;
    if (!existing.reasons.includes(reason)) {
      existing.reasons.push(reason);
    }
    // Escalate severity
    if (severity === 'high' && existing.severity !== 'high') {
      existing.severity = 'high';
    } else if (severity === 'medium' && existing.severity === 'low') {
      existing.severity = 'medium';
    }
  } else {
    flaggedEntities.set(key, {
      key,
      flaggedAt: now,
      lastFlaggedAt: now,
      reasons: [reason],
      severity,
      count: 1,
    });
  }
}

/**
 * Check if a flagged entity's record has expired.
 * @param {object} record
 * @param {number} now
 * @returns {boolean}
 */
function isExpired(record, now) {
  return (now - record.lastFlaggedAt) > config.flagTtlMs;
}

/**
 * Prune all expired flagged entities.
 */
function pruneExpiredFlags() {
  const now = Date.now();
  for (const [key, record] of flaggedEntities) {
    if (isExpired(record, now)) {
      flaggedEntities.delete(key);
    }
  }
}

// ─── Detection Logic ──────────────────────────────────────────────────────────

/**
 * Check for suspicious User-Agent strings.
 * @param {string} ua
 * @returns {string|null} reason string or null
 */
function checkUserAgent(ua) {
  if (!ua) return null;
  const uaLower = ua.toLowerCase();
  for (const tool of config.suspiciousUserAgents) {
    if (uaLower.includes(tool)) {
      return `Suspicious User-Agent: ${tool}`;
    }
  }
  return null;
}

/**
 * Check for suspicious path patterns (traversal, SQLi probing, etc).
 * @param {string} path
 * @returns {string|null}
 */
function checkPath(path) {
  if (!path) return null;
  for (const pattern of config.suspiciousPathPatterns) {
    if (pattern.test(path)) {
      return `Suspicious path pattern: ${path.slice(0, 100)}`;
    }
  }
  return null;
}

/**
 * Update the IP request/error window and check thresholds.
 * @param {string} ip
 * @param {number} statusCode
 * @returns {string[]} array of triggered reason strings
 */
function checkRequestRate(ip, statusCode) {
  const now = Date.now();
  const record = getIpRecord(ip);

  record.requests = pruneWindow(record.requests, config.windowMs, now);
  record.requests.push(now);

  const reasons = [];

  if (record.requests.length > config.maxRequestsPerWindow) {
    reasons.push(
      `High request rate: ${record.requests.length} requests in ${config.windowMs / 1000}s`
    );
  }

  if (statusCode >= 400) {
    record.errors = pruneWindow(record.errors, config.windowMs, now);
    record.errors.push(now);
    if (record.errors.length > config.maxErrorsPerWindow) {
      reasons.push(
        `High error rate: ${record.errors.length} errors in ${config.windowMs / 1000}s`
      );
    }
  }

  return reasons;
}

/**
 * Record a username attempted from an IP (for credential-stuffing detection).
 * @param {string} ip
 * @param {string} username
 * @returns {string|null}
 */
function checkCredentialStuffing(ip, username) {
  if (!username) return null;
  const now = Date.now();
  const record = getIpRecord(ip);
  const cutoff = now - config.credentialStuffingWindowMs;

  // Prune old username entries
  for (const [uname, firstSeen] of record.usernames) {
    if (firstSeen < cutoff) record.usernames.delete(uname);
  }

  record.usernames.set(username.toLowerCase(), now);

  if (record.usernames.size > config.maxUniqueUsernamesPerIp) {
    return `Credential stuffing: ${record.usernames.size} unique usernames tried from this IP`;
  }
  return null;
}

// ─── Middleware ───────────────────────────────────────────────────────────────

/**
 * Express middleware that analyses each request for suspicious activity.
 * Flags are recorded in memory; the request is always allowed to continue.
 *
 * Usage:
 *   app.use(suspiciousActivityMiddleware);
 *
 * To also track the response status code (error-rate detection), the middleware
 * hooks into res.end() via a lightweight wrapper.
 */
function suspiciousActivityMiddleware(req, res, next) {
  const ip = getClientIp(req);
  const ua = req.headers['user-agent'] || '';
  const path = req.originalUrl || req.url || '';

  // 1. Check User-Agent
  const uaReason = checkUserAgent(ua);
  if (uaReason) flagEntity(ip, uaReason, 'medium');

  // 2. Check path
  const pathReason = checkPath(path);
  if (pathReason) flagEntity(ip, pathReason, 'high');

  // 3. Track request rate; check after response so we have the status code
  const originalEnd = res.end.bind(res);
  res.end = function interceptedEnd(...args) {
    const statusCode = res.statusCode || 0;

    // Request rate / error rate
    const rateReasons = checkRequestRate(ip, statusCode);
    for (const reason of rateReasons) {
      flagEntity(ip, reason, 'medium');
    }

    // Credential stuffing: only relevant for auth endpoints with a login field
    if (
      req.method === 'POST' &&
      /auth\/login/.test(path) &&
      req.body
    ) {
      const login = (req.body.login || req.body.username || '').toString();
      const csReason = checkCredentialStuffing(ip, login);
      if (csReason) flagEntity(ip, csReason, 'high');
    }

    return originalEnd(...args);
  };

  next();
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns true if the given IP (or userId) is currently flagged.
 * @param {string} key
 * @returns {boolean}
 */
function isFlagged(key) {
  pruneExpiredFlags();
  return flaggedEntities.has(key);
}

/**
 * Get flag info for a key, or null.
 * @param {string} key
 * @returns {object|null}
 */
function getFlagInfo(key) {
  pruneExpiredFlags();
  return flaggedEntities.has(key) ? { ...flaggedEntities.get(key) } : null;
}

/**
 * List all currently flagged entities.
 * @param {{ severity?: string }} options
 * @returns {object[]}
 */
function listFlagged(options = {}) {
  pruneExpiredFlags();
  const results = [];
  for (const record of flaggedEntities.values()) {
    if (options.severity && record.severity !== options.severity) continue;
    results.push({ ...record });
  }
  return results.sort((a, b) => b.lastFlaggedAt - a.lastFlaggedAt);
}

/**
 * Manually flag an entity (e.g. from game logic detecting impossible actions).
 * @param {string} key - IP address or user ID string
 * @param {string} reason
 * @param {'low'|'medium'|'high'} severity
 */
function reportSuspiciousActivity(key, reason, severity = 'medium') {
  flagEntity(key, reason, severity);
}

/**
 * Clear flag for a specific entity (e.g. after admin review).
 * @param {string} key
 */
function clearFlag(key) {
  flaggedEntities.delete(key);
}

/**
 * Clear all flags and IP records (for testing).
 */
function clearAll() {
  flaggedEntities.clear();
  ipRecords.clear();
}

/**
 * Update configuration (merges with defaults).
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
  suspiciousActivityMiddleware,
  isFlagged,
  getFlagInfo,
  listFlagged,
  reportSuspiciousActivity,
  clearFlag,
  clearAll,
  updateConfig,
  resetConfig,
  getConfig,
  // Exported for testing internals
  checkUserAgent,
  checkPath,
  checkRequestRate,
  checkCredentialStuffing,
  DEFAULT_CONFIG,
};
