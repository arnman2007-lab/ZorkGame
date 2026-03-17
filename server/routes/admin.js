/**
 * Admin Authentication Routes
 * POST /api/admin/login                   - Admin login (requires existing user auth + admin privilege)
 * GET  /api/admin/me                      - Get current admin's permissions
 * GET  /api/admin/permission-levels       - List all permission levels and their defaults (any admin)
 * GET  /api/admin/permission-levels/:lvl  - Get details for a specific permission level (any admin)
 * POST /api/admin/roles/assign            - Assign or change an admin role (requires canManageAdmins)
 * DELETE /api/admin/roles/:targetId       - Remove admin role (requires canManageAdmins)
 * GET  /api/admin/roles                   - List all admins (requires canManageAdmins)
 * GET  /api/admin/stats                   - Server statistics dashboard data (any admin)
 */

const express = require('express');
const { authenticate } = require('../middleware/authMiddleware');
const {
  validateAdminLogin, isAdmin, getAdmin, assignRole,
  removeAdmin, listAdmins, hasPermission, PERMISSION_LEVELS, ADMIN_AUTH_ERRORS,
  getPermissionLevelInfo, getAllPermissionLevels
} = require('../services/adminAuthService');
const playerMgmt = require('../services/adminPlayerService');
const itemMgmt = require('../services/adminItemService');
const npcMgmt = require('../services/adminNpcService');
const questMgmt = require('../services/adminQuestService');
const mapMgmt = require('../services/adminMapService');
const { ErrorCodes } = require('../utils/responseFormatter');
const actionLog = require('../services/adminActionLog');
const adminSession = require('../services/adminSessionService');
const serverStats = require('../services/serverStatsService');
const teleportMgmt = require('../services/adminTeleportService');
const spawnMgmt = require('../services/adminSpawnService');
const announceMgmt = require('../services/adminAnnounceService');
const raceMgmt = require('../services/adminRaceService');
const classMgmt = require('../services/adminClassService');
const skillMgmt = require('../services/adminSkillService');
const locationMgmt = require('../services/adminLocationService');
const maintenanceMgmt = require('../services/adminMaintenanceService');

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

  const sess = adminSession.createSession(userId, result.admin.level, { ip: req.ip });

  actionLog.logAction({
    adminUserId: userId,
    category: actionLog.ACTION_CATEGORIES.AUTH,
    action: 'admin_login',
    details: { level: result.admin.level, sessionId: sess.session.sessionId },
    ip: req.ip
  });

  return res.success({
    userId: result.admin.userId,
    level: result.admin.level,
    permissions: result.admin.permissions,
    sessionId: sess.session.sessionId,
    expiresAt: sess.session.expiresAt,
    message: `Admin login successful. Level: ${result.admin.level}`
  });
});

/**
 * POST /api/admin/logout
 * Terminate admin session. Body: { sessionId }
 */
router.post('/logout', authenticate, (req, res) => {
  const { sessionId } = req.body || {};
  if (!sessionId) {
    return res.error('sessionId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  const r = adminSession.terminateSession(sessionId);
  if (!r.success) {
    return res.error('Session not found', { code: ErrorCodes.NOT_FOUND }, 404);
  }
  actionLog.logAction({
    adminUserId: req.user.id,
    category: actionLog.ACTION_CATEGORIES.AUTH,
    action: 'admin_logout',
    details: { sessionId },
    ip: req.ip
  });
  return res.success({ message: 'Admin session terminated' });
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

  actionLog.logAction({
    adminUserId: actorId,
    category: actionLog.ACTION_CATEGORIES.ROLE,
    action: 'role_assigned',
    details: { targetUserId, level },
    ip: req.ip
  });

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

  actionLog.logAction({
    adminUserId: req.user.id,
    category: actionLog.ACTION_CATEGORIES.ROLE,
    action: 'role_removed',
    details: { targetUserId: targetId },
    ip: req.ip
  });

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

/**
 * GET /api/admin/action-log
 * Query admin action log. Supports ?category=&action=&adminUserId=&limit=&offset=
 * Requires: canManageAdmins
 */
router.get('/action-log', authenticate, requireManageAdmins, (req, res) => {
  const { category, action, adminUserId, limit, offset } = req.query;
  const opts = {};
  if (category)     opts.category = category;
  if (action)       opts.action = action;
  if (adminUserId)  opts.adminUserId = adminUserId;
  if (limit)        opts.limit = parseInt(limit, 10) || 50;
  if (offset)       opts.offset = parseInt(offset, 10) || 0;

  const entries = actionLog.getLog(opts);
  const total = actionLog.countLog(opts);
  return res.success({ entries, total });
});

// ─── Player Management ────────────────────────────────────────────────────────

function requireViewPlayers(req, res, next) {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', { code: ErrorCodes.FORBIDDEN }, 403);
  if (!hasPermission(req.user.id, 'canViewPlayers')) return res.error('canViewPlayers required', { code: ErrorCodes.FORBIDDEN }, 403);
  next();
}
function requireEditPlayers(req, res, next) {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', { code: ErrorCodes.FORBIDDEN }, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', { code: ErrorCodes.FORBIDDEN }, 403);
  next();
}
function requireBan(req, res, next) {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', { code: ErrorCodes.FORBIDDEN }, 403);
  if (!hasPermission(req.user.id, 'canBan')) return res.error('canBan required', { code: ErrorCodes.FORBIDDEN }, 403);
  next();
}
function requireKick(req, res, next) {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', { code: ErrorCodes.FORBIDDEN }, 403);
  if (!hasPermission(req.user.id, 'canKick')) return res.error('canKick required', { code: ErrorCodes.FORBIDDEN }, 403);
  next();
}

/**
 * GET /api/admin/players
 * List players. Query: ?search=&limit=&offset=
 */
router.get('/players', authenticate, requireViewPlayers, (req, res) => {
  const { search = '', limit, offset } = req.query;
  const opts = { search, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 };
  const players = playerMgmt.listPlayers(opts);
  const total = playerMgmt.countPlayers(search);
  return res.success({ players, total });
});

/**
 * GET /api/admin/players/:userId
 * Get a specific player.
 */
router.get('/players/:userId', authenticate, requireViewPlayers, (req, res) => {
  const player = playerMgmt.getPlayer(req.params.userId);
  if (!player) return res.error('Player not found', { code: ErrorCodes.NOT_FOUND }, 404);
  const ban = playerMgmt.getBan(req.params.userId);
  const notes = playerMgmt.getNotes(req.params.userId);
  return res.success({ player, ban, notes });
});

/**
 * PATCH /api/admin/players/:userId
 * Edit player fields. Body: { username?, email? }
 */
router.patch('/players/:userId', authenticate, requireEditPlayers, (req, res) => {
  const result = playerMgmt.editPlayer(req.user.id, req.params.userId, req.body || {});
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.NOT_FOUND) return res.error('Player not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error('Edit failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
    action: 'player_edited', details: { targetUserId: req.params.userId, changes: req.body }, ip: req.ip });
  return res.success({ player: result.player });
});

/**
 * POST /api/admin/players/:userId/ban
 * Ban a player. Body: { reason, durationHours? }
 */
router.post('/players/:userId/ban', authenticate, requireBan, (req, res) => {
  const { reason, durationHours = null } = req.body || {};
  const result = playerMgmt.banPlayer({
    actorAdminId: req.user.id, targetUserId: req.params.userId, reason, durationHours
  });
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.ALREADY_BANNED) return res.error('Player already banned', { code: ErrorCodes.VALIDATION_ERROR }, 409);
    if (result.error === playerMgmt.BAN_ERRORS.INVALID_DURATION) return res.error('Invalid durationHours', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    return res.error('Ban failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
    action: 'player_banned', details: { targetUserId: req.params.userId, reason, durationHours }, ip: req.ip });
  return res.success({ ban: result.ban });
});

/**
 * DELETE /api/admin/players/:userId/ban
 * Unban a player.
 */
router.delete('/players/:userId/ban', authenticate, requireBan, (req, res) => {
  const result = playerMgmt.unbanPlayer(req.user.id, req.params.userId);
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.NOT_BANNED) return res.error('Player is not banned', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error('Unban failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
    action: 'player_unbanned', details: { targetUserId: req.params.userId }, ip: req.ip });
  return res.success({ message: 'Player unbanned' });
});

/**
 * GET /api/admin/players/bans/list
 * List all current bans.
 */
router.get('/players/bans/list', authenticate, requireViewPlayers, (req, res) => {
  return res.success({ bans: playerMgmt.listBans() });
});

/**
 * POST /api/admin/players/:userId/note
 * Add an admin note to a player. Body: { note }
 */
router.post('/players/:userId/note', authenticate, requireViewPlayers, (req, res) => {
  const { note } = req.body || {};
  const result = playerMgmt.addNote(req.user.id, req.params.userId, note);
  if (!result.success) return res.error(result.error || 'Failed', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
    action: 'note_added', details: { targetUserId: req.params.userId }, ip: req.ip });
  return res.success({ notes: result.notes });
});

/**
 * POST /api/admin/players/:userId/kick
 * Kick a player (disconnect without banning). Body: { reason? }
 * Requires: canKick permission
 */
router.post('/players/:userId/kick', authenticate, requireKick, (req, res) => {
  const { reason, username } = req.body || {};
  const result = playerMgmt.kickPlayer({
    actorAdminId: req.user.id,
    targetUserId: req.params.userId,
    reason,
    username
  });
  if (!result.success) {
    return res.error(result.error || 'Kick failed', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({
    adminUserId: req.user.id,
    category: actionLog.ACTION_CATEGORIES.KICK,
    action: 'player_kicked',
    details: { targetUserId: req.params.userId, reason: reason || null },
    ip: req.ip
  });
  return res.success({ kick: result.kick });
});

/**
 * GET /api/admin/players/:userId/kicks
 * Get kick history for a player.
 * Requires: canViewPlayers permission
 */
router.get('/players/:userId/kicks', authenticate, requireViewPlayers, (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  const entries = playerMgmt.getKickLog({
    targetUserId: req.params.userId,
    limit: Math.min(Number(limit) || 50, 200),
    offset: Number(offset) || 0
  });
  const total = playerMgmt.countKicks({ targetUserId: req.params.userId });
  return res.success({ kicks: entries, total });
});

/**
 * GET /api/admin/kicks/log
 * Get global kick log with optional filters.
 * Query: targetUserId, adminId, limit, offset
 * Requires: canKick permission
 */
router.get('/kicks/log', authenticate, requireKick, (req, res) => {
  const { targetUserId, adminId, limit = 50, offset = 0 } = req.query;
  const filter = {};
  if (targetUserId) filter.targetUserId = targetUserId;
  if (adminId) filter.adminId = adminId;
  filter.limit = Math.min(Number(limit) || 50, 200);
  filter.offset = Number(offset) || 0;

  const entries = playerMgmt.getKickLog(filter);
  const total = playerMgmt.countKicks(filter);
  return res.success({ entries, total, limit: filter.limit, offset: filter.offset });
});

// ─── Item Management ──────────────────────────────────────────────────────────

function requireEditContent(req, res, next) {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', { code: ErrorCodes.FORBIDDEN }, 403);
  if (!hasPermission(req.user.id, 'canEditContent')) return res.error('canEditContent required', { code: ErrorCodes.FORBIDDEN }, 403);
  next();
}

/** GET /api/admin/items — list items */
router.get('/items', authenticate, requireViewPlayers, (req, res) => {
  const { search = '', type = '', limit, offset } = req.query;
  const items = itemMgmt.listItems({ search, type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 });
  const total = itemMgmt.countItems(search, type);
  return res.success({ items, total, types: itemMgmt.ITEM_TYPES });
});

/** GET /api/admin/items/:id */
router.get('/items/:id', authenticate, requireViewPlayers, (req, res) => {
  const item = itemMgmt.getItem(parseInt(req.params.id, 10));
  if (!item) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
  return res.success({ item });
});

/** POST /api/admin/items — create item */
router.post('/items', authenticate, requireEditContent, (req, res) => {
  const result = itemMgmt.createItem(req.user.id, req.body || {});
  if (!result.success) {
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_created', details: { id: result.item.id, name: result.item.name }, ip: req.ip });
  return res.success({ item: result.item }, 201);
});

/** PATCH /api/admin/items/:id — update item */
router.patch('/items/:id', authenticate, requireEditContent, (req, res) => {
  const result = itemMgmt.updateItem(req.user.id, parseInt(req.params.id, 10), req.body || {});
  if (!result.success) {
    if (result.error === itemMgmt.ITEM_ERRORS.NOT_FOUND) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ item: result.item });
});

/** DELETE /api/admin/items/:id — delete item */
router.delete('/items/:id', authenticate, requireEditContent, (req, res) => {
  const result = itemMgmt.deleteItem(req.user.id, parseInt(req.params.id, 10));
  if (!result.success) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ message: 'Item deleted' });
});

// ─── NPC Management ───────────────────────────────────────────────────────────

/** GET /api/admin/npcs */
router.get('/npcs', authenticate, requireViewPlayers, (req, res) => {
  const { search = '', npc_type = '', limit, offset } = req.query;
  const npcs = npcMgmt.listNpcs({ search, npc_type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 });
  const total = npcMgmt.countNpcs(search, npc_type);
  return res.success({ npcs, total, types: npcMgmt.NPC_TYPES });
});

/** GET /api/admin/npcs/:id */
router.get('/npcs/:id', authenticate, requireViewPlayers, (req, res) => {
  const npc = npcMgmt.getNpc(parseInt(req.params.id, 10));
  if (!npc) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
  return res.success({ npc });
});

/** POST /api/admin/npcs */
router.post('/npcs', authenticate, requireEditContent, (req, res) => {
  const result = npcMgmt.createNpc(req.user.id, req.body || {});
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
    action: 'npc_created', details: { id: result.npc.id, name: result.npc.name }, ip: req.ip });
  return res.success({ npc: result.npc }, 201);
});

/** PATCH /api/admin/npcs/:id */
router.patch('/npcs/:id', authenticate, requireEditContent, (req, res) => {
  const result = npcMgmt.updateNpc(req.user.id, parseInt(req.params.id, 10), req.body || {});
  if (!result.success) {
    if (result.error === npcMgmt.NPC_ERRORS.NOT_FOUND) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
    action: 'npc_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ npc: result.npc });
});

/** DELETE /api/admin/npcs/:id */
router.delete('/npcs/:id', authenticate, requireEditContent, (req, res) => {
  const result = npcMgmt.deleteNpc(req.user.id, parseInt(req.params.id, 10));
  if (!result.success) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
    action: 'npc_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ message: 'NPC deleted' });
});

// ─── Quest Management ─────────────────────────────────────────────────────────

/** GET /api/admin/quests */
router.get('/quests', authenticate, requireViewPlayers, (req, res) => {
  const { search = '', quest_type = '', limit, offset } = req.query;
  const quests = questMgmt.listQuests({ search, quest_type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 });
  const total = questMgmt.countQuests(search, quest_type);
  return res.success({ quests, total, types: questMgmt.QUEST_TYPES });
});

/** GET /api/admin/quests/:id */
router.get('/quests/:id', authenticate, requireViewPlayers, (req, res) => {
  const q = questMgmt.getQuest(parseInt(req.params.id, 10));
  if (!q) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
  return res.success({ quest: q });
});

/** POST /api/admin/quests */
router.post('/quests', authenticate, requireEditContent, (req, res) => {
  const result = questMgmt.createQuest(req.user.id, req.body || {});
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
    action: 'quest_created', details: { id: result.quest.id, name: result.quest.name }, ip: req.ip });
  return res.success({ quest: result.quest }, 201);
});

/** PATCH /api/admin/quests/:id */
router.patch('/quests/:id', authenticate, requireEditContent, (req, res) => {
  const result = questMgmt.updateQuest(req.user.id, parseInt(req.params.id, 10), req.body || {});
  if (!result.success) {
    if (result.error === questMgmt.QUEST_ERRORS.NOT_FOUND) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
    action: 'quest_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ quest: result.quest });
});

/** DELETE /api/admin/quests/:id */
router.delete('/quests/:id', authenticate, requireEditContent, (req, res) => {
  const result = questMgmt.deleteQuest(req.user.id, parseInt(req.params.id, 10));
  if (!result.success) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
    action: 'quest_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ message: 'Quest deleted' });
});

// ─── Map Management ───────────────────────────────────────────────────────────

/** GET /api/admin/maps */
router.get('/maps', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', limit, offset } = req.query;
    const [maps, total] = await Promise.all([
      mapMgmt.listMaps({ search, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 }),
      mapMgmt.countMaps(search)
    ]);
    return res.success({ maps, total });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/maps/:id */
router.get('/maps/:id', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const map = await mapMgmt.getMap(parseInt(req.params.id, 10));
    if (!map) return res.error('Map not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ map });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/maps */
router.post('/maps', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await mapMgmt.createMap(req.user.id, req.body || {});
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'map_created', details: { id: result.map.id, name: result.map.name }, ip: req.ip });
    return res.success({ map: result.map }, {}, 201);
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PATCH /api/admin/maps/:id */
router.patch('/maps/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await mapMgmt.updateMap(req.user.id, parseInt(req.params.id, 10), req.body || {});
    if (!result.success) {
      if (result.error === mapMgmt.MAP_ERRORS.NOT_FOUND) return res.error('Map not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'map_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ map: result.map });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/maps/:id */
router.delete('/maps/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await mapMgmt.deleteMap(req.user.id, parseInt(req.params.id, 10));
    if (!result.success) return res.error('Map not found', { code: ErrorCodes.NOT_FOUND }, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'map_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ message: 'Map deleted' });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/maps/:mapId/locations
 *  ?x=&y=               → single location lookup
 *  ?x_min=&y_min=&x_max=&y_max=  → viewport rectangle (used by map grid editor)
 *  (no params)          → all locations up to 2000
 */
router.get('/maps/:mapId/locations', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const { x, y, x_min, y_min, x_max, y_max } = req.query;

    if (x !== undefined && y !== undefined) {
      const loc = await mapMgmt.getLocationAt(mapId, Number(x), Number(y));
      if (!loc) return res.error('Location not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.success({ location: loc });
    }

    if (x_min !== undefined && y_min !== undefined && x_max !== undefined && y_max !== undefined) {
      const locations = await mapMgmt.getLocationsInViewport(mapId, Number(x_min), Number(y_min), Number(x_max), Number(y_max));
      return res.success({ locations, total: locations.length });
    }

    const locations = await mapMgmt.getLocationsForMap(mapId);
    return res.success({ locations, total: locations.length });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/maps/:mapId/locations */
router.post('/maps/:mapId/locations', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const result = await mapMgmt.createLocation(req.user.id, mapId, req.body || {});
    if (!result.success) {
      if (result.error === mapMgmt.MAP_ERRORS.NOT_FOUND) return res.error('Map not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'location_created', details: { mapId, x: result.location.x, y: result.location.y }, ip: req.ip });
    return res.success({ location: result.location }, {}, 201);
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PATCH /api/admin/maps/:mapId/locations/:locId */
router.patch('/maps/:mapId/locations/:locId', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const locId = parseInt(req.params.locId, 10);
    const result = await mapMgmt.updateLocation(req.user.id, mapId, locId, req.body || {});
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'location_updated', details: { mapId, locId }, ip: req.ip });
    return res.success({ location: result.location });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/maps/:mapId/locations/:locId */
router.delete('/maps/:mapId/locations/:locId', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const locId = parseInt(req.params.locId, 10);
    const result = await mapMgmt.deleteLocation(req.user.id, mapId, locId);
    if (!result.success) return res.error(result.error, { code: ErrorCodes.NOT_FOUND }, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'location_deleted', details: { mapId, locId }, ip: req.ip });
    return res.success({ message: 'Location deleted' });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PUT /api/admin/maps/:mapId/locations/:locId/exits
 *  Body: { directions: ['n','s','e','w'], x: number, y: number }
 *  Sets exits bidirectionally — removes exits not in the list, adds new ones.
 */
router.put('/maps/:mapId/locations/:locId/exits', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const locId = parseInt(req.params.locId, 10);
    const { directions = [], x, y } = req.body || {};
    const valid = ['n','s','e','w'];
    const dirs = directions.filter(d => valid.includes(d));
    await mapMgmt.setLocationExits(mapId, locId, Number(x), Number(y), dirs);
    return res.success({ message: 'Exits updated' });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ─── Server Statistics ────────────────────────────────────────────────────────

/**
 * GET /api/admin/stats
 * Return server statistics snapshot. Requires any admin account.
 */
router.get('/stats', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  // Register live providers that are available at request time
  serverStats.registerProvider('actionLog', () => {
    const recent = actionLog.getLog({ limit: 10 });
    const total = actionLog.countLog({});
    return { recentEntries: recent.length, totalEntries: total };
  });

  serverStats.registerProvider('adminSessions', () => ({
    active: adminSession.getActiveSessionCount ? adminSession.getActiveSessionCount() : 0
  }));

  serverStats.registerProvider('content', () => ({
    items: itemMgmt.countItems('', ''),
    npcs: npcMgmt.countNpcs('', ''),
    quests: questMgmt.countQuests('', ''),
    maps: mapMgmt.countMaps('')
  }));

  serverStats.registerProvider('players', () => ({
    total: playerMgmt.countPlayers(''),
    banned: (playerMgmt.listBans() || []).length
  }));

  const snapshot = serverStats.getStats();
  return res.success({ stats: snapshot });
});

// ─── Teleport ─────────────────────────────────────────────────────────────────

/**
 * POST /api/admin/teleport
 * Teleport a player's character to a specified location.
 * Body: { characterId, locationId, reason }
 * Requires: canTeleport permission
 */
router.post('/teleport', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canTeleport')) {
    return res.error('Access denied: insufficient permissions (canTeleport required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { characterId, locationId, reason } = req.body || {};

  if (!characterId) {
    return res.error('characterId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  if (!locationId) {
    return res.error('locationId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const charId = Number(characterId);
  const locId = Number(locationId);

  if (!Number.isInteger(charId) || charId < 1) {
    return res.error('characterId must be a positive integer', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  if (!Number.isInteger(locId) || locId < 1) {
    return res.error('locationId must be a positive integer', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const result = teleportMgmt.recordTeleport(userId, {
    characterId: charId,
    locationId: locId,
    reason: reason || null
  });

  if (!result.success) {
    return res.error('Teleport failed', { code: ErrorCodes.VALIDATION_ERROR, detail: result.error }, 400);
  }

  actionLog.logAction({
    adminUserId: userId,
    category: actionLog.ACTION_CATEGORIES.TELEPORT,
    action: 'player_teleported',
    details: { characterId: charId, locationId: locId, reason: reason || null },
    ip: req.ip
  });

  return res.success({
    teleport: result.record,
    message: `Character ${charId} teleport recorded to location ${locId}`
  });
});

/**
 * GET /api/admin/teleport/log
 * Retrieve teleport log with optional filters.
 * Query: characterId, adminId, limit, offset
 * Requires: canTeleport permission
 */
router.get('/teleport/log', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canTeleport')) {
    return res.error('Access denied: insufficient permissions (canTeleport required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { characterId, adminId, limit = 50, offset = 0 } = req.query;
  const filter = {};
  if (characterId) filter.characterId = Number(characterId);
  if (adminId) filter.adminId = adminId;
  filter.limit = Math.min(Number(limit) || 50, 200);
  filter.offset = Number(offset) || 0;

  const entries = teleportMgmt.getTeleportLog(filter);
  const total = teleportMgmt.countTeleports(filter);

  return res.success({ entries, total, limit: filter.limit, offset: filter.offset });
});

// ─── Spawn ─────────────────────────────────────────────────────────────────────

/**
 * POST /api/admin/spawn
 * Spawn an item at a location (or give to a character), or spawn an NPC at a location.
 *
 * Body (item at location):   { spawnType: 'item', subjectId, locationId, quantity?, reason? }
 * Body (item to character):  { spawnType: 'item', subjectId, characterId, quantity?, reason? }
 * Body (NPC):                { spawnType: 'npc',  subjectId, locationId, reason? }
 *
 * Requires: canSpawn permission
 */
router.post('/spawn', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canSpawn')) {
    return res.error('Access denied: insufficient permissions (canSpawn required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { spawnType, subjectId, locationId, characterId, quantity, reason, subjectName, locationTitle } = req.body || {};

  if (!spawnType) {
    return res.error('spawnType is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  if (!subjectId) {
    return res.error('subjectId is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const subId = Number(subjectId);
  const locId = locationId !== undefined ? Number(locationId) : undefined;
  const charId = characterId !== undefined ? Number(characterId) : undefined;
  const qty = quantity !== undefined ? Number(quantity) : undefined;

  const data = { spawnType, subjectId: subId };
  if (locId !== undefined) data.locationId = locId;
  if (charId !== undefined) data.characterId = charId;
  if (qty !== undefined) data.quantity = qty;
  if (subjectName) data.subjectName = subjectName;
  if (locationTitle) data.locationTitle = locationTitle;
  if (reason) data.reason = reason;

  const result = spawnMgmt.recordSpawn(userId, data);

  if (!result.success) {
    return res.error(`Spawn failed: ${result.error}`, { code: ErrorCodes.VALIDATION_ERROR, detail: result.error }, 400);
  }

  actionLog.logAction({
    adminUserId: userId,
    category: actionLog.ACTION_CATEGORIES.SPAWN,
    action: `${spawnType}_spawned`,
    details: { spawnType, subjectId: subId, locationId: locId || null, characterId: charId || null, quantity: qty || null, reason: reason || null },
    ip: req.ip
  });

  return res.success({
    spawn: result.record,
    message: `${spawnType} ${subId} spawn recorded`
  });
});

/**
 * GET /api/admin/spawn/log
 * Retrieve spawn log with optional filters.
 * Query: spawnType, subjectId, adminId, locationId, limit, offset
 * Requires: canSpawn permission
 */
router.get('/spawn/log', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canSpawn')) {
    return res.error('Access denied: insufficient permissions (canSpawn required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { spawnType, subjectId, adminId, locationId, limit = 50, offset = 0 } = req.query;
  const filter = {};
  if (spawnType) filter.spawnType = spawnType;
  if (subjectId) filter.subjectId = Number(subjectId);
  if (adminId) filter.adminId = adminId;
  if (locationId) filter.locationId = Number(locationId);
  filter.limit = Math.min(Number(limit) || 50, 200);
  filter.offset = Number(offset) || 0;

  const entries = spawnMgmt.getSpawnLog(filter);
  const total = spawnMgmt.countSpawns(filter);

  return res.success({ entries, total, limit: filter.limit, offset: filter.offset });
});

// ─── Announce ──────────────────────────────────────────────────────────────────

/**
 * POST /api/admin/announce
 * Broadcast a server-wide (or zone) announcement.
 *
 * Body: { message, channel?, priority?, zoneId?, zoneTitle?, reason? }
 *   channel: 'global' | 'zone' | 'system' (default: 'global')
 *   priority: 'normal' | 'urgent' (default: 'normal')
 *   zoneId: required when channel === 'zone'
 *
 * Requires: canAnnounce permission
 */
router.post('/announce', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canAnnounce')) {
    return res.error('Access denied: insufficient permissions (canAnnounce required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { message, channel, priority, zoneId, zoneTitle, reason } = req.body || {};

  if (!message) {
    return res.error('message is required', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const data = { message };
  if (channel !== undefined) data.channel = channel;
  if (priority !== undefined) data.priority = priority;
  if (zoneId !== undefined) data.zoneId = Number(zoneId);
  if (zoneTitle) data.zoneTitle = zoneTitle;
  if (reason) data.reason = reason;

  const result = announceMgmt.recordAnnouncement(userId, data);

  if (!result.success) {
    return res.error(`Announce failed: ${result.error}`, { code: ErrorCodes.VALIDATION_ERROR, detail: result.error }, 400);
  }

  actionLog.logAction({
    adminUserId: userId,
    category: actionLog.ACTION_CATEGORIES.ANNOUNCE,
    action: 'announce',
    details: {
      channel: result.record.channel,
      priority: result.record.priority,
      zoneId: result.record.zoneId || null,
      messageLength: result.record.message.length,
      reason: reason || null
    },
    ip: req.ip
  });

  return res.success({
    announcement: result.record,
    message: 'Announcement recorded'
  });
});

/**
 * GET /api/admin/announce/log
 * Retrieve announcement log with optional filters.
 * Query: adminId, channel, priority, zoneId, limit, offset
 * Requires: canAnnounce permission
 */
router.get('/announce/log', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  if (!hasPermission(userId, 'canAnnounce')) {
    return res.error('Access denied: insufficient permissions (canAnnounce required)', { code: ErrorCodes.FORBIDDEN }, 403);
  }

  const { adminId, channel, priority, zoneId, limit = 50, offset = 0 } = req.query;
  const filter = {};
  if (adminId) filter.adminId = adminId;
  if (channel) filter.channel = channel;
  if (priority) filter.priority = priority;
  if (zoneId) filter.zoneId = Number(zoneId);
  filter.limit = Math.min(Number(limit) || 50, 200);
  filter.offset = Number(offset) || 0;

  const entries = announceMgmt.getAnnouncementLog(filter);
  const total = announceMgmt.countAnnouncements(filter);

  return res.success({ entries, total, limit: filter.limit, offset: filter.offset });
});

// ─── Race Editor Routes ───────────────────────────────────────────────────────

/**
 * GET /api/admin/races
 * List all races with optional search.
 */
router.get('/races', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const { search = '', limit = 50, offset = 0 } = req.query;
  const races = raceMgmt.listRaces({ search, limit: Number(limit), offset: Number(offset) });
  const total = raceMgmt.countRaces(search);
  return res.success({ races, total, limit: Number(limit), offset: Number(offset) });
});

/**
 * GET /api/admin/races/:id
 * Get a single race by ID.
 */
router.get('/races/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const race = raceMgmt.getRace(Number(req.params.id));
  if (!race) return res.notFound('Race not found');
  return res.success({ race });
});

/**
 * POST /api/admin/races
 * Create a new race.
 */
router.post('/races', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = raceMgmt.createRace(userId, req.body);
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ race: result.race }, 201);
});

/**
 * PATCH /api/admin/races/:id
 * Update a race.
 */
router.patch('/races/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = raceMgmt.updateRace(userId, Number(req.params.id), req.body);
  if (!result.success) {
    const status = result.error === raceMgmt.RACE_ERRORS.NOT_FOUND ? 404 : 400;
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
  }
  return res.success({ race: result.race });
});

/**
 * DELETE /api/admin/races/:id
 * Delete a race.
 */
router.delete('/races/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = raceMgmt.deleteRace(userId, Number(req.params.id));
  if (!result.success) return res.notFound('Race not found');
  return res.success({ deleted: true });
});

// ─── Class Editor Routes ──────────────────────────────────────────────────────

/**
 * GET /api/admin/classes
 * List all classes with optional search.
 */
router.get('/classes', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const { search = '', limit = 50, offset = 0 } = req.query;
  const classes = classMgmt.listClasses({ search, limit: Number(limit), offset: Number(offset) });
  const total = classMgmt.countClasses(search);
  return res.success({ classes, total, limit: Number(limit), offset: Number(offset) });
});

/**
 * GET /api/admin/classes/:id
 * Get a single class by ID.
 */
router.get('/classes/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const cls = classMgmt.getClass(Number(req.params.id));
  if (!cls) return res.notFound('Class not found');
  return res.success({ class: cls });
});

/**
 * POST /api/admin/classes
 * Create a new class.
 */
router.post('/classes', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = classMgmt.createClass(userId, req.body);
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ class: result.class }, 201);
});

/**
 * PATCH /api/admin/classes/:id
 * Update a class.
 */
router.patch('/classes/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = classMgmt.updateClass(userId, Number(req.params.id), req.body);
  if (!result.success) {
    const status = result.error === classMgmt.CLASS_ERRORS.NOT_FOUND ? 404 : 400;
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
  }
  return res.success({ class: result.class });
});

/**
 * DELETE /api/admin/classes/:id
 * Delete a class.
 */
router.delete('/classes/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = classMgmt.deleteClass(userId, Number(req.params.id));
  if (!result.success) return res.notFound('Class not found');
  return res.success({ deleted: true });
});

// ─── Skill Editor Routes ──────────────────────────────────────────────────────

/**
 * GET /api/admin/skills
 * List all skills with optional search and category filter.
 */
router.get('/skills', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const { search = '', category = '', limit = 50, offset = 0 } = req.query;
  const skills = skillMgmt.listSkills({ search, category, limit: Number(limit), offset: Number(offset) });
  const total = skillMgmt.countSkills(search, category);
  return res.success({ skills, total, limit: Number(limit), offset: Number(offset) });
});

/**
 * GET /api/admin/skills/:id
 * Get a single skill by ID.
 */
router.get('/skills/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const skill = skillMgmt.getSkill(Number(req.params.id));
  if (!skill) return res.notFound('Skill not found');
  return res.success({ skill });
});

/**
 * POST /api/admin/skills
 * Create a new skill template.
 */
router.post('/skills', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = skillMgmt.createSkill(userId, req.body);
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ skill: result.skill }, 201);
});

/**
 * PATCH /api/admin/skills/:id
 * Update a skill template.
 */
router.patch('/skills/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = skillMgmt.updateSkill(userId, Number(req.params.id), req.body);
  if (!result.success) {
    const status = result.error === skillMgmt.SKILL_ERRORS.NOT_FOUND ? 404 : 400;
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
  }
  return res.success({ skill: result.skill });
});

/**
 * DELETE /api/admin/skills/:id
 * Delete a skill template.
 */
router.delete('/skills/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = skillMgmt.deleteSkill(userId, Number(req.params.id));
  if (!result.success) return res.notFound('Skill not found');
  return res.success({ deleted: true });
});

// ─── Location Editor ──────────────────────────────────────────────────────────

/**
 * GET /api/admin/locations
 * List locations with optional search and map_id filter.
 */
router.get('/locations', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const { search = '', limit = 50, offset = 0 } = req.query;
  const map_id = req.query.map_id ? Number(req.query.map_id) : null;
  const locations = locationMgmt.listLocations({ search, map_id, limit: Number(limit), offset: Number(offset) });
  const total = locationMgmt.countLocations(search, map_id);
  return res.success({ locations, total });
});

/**
 * GET /api/admin/locations/:id
 * Get a single location by ID.
 */
router.get('/locations/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const location = locationMgmt.getLocation(Number(req.params.id));
  if (!location) return res.notFound('Location not found');
  return res.success({ location });
});

/**
 * POST /api/admin/locations
 * Create a new location.
 */
router.post('/locations', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = locationMgmt.createLocation(userId, req.body);
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ location: result.location }, 201);
});

/**
 * PATCH /api/admin/locations/:id
 * Update a location.
 */
router.patch('/locations/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = locationMgmt.updateLocation(userId, Number(req.params.id), req.body);
  if (!result.success) {
    const status = result.error === locationMgmt.LOCATION_ERRORS.NOT_FOUND ? 404 : 400;
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
  }
  return res.success({ location: result.location });
});

/**
 * DELETE /api/admin/locations/:id
 * Delete a location.
 */
router.delete('/locations/:id', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = locationMgmt.deleteLocation(userId, Number(req.params.id));
  if (!result.success) return res.notFound('Location not found');
  return res.success({ deleted: true });
});

// ─── Maintenance Mode ─────────────────────────────────────────────────────────

/**
 * GET /api/admin/maintenance
 * Get current maintenance mode status.
 */
router.get('/maintenance', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  return res.success({ status: maintenanceMgmt.getStatus() });
});

/**
 * POST /api/admin/maintenance/enable
 * Enable maintenance mode.
 * Body: { message?: string }
 */
router.post('/maintenance/enable', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = maintenanceMgmt.enableMaintenance(userId, req.body || {});
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ status: result.status });
});

/**
 * POST /api/admin/maintenance/disable
 * Disable maintenance mode.
 * Body: { reason?: string }
 */
router.post('/maintenance/disable', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const result = maintenanceMgmt.disableMaintenance(userId, req.body || {});
  if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  return res.success({ status: result.status });
});

/**
 * GET /api/admin/maintenance/log
 * Get maintenance mode audit log.
 */
router.get('/maintenance/log', authenticate, (req, res) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) {
    return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  }
  const { action, limit = 50, offset = 0 } = req.query;
  const entries = maintenanceMgmt.getLog({ action, limit: Number(limit), offset: Number(offset) });
  const total = maintenanceMgmt.countLog({ action });
  return res.success({ entries, total });
});

module.exports = router;
