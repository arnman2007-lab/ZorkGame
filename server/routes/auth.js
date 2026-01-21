/**
 * Authentication Routes
 * Handles user registration, login, and authentication
 */

const express = require('express');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');
const { hashPassword, verifyPassword, validatePassword: validatePasswordStrength } = require('../utils/passwordHasher');
const { addToBlacklist } = require('../utils/tokenBlacklist');
const { authenticate } = require('../middleware/authMiddleware');
const { extractTokenFromHeader } = require('../utils/jwtHelper');

const router = express.Router();

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate username format
 * @param {string} username - Username to validate
 * @returns {Object} - { valid: boolean, error: string|null }
 */
function validateUsername(username) {
  if (!username || typeof username !== 'string') {
    return { valid: false, error: 'Username is required' };
  }

  const trimmed = username.trim();

  if (trimmed.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters' };
  }

  if (trimmed.length > 50) {
    return { valid: false, error: 'Username must be at most 50 characters' };
  }

  // Allow alphanumeric and underscores only
  const usernameRegex = /^[a-zA-Z0-9_]+$/;
  if (!usernameRegex.test(trimmed)) {
    return { valid: false, error: 'Username can only contain letters, numbers, and underscores' };
  }

  return { valid: true, error: null };
}

/**
 * Validate password strength using the password hasher utility
 * @param {string} password - Password to validate
 * @returns {Object} - { valid: boolean, error: string|null }
 */
function validatePassword(password) {
  const result = validatePasswordStrength(password, {
    minLength: 8,
    maxLength: 128
  });

  return {
    valid: result.valid,
    error: result.errors.length > 0 ? result.errors[0] : null
  };
}

/**
 * POST /api/auth/register
 * Register a new user
 *
 * Request body:
 * - username: string (3-50 chars, alphanumeric + underscore)
 * - email: string (valid email format)
 * - password: string (8-128 chars)
 *
 * Response:
 * - 201: User created successfully
 * - 400: Validation error
 * - 409: Username or email already exists
 * - 500: Server error
 */
router.post('/register', async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    // Collect validation errors
    const errors = {};

    // Validate username
    const usernameValidation = validateUsername(username);
    if (!usernameValidation.valid) {
      errors.username = usernameValidation.error;
    }

    // Validate email
    if (!email || typeof email !== 'string') {
      errors.email = 'Email is required';
    } else if (!isValidEmail(email.trim())) {
      errors.email = 'Invalid email format';
    }

    // Validate password
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      errors.password = passwordValidation.error;
    }

    // Return validation errors if any
    if (Object.keys(errors).length > 0) {
      return res.validationError(errors);
    }

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // Check if username already exists
    const existingUsername = await db.queryOne(
      'SELECT id FROM users WHERE username = ?',
      [trimmedUsername]
    );

    if (existingUsername) {
      return res.error('Username already exists', {
        code: ErrorCodes.ALREADY_EXISTS,
        details: { field: 'username' }
      }, 409);
    }

    // Check if email already exists
    const existingEmail = await db.queryOne(
      'SELECT id FROM users WHERE email = ?',
      [trimmedEmail]
    );

    if (existingEmail) {
      return res.error('Email already exists', {
        code: ErrorCodes.ALREADY_EXISTS,
        details: { field: 'email' }
      }, 409);
    }

    // Hash password using the password hasher utility
    const passwordHash = await hashPassword(password);

    // Insert new user
    const result = await db.query(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [trimmedUsername, trimmedEmail, passwordHash]
    );

    // Return success response (don't include password_hash)
    return res.created({
      id: result.insertId,
      username: trimmedUsername,
      email: trimmedEmail,
      created_at: new Date().toISOString()
    }, { message: 'User registered successfully' });

  } catch (err) {
    // Handle database errors
    if (err.code === 'ER_DUP_ENTRY') {
      // This shouldn't happen if our checks above work, but handle it just in case
      return res.error('User already exists', {
        code: ErrorCodes.ALREADY_EXISTS
      }, 409);
    }

    next(err);
  }
});

/**
 * POST /api/auth/login
 * Authenticate a user and return their information
 *
 * Request body:
 * - login: string (username or email)
 * - password: string
 *
 * Response:
 * - 200: Login successful
 * - 400: Validation error (missing fields)
 * - 401: Invalid credentials
 * - 500: Server error
 */
router.post('/login', async (req, res, next) => {
  try {
    const { login, password } = req.body;

    // Collect validation errors
    const errors = {};

    // Validate login field (username or email)
    if (!login || typeof login !== 'string' || login.trim().length === 0) {
      errors.login = 'Username or email is required';
    }

    // Validate password field
    if (!password || typeof password !== 'string' || password.length === 0) {
      errors.password = 'Password is required';
    }

    // Return validation errors if any
    if (Object.keys(errors).length > 0) {
      return res.validationError(errors);
    }

    const trimmedLogin = login.trim().toLowerCase();

    // Find user by username or email
    const user = await db.queryOne(
      'SELECT id, username, email, password_hash, created_at FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?',
      [trimmedLogin, trimmedLogin]
    );

    // User not found - return generic error to prevent username enumeration
    if (!user) {
      return res.error('Invalid username/email or password', {
        code: ErrorCodes.INVALID_CREDENTIALS
      }, 401);
    }

    // Verify password
    const passwordValid = await verifyPassword(password, user.password_hash);

    if (!passwordValid) {
      return res.error('Invalid username/email or password', {
        code: ErrorCodes.INVALID_CREDENTIALS
      }, 401);
    }

    // Return success response (don't include password_hash)
    return res.success({
      id: user.id,
      username: user.username,
      email: user.email,
      created_at: user.created_at
    }, { message: 'Login successful' });

  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 * Invalidate the current user's JWT token
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Response:
 * - 200: Logout successful
 * - 401: Not authenticated or invalid token
 * - 500: Server error
 */
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    // Get the token from the request
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.error('No token to invalidate', {
        code: ErrorCodes.UNAUTHORIZED
      }, 401);
    }

    // Get token expiration from decoded token
    const tokenExp = req.token && req.token.exp ? req.token.exp : null;

    // Add token to blacklist (using the token itself as ID since we don't have JTI)
    addToBlacklist(token, tokenExp);

    return res.success(null, { message: 'Logout successful' });

  } catch (err) {
    next(err);
  }
});

module.exports = router;
