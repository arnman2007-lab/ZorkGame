/**
 * Authentication Routes
 * Handles user registration, login, and authentication
 */

const express = require('express');
const db = require('../database');
const { ErrorCodes } = require('../utils/responseFormatter');
const { hashPassword, verifyPassword, validatePassword: validatePasswordStrength } = require('../utils/passwordHasher');
const { authenticate } = require('../middleware/authMiddleware');
const { extractTokenFromHeader, verifyToken, generateUserToken, generateRefreshToken, isConfigured, decodeToken } = require('../utils/jwtHelper');
const { isBlacklisted, addToBlacklist } = require('../utils/tokenBlacklist');
const { loginBruteForceMiddleware } = require('../middleware/bruteForceProtection');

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
router.post('/login', loginBruteForceMiddleware, async (req, res, next) => {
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
      'SELECT id, username, email, password_hash, created_at, is_banned, ban_reason, ban_expires_at FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?',
      [trimmedLogin, trimmedLogin]
    );

    // User not found - return generic error to prevent username enumeration
    if (!user) {
      if (req.loginFailure) req.loginFailure(trimmedLogin);
      return res.error('Invalid username/email or password', {
        code: ErrorCodes.INVALID_CREDENTIALS
      }, 401);
    }

    // Verify password
    const passwordValid = await verifyPassword(password, user.password_hash);

    if (!passwordValid) {
      if (req.loginFailure) req.loginFailure(user.username);
      return res.error('Invalid username/email or password', {
        code: ErrorCodes.INVALID_CREDENTIALS
      }, 401);
    }

    // Check if user is banned
    if (user.is_banned) {
      const exp = user.ban_expires_at ? new Date(user.ban_expires_at) : null;
      if (!exp || exp > new Date()) {
        if (req.loginFailure) req.loginFailure(user.username);
        const until = exp ? ` until ${exp.toUTCString()}` : '';
        return res.error(`Your account has been banned${until}.`, { code: ErrorCodes.FORBIDDEN }, 403);
      }
      // Expired ban — auto-clear
      await db.query('UPDATE users SET is_banned=0, ban_reason=NULL, ban_expires_at=NULL WHERE id=?', [user.id]);
    }

    // Successful login - reset brute force counters
    if (req.loginSuccess) req.loginSuccess(user.username);

    // Generate JWT tokens if JWT is configured
    let token = null;
    let refreshToken = null;
    if (isConfigured()) {
      token = generateUserToken({ id: user.id, username: user.username, email: user.email });
      refreshToken = generateRefreshToken({ id: user.id, username: user.username });
    }

    // Return success response (don't include password_hash)
    return res.success({
      id: user.id,
      username: user.username,
      email: user.email,
      created_at: user.created_at,
      token,
      refreshToken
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

/**
 * POST /api/auth/refresh
 * Refresh the user's access token using a refresh token
 *
 * Request body:
 * - refreshToken: string (valid JWT refresh token)
 *
 * Response:
 * - 200: Token refreshed successfully
 * - 400: Validation error (missing refresh token)
 * - 401: Invalid or expired refresh token
 * - 503: JWT service not configured
 */
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    // Validate refresh token is provided
    if (!refreshToken || typeof refreshToken !== 'string' || refreshToken.trim().length === 0) {
      return res.validationError({ refreshToken: 'Refresh token is required' });
    }

    // Check if JWT helper is configured
    if (!isConfigured()) {
      return res.error('Authentication service unavailable', {
        code: ErrorCodes.SERVICE_UNAVAILABLE
      }, 503);
    }

    // Check if token is blacklisted
    if (isBlacklisted(refreshToken)) {
      return res.error('Refresh token has been invalidated', {
        code: ErrorCodes.INVALID_TOKEN
      }, 401);
    }

    // Verify the refresh token
    let decoded;
    try {
      decoded = verifyToken(refreshToken);
    } catch (err) {
      if (err.code === 'TOKEN_EXPIRED') {
        return res.error('Refresh token has expired', {
          code: ErrorCodes.TOKEN_EXPIRED
        }, 401);
      }
      return res.error('Invalid refresh token', {
        code: ErrorCodes.INVALID_TOKEN
      }, 401);
    }

    // Extract user info from the decoded token
    const user = {
      id: decoded.userId || decoded.sub,
      username: decoded.username,
      email: decoded.email
    };

    // Validate we have required user info
    if (!user.id || !user.username) {
      return res.error('Invalid refresh token payload', {
        code: ErrorCodes.INVALID_TOKEN
      }, 401);
    }

    // Generate new access token (short-lived, default 24h)
    const accessToken = generateUserToken(user, { expiresIn: '24h' });

    // Generate new refresh token (long-lived, default 7d)
    const newRefreshToken = generateRefreshToken({
      userId: user.id,
      username: user.username,
      email: user.email
    }, { subject: String(user.id) });

    // Blacklist the old refresh token to prevent reuse
    const oldTokenExp = decoded.exp || null;
    addToBlacklist(refreshToken, oldTokenExp);

    return res.success({
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email
      }
    }, { message: 'Token refreshed successfully' });

  } catch (err) {
    next(err);
  }
});

module.exports = router;
