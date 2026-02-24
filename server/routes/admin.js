/**
 * Admin Authentication Routes
 * POST /api/admin/login                   - Admin login (requires existing user auth + admin privilege)
 * GET  /api/admin/me                      - Get current admin's permissions
 * GET  /api/admin/permission-levels       - List all permission levels and their defaults (any admin)
 * GET  /api/admin/permission-levels/:lvl  - Get details for a specific permission level (any admin)
 * POST /api/admin/roles/assign            - Assign or change an admin role (requires canManageAdmins)
 * DELETE /api/admin/roles/:targetId       - Remove admin role (requires canManageAdmins)
 * GET  /api/admin/roles                   - List all admins (requires canManageAdmins)
 */

const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const {
  validateAdminLogin, isAdmin, getAdmin, assignRole,
  removeAdmin, listAdmins, hasPermission, PERMISSION_LEVELS, ADMIN_AUTH_ERRORS,
  getPermissionLevelInfo, getAllPermissionLevels
} = require('../services/adminAuthService');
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

/**
 * GET /api/admin/permission-levels
 * List all permission levels and their default capabilities.
 * Requires: any admin
 */
router.get('/permission-levels', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const levels = getAllPermissionLevels();
  return res.success({ levels, total: levels.length });
});

/**
 * GET /api/admin/permission-levels/:level
 * Get details for a specific permission level.
 * Requires: any admin
 */
router.get('/permission-levels/:level', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const info = getPermissionLevelInfo(req.params.level);
  if (!info) {
    return res.error(
      `Unknown level. Valid levels: ${Object.values(PERMISSION_LEVELS).join(', ')}`,
      { code: ErrorCodes.NOT_FOUND }, 404
    );
  }
  return res.success(info);
});

/**
 * Middleware: require caller to be an admin with canManageAdmins permission
 */
function requireManageAdmins(req, res, next) {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canManageAdmins')) {
    return res.error('Access denied: insufficient permissions (canManageAdmins required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  next();
}

/**
 * POST /api/admin/roles/assign
 * Assign or change the role for a user.
 * Body: { targetUserId, level }
 * Requires: canManageAdmins
 */
router.post('/roles/assign', authenticate, requireManageAdmins, (req, res) => {
  const actorId = req.user.id;
  const { targetUserId, level } = req.body || {};

  if (!targetUserId) {
    return res.error('targetUserId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  if (!level) {
    return res.error('level is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const result = assignRole(actorId, targetUserId, level);

  if (!result.success) {
    if (result.error === ADMIN_AUTH_ERRORS.INVALID_LEVEL) {
      return res.error(
        `Invalid level. Must be one of: ${Object.values(PERMISSION_LEVELS).join(', ')}`,
        { code: ErrorCodes.VALIDATION_ERROR }, 400
      );
    }
    if (result.error === ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS) {
      return res.error('Access denied: insufficient permissions', { code: ErrorCodes.FORBIDDEN }, 403);
    }
    return res.error('Role assignment failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }

  return res.success({
    userId: result.admin.userId,
    level: result.admin.level,
    permissions: result.admin.permissions,
    message: `Role assigned: ${level}`
  });
});

/**
 * DELETE /api/admin/roles/:targetId
 * Remove admin role from a user.
 * Requires: canManageAdmins
 */
router.delete('/roles/:targetId', authenticate, requireManageAdmins, (req, res) => {
  const targetId = req.params.targetId;

  const result = removeAdmin(targetId);

  if (!result.success) {
    if (result.error === ADMIN_AUTH_ERRORS.NOT_FOUND) {
      return res.error('User is not an admin', { code: ErrorCodes.NOT_FOUND }, 404);
    }
    return res.error('Role removal failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }

  return res.success({ message: `Admin role removed for user ${targetId}` });
});

/**
 * GET /api/admin/roles
 * List all admins and their roles.
 * Requires: canManageAdmins
 */
router.get('/roles', authenticate, requireManageAdmins, (req, res) => {
  const admins = listAdmins();
  return res.success({ admins, total: admins.length });
});

module.exports = router;
