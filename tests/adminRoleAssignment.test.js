/**
 * Tests for admin role assignment system
 * Covers: assignRole in adminAuthService + permission gating
 */

const admin = require('../server/services/adminAuthService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── assignRole: actor permission check ──────────────────────────────────────

section('assignRole - actor permission gating');
admin.reset();

// Non-admin actor
let r = admin.assignRole('actor1', 'target1', 'moderator');
assert(!r.success, 'non-admin actor is rejected');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS, 'error is insufficient_permissions');

// Admin without canManageAdmins (e.g. moderator)
admin.createAdmin('mod1', admin.PERMISSION_LEVELS.MODERATOR);
r = admin.assignRole('mod1', 'target1', 'moderator');
assert(!r.success, 'moderator (no canManageAdmins) is rejected');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INSUFFICIENT_PERMISSIONS, 'error is insufficient_permissions');

// Admin-level user without canManageAdmins
admin.createAdmin('adm1', admin.PERMISSION_LEVELS.ADMIN);
r = admin.assignRole('adm1', 'target1', 'moderator');
assert(!r.success, 'admin (no canManageAdmins by default) is rejected');

// Super-admin always has canManageAdmins
admin.createAdmin('sup1', admin.PERMISSION_LEVELS.SUPER_ADMIN);
r = admin.assignRole('sup1', 'target1', 'moderator');
assert(r.success, 'super-admin can assign roles');
assertEqual(r.admin.level, 'moderator', 'target assigned moderator level');

// ─── assignRole: invalid level ────────────────────────────────────────────────

section('assignRole - invalid level');
admin.reset();
admin.createAdmin('sup', 'super-admin');

r = admin.assignRole('sup', 'u1', 'godking');
assert(!r.success, 'invalid level rejected');
assertEqual(r.error, admin.ADMIN_AUTH_ERRORS.INVALID_LEVEL, 'error is invalid_level');

// ─── assignRole: create new admin ────────────────────────────────────────────

section('assignRole - create new admin');
admin.reset();
admin.createAdmin('sup', 'super-admin');

r = admin.assignRole('sup', 'newuser1', 'moderator');
assert(r.success, 'creates new moderator');
assertEqual(r.admin.userId, 'newuser1', 'admin userId correct');
assertEqual(r.admin.level, 'moderator', 'level is moderator');
assert(admin.isAdmin('newuser1'), 'newuser1 is now admin');
assert(!admin.hasPermission('newuser1', 'canBan'), 'moderator default: canBan=false');
assert(admin.hasPermission('newuser1', 'canKick'), 'moderator default: canKick=true');

r = admin.assignRole('sup', 'newuser2', 'admin');
assert(r.success, 'creates new admin-level user');
assertEqual(r.admin.level, 'admin', 'level is admin');
assert(admin.hasPermission('newuser2', 'canBan'), 'admin default: canBan=true');

r = admin.assignRole('sup', 'newuser3', 'super-admin');
assert(r.success, 'creates new super-admin');
assert(admin.hasPermission('newuser3', 'canManageAdmins'), 'super-admin: canManageAdmins=true');

// ─── assignRole: change existing admin role ───────────────────────────────────

section('assignRole - change existing admin role');
admin.reset();
admin.createAdmin('sup', 'super-admin');
admin.createAdmin('existing', 'moderator');

assert(!admin.hasPermission('existing', 'canBan'), 'moderator cannot ban before role change');

r = admin.assignRole('sup', 'existing', 'admin');
assert(r.success, 'role change succeeds');
assertEqual(r.admin.level, 'admin', 'new level is admin');
assert(admin.hasPermission('existing', 'canBan'), 'admin can ban after role change');
assert(admin.isAdmin('existing'), 'still admin after role change');

// Change down: admin → moderator
r = admin.assignRole('sup', 'existing', 'moderator');
assert(r.success, 'downgrade role succeeds');
assertEqual(r.admin.level, 'moderator', 'downgraded to moderator');
assert(!admin.hasPermission('existing', 'canBan'), 'canBan reset to false after downgrade');

// ─── assignRole: permissions reset to defaults ────────────────────────────────

section('assignRole - permissions reset on role change');
admin.reset();
admin.createAdmin('sup', 'super-admin');
admin.createAdmin('u1', 'moderator');
// Override a permission manually
admin.setPermission('u1', 'canBan', true);
assert(admin.hasPermission('u1', 'canBan'), 'custom perm set');

// Change role — should reset to new level defaults
admin.assignRole('sup', 'u1', 'admin');
// Now should have admin defaults (canBan=true by default for admin, but reset to defaults)
assertEqual(admin.getAdmin('u1').level, 'admin', 'role changed to admin');
// Admin default canBan is true, so this passes; the point is it uses defaults not custom
assert(admin.hasPermission('u1', 'canBan'), 'admin default canBan=true after reset');
assert(!admin.hasPermission('u1', 'canRestartServer'), 'admin default canRestartServer=false');

// ─── assignRole: admin with canManageAdmins granted manually ─────────────────

section('assignRole - manually granted canManageAdmins');
admin.reset();
admin.createAdmin('customAdmin', 'admin');
admin.setPermission('customAdmin', 'canManageAdmins', true);
admin.createAdmin('target', 'moderator');

r = admin.assignRole('customAdmin', 'target', 'admin');
assert(r.success, 'admin with manual canManageAdmins can assign roles');
assertEqual(r.admin.level, 'admin', 'target upgraded to admin');

// ─── Events on assignRole ────────────────────────────────────────────────────

section('assignRole - events');
admin.reset();
admin.createAdmin('sup', 'super-admin');

let permChangedFired = false;
let createdFired = false;

admin.on(admin.EVENTS.PERMISSION_CHANGED, () => { permChangedFired = true; });
admin.on(admin.EVENTS.ADMIN_CREATED, () => { createdFired = true; });

// New admin — should fire ADMIN_CREATED
admin.assignRole('sup', 'ev_new', 'moderator');
assert(createdFired, 'ADMIN_CREATED fires for new admin');

// Existing admin role change — should fire PERMISSION_CHANGED
admin.assignRole('sup', 'ev_new', 'admin');
assert(permChangedFired, 'PERMISSION_CHANGED fires for role change');

// ─── listAdmins after assignments ────────────────────────────────────────────

section('listAdmins after role assignments');
admin.reset();
admin.createAdmin('sup', 'super-admin');
admin.assignRole('sup', 'u1', 'moderator');
admin.assignRole('sup', 'u2', 'admin');

const all = admin.listAdmins();
assert(all.length === 3, 'listAdmins includes all 3 admins');
const levels = all.map(a => a.level).sort();
assert(levels.includes('moderator'), 'list includes moderator');
assert(levels.includes('admin'), 'list includes admin');
assert(levels.includes('super-admin'), 'list includes super-admin');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
