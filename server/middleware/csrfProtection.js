/**
 * CSRF Protection Middleware
 *
 * Implements the Double Submit Cookie pattern:
 * 1. On the first request, a CSRF token is generated and sent as a cookie.
 * 2. For state-changing requests (POST, PUT, PATCH, DELETE), the client must
 *    echo the token back in the X-CSRF-Token header.
 * 3. The middleware compares the header value against the cookie value and
 *    rejects the request if they do not match.
 *
 * This pattern works because:
 * - A malicious cross-origin page can trigger requests that include cookies
 *   automatically, but it cannot read or set the cookie value (same-origin policy).
 * - Therefore, only the legitimate origin can supply a matching header.
 *
 * Safe methods (GET, HEAD, OPTIONS) are exempted from validation since they
 * should not perform state changes.
 */

const crypto = require('crypto');

// Token length in bytes (produces a 64-character hex string)
const TOKEN_BYTES = 32;

// Cookie name used for the CSRF token
const CSRF_COOKIE_NAME = 'csrf_token';

// Header name the client must send the token in
const CSRF_HEADER_NAME = 'x-csrf-token';

// HTTP methods that do not need CSRF validation
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Generate a cryptographically random CSRF token.
 *
 * @returns {string} Hex-encoded token string
 */
function generateToken() {
  return crypto.randomBytes(TOKEN_BYTES).toString('hex');
}

/**
 * Constant-time string comparison to prevent timing attacks.
 *
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} True if both strings are equal
 */
function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) {
    // Still do a comparison to avoid timing side-channel on length
    crypto.timingSafeEqual(Buffer.alloc(1), Buffer.alloc(1));
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

/**
 * Parse cookies from the Cookie header string.
 * Used when cookie-parser middleware is not present.
 *
 * @param {string} cookieHeader - Value of the Cookie request header
 * @returns {Object} Key-value map of cookie names to values
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(part => {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey.trim();
    const value = rest.join('=').trim();
    if (key) cookies[key] = value;
  });
  return cookies;
}

/**
 * Retrieve the CSRF token from the request cookies.
 * Supports both cookie-parser (req.cookies) and raw header parsing.
 *
 * @param {Object} req - Express request object
 * @returns {string|undefined} Token value or undefined if not present
 */
function getTokenFromCookie(req) {
  if (req.cookies && req.cookies[CSRF_COOKIE_NAME]) {
    return req.cookies[CSRF_COOKIE_NAME];
  }
  const raw = parseCookies(req.headers.cookie);
  return raw[CSRF_COOKIE_NAME];
}

/**
 * Set the CSRF token cookie on the response.
 * The cookie is readable by JavaScript (no HttpOnly) so the client SPA can
 * embed it in the X-CSRF-Token header.
 *
 * @param {Object} res - Express response object
 * @param {string} token - CSRF token value
 * @param {Object} [options] - Cookie options overrides
 */
function setTokenCookie(res, token, options = {}) {
  const cookieOptions = {
    sameSite: 'Strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...options
  };

  const flags = [
    `${CSRF_COOKIE_NAME}=${token}`,
    `Path=${cookieOptions.path}`,
    `SameSite=${cookieOptions.sameSite}`,
  ];
  if (cookieOptions.secure) flags.push('Secure');
  // Note: HttpOnly is intentionally omitted — the JS client must read this value.

  res.setHeader('Set-Cookie', flags.join('; '));
}

/**
 * Express middleware that issues and validates CSRF tokens.
 *
 * Behaviour:
 * - All requests: if no CSRF cookie exists, generate one and set it.
 * - Safe requests (GET, HEAD, OPTIONS): always pass through.
 * - Unsafe requests (POST, PUT, PATCH, DELETE): reject with 403 if the
 *   X-CSRF-Token header is missing or does not match the cookie.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware
 */
function csrfMiddleware(req, res, next) {
  // Skip CSRF validation in test environment
  if (process.env.NODE_ENV === 'test') {
    return next();
  }

  let cookieToken = getTokenFromCookie(req);

  // Issue a new token if the cookie is absent
  if (!cookieToken) {
    cookieToken = generateToken();
    setTokenCookie(res, cookieToken);
  }

  // Expose the token on the request for downstream use (e.g., templates)
  req.csrfToken = cookieToken;

  // Safe HTTP methods do not modify state — no validation needed
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // For state-changing methods, require the token in a header
  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (!headerToken) {
    return res.status(403).json({
      success: false,
      error: 'CSRF token missing',
      code: 'CSRF_TOKEN_MISSING',
    });
  }

  if (!safeCompare(headerToken, cookieToken)) {
    return res.status(403).json({
      success: false,
      error: 'CSRF token invalid',
      code: 'CSRF_TOKEN_INVALID',
    });
  }

  next();
}

/**
 * Factory that creates a CSRF middleware configured to skip certain paths.
 * Useful for exempting webhook endpoints or pure-API routes that authenticate
 * via Authorization header only (where CSRF is not a concern).
 *
 * @param {Object} [options]
 * @param {string[]} [options.ignorePaths] - URL path prefixes to skip
 * @returns {Function} Configured Express middleware
 */
function createCsrfMiddleware(options = {}) {
  const ignorePaths = (options.ignorePaths || []).map(p => p.toLowerCase());

  return function csrfMiddlewareWithOptions(req, res, next) {
    const path = req.path.toLowerCase();
    const shouldIgnore = ignorePaths.some(prefix => path.startsWith(prefix));
    if (shouldIgnore) {
      return next();
    }
    return csrfMiddleware(req, res, next);
  };
}

module.exports = {
  csrfMiddleware,
  createCsrfMiddleware,
  generateToken,
  safeCompare,
  parseCookies,
  getTokenFromCookie,
  setTokenCookie,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  SAFE_METHODS,
};
