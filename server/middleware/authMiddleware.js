/**
 * Authentication Middleware
 * Verifies JWT tokens and attaches user information to requests
 */

const { verifyToken, extractTokenFromHeader, isConfigured } = require('../utils/jwtHelper');
const { ErrorCodes } = require('../utils/responseFormatter');
const { isBlacklisted } = require('../utils/tokenBlacklist');

/**
 * Authentication middleware to verify JWT tokens
 * Extracts token from Authorization header, verifies it, and attaches user to request
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function authenticate(req, res, next) {
  // Check if JWT helper is configured
  if (!isConfigured()) {
    console.error('JWT helper is not configured. Call jwtHelper.configure({ secret }) first.');
    return res.error('Authentication service unavailable', { code: ErrorCodes.SERVICE_UNAVAILABLE }, 503);
  }

  // Get Authorization header
  const authHeader = req.headers.authorization;

  // Check if Authorization header is present
  if (!authHeader) {
    return res.error('No authorization token provided', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }

  // Extract token from header
  const token = extractTokenFromHeader(authHeader);

  if (!token) {
    return res.error('Invalid authorization header format', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }

  try {
    // Check if token is blacklisted (logged out)
    if (isBlacklisted(token)) {
      return res.error('Token has been invalidated', { code: ErrorCodes.UNAUTHORIZED }, 401);
    }

    // Verify the token
    const decoded = verifyToken(token);

    // Attach user information to request
    req.user = {
      id: decoded.userId || decoded.sub,
      userId: decoded.userId,
      username: decoded.username,
      email: decoded.email,
      role: decoded.role || null
    };

    // Attach full decoded token for access to other claims
    req.token = decoded;

    next();
  } catch (err) {
    // Handle specific token errors
    if (err.code === 'TOKEN_EXPIRED') {
      return res.error('Token has expired', {
        code: ErrorCodes.TOKEN_EXPIRED,
        details: { expiredAt: err.expiredAt }
      }, 401);
    }

    if (err.code === 'INVALID_TOKEN' || err.code === 'TOKEN_NOT_ACTIVE') {
      return res.error('Invalid token', { code: ErrorCodes.INVALID_TOKEN }, 401);
    }

    // Generic token verification error
    return res.error('Authentication failed', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }
}

/**
 * Optional authentication middleware
 * Same as authenticate but allows requests without tokens to proceed
 * Useful for routes that have different behavior for authenticated vs anonymous users
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function authenticateOptional(req, res, next) {
  // Check if JWT helper is configured
  if (!isConfigured()) {
    // For optional auth, just proceed without user
    req.user = null;
    req.token = null;
    return next();
  }

  // Get Authorization header
  const authHeader = req.headers.authorization;

  // If no header, proceed without user
  if (!authHeader) {
    req.user = null;
    req.token = null;
    return next();
  }

  // Extract token from header
  const token = extractTokenFromHeader(authHeader);

  // If no valid token format, proceed without user
  if (!token) {
    req.user = null;
    req.token = null;
    return next();
  }

  try {
    // Check if token is blacklisted (logged out) - for optional auth, treat as no user
    if (isBlacklisted(token)) {
      req.user = null;
      req.token = null;
      return next();
    }

    // Verify the token
    const decoded = verifyToken(token);

    // Attach user information to request
    req.user = {
      id: decoded.userId || decoded.sub,
      userId: decoded.userId,
      username: decoded.username,
      email: decoded.email,
      role: decoded.role || null
    };

    // Attach full decoded token for access to other claims
    req.token = decoded;

    next();
  } catch (err) {
    // For optional auth, invalid tokens just result in no user
    req.user = null;
    req.token = null;
    next();
  }
}

/**
 * Create middleware that requires specific user permissions or roles
 * Use after authenticate middleware
 *
 * @param {Function} checkFn - Function that takes req and returns true if authorized
 * @param {string} message - Custom error message for unauthorized access
 * @returns {Function} Express middleware function
 */
function requireAuthorization(checkFn, message = 'Access denied') {
  return function(req, res, next) {
    if (!req.user) {
      return res.error('Authentication required', { code: ErrorCodes.UNAUTHORIZED }, 401);
    }

    try {
      const isAuthorized = checkFn(req);

      if (!isAuthorized) {
        return res.error(message, { code: ErrorCodes.FORBIDDEN }, 403);
      }

      next();
    } catch (err) {
      return res.error('Authorization check failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
    }
  };
}

/**
 * Middleware to require that the authenticated user owns the resource
 * Compares req.user.id with a user ID from request params
 *
 * @param {string} paramName - Name of the request parameter containing the user ID
 * @returns {Function} Express middleware function
 */
function requireOwnership(paramName = 'userId') {
  return requireAuthorization(
    (req) => {
      const resourceUserId = req.params[paramName];
      return String(req.user.id) === String(resourceUserId);
    },
    'You do not have permission to access this resource'
  );
}

module.exports = {
  authenticate,
  authenticateOptional,
  requireAuthorization,
  requireOwnership
};
