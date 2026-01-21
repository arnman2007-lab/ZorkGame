/**
 * Password Hashing Utility
 * Provides secure password hashing and verification using bcrypt
 */

const bcrypt = require('bcrypt');

// Default bcrypt salt rounds - higher is more secure but slower
// 12 rounds is a good balance for modern hardware (2024)
const DEFAULT_SALT_ROUNDS = 12;

// Configurable salt rounds
let saltRounds = DEFAULT_SALT_ROUNDS;

/**
 * Configure the password hasher
 * @param {Object} options - Configuration options
 * @param {number} options.saltRounds - Number of bcrypt salt rounds (10-14 recommended)
 */
function configure(options = {}) {
  if (options.saltRounds !== undefined) {
    if (typeof options.saltRounds !== 'number' || options.saltRounds < 1) {
      throw new Error('saltRounds must be a positive number');
    }
    saltRounds = options.saltRounds;
  }
}

/**
 * Reset configuration to defaults
 * Useful for testing
 */
function reset() {
  saltRounds = DEFAULT_SALT_ROUNDS;
}

/**
 * Get current salt rounds setting
 * @returns {number} Current salt rounds
 */
function getSaltRounds() {
  return saltRounds;
}

/**
 * Hash a password using bcrypt
 * @param {string} password - Plain text password to hash
 * @returns {Promise<string>} - Bcrypt hash of the password
 * @throws {Error} If password is invalid or hashing fails
 */
async function hashPassword(password) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  if (password.length === 0) {
    throw new Error('Password must be a non-empty string');
  }

  try {
    const hash = await bcrypt.hash(password, saltRounds);
    return hash;
  } catch (err) {
    throw new Error(`Failed to hash password: ${err.message}`);
  }
}

/**
 * Hash a password synchronously using bcrypt
 * Use this only when async is not possible (rare cases)
 * @param {string} password - Plain text password to hash
 * @returns {string} - Bcrypt hash of the password
 * @throws {Error} If password is invalid or hashing fails
 */
function hashPasswordSync(password) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  if (password.length === 0) {
    throw new Error('Password must be a non-empty string');
  }

  try {
    const hash = bcrypt.hashSync(password, saltRounds);
    return hash;
  } catch (err) {
    throw new Error(`Failed to hash password: ${err.message}`);
  }
}

/**
 * Verify a password against a bcrypt hash
 * @param {string} password - Plain text password to verify
 * @param {string} hash - Bcrypt hash to compare against
 * @returns {Promise<boolean>} - True if password matches hash, false otherwise
 * @throws {Error} If password or hash is invalid
 */
async function verifyPassword(password, hash) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  if (!hash || typeof hash !== 'string') {
    throw new Error('Hash must be a non-empty string');
  }

  try {
    const match = await bcrypt.compare(password, hash);
    return match;
  } catch (err) {
    // If bcrypt.compare fails (e.g., invalid hash format), return false
    // rather than throwing, to prevent timing attacks
    return false;
  }
}

/**
 * Verify a password against a bcrypt hash synchronously
 * Use this only when async is not possible (rare cases)
 * @param {string} password - Plain text password to verify
 * @param {string} hash - Bcrypt hash to compare against
 * @returns {boolean} - True if password matches hash, false otherwise
 * @throws {Error} If password or hash is invalid
 */
function verifyPasswordSync(password, hash) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string');
  }

  if (!hash || typeof hash !== 'string') {
    throw new Error('Hash must be a non-empty string');
  }

  try {
    const match = bcrypt.compareSync(password, hash);
    return match;
  } catch (err) {
    // If bcrypt.compareSync fails (e.g., invalid hash format), return false
    // rather than throwing, to prevent timing attacks
    return false;
  }
}

/**
 * Check if a hash needs to be rehashed (e.g., if salt rounds have increased)
 * @param {string} hash - Bcrypt hash to check
 * @returns {boolean} - True if hash should be regenerated with new salt rounds
 */
function needsRehash(hash) {
  if (!hash || typeof hash !== 'string') {
    return true;
  }

  try {
    // Extract rounds from bcrypt hash
    // Bcrypt hash format: $2b$XX$... where XX is the salt rounds
    const rounds = bcrypt.getRounds(hash);
    return rounds < saltRounds;
  } catch (err) {
    // Invalid hash format
    return true;
  }
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @param {Object} options - Validation options
 * @param {number} options.minLength - Minimum password length (default: 8)
 * @param {number} options.maxLength - Maximum password length (default: 128)
 * @param {boolean} options.requireUppercase - Require at least one uppercase letter
 * @param {boolean} options.requireLowercase - Require at least one lowercase letter
 * @param {boolean} options.requireNumber - Require at least one number
 * @param {boolean} options.requireSpecial - Require at least one special character
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validatePassword(password, options = {}) {
  const {
    minLength = 8,
    maxLength = 128,
    requireUppercase = false,
    requireLowercase = false,
    requireNumber = false,
    requireSpecial = false
  } = options;

  const errors = [];

  if (!password || typeof password !== 'string') {
    return { valid: false, errors: ['Password is required'] };
  }

  if (password.length < minLength) {
    errors.push(`Password must be at least ${minLength} characters`);
  }

  if (password.length > maxLength) {
    errors.push(`Password must be at most ${maxLength} characters`);
  }

  if (requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (requireNumber && !/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (requireSpecial && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = {
  // Configuration
  configure,
  reset,
  getSaltRounds,

  // Async methods (preferred)
  hashPassword,
  verifyPassword,

  // Sync methods (use sparingly)
  hashPasswordSync,
  verifyPasswordSync,

  // Utilities
  needsRehash,
  validatePassword,

  // Constants
  DEFAULT_SALT_ROUNDS
};
