/**
 * Authentication Routes
 * Handles user registration, login, and authentication
 */

const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');

const router = express.Router();

// bcrypt salt rounds for password hashing
const SALT_ROUNDS = 12;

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
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} - { valid: boolean, error: string|null }
 */
function validatePassword(password) {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'Password is required' };
  }

  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters' };
  }

  if (password.length > 128) {
    return { valid: false, error: 'Password must be at most 128 characters' };
  }

  return { valid: true, error: null };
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

    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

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

module.exports = router;
