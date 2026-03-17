/**
 * Admin Authentication Service
 * Handles admin login, permission checking, and session validation.
 *
 * Admin levels: moderator, admin, super-admin
 * Permissions are stored as JSON in admin_users.permissions_json
 */

const EventEmitter = require('events');

// Permission levels (ordered by privilege)
const PERMISSION_LEVELS = {
  MODERATOR: 'moderator',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super-admin'
};

// Permission hierarchy (higher index = more privilege)
const LEVEL_ORDER = [
  PERMISSION_LEVELS.MODERATOR,
  PERMISSION_LEVELS.ADMIN,
  PERMISSION_LEVELS.SUPER_ADMIN
];

// Default permissions per level
const DEFAULT_PERMISSIONS = {
  [PERMISSION_LEVELS.MODERATOR]: {
    level: PERMISSION_LEVELS.MODERATOR,
    canKick: true,
    canBan: false,
    canTeleport: true,
    canAnnounce: true,
    canViewPlayers: true,
    canEditPlayers: false,
    canSpawnItems: false,
    canSpawnNpcs: false,
    canGodMode: false,
    canRestartServer: false,
    canBackupDatabase: false,
    canManageAdmins: false,
    canEditContent: false
  },
  [PERMISSION_LEVELS.ADMIN]: {
    level: PERMISSION_LEVELS.ADMIN,
    canKick: true,
    canBan: true,
    canTeleport: true,
    canAnnounce: true,
    canViewPlayers: true,
    canEditPlayers: true,
    canSpawnItems: true,
    canSpawnNpcs: true,
    canGodMode: true,
    canRestartServer: false,
    canBackupDatabase: false,
    canManageAdmins: false,
    canEditContent: true
  },
  [PERMISSION_LEVELS.SUPER_ADMIN]: {
    level: PERMISSION_LEVELS.SUPER_ADMIN,
    canKick: true,
    canBan: true,
    canTeleport: true,
    canAnnounce: true,
    canViewPlayers: true,
    canEditPlayers: true,
    canSpawnItems: true,
    canSpawnNpcs: true,
    canGodMode: true,
    canRestartServer: true,
    canBackupDatabase: true,
    canManageAdmins: true,
    canEditContent: true
  }
};

const ADMIN_AUTH_ERRORS = {
  NOT_FOUND: 'admin_not_found',
  INSUFFICIENT_PERMISSIONS: 'insufficient_permissions',
  INVALID_LEVEL: 'invalid_level',
  ALREADY_ADMIN: 'already_admin',
  INVALID_PERMISSION: 'invalid_permission'
};

// In-memory admin registry (maps userId → admin record)
const adminRegistry = new Map();

/**
 * Bootstrap admin registry from the admin_users database table.
 * Called once at server startup so the registry survives restarts.
 * @param {Object} db - database module with query()
 */
async function bootstrapFromDb(db) {
  try {
    const rows = await db.query('SELECT user_id, permissions_json FROM admin_users');
    for (const row of rows) {
      const uid = String(row.user_id);
      if (adminRegistry.has(uid)) continue;
      let perms = {};
      try {
        // mysql2 auto-parses JSON columns into objects; handle both string and object
        const raw = row.permissions_json;
        perms = (raw && typeof raw === 'object') ? raw : JSON.parse(raw || '{}');
      } catch (_) {}
      const level = perms.level || PERMISSION_LEVELS.MODERATOR;
      const defaults = DEFAULT_PERMISSIONS[level] || DEFAULT_PERMISSIONS[PERMISSION_LEVELS.MODERATOR];
      const permissions = Object.assign({}, defaults, perms, { level });
      adminRegistry.set(uid, { userId: uid, level, permissions, createdAt: new Date().toISOString() });
    }
  } catch (_) {}
}

const emitter = new EventEmitter();

const EVENTS = {
  ADMIN_CREATED: 'ADMIN_CREATED',
  ADMIN_REMOVED: 'ADMIN_REMOVED',
  PERMISSION_CHANGED: 'PERMISSION_CHANGED',
  ADMIN_LOGIN: 'ADMIN_LOGIN'
};

/**
 * Register a user as an admin
 * @param {string|number} userId
 * @param {string} level - PERMISSION_LEVELS value
 * @param {Object} [overrides] - Permission overrides
 * @returns {{success: boolean, admin?: Object, error?: string}}
 */
function createAdmin(userId, level, overrides = {}) {
  const uid = String(userId);

  if (!LEVEL_ORDER.includes(level)) {
    return { success: false, error: ADMIN_AUTH_ERRORS.INVALID_LEVEL };
  }

  if (adminRegistry.has(uid)) {
    return { success: false, error: ADMIN_AUTH_ERRORS.ALREADY_ADMIN };
  }

  const permissions = Object.assign({}, DEFAULT_PERMISSIONS[level], overrides, { level });
  const admin = {
    userId: uid,
    level,
    permissions,
    createdAt: new Date().toISOString()
  };

  adminRegistry.set(uid, admin);
  emitter.emit(EVENTS.ADMIN_CREATED, { userId: uid, level });
  return { success: true, admin };
}

/**
 * Remove admin status from a user
 * @param {string|number} userId
 * @returns {{success: boolean, error?: string}}
 */
function removeAdmin(userId) {
  const uid = String(userId);
  if (!adminRegistry.has(uid)) {
    return { success: false, error: ADMIN_AUTH_ERRORS.NOT_FOUND };
  }
  adminRegistry.delete(uid);
  emitter.emit(EVENTS.ADMIN_REMOVED, { userId: uid });
  return { success: true };
}

/**
 * Check if a user is an admin
 * @param {string|number} userId
 * @returns {boolean}
 */
function isAdmin(userId) {
  return adminRegistry.has(String(userId));
}

/**
 * Get admin record for a user
 * @param {string|number} userId
 * @returns {Object|null}
 */
function getAdmin(userId) {
  return adminRegistry.get(String(userId)) || null;
}

/**
 * Check if admin has a specific permission
 * @param {string|number} userId
 * @param {string} permission - e.g. 'canBan'
 * @returns {boolean}
 */
function hasPermission(userId, permission) {
  const admin = getAdmin(userId);
  if (!admin) return false;
  return admin.permissions[permission] === true;
}

/**
 * Check if admin level meets minimum required level
 * @param {string|number} userId
 * @param {string} minLevel - minimum PERMISSION_LEVELS value
 * @returns {boolean}
 */
function meetsLevel(userId, minLevel) {
  const admin = getAdmin(userId);
  if (!admin) return false;
  const adminIdx = LEVEL_ORDER.indexOf(admin.level);
  const minIdx = LEVEL_ORDER.indexOf(minLevel);
  if (minIdx === -1) return false;
  return adminIdx >= minIdx;
}

/**
 * Update a specific permission for an admin
 * @param {string|number} userId
 * @param {string} permission
 * @param {boolean} value
 * @returns {{success: boolean, error?: string}}
 */
function setPermission(userId, permission, value) {
  const uid = String(userId);
  const admin = adminRegistry.get(uid);
  if (!admin) return { success: false, error: ADMIN_AUTH_ERRORS.NOT_FOUND };

  if (!(permission in admin.permissions)) {
    return { success: false, error: ADMIN_AUTH_ERRORS.INVALID_PERMISSION };
  }

  admin.permissions[permission] = value;
  emitter.emit(EVENTS.PERMISSION_CHANGED, { userId: uid, permission, value });
  return { success: true };
}

/**
 * Get information about a permission level including its default capabilities.
 * @param {string} level - PERMISSION_LEVELS value
 * @returns {{level: string, order: number, defaults: Object}|null}
 */
function getPermissionLevelInfo(level) {
  const idx = LEVEL_ORDER.indexOf(level);
  if (idx === -1) return null;
  return {
    level,
    order: idx,
    defaults: Object.assign({}, DEFAULT_PERMISSIONS[level])
  };
}

/**
 * Get all permission levels with their default capabilities, ordered by privilege.
 * @returns {Object[]}
 */
function getAllPermissionLevels() {
  return LEVEL_ORDER.map((level, order) => ({
    level,
    order,
    defaults: Object.assign({}, DEFAULT_PERMISSIONS[level])
  }));
}

/**
 * Assign or change an admin's role level.
 * Resets permissions to defaults for the new level, preserving no overrides.
 * Only an admin with canManageAdmins may call this.
 * @param {string|number} actorUserId - the admin performing the assignment
 * @param {string|number} targetUserId - the user whose role is being assigned/changed
 * @param {string} newLevel - PERMISSION_LEVELS value
 * @returns {{success: boolean, admin?: Object, error?: string}}
 */
function assignRole(actorUserId, targetUserId, newLevel) {
  if (!LEVEL_ORDER.includes(newLevel)) {
    return { success: false, error: ADMIN_AUTH_ERRORS.INVALID_LEVEL };
  }

  // Actor must be an admin with canManageAdmins
  if (!hasPermission(actorUserId, 'canManageAdmins')) {
    return { success: false, error: ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS };
  }

  const uid = String(targetUserId);
  const existing = adminRegistry.get(uid);

  if (existing) {
    // Change existing admin's role
    const permissions = Object.assign({}, DEFAULT_PERMISSIONS[newLevel], { level: newLevel });
    existing.level = newLevel;
    existing.permissions = permissions;
    emitter.emit(EVENTS.PERMISSION_CHANGED, { userId: uid, level: newLevel, changedBy: String(actorUserId) });
    return { success: true, admin: existing };
  } else {
    // Create new admin record
    return createAdmin(uid, newLevel);
  }
}

/**
 * Validate an admin login attempt
 * Used after normal user authentication — checks the user also has admin privileges.
 * @param {string|number} userId
 * @param {string} [requiredPermission] - optional permission to check
 * @returns {{success: boolean, admin?: Object, error?: string}}
 */
function validateAdminLogin(userId, requiredPermission = null) {
  const uid = String(userId);
  const admin = adminRegistry.get(uid);

  if (!admin) {
    return { success: false, error: ADMIN_AUTH_ERRORS.NOT_FOUND };
  }

  if (requiredPermission && !admin.permissions[requiredPermission]) {
    return { success: false, error: ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS };
  }

  emitter.emit(EVENTS.ADMIN_LOGIN, { userId: uid, level: admin.level });
  return { success: true, admin };
}

/**
 * List all admins
 * @returns {Object[]}
 */
function listAdmins() {
  return Array.from(adminRegistry.values());
}

/**
 * Reset all admin data (for testing)
 */
function reset() {
  adminRegistry.clear();
}

/**
 * Serialize admin permissions to JSON (for database storage)
 * @param {string|number} userId
 * @returns {string|null}
 */
function serializePermissions(userId) {
  const admin = getAdmin(userId);
  if (!admin) return null;
  return JSON.stringify(admin.permissions);
}

function on(event, listener) { emitter.on(event, listener); }
function off(event, listener) { emitter.off(event, listener); }

module.exports = {
  PERMISSION_LEVELS,
  LEVEL_ORDER,
  DEFAULT_PERMISSIONS,
  ADMIN_AUTH_ERRORS,
  EVENTS,
  bootstrapFromDb,
  createAdmin,
  removeAdmin,
  isAdmin,
  getAdmin,
  hasPermission,
  meetsLevel,
  setPermission,
  getPermissionLevelInfo,
  getAllPermissionLevels,
  assignRole,
  validateAdminLogin,
  listAdmins,
  reset,
  serializePermissions,
  on,
  off
};
