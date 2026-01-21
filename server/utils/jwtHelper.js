/**
 * JWT Token Generation and Verification Utility
 * Provides secure JWT token creation and verification using jsonwebtoken
 */

const jwt = require('jsonwebtoken');

// Default configuration
const DEFAULT_EXPIRES_IN = '24h';
const DEFAULT_ALGORITHM = 'HS256';

// Configurable settings
let config = {
  secret: null,
  expiresIn: DEFAULT_EXPIRES_IN,
  algorithm: DEFAULT_ALGORITHM,
  issuer: 'zork-mmorpg'
};

/**
 * Configure the JWT helper
 * @param {Object} options - Configuration options
 * @param {string} options.secret - JWT secret key (required for token operations)
 * @param {string} options.expiresIn - Token expiration time (e.g., '24h', '7d', '1h')
 * @param {string} options.algorithm - JWT signing algorithm (default: 'HS256')
 * @param {string} options.issuer - Token issuer name
 */
function configure(options = {}) {
  if (options.secret !== undefined) {
    if (typeof options.secret !== 'string' || options.secret.length === 0) {
      throw new Error('Secret must be a non-empty string');
    }
    config.secret = options.secret;
  }

  if (options.expiresIn !== undefined) {
    if (typeof options.expiresIn !== 'string' || options.expiresIn.length === 0) {
      throw new Error('expiresIn must be a non-empty string');
    }
    config.expiresIn = options.expiresIn;
  }

  if (options.algorithm !== undefined) {
    if (typeof options.algorithm !== 'string') {
      throw new Error('algorithm must be a string');
    }
    config.algorithm = options.algorithm;
  }

  if (options.issuer !== undefined) {
    if (typeof options.issuer !== 'string') {
      throw new Error('issuer must be a string');
    }
    config.issuer = options.issuer;
  }
}

/**
 * Reset configuration to defaults
 * Useful for testing
 */
function reset() {
  config = {
    secret: null,
    expiresIn: DEFAULT_EXPIRES_IN,
    algorithm: DEFAULT_ALGORITHM,
    issuer: 'zork-mmorpg'
  };
}

/**
 * Get current configuration (without exposing secret)
 * @returns {Object} Current configuration
 */
function getConfig() {
  return {
    expiresIn: config.expiresIn,
    algorithm: config.algorithm,
    issuer: config.issuer,
    hasSecret: config.secret !== null
  };
}

/**
 * Check if JWT helper is configured with a secret
 * @returns {boolean} True if secret is configured
 */
function isConfigured() {
  return config.secret !== null && config.secret.length > 0;
}

/**
 * Generate a JWT token
 * @param {Object} payload - Token payload data
 * @param {Object} options - Optional overrides for token options
 * @param {string} options.expiresIn - Override default expiration time
 * @param {string} options.subject - Token subject (usually user ID)
 * @returns {string} Signed JWT token
 * @throws {Error} If secret is not configured or payload is invalid
 */
function generateToken(payload, options = {}) {
  if (!config.secret) {
    throw new Error('JWT secret is not configured. Call configure({ secret }) first.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Payload must be a non-null object');
  }

  if (Array.isArray(payload)) {
    throw new Error('Payload must be a non-null object');
  }

  const signOptions = {
    algorithm: config.algorithm,
    issuer: config.issuer,
    expiresIn: options.expiresIn || config.expiresIn
  };

  // Add subject if provided
  if (options.subject) {
    signOptions.subject = String(options.subject);
  }

  try {
    const token = jwt.sign(payload, config.secret, signOptions);
    return token;
  } catch (err) {
    throw new Error(`Failed to generate token: ${err.message}`);
  }
}

/**
 * Verify a JWT token and return decoded payload
 * @param {string} token - JWT token to verify
 * @param {Object} options - Verification options
 * @param {boolean} options.ignoreExpiration - Ignore token expiration (default: false)
 * @returns {Object} Decoded token payload
 * @throws {Error} If token is invalid, expired, or verification fails
 */
function verifyToken(token, options = {}) {
  if (!config.secret) {
    throw new Error('JWT secret is not configured. Call configure({ secret }) first.');
  }

  if (!token || typeof token !== 'string') {
    throw new Error('Token must be a non-empty string');
  }

  const verifyOptions = {
    algorithms: [config.algorithm],
    issuer: config.issuer,
    ignoreExpiration: options.ignoreExpiration || false
  };

  try {
    const decoded = jwt.verify(token, config.secret, verifyOptions);
    return decoded;
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      const error = new Error('Token has expired');
      error.code = 'TOKEN_EXPIRED';
      error.expiredAt = err.expiredAt;
      throw error;
    }

    if (err.name === 'JsonWebTokenError') {
      const error = new Error(`Invalid token: ${err.message}`);
      error.code = 'INVALID_TOKEN';
      throw error;
    }

    if (err.name === 'NotBeforeError') {
      const error = new Error('Token is not yet active');
      error.code = 'TOKEN_NOT_ACTIVE';
      throw error;
    }

    // Handle SyntaxError from tampered base64 and other errors
    const error = new Error(`Invalid token: ${err.message}`);
    error.code = 'INVALID_TOKEN';
    throw error;
  }
}

/**
 * Decode a JWT token without verifying signature
 * Useful for reading token payload without validation
 * WARNING: Do not use for authentication, only for reading non-sensitive data
 * @param {string} token - JWT token to decode
 * @param {Object} options - Decode options
 * @param {boolean} options.complete - Return complete token with header (default: false)
 * @returns {Object} Decoded token payload (or complete token if options.complete is true)
 * @throws {Error} If token format is invalid
 */
function decodeToken(token, options = {}) {
  if (!token || typeof token !== 'string') {
    throw new Error('Token must be a non-empty string');
  }

  try {
    const decoded = jwt.decode(token, { complete: options.complete || false });

    if (decoded === null) {
      throw new Error('Invalid token format');
    }

    return decoded;
  } catch (err) {
    if (err.message === 'Invalid token format') {
      throw err;
    }
    throw new Error(`Failed to decode token: ${err.message}`);
  }
}

/**
 * Check if a token is expired without throwing
 * @param {string} token - JWT token to check
 * @returns {Object} { expired: boolean, expiresAt: Date | null, error: string | null }
 */
function isTokenExpired(token) {
  if (!token || typeof token !== 'string') {
    return { expired: true, expiresAt: null, error: 'Invalid token' };
  }

  try {
    const decoded = jwt.decode(token);

    if (!decoded) {
      return { expired: true, expiresAt: null, error: 'Invalid token format' };
    }

    if (!decoded.exp) {
      // Token has no expiration
      return { expired: false, expiresAt: null, error: null };
    }

    const expiresAt = new Date(decoded.exp * 1000);
    const now = new Date();

    return {
      expired: now >= expiresAt,
      expiresAt,
      error: null
    };
  } catch (err) {
    return { expired: true, expiresAt: null, error: err.message };
  }
}

/**
 * Generate a token for a user (convenience method)
 * @param {Object} user - User object
 * @param {number|string} user.id - User ID
 * @param {string} user.username - Username
 * @param {string} user.email - User email (optional)
 * @param {Object} options - Additional token options
 * @returns {string} Signed JWT token
 */
function generateUserToken(user, options = {}) {
  if (!user || typeof user !== 'object') {
    throw new Error('User must be a non-null object');
  }

  if (user.id === undefined || user.id === null) {
    throw new Error('User must have an id');
  }

  if (!user.username || typeof user.username !== 'string') {
    throw new Error('User must have a username');
  }

  const payload = {
    userId: user.id,
    username: user.username
  };

  // Include email if provided
  if (user.email) {
    payload.email = user.email;
  }

  // Include any additional claims from options
  if (options.additionalClaims && typeof options.additionalClaims === 'object') {
    Object.assign(payload, options.additionalClaims);
  }

  return generateToken(payload, {
    ...options,
    subject: String(user.id)
  });
}

/**
 * Generate a unique JWT ID (jti)
 * @returns {string} Unique identifier
 */
function generateJti() {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Generate a refresh token (longer expiration)
 * @param {Object} payload - Token payload data
 * @param {Object} options - Token options
 * @returns {string} Signed refresh token
 */
function generateRefreshToken(payload, options = {}) {
  // Add unique JWT ID to prevent token collision
  const payloadWithJti = {
    ...payload,
    jti: generateJti()
  };

  // Refresh tokens typically have longer expiration (7 days default)
  return generateToken(payloadWithJti, {
    ...options,
    expiresIn: options.expiresIn || '7d'
  });
}

/**
 * Extract token from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {string | null} Token string or null if not found
 */
function extractTokenFromHeader(authHeader) {
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  // Support "Bearer <token>" format
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }

  // Support raw token
  if (authHeader.includes('.')) {
    return authHeader;
  }

  return null;
}

module.exports = {
  // Configuration
  configure,
  reset,
  getConfig,
  isConfigured,

  // Token generation
  generateToken,
  generateUserToken,
  generateRefreshToken,

  // Token verification
  verifyToken,
  decodeToken,

  // Utilities
  isTokenExpired,
  extractTokenFromHeader,

  // Constants
  DEFAULT_EXPIRES_IN,
  DEFAULT_ALGORITHM
};
