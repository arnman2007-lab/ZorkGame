/**
 * Tests for adminAuthService.js
 * Covers: createAdmin, removeAdmin, isAdmin, getAdmin, hasPermission,
 *         meetsLevel, setPermission, validateAdminLogin, listAdmins
 */

const admin = require('../server/services/adminAuthService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

function section(name) {
  console.log(`\n--- ${name} ---`);
}

// Reset between tests
function reset() {
  admin.reset();
}

// ─── Constants ───────────────────────────────────────────────────────────────

section('Constants');
assert(Array.isArray(admin.LEVEL_ORDER), 'LEVEL_ORDER is an array');
assert(admin.LEVEL_ORDER.length === 3, 'LEVEL_ORDER has 3 levels');
assertEqual(admin.PERMISSION_LEVELS.MODERATOR, 'moderator', 'MODERATOR constant');
assertEqual(admin.PERMISSION_LEVELS.ADMIN, 'admin', 'ADMIN constant');
assertEqual(admin.PERMISSION_LEVELS.SUPER_ADMIN, 'super-admin', 'SUPER_ADMIN constant');
assert(typeof admin.DEFAULT_PERMISSIONS['moderator'] === 'object', 'moderator defaults exist');
assert(typeof admin.DEFAULT_PERMISSIONS['admin'] === 'object', 'admin defaults exist');
assert(typeof admin.DEFAULT_PERMISSIONS['super-admin'] === 'object', 'super-admin defaults exist');

// ─── createAdmin ─────────────────────────────────────────────────────────────

section('createAdmin');
reset();

let r = admin.createAdmin('1', admin.PERMISSION_LEVELS.MODERATOR);
assert(r.success, 'creates moderator');
assertEqual(r.admin.level, 'moderator', 'level is moderator');

r = admin.createAdmin('2', admin.PERMISSION_LEVELS.ADMIN);
assert(r.success, 'creates admin');
assertEqual(r.admin.level, 'admin', 'level is admin');

r = admin.createAdmin('3', admin.PERMISSION_LEVELS.SUPER_ADMIN);
assert(r.success, 'creates super-admin');
assertEqual(r.admin.level, 'super-admin', 'level is super-admin');

r = admin.createAdmin('1', admin.PERMISSION_LEVELS.ADMIN);
assert(!r.success, 'rejects duplicate userId');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.ALREADY_ADMIN, 'error is already_admin');

r = admin.createAdmin('99', 'godking');
assert(!r.success, 'rejects invalid level');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INVALID_LEVEL, 'error is invalid_level');

// ─── isAdmin / getAdmin ───────────────────────────────────────────────────────

section('isAdmin / getAdmin');
reset();
admin.createAdmin('10', 'moderator');

assert(admin.isAdmin('10'), 'isAdmin true for registered user');
assert(!admin.isAdmin('999'), 'isAdmin false for unknown user');

const rec = admin.getAdmin('10');
assert(rec !== null, 'getAdmin returns record');
assertEqual(rec.userId, '10', 'userId correct');
assert(admin.getAdmin('999') === null, 'getAdmin null for unknown user');

// ─── hasPermission ────────────────────────────────────────────────────────────

section('hasPermission');
reset();
admin.createAdmin('mod', 'moderator');
admin.createAdmin('adm', 'admin');
admin.createAdmin('sup', 'super-admin');

assert(admin.hasPermission('mod', 'canKick'), 'moderator can kick');
assert(!admin.hasPermission('mod', 'canBan'), 'moderator cannot ban');
assert(admin.hasPermission('adm', 'canBan'), 'admin can ban');
assert(!admin.hasPermission('adm', 'canRestartServer'), 'admin cannot restart');
assert(admin.hasPermission('sup', 'canRestartServer'), 'super-admin can restart');
assert(admin.hasPermission('sup', 'canManageAdmins'), 'super-admin can manage admins');
assert(!admin.hasPermission('999', 'canKick'), 'non-admin returns false');

// ─── meetsLevel ───────────────────────────────────────────────────────────────

section('meetsLevel');
reset();
admin.createAdmin('mod', 'moderator');
admin.createAdmin('adm', 'admin');
admin.createAdmin('sup', 'super-admin');

assert(admin.meetsLevel('mod', 'moderator'), 'mod meets moderator');
assert(!admin.meetsLevel('mod', 'admin'), 'mod does not meet admin');
assert(!admin.meetsLevel('mod', 'super-admin'), 'mod does not meet super-admin');

assert(admin.meetsLevel('adm', 'moderator'), 'admin meets moderator');
assert(admin.meetsLevel('adm', 'admin'), 'admin meets admin');
assert(!admin.meetsLevel('adm', 'super-admin'), 'admin does not meet super-admin');

assert(admin.meetsLevel('sup', 'moderator'), 'super-admin meets moderator');
assert(admin.meetsLevel('sup', 'admin'), 'super-admin meets admin');
assert(admin.meetsLevel('sup', 'super-admin'), 'super-admin meets super-admin');

assert(!admin.meetsLevel('999', 'moderator'), 'non-admin returns false');
assert(!admin.meetsLevel('mod', 'invalid-level'), 'invalid level returns false');

// ─── setPermission ────────────────────────────────────────────────────────────

section('setPermission');
reset();
admin.createAdmin('u1', 'moderator');

r = admin.setPermission('u1', 'canBan', true);
assert(r.success, 'setPermission succeeds');
assert(admin.hasPermission('u1', 'canBan'), 'permission updated to true');

r = admin.setPermission('u1', 'canBan', false);
assert(r.success, 'setPermission sets false');
assert(!admin.hasPermission('u1', 'canBan'), 'permission updated to false');

r = admin.setPermission('u1', 'nonExistentPerm', true);
assert(!r.success, 'rejects unknown permission');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INVALID_PERMISSION, 'error is invalid_permission');

r = admin.setPermission('999', 'canKick', true);
assert(!r.success, 'rejects unknown user');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.NOT_FOUND, 'error is not_found');

// ─── removeAdmin ─────────────────────────────────────────────────────────────

section('removeAdmin');
reset();
admin.createAdmin('r1', 'admin');

r = admin.removeAdmin('r1');
assert(r.success, 'removeAdmin succeeds');
assert(!admin.isAdmin('r1'), 'no longer admin after removal');

r = admin.removeAdmin('r1');
assert(!r.success, 'removeAdmin fails for unknown user');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.NOT_FOUND, 'error is not_found');

// ─── validateAdminLogin ───────────────────────────────────────────────────────

section('validateAdminLogin');
reset();
admin.createAdmin('v1', 'admin');

r = admin.validateAdminLogin('v1');
assert(r.success, 'validateAdminLogin succeeds for admin');
assert(r.admin !== undefined, 'returns admin object');

r = admin.validateAdminLogin('v1', 'canBan');
assert(r.success, 'succeeds with valid permission check');

r = admin.validateAdminLogin('v1', 'canRestartServer');
assert(!r.success, 'fails when admin lacks required permission');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS, 'error is insufficient_permissions');

r = admin.validateAdminLogin('999');
assert(!r.success, 'fails for non-admin user');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.NOT_FOUND, 'error is not_found');

// ─── listAdmins ───────────────────────────────────────────────────────────────

section('listAdmins');
reset();
assert(admin.listAdmins().length === 0, 'empty list initially');
admin.createAdmin('a1', 'moderator');
admin.createAdmin('a2', 'admin');
assert(admin.listAdmins().length === 2, 'lists all admins');

// ─── serializePermissions ────────────────────────────────────────────────────

section('serializePermissions');
reset();
admin.createAdmin('s1', 'admin');
const json = admin.serializePermissions('s1');
assert(typeof json === 'string', 'returns string');
const parsed = JSON.parse(json);
assertEqual(parsed.level, 'admin', 'parsed permissions have level');
assert(admin.serializePermissions('999') === null, 'null for unknown user');

// ─── Permission overrides on createAdmin ─────────────────────────────────────

section('Permission overrides');
reset();
r = admin.createAdmin('o1', 'moderator', { canBan: true, canEditContent: true });
assert(r.success, 'creates with overrides');
assert(admin.hasPermission('o1', 'canBan'), 'override canBan=true applies');
assert(admin.hasPermission('o1', 'canEditContent'), 'override canEditContent=true applies');
// Non-overridden permission stays at default
assert(!admin.hasPermission('o1', 'canSpawnItems'), 'non-overridden perm stays default');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
reset();
let createdEvent = null;
let removedEvent = null;
let loginEvent = null;

admin.on(admin.EVENTS.ADMIN_CREATED, (e) => { createdEvent = e; });
admin.on(admin.EVENTS.ADMIN_REMOVED, (e) => { removedEvent = e; });
admin.on(admin.EVENTS.ADMIN_LOGIN,   (e) => { loginEvent = e; });

admin.createAdmin('ev1', 'admin');
assert(createdEvent !== null, 'ADMIN_CREATED event fires');
assertEqual(createdEvent.userId, 'ev1', 'event has userId');

admin.validateAdminLogin('ev1');
assert(loginEvent !== null, 'ADMIN_LOGIN event fires');

admin.removeAdmin('ev1');
assert(removedEvent !== null, 'ADMIN_REMOVED event fires');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
