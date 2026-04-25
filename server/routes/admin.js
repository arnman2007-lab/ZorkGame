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
const db = require('../database');
const { authenticate } = require('../middleware/authMiddleware');
const { verifyToken } = require('../utils/jwtHelper');
const { isBlacklisted } = require('../utils/tokenBlacklist');
const {
  validateAdminLogin, isAdmin, getAdmin, assignRole,
  removeAdmin, listAdmins, hasPermission, PERMISSION_LEVELS, ADMIN_AUTH_ERRORS,
  getPermissionLevelInfo, getAllPermissionLevels
} = require('../services/adminAuthService');
const playerMgmt = require('../services/adminPlayerService');
const itemMgmt = require('../services/adminItemService');
const npcMgmt = require('../services/adminNpcService');
const mobMgmt = require('../services/adminMobService');
const mobMovement = require('../services/mobMovementService');
const spawnerMgmt = require('../services/adminSpawnerService');
const questMgmt = require('../services/adminQuestService');
const achievementMgmt = require('../services/adminAchievementService');
const achievementGame = require('../services/achievementGameService');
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
const shopMgmt = require('../services/adminShopService');
const courierService = require('../services/courierService');
const pathfinding = require('../services/pathfindingService');
const maintenanceMgmt = require('../services/adminMaintenanceService');
const charMgmt = require('../services/adminCharacterService');
const tileMgmt = require('../services/adminTileService');
const imageLib = require('../services/imageLibraryService');
const bankService = require('../services/bankService');
const adminAlerts = require('../services/adminAlertService');
const contactCategories = require('../services/contactCategoryService');
const itemHistory = require('../services/itemHistoryService');
const supportTickets = require('../services/supportTicketService');
const wsAdmin = require('../wsAdmin');
const adminEvents = require('../adminEvents');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer config: store to public/img/tiles/, accept PNG/GIF/WEBP/JPG only, max 200KB
const _tileUpload = multer({
  storage: multer.diskStorage({
    destination: tileMgmt.TILES_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `tile_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
    }
  }),
  limits: { fileSize: 200 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.gif', '.webp', '.jpg', '.jpeg'].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('Only PNG/GIF/WEBP/JPG allowed'), ok);
  }
});

// Multer config for mob portraits: public/img/mobs/, max 512KB, PNG/JPG/WEBP/GIF
const MOB_IMG_DIR = path.join(__dirname, '../../public/img/mobs');
const _mobImgUpload = multer({
  storage: multer.diskStorage({
    destination: MOB_IMG_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `mob_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
    }
  }),
  limits: { fileSize: 512 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('Only PNG/JPG/WEBP/GIF allowed'), ok);
  }
});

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
router.get('/players', authenticate, requireViewPlayers, async (req, res) => {
  const { search = '', limit, offset } = req.query;
  const opts = { search, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 };
  const players = await playerMgmt.listPlayers(opts);
  const total = await playerMgmt.countPlayers(search);
  return res.success({ players, total });
});

/**
 * GET /api/admin/players/bans/list  — must come BEFORE /:userId to avoid route conflict
 */
router.get('/players/bans/list', authenticate, requireViewPlayers, async (req, res) => {
  return res.success({ bans: await playerMgmt.listBans() });
});

/**
 * GET /api/admin/players/:userId
 */
router.get('/players/:userId', authenticate, requireViewPlayers, async (req, res) => {
  const player = await playerMgmt.getPlayer(req.params.userId);
  if (!player) return res.error('Player not found', { code: ErrorCodes.NOT_FOUND }, 404);
  const ban = await playerMgmt.getBan(req.params.userId);
  const notes = playerMgmt.getNotes(req.params.userId);
  // Include characters owned by this player
  const chars = await db.query(
    'SELECT id, name, race, class, level, is_locked, lock_expires_at FROM characters WHERE user_id=? ORDER BY name',
    [req.params.userId]
  );
  return res.success({ player, ban, notes, characters: chars });
});

/**
 * PATCH /api/admin/players/:userId
 */
router.patch('/players/:userId', authenticate, requireEditPlayers, async (req, res) => {
  const result = await playerMgmt.editPlayer(req.user.id, req.params.userId, req.body || {});
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.NOT_FOUND) return res.error('Player not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error('Edit failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
    action: 'player_edited', details: { targetUserId: req.params.userId, changes: req.body }, ip: req.ip });
  return res.success({});
});

/**
 * POST /api/admin/players/:userId/ban
 */
router.post('/players/:userId/ban', authenticate, requireBan, async (req, res) => {
  const { reason, durationHours = null } = req.body || {};
  const result = await playerMgmt.banPlayer({
    actorAdminId: req.user.id, targetUserId: req.params.userId, reason, durationHours
  });
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.ALREADY_BANNED) return res.error('Player already banned', { code: ErrorCodes.VALIDATION_ERROR }, 409);
    if (result.error === playerMgmt.BAN_ERRORS.NOT_FOUND) return res.error('Player not found', { code: ErrorCodes.NOT_FOUND }, 404);
    if (result.error === playerMgmt.BAN_ERRORS.INVALID_DURATION) return res.error('Invalid durationHours', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    return res.error('Ban failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
    action: 'player_banned', details: { targetUserId: req.params.userId, reason, durationHours }, ip: req.ip });
  return res.success({ ban: result.ban });
});

/**
 * DELETE /api/admin/players/:userId/ban
 */
router.delete('/players/:userId/ban', authenticate, requireBan, async (req, res) => {
  const result = await playerMgmt.unbanPlayer(req.user.id, req.params.userId);
  if (!result.success) {
    if (result.error === playerMgmt.BAN_ERRORS.NOT_BANNED) return res.error('Player is not banned', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error('Unban failed', { code: ErrorCodes.INTERNAL_ERROR }, 500);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
    action: 'player_unbanned', details: { targetUserId: req.params.userId }, ip: req.ip });
  return res.success({ message: 'Player unbanned' });
});

/**
 * POST /api/admin/players/:userId/note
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
router.get('/items', authenticate, requireViewPlayers, async (req, res) => {
  const { search = '', type = '', limit, offset } = req.query;
  const [items, total] = await Promise.all([
    itemMgmt.listItems({ search, type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 }),
    itemMgmt.countItems(search, type)
  ]);
  return res.success({ items, total, types: itemMgmt.ITEM_TYPES, rarities: itemMgmt.RARITY_VALUES });
});

/** GET /api/admin/items/:id */
router.get('/items/:id', authenticate, requireViewPlayers, async (req, res) => {
  const item = await itemMgmt.getItem(parseInt(req.params.id, 10));
  if (!item) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
  return res.success({ item });
});

/** POST /api/admin/items — create item */
router.post('/items', authenticate, requireEditContent, async (req, res) => {
  const result = await itemMgmt.createItem(req.user.id, req.body || {});
  if (!result.success) {
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_created', details: { id: result.item.id, name: result.item.name }, ip: req.ip });
  return res.success({ item: result.item }, 201);
});

/** PATCH /api/admin/items/:id — update item */
router.patch('/items/:id', authenticate, requireEditContent, async (req, res) => {
  const result = await itemMgmt.updateItem(req.user.id, parseInt(req.params.id, 10), req.body || {});
  if (!result.success) {
    if (result.error === itemMgmt.ITEM_ERRORS.NOT_FOUND) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ item: result.item });
});

/** DELETE /api/admin/items/:id — delete item */
router.delete('/items/:id', authenticate, requireEditContent, async (req, res) => {
  const result = await itemMgmt.deleteItem(req.user.id, parseInt(req.params.id, 10));
  if (!result.success) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
  actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM,
    action: 'item_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
  return res.success({ message: 'Item deleted' });
});

// ─── NPC Management ───────────────────────────────────────────────────────────

/** GET /api/admin/npcs */
router.get('/npcs', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', npc_type = '', limit, offset } = req.query;
    const [npcs, total] = await Promise.all([
      npcMgmt.listNpcs({ search, npc_type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 }),
      npcMgmt.countNpcs(search, npc_type)
    ]);
    return res.success({ npcs, total, types: npcMgmt.NPC_TYPES });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** GET /api/admin/npcs/typeahead?q= — returns [{id, name}] for NPC ID pickers */
router.get('/npcs/typeahead', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.success({ npcs: [] });
    const rows = await db.query(
      'SELECT id, name FROM npcs WHERE name LIKE ? ORDER BY name LIMIT 20',
      [`%${q}%`]
    );
    return res.success({ npcs: (rows || []).map(r => ({ id: r.id, name: r.name })) });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/npcs/:id */
router.get('/npcs/:id', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const npc = await npcMgmt.getNpc(parseInt(req.params.id, 10));
    if (!npc) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ npc });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** POST /api/admin/npcs */
router.post('/npcs', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await npcMgmt.createNpc(req.user.id, req.body || {});
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
      action: 'npc_created', details: { id: result.npc.id, name: result.npc.name }, ip: req.ip });
    return res.success({ npc: result.npc }, 201);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** PATCH /api/admin/npcs/:id */
router.patch('/npcs/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await npcMgmt.updateNpc(req.user.id, parseInt(req.params.id, 10), req.body || {});
    if (!result.success) {
      if (result.error === npcMgmt.NPC_ERRORS.NOT_FOUND) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
      action: 'npc_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ npc: result.npc });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** DELETE /api/admin/npcs/:id */
router.delete('/npcs/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await npcMgmt.deleteNpc(req.user.id, parseInt(req.params.id, 10));
    if (!result.success) return res.error('NPC not found', { code: ErrorCodes.NOT_FOUND }, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.NPC,
      action: 'npc_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ message: 'NPC deleted' });
  } catch (e) { return res.error('Failed', {}, 500); }
});

// ─── Mob Management ───────────────────────────────────────────────────────────

/** GET /api/admin/mobs */
router.get('/mobs', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', mob_type = '', limit, offset } = req.query;
    const [mobs, total] = await Promise.all([
      mobMgmt.listMobs({ search, mob_type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 }),
      mobMgmt.countMobs(search, mob_type)
    ]);
    return res.success({ mobs, total, types: mobMgmt.MOB_TYPES, behaviors: mobMgmt.MOB_BEHAVIORS });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** GET /api/admin/mobs/:id */
router.get('/mobs/:id', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const mob = await mobMgmt.getMob(parseInt(req.params.id, 10));
    if (!mob) return res.error('Mob not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ mob });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** POST /api/admin/mobs */
router.post('/mobs', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await mobMgmt.createMob(req.user.id, req.body || {});
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.MOB,
      action: 'mob_created', details: { id: result.mob.id, name: result.mob.name }, ip: req.ip });
    mobMovement.reloadMob(result.mob.id);
    return res.success({ mob: result.mob }, 201);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** PATCH /api/admin/mobs/:id */
router.patch('/mobs/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await mobMgmt.updateMob(req.user.id, parseInt(req.params.id, 10), req.body || {});
    if (!result.success) {
      if (result.error === mobMgmt.MOB_ERRORS.NOT_FOUND) return res.error('Mob not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.MOB,
      action: 'mob_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    mobMovement.reloadMob(parseInt(req.params.id, 10));
    return res.success({ mob: result.mob });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** DELETE /api/admin/mobs/:id */
router.delete('/mobs/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const mobId = parseInt(req.params.id, 10);
    const result = await mobMgmt.deleteMob(req.user.id, mobId);
    if (!result.success) return res.error('Mob not found', { code: ErrorCodes.NOT_FOUND }, 404);
    mobMovement.removeMob(mobId);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.MOB,
      action: 'mob_deleted', details: { id: mobId }, ip: req.ip });
    return res.success({ message: 'Mob deleted' });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** POST /api/admin/mobs/:id/image — upload a mob portrait */
router.post('/mobs/:id/image', authenticate, requireEditContent, (req, res) => {
  const mobId = parseInt(req.params.id, 10);
  _mobImgUpload.single('image')(req, res, async (err) => {
    if (err) return res.error(err.message || 'Upload failed', {}, 400);
    if (!req.file) return res.error('No file uploaded', {}, 400);
    try {
      const mob = await mobMgmt.getMob(mobId);
      if (!mob) { fs.unlinkSync(req.file.path); return res.error('Mob not found', { code: ErrorCodes.NOT_FOUND }, 404); }
      // Delete old image file if one exists
      if (mob.image_filename) {
        try { fs.unlinkSync(path.join(MOB_IMG_DIR, mob.image_filename)); } catch (_) {}
      }
      await mobMgmt.updateMob(req.user.id, mobId, { image_filename: req.file.filename });
      actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.MOB,
        action: 'mob_image_uploaded', details: { id: mobId, filename: req.file.filename }, ip: req.ip });
      return res.success({ image_url: `/img/mobs/${req.file.filename}` });
    } catch (e) { return res.error('Failed', {}, 500); }
  });
});

/** DELETE /api/admin/mobs/:id/image — remove mob portrait */
router.delete('/mobs/:id/image', authenticate, requireEditContent, async (req, res) => {
  try {
    const mobId = parseInt(req.params.id, 10);
    const mob = await mobMgmt.getMob(mobId);
    if (!mob) return res.error('Mob not found', { code: ErrorCodes.NOT_FOUND }, 404);
    if (mob.image_filename) {
      try { fs.unlinkSync(path.join(MOB_IMG_DIR, mob.image_filename)); } catch (_) {}
      await mobMgmt.updateMob(req.user.id, mobId, { image_filename: null });
    }
    return res.success({ message: 'Image removed' });
  } catch (e) { return res.error('Failed', {}, 500); }
});

// ─── Mob Spawners ─────────────────────────────────────────────────────────────

/** GET /api/admin/spawners */
router.get('/spawners', authenticate, requireEditContent, async (req, res) => {
  try {
    const spawners = await spawnerMgmt.listSpawners();
    return res.success({ spawners });
  } catch (e) { return res.error('Failed to list spawners', {}, 500); }
});

/** GET /api/admin/spawners/:id */
router.get('/spawners/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const spawner = await spawnerMgmt.getSpawner(parseInt(req.params.id, 10));
    if (!spawner) return res.error('Spawner not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ spawner });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** POST /api/admin/spawners */
router.post('/spawners', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await spawnerMgmt.createSpawner(req.body);
    if (!result.success) return res.error(result.message || result.error, { code: result.error }, 400);
    // Reload movement service so the new mob instance starts moving immediately
    await mobMovement.reloadMob(result.spawner.instance_mob_id);
    return res.success({ spawner: result.spawner });
  } catch (e) { console.error('[spawners POST]', e); return res.error('Failed to create spawner', {}, 500); }
});

/** PUT /api/admin/spawners/:id */
router.put('/spawners/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await spawnerMgmt.updateSpawner(parseInt(req.params.id, 10), req.body);
    if (!result.success) return res.error(result.message || result.error, { code: result.error }, 400);
    const instanceId = result.spawner.instance_mob_id;
    if (instanceId) {
      if (!result.isActive) {
        // Spawner deactivated — pull mob out of the world immediately
        mobMovement.removeMob(instanceId);
      } else {
        // Spawner active — (re)load into movement service
        await mobMovement.reloadMob(instanceId);
      }
    }
    return res.success({ spawner: result.spawner });
  } catch (e) { console.error('[spawners PUT]', e); return res.error('Failed to update spawner', {}, 500); }
});

/** DELETE /api/admin/spawners/:id */
router.delete('/spawners/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const spawner = await spawnerMgmt.getSpawner(parseInt(req.params.id, 10));
    if (!spawner) return res.error('Spawner not found', { code: ErrorCodes.NOT_FOUND }, 404);
    if (spawner.instance_mob_id) mobMovement.removeMob(spawner.instance_mob_id);
    const result = await spawnerMgmt.deleteSpawner(parseInt(req.params.id, 10));
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ message: 'Spawner deleted' });
  } catch (e) { return res.error('Failed to delete spawner', {}, 500); }
});

// ─── Item Image Upload ────────────────────────────────────────────────────────

const ITEM_IMG_DIR = path.join(__dirname, '../../public/img/items');
if (!fs.existsSync(ITEM_IMG_DIR)) fs.mkdirSync(ITEM_IMG_DIR, { recursive: true });

const _itemImgUpload = multer({
  storage: multer.diskStorage({
    destination: ITEM_IMG_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `item_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
    }
  }),
  limits: { fileSize: 512 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('Only PNG/JPG/WEBP/GIF allowed'), ok);
  }
});

/** POST /api/admin/items/:id/image — upload an item image */
router.post('/items/:id/image', authenticate, requireEditContent, (req, res) => {
  const itemId = parseInt(req.params.id, 10);
  _itemImgUpload.single('image')(req, res, async (err) => {
    if (err) return res.error(err.message || 'Upload failed', {}, 400);
    if (!req.file) return res.error('No file uploaded', {}, 400);
    try {
      const item = await itemMgmt.getItem(itemId);
      if (!item) { fs.unlinkSync(req.file.path); return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404); }
      if (item.image_filename) {
        try { fs.unlinkSync(path.join(ITEM_IMG_DIR, item.image_filename)); } catch (_) {}
      }
      await itemMgmt.updateItem(req.user.id, itemId, { image_filename: req.file.filename });
      actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.ITEM || 'item',
        action: 'item_image_uploaded', details: { id: itemId, filename: req.file.filename }, ip: req.ip });
      return res.success({ image_url: `/img/items/${req.file.filename}` });
    } catch (e) { return res.error('Failed', {}, 500); }
  });
});

/** DELETE /api/admin/items/:id/image — remove item image */
router.delete('/items/:id/image', authenticate, requireEditContent, async (req, res) => {
  try {
    const itemId = parseInt(req.params.id, 10);
    const item = await itemMgmt.getItem(itemId);
    if (!item) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);
    if (item.image_filename) {
      try { fs.unlinkSync(path.join(ITEM_IMG_DIR, item.image_filename)); } catch (_) {}
      await itemMgmt.updateItem(req.user.id, itemId, { image_filename: null });
    }
    return res.success({ message: 'Image removed' });
  } catch (e) { return res.error('Failed', {}, 500); }
});

/** POST /api/admin/items/:id/assign-library-image — assign a library image to an item */
router.post('/items/:id/assign-library-image', authenticate, requireEditContent, async (req, res) => {
  try {
    const itemId = parseInt(req.params.id, 10);
    const { image_library_id } = req.body || {};
    if (!image_library_id) return res.error('image_library_id required', {}, 400);

    const item = await itemMgmt.getItem(itemId);
    if (!item) return res.error('Item not found', { code: ErrorCodes.NOT_FOUND }, 404);

    // Get library image info
    const libRow = await db.queryOne('SELECT id, mime_type FROM image_library WHERE id = ?', [image_library_id]);
    if (!libRow) return res.error('Library image not found', {}, 404);

    const ext = libRow.mime_type === 'image/jpeg' || libRow.mime_type === 'image/jpg' ? 'jpg'
              : libRow.mime_type === 'image/gif'  ? 'gif'
              : libRow.mime_type === 'image/webp' ? 'webp' : 'png';

    // Source: prefer icon preset (48×48), fall back to original
    const iconPath = path.join(__dirname, '../../public/img/library', `${libRow.id}_icon.png`);
    const origPath = path.join(__dirname, '../../public/img/library', `${libRow.id}_original.${ext}`);
    const srcPath  = fs.existsSync(iconPath) ? iconPath : origPath;
    if (!fs.existsSync(srcPath)) return res.error('Library image file not found on disk', {}, 404);

    // Copy to img/items/ with a stable name tied to the library id
    const destFilename = `lib_${libRow.id}_icon.png`;
    const destPath = path.join(ITEM_IMG_DIR, destFilename);

    // Remove old item image if different
    if (item.image_filename && item.image_filename !== destFilename) {
      try { fs.unlinkSync(path.join(ITEM_IMG_DIR, item.image_filename)); } catch (_) {}
    }

    fs.copyFileSync(srcPath, destPath);
    await itemMgmt.updateItem(req.user.id, itemId, { image_filename: destFilename });

    return res.success({ image_url: `/img/items/${destFilename}` });
  } catch (e) { console.error('[assign-library-image]', e.message); return res.error('Failed', {}, 500); }
});

// ─── Quest Management ─────────────────────────────────────────────────────────

/** GET /api/admin/quests/search?q=X — lightweight name search for linking UI */
router.get('/quests/search', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.success({ results: [] });
    const rows = await db.query(
      'SELECT id, name, quest_type FROM quests WHERE name LIKE ? ORDER BY name LIMIT 20',
      [`%${q}%`]
    );
    return res.success({ results: rows || [] });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/npcs/:id/quests — quests linked to this NPC */
router.get('/npcs/:id/quests', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const rows = await db.query(
      'SELECT id, name, quest_type, min_level FROM quests WHERE npc_id = ? ORDER BY name',
      [parseInt(req.params.id, 10)]
    );
    return res.success({ quests: rows || [] });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/quests */
router.get('/quests', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', quest_type = '', is_hidden, is_unique, limit, offset } = req.query;
    const opts = { search, quest_type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 };
    if (is_hidden === 'true')  opts.is_hidden = true;
    if (is_hidden === 'false') opts.is_hidden = false;
    if (is_unique === 'true')  opts.is_unique = true;
    if (is_unique === 'false') opts.is_unique = false;
    const [quests, total] = await Promise.all([
      questMgmt.listQuests(opts),
      questMgmt.countQuests(search, quest_type)
    ]);
    return res.success({ quests, total, types: questMgmt.QUEST_TYPES });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/quests/:id */
router.get('/quests/:id', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const q = await questMgmt.getQuest(parseInt(req.params.id, 10));
    if (!q) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ quest: q });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/quests */
router.post('/quests', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await questMgmt.createQuest(req.user.id, req.body || {});
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'quest_created', details: { id: result.quest.id, name: result.quest.name }, ip: req.ip });
    return res.success({ quest: result.quest }, 201);
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PATCH /api/admin/quests/:id */
router.patch('/quests/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await questMgmt.updateQuest(req.user.id, parseInt(req.params.id, 10), req.body || {});
    if (!result.success) {
      if (result.error === questMgmt.QUEST_ERRORS.NOT_FOUND) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'quest_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ quest: result.quest });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/quests/:id */
router.delete('/quests/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await questMgmt.deleteQuest(req.user.id, parseInt(req.params.id, 10));
    if (!result.success) return res.error('Quest not found', { code: ErrorCodes.NOT_FOUND }, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'quest_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ message: 'Quest deleted' });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ─── Achievement Management ────────────────────────────────────────────────────

/** GET /api/admin/achievements */
router.get('/achievements', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', type = '', limit, offset } = req.query;
    const opts = { search, type, limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0 };
    const [achievements, total] = await Promise.all([
      achievementMgmt.listAchievements(opts),
      achievementMgmt.countAchievements(search, type)
    ]);
    return res.success({ achievements, total, types: achievementMgmt.ACHIEVEMENT_TYPES });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/achievements/:id */
router.get('/achievements/:id', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const a = await achievementMgmt.getAchievement(parseInt(req.params.id, 10));
    if (!a) return res.error('Achievement not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ achievement: a });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/achievements */
router.post('/achievements', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await achievementMgmt.createAchievement(req.user.id, req.body || {});
    if (!result.success) return res.error(result.error, {}, 400);
    achievementGame.invalidateCache();
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'achievement_created', details: { id: result.achievement.id, name: result.achievement.name }, ip: req.ip });
    return res.success({ achievement: result.achievement }, 201);
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PATCH /api/admin/achievements/:id */
router.patch('/achievements/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await achievementMgmt.updateAchievement(req.user.id, parseInt(req.params.id, 10), req.body || {});
    if (!result.success) {
      if (result.error === achievementMgmt.ERRORS.NOT_FOUND) return res.error('Achievement not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.error(result.error, {}, 400);
    }
    achievementGame.invalidateCache();
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'achievement_updated', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ achievement: result.achievement });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/achievements/:id */
router.delete('/achievements/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await achievementMgmt.deleteAchievement(req.user.id, parseInt(req.params.id, 10));
    if (!result.success) return res.error('Achievement not found', { code: ErrorCodes.NOT_FOUND }, 404);
    achievementGame.invalidateCache();
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'achievement_deleted', details: { id: parseInt(req.params.id, 10) }, ip: req.ip });
    return res.success({ message: 'Achievement deleted' });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ─── Autocomplete ─────────────────────────────────────────────────────────────

/**
 * GET /api/admin/autocomplete?type=kill&q=mou
 * Returns up to 20 name suggestions based on objective type:
 *   kill     → mobs + npcs
 *   gather   → items
 *   deliver  → items
 *   talk     → npcs
 *   explore  → locations (title)
 */
router.get('/autocomplete', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const q    = (req.query.q || '').trim();
    const type = (req.query.type || '').toLowerCase();
    if (!q || q.length < 1) return res.success({ results: [] });

    const like = `%${q}%`;
    let rows = [];

    if (type === 'kill') {
      const [mobs, npcs] = await Promise.all([
        db.query('SELECT COALESCE(display_name, name) AS label FROM mobs WHERE COALESCE(display_name, name) LIKE ? GROUP BY label ORDER BY label LIMIT 20', [like]),
        db.query('SELECT name AS label FROM npcs WHERE name LIKE ? ORDER BY name LIMIT 20', [like])
      ]);
      const seen = new Set();
      for (const r of [...(mobs||[]), ...(npcs||[])]) {
        if (!seen.has(r.label)) { seen.add(r.label); rows.push(r.label); }
      }
      rows = rows.slice(0, 20);
    } else if (type === 'gather' || type === 'deliver') {
      const items = await db.query('SELECT name AS label FROM items WHERE name LIKE ? ORDER BY name LIMIT 20', [like]);
      rows = (items || []).map(r => r.label);
    } else if (type === 'talk') {
      const npcs = await db.query('SELECT name AS label FROM npcs WHERE name LIKE ? ORDER BY name LIMIT 20', [like]);
      rows = (npcs || []).map(r => r.label);
    } else if (type === 'explore') {
      const locs = await db.query('SELECT title AS label FROM locations WHERE title LIKE ? ORDER BY title LIMIT 20', [like]);
      rows = (locs || []).map(r => r.label);
    } else {
      // Generic fallback — search everything
      const [mobs, npcs, items] = await Promise.all([
        db.query('SELECT COALESCE(display_name, name) AS label FROM mobs WHERE COALESCE(display_name, name) LIKE ? LIMIT 10', [like]),
        db.query('SELECT name AS label FROM npcs WHERE name LIKE ? LIMIT 10', [like]),
        db.query('SELECT name AS label FROM items WHERE name LIKE ? LIMIT 10', [like])
      ]);
      const seen = new Set();
      for (const r of [...(mobs||[]), ...(npcs||[]), ...(items||[])]) {
        if (!seen.has(r.label)) { seen.add(r.label); rows.push(r.label); }
      }
      rows = rows.slice(0, 20);
    }

    return res.success({ results: rows });
  } catch (e) { return res.error(e.message, {}, 500); }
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

/** GET /api/admin/maps/list — id+name+character count for dropdowns. Must be before /:id */
router.get('/maps/list', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const maps = await db.query(
      `SELECT m.id, m.name, COUNT(c.id) AS character_count
       FROM maps m
       LEFT JOIN characters c ON c.current_map = m.id
       GROUP BY m.id, m.name
       ORDER BY m.id ASC`
    );
    return res.success({ maps });
  } catch (e) { return res.error('Failed', {}, 500); }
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
 *  ?search=&limit=      → name search (used by spawner picker)
 *  (no params)          → all locations up to 2000
 */
router.get('/maps/:mapId/locations', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const { x, y, x_min, y_min, x_max, y_max, search, limit } = req.query;

    if (x !== undefined && y !== undefined) {
      const loc = await mapMgmt.getLocationAt(mapId, Number(x), Number(y));
      if (!loc) return res.error('Location not found', { code: ErrorCodes.NOT_FOUND }, 404);
      return res.success({ location: loc });
    }

    if (x_min !== undefined && y_min !== undefined && x_max !== undefined && y_max !== undefined) {
      const locations = await mapMgmt.getLocationsInViewport(mapId, Number(x_min), Number(y_min), Number(x_max), Number(y_max));
      return res.success({ locations, total: locations.length });
    }

    if (search !== undefined) {
      const lim = Math.min(100, parseInt(limit) || 30);
      const rows = await db.query(
        `SELECT id, title, x_coord, y_coord FROM locations
         WHERE map_id = ? AND title LIKE ? ORDER BY title ASC LIMIT ${lim}`,
        [mapId, `%${search}%`]
      );
      return res.success({ locations: rows || [], total: (rows || []).length });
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

/** POST /api/admin/maps/:mapId/auto-connect-exits
 *  Connects all adjacent locations bidirectionally. Skips existing exits.
 */
router.post('/maps/:mapId/auto-connect-exits', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const result = await mapMgmt.autoConnectExits(mapId);
    return res.success({ message: `Connected ${result.created} exit pairs across ${result.processed} locations.`, ...result });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/maps/:mapId/locations/:locId/exits
 *  Returns full exit details for a location including door data.
 */
/** GET /api/admin/maps/location-by-id/:locId — look up any location by its ID across all maps */
router.get('/maps/location-by-id/:locId', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const locId = parseInt(req.params.locId, 10);
    if (!locId) return res.error('Invalid location ID', {}, 400);
    const loc = await db.queryOne(
      `SELECT l.id, l.title, l.x_coord, l.y_coord, l.map_id, m.name AS map_name
       FROM locations l JOIN maps m ON m.id = l.map_id WHERE l.id = ?`,
      [locId]
    );
    if (!loc) return res.notFound('Location not found');
    return res.success({ location: loc });
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.get('/maps/:mapId/locations/:locId/exits', authenticate, async (req, res) => {
  try {
    const locId = parseInt(req.params.locId, 10);
    const exits = await mapMgmt.getLocationExits(locId);
    return res.success({ exits });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** PUT /api/admin/maps/:mapId/locations/:locId/exits
 *  Body: { exits: [{dir, isDoor?, doorName?, targetMapId?, targetX?, targetY?}], x, y }
 *  Backward compat: also accepts { directions: ['n','s'], x, y } for plain exits.
 */
router.put('/maps/:mapId/locations/:locId/exits', authenticate, requireEditContent, async (req, res) => {
  try {
    const mapId = parseInt(req.params.mapId, 10);
    const locId = parseInt(req.params.locId, 10);
    const { exits, directions, x, y } = req.body || {};
    const valid = ['n','s','e','w'];

    let exitList;
    if (Array.isArray(exits)) {
      // New format: array of exit descriptors
      exitList = [];
      for (const e of exits) {
        if (!valid.includes(e.dir)) continue;
        if (e.isDoor) {
          // Resolve targetLocId from targetMapId + targetX + targetY
          const targetLoc = await db.queryOne(
            'SELECT id FROM locations WHERE map_id = ? AND x_coord = ? AND y_coord = ?',
            [Number(e.targetMapId), Number(e.targetX), Number(e.targetY)]
          );
          if (!targetLoc) continue; // skip if target not found
          exitList.push({ dir: e.dir, isDoor: true, doorName: e.doorName || null, targetLocId: targetLoc.id });
        } else {
          exitList.push({ dir: e.dir });
        }
      }
    } else {
      // Backward compat: plain directions array
      const dirs = (directions || []).filter(d => valid.includes(d));
      exitList = dirs.map(dir => ({ dir }));
    }

    await mapMgmt.setLocationExits(mapId, locId, Number(x), Number(y), exitList);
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

  serverStats.registerProvider('content', async () => ({
    items: await itemMgmt.countItems('', ''),
    npcs: await npcMgmt.countNpcs('', ''),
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
router.get('/races', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const { search = '', limit = 50, offset = 0 } = req.query;
    const [races, total] = await Promise.all([
      raceMgmt.listRaces({ search, limit: Number(limit), offset: Number(offset) }),
      raceMgmt.countRaces(search)
    ]);
    return res.success({ races, total, limit: Number(limit), offset: Number(offset) });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/races/:id
 * Get a single race by ID.
 */
router.get('/races/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const race = await raceMgmt.getRace(Number(req.params.id));
    if (!race) return res.notFound('Race not found');
    return res.success({ race });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/races
 * Create a new race.
 */
router.post('/races', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await raceMgmt.createRace(userId, req.body);
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    return res.success({ race: result.race }, 201);
  } catch (e) { next(e); }
});

/**
 * PATCH /api/admin/races/:id
 * Update a race.
 */
router.patch('/races/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await raceMgmt.updateRace(userId, Number(req.params.id), req.body);
    if (!result.success) {
      const status = result.error === raceMgmt.RACE_ERRORS.NOT_FOUND ? 404 : 400;
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
    }
    return res.success({ race: result.race });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/races/:id
 * Delete a race.
 */
router.delete('/races/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await raceMgmt.deleteRace(userId, Number(req.params.id));
    if (!result.success) return res.notFound('Race not found');
    return res.success({ deleted: true });
  } catch (e) { next(e); }
});

// ─── Class Editor Routes ──────────────────────────────────────────────────────

/**
 * GET /api/admin/classes
 * List all classes with optional search.
 */
router.get('/classes', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const { search = '', limit = 50, offset = 0 } = req.query;
    const [classes, total] = await Promise.all([
      classMgmt.listClasses({ search, limit: Number(limit), offset: Number(offset) }),
      classMgmt.countClasses(search)
    ]);
    return res.success({ classes, total, limit: Number(limit), offset: Number(offset) });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/classes/:id
 * Get a single class by ID.
 */
router.get('/classes/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const cls = await classMgmt.getClass(Number(req.params.id));
    if (!cls) return res.notFound('Class not found');
    return res.success({ class: cls });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/classes
 * Create a new class.
 */
router.post('/classes', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await classMgmt.createClass(userId, req.body);
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    return res.success({ class: result.class }, 201);
  } catch (e) { next(e); }
});

/**
 * PATCH /api/admin/classes/:id
 * Update a class.
 */
router.patch('/classes/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await classMgmt.updateClass(userId, Number(req.params.id), req.body);
    if (!result.success) {
      const status = result.error === classMgmt.CLASS_ERRORS.NOT_FOUND ? 404 : 400;
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
    }
    return res.success({ class: result.class });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/classes/:id
 * Delete a class.
 */
router.delete('/classes/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await classMgmt.deleteClass(userId, Number(req.params.id));
    if (!result.success) return res.notFound('Class not found');
    return res.success({ deleted: true });
  } catch (e) { next(e); }
});

// ─── Skill Editor Routes ──────────────────────────────────────────────────────

/**
 * GET /api/admin/skills
 * List all skills with optional search, class_name, branch, tier filter.
 */
router.get('/skills', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const { search = '', class_name = '', branch = '', tier = 0, limit = 50, offset = 0 } = req.query;
    const skills = await skillMgmt.listSkills({ search, class_name, branch, tier: Number(tier), limit: Number(limit), offset: Number(offset) });
    const total = await skillMgmt.countSkills(search, class_name);
    return res.success({ skills, total, limit: Number(limit), offset: Number(offset) });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/skills/by-class/:className
 * List all skills for a class grouped by branch.
 * className can be a class name (e.g. 'Warrior') or 'Universal'.
 */
router.get('/skills/by-class/:className', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const branches = await skillMgmt.listByClass(req.params.className);
    return res.success({ class_name: req.params.className, branches });
  } catch (e) { next(e); }
});

/**
 * GET /api/admin/skills/:id
 * Get a single skill by ID.
 */
router.get('/skills/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const skill = await skillMgmt.getSkill(Number(req.params.id));
    if (!skill) return res.notFound('Skill not found');
    return res.success({ skill });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/skills
 * Create a new skill in the catalog.
 */
router.post('/skills', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.createSkill(userId, req.body);
    if (!result.success) return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, 400);
    return res.success({ skill: result.skill }, 201);
  } catch (e) { next(e); }
});

/**
 * PATCH /api/admin/skills/:id
 * Update a skill in the catalog.
 */
router.patch('/skills/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.updateSkill(userId, Number(req.params.id), req.body);
    if (!result.success) {
      const status = result.error === skillMgmt.SKILL_ERRORS.NOT_FOUND ? 404 : 400;
      return res.error(result.error, { code: ErrorCodes.VALIDATION_ERROR }, status);
    }
    return res.success({ skill: result.skill });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/skills/:id
 * Delete a skill from the catalog.
 */
router.delete('/skills/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied: not an admin account', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.deleteSkill(userId, Number(req.params.id));
    if (!result.success) return res.notFound('Skill not found');
    return res.success({ deleted: true });
  } catch (e) { next(e); }
});

// ─── Skill Categories ─────────────────────────────────────────────────────────

/**
 * GET /api/admin/skill-categories
 * List all skill categories (system + custom).
 */
router.get('/skill-categories', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const categories = await skillMgmt.listCategories();
    return res.success({ categories });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/skill-categories
 * Create a custom skill category.
 * Body: { name: string }
 */
router.post('/skill-categories', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.createCategory(req.body.name);
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ category: result.category });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/skill-categories/:id
 * Delete a custom (non-system) skill category.
 * Skills in the deleted category are moved to Universal.
 */
router.delete('/skill-categories/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.deleteCategory(Number(req.params.id));
    if (!result.success) {
      if (result.error === 'not_found') return res.notFound('Category not found');
      return res.error(result.error, {}, 400);
    }
    return res.success({ deleted: true });
  } catch (e) { next(e); }
});

// ─── Skill Branches ───────────────────────────────────────────────────────────

/**
 * GET /api/admin/skill-branches?category=Warrior
 * List all branches for a category.
 */
router.get('/skill-branches', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const { category } = req.query;
    if (!category) return res.error('category query param required', {}, 400);
    const branches = await skillMgmt.listBranches(category);
    return res.success({ branches });
  } catch (e) { next(e); }
});

/**
 * POST /api/admin/skill-branches
 * Create a new branch under a category.
 * Body: { category_name: string, name: string }
 */
router.post('/skill-branches', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const { category_name, name } = req.body;
    const result = await skillMgmt.createBranch(category_name, name);
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ branch: result.branch });
  } catch (e) { next(e); }
});

/**
 * DELETE /api/admin/skill-branches/:id
 * Delete a branch. Skills in it have branch set to null.
 */
router.delete('/skill-branches/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await skillMgmt.deleteBranch(Number(req.params.id));
    if (!result.success) {
      if (result.error === 'not_found') return res.notFound('Branch not found');
      return res.error(result.error, {}, 400);
    }
    return res.success({ deleted: true });
  } catch (e) { next(e); }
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

// ═══════════════════════════════════════════════════════════════════════════════
// CHARACTER ADMIN ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/admin/characters
 * List characters with optional search. Query: search, limit, offset
 */
router.get('/characters', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const { search = '', mapId = null, limit = 50, offset = 0 } = req.query;
    const result = await charMgmt.listCharacters({ search, mapId: mapId || null, limit: parseInt(limit)||50, offset: parseInt(offset)||0 });
    return res.success(result);
  } catch (e) {
    console.error('listCharacters error:', e.message);
    return res.error('Failed to list characters', {}, 500);
  }
});

/**
 * GET /api/admin/characters/:charId
 * Full character detail: stats, location, inventory.
 */
router.get('/characters/:charId', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const char = await charMgmt.getCharacter(req.params.charId);
    if (!char) return res.error('Character not found', { code: ErrorCodes.NOT_FOUND }, 404);
    return res.success({ character: char });
  } catch (e) { return res.error('Failed to get character', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/whisper
 * Send admin whisper. Body: { message }
 */
router.post('/characters/:charId/whisper', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.sendWhisper(req.params.charId, req.body.message || '', username);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_whisper', details: { charId: req.params.charId, message: req.body.message }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'whisper',
      { message: req.body.message }, reason || `Sent admin message: "${req.body.message}"`);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/give-item
 * Give item to character. Body: { itemId, quantity }
 */
router.post('/characters/:charId/give-item', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.giveItem(req.params.charId, req.body.itemId, req.body.quantity || 1);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_give_item', details: { charId: req.params.charId, itemId: req.body.itemId, quantity: req.body.quantity }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'give_item',
      { itemId: req.body.itemId, itemName: result.itemName, quantity: req.body.quantity || 1 }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/give-currency
 * Adjust currency. Body: { copperAmount } (negative to remove)
 */
router.post('/characters/:charId/give-currency', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.giveCurrency(req.params.charId, req.body.copperAmount);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_give_currency', details: { charId: req.params.charId, copper: req.body.copperAmount }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'give_currency',
      { copper: req.body.copperAmount }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/give-stat-points
 * Give (or remove) stat points. Body: { amount }
 */
router.post('/characters/:charId/give-stat-points', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.giveStatPoints(req.params.charId, req.body.amount);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_give_stat_points', details: { charId: req.params.charId, amount: req.body.amount }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'give_stat_points',
      { amount: req.body.amount }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/give-skill-points
 * Give (or remove) skill points. Body: { amount }
 */
router.post('/characters/:charId/give-skill-points', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.giveSkillPoints(req.params.charId, req.body.amount);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_give_skill_points', details: { charId: req.params.charId, amount: req.body.amount }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'give_skill_points',
      { amount: req.body.amount }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * DELETE /api/admin/characters/:charId/inventory/:invId
 * Remove an inventory item.
 */
router.delete('/characters/:charId/inventory/:invId', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || (req.query && req.query.reason) || '';
    const result = await charMgmt.removeInventoryItem(req.params.charId, req.params.invId);
    if (!result.success) return res.error(result.error || 'Not found', {}, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_remove_item', details: { charId: req.params.charId, invId: req.params.invId }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'remove_item',
      { invId: req.params.invId, itemName: result.itemName }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/teleport
 * Teleport character. Body: { mapId, x, y }
 */
router.post('/characters/:charId/teleport', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const { mapId, x, y, reason } = req.body || {};
    const result = await charMgmt.teleportCharacter(req.params.charId, mapId, parseInt(x), parseInt(y));
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.PLAYER,
      action: 'char_teleport', details: { charId: req.params.charId, mapId, x, y }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'teleport',
      { mapId, x, y }, reason || '');
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * POST /api/admin/characters/:charId/lock
 * Lock (jail) a character. Body: { reason, durationHours? }
 */
router.post('/characters/:charId/lock', authenticate, requireBan, async (req, res) => {
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const { reason, durationHours } = req.body || {};
    const result = await charMgmt.lockCharacter(req.params.charId, reason, durationHours, username);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
      action: 'char_locked', details: { charId: req.params.charId, reason, durationHours }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'lock',
      { durationHours: durationHours || 'indefinite' }, reason || '');
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

/**
 * DELETE /api/admin/characters/:charId/lock
 * Unlock a character. Body: { reason }
 */
router.delete('/characters/:charId/lock', authenticate, requireBan, async (req, res) => {
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.unlockCharacter(req.params.charId);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.BAN,
      action: 'char_unlocked', details: { charId: req.params.charId }, ip: req.ip });
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'unlock', {}, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

// ── Character history / reopen routes ─────────────────────────────────────────

router.get('/characters/:charId/changelog', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const rows = await charMgmt.getChangelog(req.params.charId,
      { limit: parseInt(req.query.limit)||50, offset: parseInt(req.query.offset)||0 });
    return res.success({ changelog: rows });
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.get('/characters/:charId/completed-quests', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const quests = await charMgmt.getCompletedQuests(req.params.charId);
    return res.success({ quests });
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.get('/characters/:charId/completed-achievements', authenticate, requireViewPlayers, async (req, res) => {
  try {
    const achievements = await charMgmt.getCompletedAchievements(req.params.charId);
    return res.success({ achievements });
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.post('/characters/:charId/quests/:questId/abandon', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const result = await charMgmt.abandonQuest(req.params.charId, req.params.questId);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'abandon_quest',
      { questId: req.params.questId }, 'Admin abandoned active quest');
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.post('/characters/:charId/quests/:questId/reopen', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.reopenQuest(req.params.charId, req.params.questId);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'reopen_quest',
      { questId: req.params.questId }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.post('/characters/:charId/achievements/:achId/reopen', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!hasPermission(req.user.id, 'canEditPlayers')) return res.error('canEditPlayers required', {}, 403);
  try {
    const admin = getAdmin(req.user.id);
    const username = (admin && admin.username) || `admin#${req.user.id}`;
    const reason = (req.body && req.body.reason) || '';
    const result = await charMgmt.reopenAchievement(req.params.charId, req.params.achId);
    if (!result.success) return res.error(result.error || 'Failed', {}, 400);
    // Flush the in-memory progress cache so the game service re-reads from DB
    achievementGame.invalidateCharState(parseInt(req.params.charId));
    await charMgmt.logChange(req.params.charId, req.user.id, username, 'reopen_achievement',
      { achievementId: req.params.achId }, reason);
    return res.success(result);
  } catch (e) { return res.error('Failed', {}, 500); }
});

// ─── Shops ────────────────────────────────────────────────────────────────────

router.get('/shops', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const shops = await shopMgmt.listShops({ search: req.query.search || '' });
    return res.success({ shops });
  } catch (e) { next(e); }
});

router.get('/shops/suppliers', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const excludeId  = req.query.exclude      ? Number(req.query.exclude)       : null;
    const fromLocId  = req.query.from_location ? Number(req.query.from_location) : null;

    let suppliers = await shopMgmt.listPotentialSuppliers(excludeId);

    if (fromLocId) {
      // Sort by true BFS path distance so closest suppliers appear first
      const dist = await pathfinding.bfsDistances(fromLocId);
      suppliers = suppliers.map(s => ({
        ...s,
        path_distance: dist.has(s.location_id) ? dist.get(s.location_id) : null
      }));
      suppliers.sort((a, b) => {
        const da = a.path_distance !== null ? a.path_distance : Infinity;
        const db_ = b.path_distance !== null ? b.path_distance : Infinity;
        return da - db_;
      });
    }

    return res.success({ suppliers });
  } catch (e) { next(e); }
});

router.get('/shops/couriers', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  return res.success({ couriers: courierService.getActiveCouriers() });
});

router.get('/shops/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const shop = await shopMgmt.getShop(Number(req.params.id));
    if (!shop) return res.notFound('Shop not found');
    return res.success({ shop });
  } catch (e) { next(e); }
});

router.patch('/shops/:id/settings', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await shopMgmt.updateShopSettings(Number(req.params.id), req.body);
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ shop: result.shop });
  } catch (e) { next(e); }
});

router.post('/shops/:id/items', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await shopMgmt.upsertShopItem(Number(req.params.id), req.body);
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ shop: result.shop });
  } catch (e) { next(e); }
});

router.delete('/shops/:id/items/:itemId', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    const result = await shopMgmt.removeShopItem(Number(req.params.id), Number(req.params.itemId));
    if (!result.success) return res.error(result.error, {}, 400);
    return res.success({ shop: result.shop });
  } catch (e) { next(e); }
});

/** DELETE /api/admin/shops/:id — remove shop entirely (clears shop_inventory_json) */
router.delete('/shops/:id', authenticate, async (req, res, next) => {
  const userId = req.user && req.user.id;
  if (!isAdmin(userId)) return res.error('Access denied', { code: ErrorCodes.FORBIDDEN }, 403);
  try {
    await db.query('UPDATE npcs SET shop_inventory_json = NULL WHERE id = ?', [Number(req.params.id)]);
    return res.success({});
  } catch (e) { next(e); }
});

// ─── Tile Sprite Library ──────────────────────────────────────────────────────

/** GET /api/admin/tile-sprites — list all uploaded sprites */
router.get('/tile-sprites', authenticate, requireEditContent, async (req, res) => {
  try {
    const sprites = await tileMgmt.listSprites();
    return res.success({ sprites });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/tile-sprites — upload a new sprite */
router.post('/tile-sprites', authenticate, requireEditContent,
  (req, res, next) => _tileUpload.single('file')(req, res, (err) => {
    if (err) return res.error(err.message, {}, 400);
    next();
  }),
  async (req, res) => {
    if (!req.file) return res.error('No file uploaded', {}, 400);
    const name = (req.body && req.body.name) ? req.body.name.trim() : req.file.originalname.replace(/\.[^.]+$/, '');
    try {
      const sprite = await tileMgmt.createSprite(name, req.file.filename);
      actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
        action: 'tile_sprite_uploaded', details: { name, filename: req.file.filename }, ip: req.ip });
      return res.success({ sprite }, {}, 201);
    } catch (e) { return res.error(e.message, {}, 500); }
  }
);

/** DELETE /api/admin/tile-sprites/:id — delete a sprite and its file */
router.delete('/tile-sprites/:id', authenticate, requireEditContent, async (req, res) => {
  try {
    const result = await tileMgmt.deleteSprite(Number(req.params.id));
    if (!result.success) return res.error(result.error, {}, 404);
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.CONTENT,
      action: 'tile_sprite_deleted', details: { id: req.params.id }, ip: req.ip });
    return res.success({});
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Server Settings ──────────────────────────────────────────────────────────
const serverSettings = require('../services/serverSettingsService');
const timeOfDay = require('../services/timeOfDayService');

/** GET /api/admin/settings — get all server settings */
router.get('/settings', authenticate, async (req, res) => {
  try {
    const settings = await serverSettings.getAll();
    return res.success({ settings });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/settings — update one or more server settings */
router.post('/settings', authenticate, requireEditContent, async (req, res) => {
  try {
    const updates = req.body;
    if (!updates || typeof updates !== 'object') return res.error('Invalid body', {}, 400);
    await serverSettings.setMany(updates);
    // Apply time settings live (no restart needed)
    if ('time_real_seconds_per_game_hour' in updates || 'time_start_hour' in updates) {
      const s = await serverSettings.getAll();
      const secsPerHour = parseFloat(s.time_real_seconds_per_game_hour || '60');
      const startHour   = parseInt(s.time_start_hour || '8', 10);
      timeOfDay.stop();
      timeOfDay.setConfig({ realSecondsPerGameHour: secsPerHour, startHour });
      // Keep current day/time — don't reset to startHour when only speed changes
      const cur = timeOfDay.getCurrentTime();
      timeOfDay.setTime(cur.hour, cur.minute, cur.day);
      timeOfDay.start();
    }
    actionLog.logAction({ adminUserId: req.user.id, category: actionLog.ACTION_CATEGORIES.SERVER,
      action: 'server_settings_updated', details: updates, ip: req.ip });
    const settings = await serverSettings.getAll();
    return res.success({ settings });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Image Library ─────────────────────────────────────────────────────────────

const LIBRARY_IMG_DIR = path.join(__dirname, '../../public/img/library');
const _libUpload = multer({
  storage: multer.memoryStorage(), // keep in buffer so sharp can process
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(
      path.extname(file.originalname).toLowerCase()
    );
    cb(ok ? null : new Error('Only PNG/JPG/WEBP/GIF allowed'), ok);
  }
});

/** POST /api/admin/image-library — upload a new image */
router.post('/image-library', authenticate, _libUpload.single('image'), async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  if (!req.file) return res.error('No file uploaded', {}, 400);
  try {
    const result = await imageLib.uploadImage(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      (req.body.display_name || '').trim(),
      (req.body.group_name  || '').trim() || 'Uncategorized'
    );
    if (!result.success) return res.error(result.error || 'Upload failed', {}, 500);
    return res.success({ image: result.image });
  } catch (e) { console.error('[image-library upload]', e.message); return res.error(e.message, {}, 500); }
});

/** GET /api/admin/image-library — list images, optional ?group= filter */
router.get('/image-library', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const images = await imageLib.listImages({ group: req.query.group || null });
    const groups = await imageLib.listGroups();
    return res.success({ images, groups });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/image-library/:id — delete image and all presets */
router.delete('/image-library/:id', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const result = await imageLib.deleteImage(parseInt(req.params.id));
    return result.success ? res.success({}) : res.error(result.error, {}, 404);
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/asset-images/search?q= — autocomplete assignable entities */
router.get('/asset-images/search', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const results = await imageLib.searchAssignables(req.query.q || '');
    return res.success({ results });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** GET /api/admin/asset-images/:assetType/:assetId — get assignment */
router.get('/asset-images/:assetType/:assetId', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const assignment = await imageLib.getAssignment(req.params.assetType, req.params.assetId);
    return res.success({ assignment });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/asset-images — assign image to asset */
router.post('/asset-images', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  const { asset_type, asset_id, image_library_id } = req.body || {};
  if (!asset_type || image_library_id == null) return res.error('asset_type and image_library_id required', {}, 400);
  try {
    const assignment = await imageLib.assignImage(asset_type, asset_id || 0, image_library_id);
    return res.success({ assignment });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** DELETE /api/admin/asset-images/:assetType/:assetId — remove assignment */
router.delete('/asset-images/:assetType/:assetId', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await imageLib.removeAssignment(req.params.assetType, req.params.assetId);
    return res.success({});
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Banking Settings ──────────────────────────────────────────────────────────

/** GET /api/admin/bank-settings — fetch global bank config */
router.get('/bank-settings', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const settings = await bankService.getSettings();
    return res.success({ settings });
  } catch (e) { return res.error(e.message, {}, 500); }
});

/** POST /api/admin/bank-settings — save global bank config */
router.post('/bank-settings', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { copper_per_silver, silver_per_gold, default_slots, upgrade_tiers } = req.body;
    const fields = {};
    if (copper_per_silver != null) fields.copper_per_silver = parseInt(copper_per_silver);
    if (silver_per_gold   != null) fields.silver_per_gold   = parseInt(silver_per_gold);
    if (default_slots     != null) fields.default_slots     = parseInt(default_slots);
    if (upgrade_tiers     != null) fields.upgrade_tiers_json = JSON.stringify(upgrade_tiers);
    await bankService.saveSettings(fields);
    const settings = await bankService.getSettings();
    return res.success({ settings });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Admin Alerts ──────────────────────────────────────────────────────────────

router.get('/alerts', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const unreadOnly = req.query.unread === '1';
    const alerts = await adminAlerts.getAlerts({ unreadOnly, limit: 100 });
    const unreadCount = await adminAlerts.getUnreadCount();
    return res.success({ alerts, unreadCount });
  } catch (e) { console.error('[alerts GET]', e); return res.error(e.message, {}, 500); }
});

router.post('/alerts/:id/read', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await adminAlerts.markRead(parseInt(req.params.id));
    const unreadCount = await adminAlerts.getUnreadCount();
    return res.success({ unreadCount });
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.post('/alerts/read-all', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await adminAlerts.markAllRead();
    return res.success({ unreadCount: 0 });
  } catch (e) { return res.error('Failed', {}, 500); }
});

router.delete('/alerts/:id', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await adminAlerts.deleteAlert(parseInt(req.params.id));
    const unreadCount = await adminAlerts.getUnreadCount();
    return res.success({ unreadCount });
  } catch (e) { return res.error('Failed', {}, 500); }
});

// ── Support Tickets ────────────────────────────────────────────────────────────

// ── Admin SSE stream ───────────────────────────────────────────────────────────

const _sseClients = new Set();

function _emitSSE(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  _sseClients.forEach(res => {
    try { res.write(msg); } catch (e) { _sseClients.delete(res); }
  });
}

// Forward adminEvents → SSE
adminEvents.on('ticket:created', (data) => _emitSSE('ticket:created', data));
adminEvents.on('ticket:replied', (data) => _emitSSE('ticket:replied', data));
adminEvents.on('ticket:updated', (data) => _emitSSE('ticket:updated', data));

router.get('/stream', (req, res) => {
  // EventSource can't send headers — accept token from query param or Authorization header
  let userId = null;
  try {
    const rawToken = req.query.token ||
      (req.headers.authorization && req.headers.authorization.replace(/^Bearer\s+/i, ''));
    if (!rawToken || isBlacklisted(rawToken)) { res.status(401).end(); return; }
    const decoded = verifyToken(rawToken);
    userId = decoded.userId || decoded.sub;
  } catch (e) { res.status(401).end(); return; }
  if (!isAdmin(userId)) { res.status(403).end(); return; }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering if applicable
  res.flushHeaders();
  res.write('event: connected\ndata: {"ok":true}\n\n');
  _sseClients.add(res);
  // Heartbeat every 25s to keep connection alive through proxies
  const hb = setInterval(() => { try { res.write(': heartbeat\n\n'); } catch(e) { clearInterval(hb); } }, 25000);
  req.on('close', () => { _sseClients.delete(res); clearInterval(hb); });
});

// ── Support Tickets ────────────────────────────────────────────────────────────

router.get('/support-tickets', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { status, priority, limit, offset } = req.query;
    const tickets = await supportTickets.getAllTickets({ status, priority, limit, offset });
    const openCount = await supportTickets.getOpenCount();
    return res.success({ tickets, openCount });
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.patch('/support-tickets/:id', authenticate, requireEditContent, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { status, priority, adminNotes } = req.body;
    const admin = await getAdmin(req.user.id);
    const adminName = admin ? (admin.username || `Admin #${req.user.id}`) : `Admin #${req.user.id}`;
    // adminNotes is internal-only (admin_comment column); thread replies go through /reply
    await supportTickets.updateTicket(req.params.id, {
      status, priority, adminComment: adminNotes, adminId: req.user.id, adminName
    });
    const ticket = await supportTickets.getTicketById(req.params.id);
    if (ticket) {
      const sl = supportTickets.STATUS_LABELS[ticket.status] || ticket.status;
      wsAdmin.sendToCharacter(ticket.character_id, {
        type: 'support_ticket_update',
        data: { ticketId: ticket.id, status: ticket.status, statusLabel: sl, adminName,
                message: `Your support ticket #${ticket.id} status changed to "${sl}".` }
      });
      adminEvents.emit('ticket:updated', { ticketId: ticket.id, ticket });
    }
    return res.success({ ticket });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// Admin adds a standalone thread reply (without changing status/priority)
router.post('/support-tickets/:id/reply', authenticate, requireEditContent, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { message } = req.body;
    if (!message || !message.trim()) return res.error('message required', {}, 400);
    const admin = await getAdmin(req.user.id);
    const adminName = admin ? (admin.username || `Admin #${req.user.id}`) : `Admin #${req.user.id}`;
    await supportTickets.addThreadMessage(req.params.id, { from: 'admin', name: adminName, message: message.trim() });
    const ticket = await supportTickets.getTicketById(req.params.id);
    if (ticket) {
      wsAdmin.sendToCharacter(ticket.character_id, {
        type: 'support_ticket_update',
        data: { ticketId: ticket.id, status: ticket.status,
                statusLabel: supportTickets.STATUS_LABELS[ticket.status] || ticket.status,
                adminName, adminReply: message.trim(),
                message: `${adminName} replied to your support ticket #${ticket.id}.` }
      });
      adminEvents.emit('ticket:updated', { ticketId: ticket.id, ticket });
    }
    return res.success({ ticket });
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Contact Admin Categories ───────────────────────────────────────────────────

router.get('/contact-categories', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const categories = await contactCategories.getCategories({ activeOnly: false });
    return res.success({ categories });
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.post('/contact-categories', authenticate, requireEditContent, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { name, slug, followUpType, sortOrder } = req.body;
    if (!name || !slug) return res.error('name and slug required', {}, 400);
    const id = await contactCategories.addCategory({ name, slug, followUpType, sortOrder });
    return res.success({ id });
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.put('/contact-categories/:id', authenticate, requireEditContent, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await contactCategories.updateCategory(req.params.id, req.body);
    return res.success({});
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.delete('/contact-categories/:id', authenticate, requireEditContent, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    await contactCategories.deleteCategory(req.params.id);
    return res.success({});
  } catch (e) { return res.error(e.message, {}, 500); }
});

// ── Item History ───────────────────────────────────────────────────────────────

router.get('/characters/:charId/item-history', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const limit  = parseInt(req.query.limit)  || 100;
    const offset = parseInt(req.query.offset) || 0;
    const history = await itemHistory.getHistory(parseInt(req.params.charId), { limit, offset });
    return res.success({ history });
  } catch (e) { return res.error(e.message, {}, 500); }
});

router.post('/item-history/cleanup', authenticate, async (req, res) => {
  if (!isAdmin(req.user && req.user.id)) return res.error('Not an admin', {}, 403);
  try {
    const { retentionDays } = req.body;
    const deleted = await itemHistory.cleanup(retentionDays);
    return res.success({ deleted });
  } catch (e) { return res.error(e.message, {}, 500); }
});

module.exports = router;
