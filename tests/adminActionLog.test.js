/**
 * Tests for adminActionLog.js
 */

const log = require('../server/services/adminActionLog');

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

// ─── logAction ───────────────────────────────────────────────────────────────

section('logAction - basic');
log.reset();

let r = log.logAction({ adminUserId: '1', category: 'auth', action: 'admin_login' });
assert(r.success, 'logAction succeeds');
assert(r.entry !== undefined, 'returns entry');
assertEqual(r.entry.adminUserId, '1', 'adminUserId stored');
assertEqual(r.entry.category, 'auth', 'category stored');
assertEqual(r.entry.action, 'admin_login', 'action stored');
assert(typeof r.entry.timestamp === 'string', 'timestamp is string');
assert(r.entry.id >= 1, 'entry has id');

r = log.logAction({ adminUserId: '2', category: 'role', action: 'role_assigned', details: { target: '5', level: 'admin' }, ip: '127.0.0.1' });
assert(r.success, 'logAction with details and ip');
assertEqual(r.entry.details.level, 'admin', 'details stored');
assertEqual(r.entry.ip, '127.0.0.1', 'ip stored');

// ─── logAction - validation ───────────────────────────────────────────────────

section('logAction - validation');
log.reset();

r = log.logAction({ category: 'auth', action: 'x' });
assert(!r.success, 'fails without adminUserId');

r = log.logAction({ adminUserId: '1', action: 'x' });
assert(!r.success, 'fails without category');

r = log.logAction({ adminUserId: '1', category: 'auth' });
assert(!r.success, 'fails without action');

// ─── logAction - disabled ────────────────────────────────────────────────────

section('logAction - disabled');
log.reset();
log.configure({ enabled: false });

r = log.logAction({ adminUserId: '1', category: 'auth', action: 'x' });
assert(!r.success, 'does not log when disabled');
assertEqual(log.countLog(), 0, 'no entries when disabled');

log.configure({ enabled: true });

// ─── getLog - filtering ───────────────────────────────────────────────────────

section('getLog - filtering');
log.reset();

log.logAction({ adminUserId: '1', category: 'auth', action: 'admin_login' });
log.logAction({ adminUserId: '1', category: 'role', action: 'role_assigned' });
log.logAction({ adminUserId: '2', category: 'auth', action: 'admin_login' });
log.logAction({ adminUserId: '2', category: 'ban', action: 'ban_player' });
log.logAction({ adminUserId: '1', category: 'ban', action: 'ban_player' });

// No filter
let entries = log.getLog();
assertEqual(entries.length, 5, 'no filter returns all');

// Filter by adminUserId
entries = log.getLog({ adminUserId: '1' });
assertEqual(entries.length, 3, 'filter by adminUserId=1 returns 3');

entries = log.getLog({ adminUserId: '2' });
assertEqual(entries.length, 2, 'filter by adminUserId=2 returns 2');

// Filter by category
entries = log.getLog({ category: 'auth' });
assertEqual(entries.length, 2, 'filter by category=auth returns 2');

entries = log.getLog({ category: 'ban' });
assertEqual(entries.length, 2, 'filter by category=ban returns 2');

// Filter by action
entries = log.getLog({ action: 'ban_player' });
assertEqual(entries.length, 2, 'filter by action=ban_player returns 2');

// Combined filter
entries = log.getLog({ adminUserId: '1', category: 'ban' });
assertEqual(entries.length, 1, 'combined filter adminUserId+category returns 1');

// ─── getLog - pagination ─────────────────────────────────────────────────────

section('getLog - pagination');
log.reset();

for (let i = 0; i < 10; i++) {
  log.logAction({ adminUserId: '1', category: 'auth', action: `action_${i}` });
}

entries = log.getLog({ limit: 3 });
assertEqual(entries.length, 3, 'limit=3 returns 3 entries');

entries = log.getLog({ limit: 3, offset: 3 });
assertEqual(entries.length, 3, 'offset=3 skips 3 entries');

// Newest first
const allEntries = log.getLog({ limit: 10 });
assert(allEntries[0].action === 'action_9', 'newest entry first (action_9)');
assert(allEntries[9].action === 'action_0', 'oldest entry last (action_0)');

// ─── countLog ────────────────────────────────────────────────────────────────

section('countLog');
log.reset();
log.logAction({ adminUserId: '1', category: 'auth', action: 'login' });
log.logAction({ adminUserId: '1', category: 'ban', action: 'ban' });
log.logAction({ adminUserId: '2', category: 'auth', action: 'login' });

assertEqual(log.countLog(), 3, 'total count is 3');
assertEqual(log.countLog({ adminUserId: '1' }), 2, 'count by adminUserId=1 is 2');
assertEqual(log.countLog({ category: 'auth' }), 2, 'count by category=auth is 2');

// ─── getAdminHistory ─────────────────────────────────────────────────────────

section('getAdminHistory');
log.reset();
log.logAction({ adminUserId: '10', category: 'auth', action: 'login' });
log.logAction({ adminUserId: '10', category: 'role', action: 'assign' });
log.logAction({ adminUserId: '20', category: 'ban', action: 'ban' });

entries = log.getAdminHistory('10');
assertEqual(entries.length, 2, 'getAdminHistory returns correct count');
assert(entries.every(e => e.adminUserId === '10'), 'all entries belong to admin 10');

// ─── maxEntries cap ──────────────────────────────────────────────────────────

section('maxEntries cap');
log.reset();
log.configure({ maxEntries: 5 });

for (let i = 0; i < 8; i++) {
  log.logAction({ adminUserId: '1', category: 'other', action: `a${i}` });
}

entries = log.getLog({ limit: 100 });
assertEqual(entries.length, 5, 'log capped at maxEntries=5');
// Oldest entries were purged — newest should be a7
assert(entries[0].action === 'a7', 'newest entry is a7 after cap');

log.configure({ maxEntries: 10000 }); // restore

// ─── clearLog ────────────────────────────────────────────────────────────────

section('clearLog');
log.reset();
log.logAction({ adminUserId: '1', category: 'auth', action: 'x' });
log.clearLog();
assertEqual(log.countLog(), 0, 'clearLog empties log');

// ─── Events ──────────────────────────────────────────────────────────────────

section('Events');
log.reset();
let eventFired = null;

log.on(log.EVENTS.ACTION_LOGGED, (e) => { eventFired = e; });
log.logAction({ adminUserId: '1', category: 'auth', action: 'login' });
assert(eventFired !== null, 'ACTION_LOGGED event fires');
assertEqual(eventFired.action, 'login', 'event has action');

// ─── ACTION_CATEGORIES constant ───────────────────────────────────────────────

section('ACTION_CATEGORIES');
const cats = Object.values(log.ACTION_CATEGORIES);
assert(cats.includes('auth'), 'auth category exists');
assert(cats.includes('role'), 'role category exists');
assert(cats.includes('ban'), 'ban category exists');
assert(cats.includes('kick'), 'kick category exists');
assert(cats.includes('server'), 'server category exists');
assert(cats.length >= 10, 'at least 10 categories defined');

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
