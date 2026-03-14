/**
 * Brute Force Protection for Login
 *
 * Tracks failed login attempts per username and per IP.
 * After MAX_ATTEMPTS consecutive failures, the account/IP is locked
 * for LOCKOUT_DURATION_MS milliseconds.
 *
 * Counters reset on successful login.
 */

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// In-memory stores: key -> { count, lockedUntil }
const usernameAttempts = new Map();
const ipAttempts = new Map();

/**
 * Get or create an attempt record for a given key.
 * @param {Map} store
 * @param {string} key
 * @returns {{ count: number, lockedUntil: number|null }}
 */
function getRecord(store, key) {
  if (!store.has(key)) {
    store.set(key, { count: 0, lockedUntil: null });
  }
  return store.get(key);
}

/**
 * Check if a key is currently locked out.
 * Clears expired lockouts automatically.
 * @param {Map} store
 * @param {string} key
 * @returns {{ locked: boolean, retryAfterMs: number }}
 */
function checkLocked(store, key) {
  if (!store.has(key)) return { locked: false, retryAfterMs: 0 };

  const record = store.get(key);
  if (!record.lockedUntil) return { locked: false, retryAfterMs: 0 };

  const now = Date.now();
  if (now >= record.lockedUntil) {
    // Lockout expired — clear it
    store.delete(key);
    return { locked: false, retryAfterMs: 0 };
  }

  return { locked: true, retryAfterMs: record.lockedUntil - now };
}

/**
 * Record a failed login attempt.
 * @param {Map} store
 * @param {string} key
 */
function recordFailure(store, key) {
  const record = getRecord(store, key);
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
  }
}

/**
 * Reset attempts for a key after a successful login.
 * @param {Map} store
 * @param {string} key
 */
function resetAttempts(store, key) {
  store.delete(key);
}

/**
 * Get the client IP from a request.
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
 * Middleware factory: protects a login route.
 *
 * Usage:
 *   router.post('/login', loginBruteForceMiddleware, async (req, res) => { ... })
 *
 * The middleware checks both IP and username locks before the handler runs.
 * After the handler runs, call req.loginSuccess(username) on success
 * or req.loginFailure(username) on failure to update counters.
 */
function loginBruteForceMiddleware(req, res, next) {
  const ip = getClientIp(req);
  const rawLogin = (req.body && req.body.login) || '';
  const username = typeof rawLogin === 'string' ? rawLogin.trim().toLowerCase() : '';

  // Check IP lock
  const ipLock = checkLocked(ipAttempts, ip);
  if (ipLock.locked) {
    const retryAfterSec = Math.ceil(ipLock.retryAfterMs / 1000);
    res.set('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      status: 'error',
      error: {
        message: 'Too many failed login attempts from this IP. Please try again later.',
        code: 'BRUTE_FORCE_IP_LOCKED',
        retryAfterSeconds: retryAfterSec
      }
    });
  }

  // Check username lock (only if a username was provided)
  if (username) {
    const userLock = checkLocked(usernameAttempts, username);
    if (userLock.locked) {
      const retryAfterSec = Math.ceil(userLock.retryAfterMs / 1000);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        status: 'error',
        error: {
          message: 'Account temporarily locked due to too many failed login attempts. Please try again later.',
          code: 'BRUTE_FORCE_ACCOUNT_LOCKED',
          retryAfterSeconds: retryAfterSec
        }
      });
    }
  }

  // Attach helper functions for the route handler to call
  req.loginSuccess = (resolvedUsername) => {
    const key = typeof resolvedUsername === 'string'
      ? resolvedUsername.trim().toLowerCase()
      : username;
    resetAttempts(usernameAttempts, key);
    resetAttempts(ipAttempts, ip);
  };

  req.loginFailure = (resolvedUsername) => {
    const key = typeof resolvedUsername === 'string'
      ? resolvedUsername.trim().toLowerCase()
      : username;
    if (key) recordFailure(usernameAttempts, key);
    recordFailure(ipAttempts, ip);
  };

  next();
}

/**
 * Manually reset brute force counters for a username (e.g. admin action).
 * @param {string} username
 */
function resetForUsername(username) {
  const key = username.trim().toLowerCase();
  resetAttempts(usernameAttempts, key);
}

/**
 * Manually reset brute force counters for an IP (e.g. admin action).
 * @param {string} ip
 */
function resetForIp(ip) {
  resetAttempts(ipAttempts, ip);
}

/**
 * Get current attempt info for a username (for admin/testing).
 * @param {string} username
 * @returns {{ count: number, lockedUntil: number|null }|null}
 */
function getAttemptInfo(username) {
  const key = username.trim().toLowerCase();
  return usernameAttempts.has(key) ? { ...usernameAttempts.get(key) } : null;
}

/**
 * Clear all stored attempts (for testing).
 */
function clearAll() {
  usernameAttempts.clear();
  ipAttempts.clear();
}

module.exports = {
  loginBruteForceMiddleware,
  resetForUsername,
  resetForIp,
  getAttemptInfo,
  clearAll,
  MAX_ATTEMPTS,
  LOCKOUT_DURATION_MS
};
