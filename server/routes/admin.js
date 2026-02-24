/**
 * Admin Authentication Routes
 * POST /api/admin/login - Admin login (requires existing user auth + admin privilege)
 * GET  /api/admin/me    - Get current admin's permissions
 */

const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const { validateAdminLogin, isAdmin, getAdmin } = require('../services/adminAuthService');
const { ErrorCodes } = require('../utils/responseFormatter');

const router = express.Router();

/**
 * POST /api/admin/login
 * Authenticate as admin. The user must already have a valid JWT (normal login),
 * and their account must exist in the admin registry.
 *
 * Body: (none — identity comes from the JWT)
 * Returns: admin level + permissions
 */
router.post('/login', authenticate, (req, res) => {
  const userId = req.user && req.user.id;

  if (!userId) {
    return res.error('User identity not found', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }

  const result = validateAdminLogin(userId);

  if (!result.success) {
    if (result.error === 'admin_not_found') {
      return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
    }
    if (result.error === 'insufficient_permissions') {
      return res.error('Access denied: insufficient permissions', { code: ErrorCodes.FORBIDDEN }, 403);
    }
    return res.error('Admin login failed', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }

  return res.success({
    userId: result.admin.userId,
    level: result.admin.level,
    permissions: result.admin.permissions,
    message: `Admin login successful. Level: ${result.admin.level}`
  });
});

/**
 * GET /api/admin/me
 * Get current admin's level and permissions (requires valid user JWT + admin status)
 */
router.get('/me', authenticate, (req, res) => {
  const userId = req.user && req.user.id;

  if (!userId) {
    return res.error('User identity not found', { code: ErrorCodes.UNAUTHORIZED }, 401);
  }

  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const admin = getAdmin(userId);
  return res.success({
    userId: admin.userId,
    level: admin.level,
    permissions: admin.permissions
  });
});

module.exports = router;
