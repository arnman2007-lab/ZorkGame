/**
 * Tests for adminAnnounceService.js
 */

const svc = require('../server/services/adminAnnounceService');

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

// ─── recordAnnouncement - basic global ────────────────────────────────────────

section('recordAnnouncement - basic global');
svc.reset();

let r = svc.recordAnnouncement('admin1', {
  message: 'Server will restart in 5 minutes!',
  channel: 'global',
  priority: 'normal',
  reason: 'scheduled restart'
});
assert(r.success, 'records valid global announcement');
assert(r.record !== undefined, 'returns record');
assertEqual(r.record.actorAdminId, 'admin1', 'actorAdminId stored');
assertEqual(r.record.message, 'Server will restart in 5 minutes!', 'message stored');
assertEqual(r.record.channel, 'global', 'channel stored');
assertEqual(r.record.priority, 'normal', 'priority stored');
assertEqual(r.record.zoneId, null, 'zoneId is null for global');
assertEqual(r.record.zoneTitle, null, 'zoneTitle is null by default');
assertEqual(r.record.reason, 'scheduled restart', 'reason stored');
assert(typeof r.record.id === 'number', 'id is a number');
assert(typeof r.record.announcedAt === 'string', 'announcedAt is set');

// ─── recordAnnouncement - defaults ────────────────────────────────────────────

section('recordAnnouncement - defaults');
svc.reset();

r = svc.recordAnnouncement('admin2', { message: 'Hello world' });
assert(r.success, 'records with defaults');
assertEqual(r.record.channel, 'global', 'channel defaults to global');
assertEqual(r.record.priority, 'normal', 'priority defaults to normal');
assertEqual(r.record.zoneId, null, 'zoneId is null by default');
assertEqual(r.record.reason, null, 'reason is null by default');
assertEqual(r.record.zoneTitle, null, 'zoneTitle is null by default');

// ─── recordAnnouncement - urgent ──────────────────────────────────────────────

section('recordAnnouncement - urgent priority');
svc.reset();

r = svc.recordAnnouncement('admin1', { message: 'EMERGENCY SHUTDOWN', priority: 'urgent' });
assert(r.success, 'records urgent announcement');
assertEqual(r.record.priority, 'urgent', 'priority is urgent');

// ─── recordAnnouncement - zone channel ────────────────────────────────────────

section('recordAnnouncement - zone channel');
svc.reset();

r = svc.recordAnnouncement('admin1', {
  message: 'Dragon spawned nearby!',
  channel: 'zone',
  zoneId: 42,
  zoneTitle: 'Darkwood Forest',
  priority: 'urgent'
});
assert(r.success, 'records zone announcement');
assertEqual(r.record.channel, 'zone', 'channel is zone');
assertEqual(r.record.zoneId, 42, 'zoneId stored');
assertEqual(r.record.zoneTitle, 'Darkwood Forest', 'zoneTitle stored');

// ─── recordAnnouncement - system channel ─────────────────────────────────────

section('recordAnnouncement - system channel');
svc.reset();

r = svc.recordAnnouncement('admin1', {
  message: 'System maintenance complete.',
  channel: 'system'
});
assert(r.success, 'records system announcement');
assertEqual(r.record.channel, 'system', 'channel is system');
assertEqual(r.record.zoneId, null, 'zoneId null for system channel');

// ─── recordAnnouncement - message trimming ────────────────────────────────────

section('recordAnnouncement - message trimming');
svc.reset();

r = svc.recordAnnouncement('admin1', { message: '  hello  ' });
assert(r.success, 'records with trimmed message');
assertEqual(r.record.message, 'hello', 'message is trimmed');

// ─── recordAnnouncement - validation errors ───────────────────────────────────

section('recordAnnouncement - validation errors');
svc.reset();

r = svc.recordAnnouncement(null, { message: 'test' });
assert(!r.success, 'rejects null actorAdminId');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.MISSING_ACTOR, 'error: actor_required');

r = svc.recordAnnouncement(undefined, { message: 'test' });
assert(!r.success, 'rejects undefined actorAdminId');

r = svc.recordAnnouncement('admin1', null);
assert(!r.success, 'rejects null data');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.MISSING_MESSAGE, 'error: message_required');

r = svc.recordAnnouncement('admin1', {});
assert(!r.success, 'rejects missing message');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.MISSING_MESSAGE, 'error: message_required for undefined');

r = svc.recordAnnouncement('admin1', { message: '' });
assert(!r.success, 'rejects empty message');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.INVALID_MESSAGE, 'error: invalid_message for empty string');

r = svc.recordAnnouncement('admin1', { message: '   ' });
assert(!r.success, 'rejects whitespace-only message');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.INVALID_MESSAGE, 'error: invalid_message for whitespace');

r = svc.recordAnnouncement('admin1', { message: 123 });
assert(!r.success, 'rejects non-string message');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.INVALID_MESSAGE, 'error: invalid_message for number');

const longMsg = 'a'.repeat(svc.MAX_MESSAGE_LENGTH + 1);
r = svc.recordAnnouncement('admin1', { message: longMsg });
assert(!r.success, 'rejects message over max length');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.MESSAGE_TOO_LONG, 'error: message_too_long');

const exactMsg = 'a'.repeat(svc.MAX_MESSAGE_LENGTH);
r = svc.recordAnnouncement('admin1', { message: exactMsg });
assert(r.success, 'accepts message at exactly max length');

r = svc.recordAnnouncement('admin1', { message: 'hi', channel: 'invalid_channel' });
assert(!r.success, 'rejects invalid channel');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.INVALID_CHANNEL, 'error: invalid_channel');

r = svc.recordAnnouncement('admin1', { message: 'hi', priority: 'low' });
assert(!r.success, 'rejects invalid priority');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.INVALID_PRIORITY, 'error: invalid_priority');

r = svc.recordAnnouncement('admin1', { message: 'hi', channel: 'zone' });
assert(!r.success, 'rejects zone channel without zoneId');
assertEqual(r.error, svc.ANNOUNCE_ERRORS.MISSING_ZONE, 'error: zone_id_required_for_zone_channel');

// ─── ID auto-increment ────────────────────────────────────────────────────────

section('ID auto-increment');
svc.reset();

const r1 = svc.recordAnnouncement('admin1', { message: 'First' });
const r2 = svc.recordAnnouncement('admin1', { message: 'Second' });
const r3 = svc.recordAnnouncement('admin2', { message: 'Third' });
assertEqual(r1.record.id, 1, 'first id is 1');
assertEqual(r2.record.id, 2, 'second id is 2');
assertEqual(r3.record.id, 3, 'third id is 3');

// ─── reset() ─────────────────────────────────────────────────────────────────

section('reset()');
svc.reset();
assertEqual(svc.countAnnouncements(), 0, 'log is empty after reset');

const fresh = svc.recordAnnouncement('admin1', { message: 'Fresh start' });
assertEqual(fresh.record.id, 1, 'id resets to 1 after reset');

// ─── getAnnouncementLog - basic ───────────────────────────────────────────────

section('getAnnouncementLog - basic');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'A1', channel: 'global' });
svc.recordAnnouncement('admin2', { message: 'A2', channel: 'zone', zoneId: 5 });
svc.recordAnnouncement('admin1', { message: 'A3', channel: 'system', priority: 'urgent' });

const all = svc.getAnnouncementLog();
assertEqual(all.length, 3, 'returns all 3 entries');
assertEqual(all[0].message, 'A3', 'newest first');
assertEqual(all[2].message, 'A1', 'oldest last');

// ─── getAnnouncementLog - filter by adminId ───────────────────────────────────

section('getAnnouncementLog - filter by adminId');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'A1' });
svc.recordAnnouncement('admin2', { message: 'A2' });
svc.recordAnnouncement('admin1', { message: 'A3' });

const byAdmin1 = svc.getAnnouncementLog({ adminId: 'admin1' });
assertEqual(byAdmin1.length, 2, 'filters to admin1 entries');
assert(byAdmin1.every(e => String(e.actorAdminId) === 'admin1'), 'all results are admin1');

// ─── getAnnouncementLog - filter by channel ───────────────────────────────────

section('getAnnouncementLog - filter by channel');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'G1', channel: 'global' });
svc.recordAnnouncement('admin1', { message: 'Z1', channel: 'zone', zoneId: 1 });
svc.recordAnnouncement('admin1', { message: 'G2', channel: 'global' });

const globals = svc.getAnnouncementLog({ channel: 'global' });
assertEqual(globals.length, 2, 'filters to global channel');
assert(globals.every(e => e.channel === 'global'), 'all results are global');

// ─── getAnnouncementLog - filter by priority ──────────────────────────────────

section('getAnnouncementLog - filter by priority');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'U1', priority: 'urgent' });
svc.recordAnnouncement('admin1', { message: 'N1', priority: 'normal' });
svc.recordAnnouncement('admin1', { message: 'U2', priority: 'urgent' });

const urgents = svc.getAnnouncementLog({ priority: 'urgent' });
assertEqual(urgents.length, 2, 'filters to urgent priority');
assert(urgents.every(e => e.priority === 'urgent'), 'all results are urgent');

// ─── getAnnouncementLog - filter by zoneId ────────────────────────────────────

section('getAnnouncementLog - filter by zoneId');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'Z1', channel: 'zone', zoneId: 10 });
svc.recordAnnouncement('admin1', { message: 'Z2', channel: 'zone', zoneId: 20 });
svc.recordAnnouncement('admin1', { message: 'Z3', channel: 'zone', zoneId: 10 });

const zone10 = svc.getAnnouncementLog({ zoneId: 10 });
assertEqual(zone10.length, 2, 'filters to zone 10');
assert(zone10.every(e => e.zoneId === 10), 'all results are zone 10');

// ─── getAnnouncementLog - limit and offset ────────────────────────────────────

section('getAnnouncementLog - limit and offset');
svc.reset();

for (let i = 1; i <= 5; i++) {
  svc.recordAnnouncement('admin1', { message: `Msg ${i}` });
}

const limited = svc.getAnnouncementLog({ limit: 2 });
assertEqual(limited.length, 2, 'limit=2 returns 2 entries');

const offsetted = svc.getAnnouncementLog({ limit: 2, offset: 2 });
assertEqual(offsetted.length, 2, 'offset=2 skips first 2');
assert(limited[0].id !== offsetted[0].id, 'offset results differ from non-offset');

// ─── countAnnouncements ───────────────────────────────────────────────────────

section('countAnnouncements');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'A', channel: 'global' });
svc.recordAnnouncement('admin1', { message: 'B', channel: 'zone', zoneId: 1, priority: 'urgent' });
svc.recordAnnouncement('admin2', { message: 'C', channel: 'global' });

assertEqual(svc.countAnnouncements(), 3, 'counts all');
assertEqual(svc.countAnnouncements({ adminId: 'admin1' }), 2, 'counts by adminId');
assertEqual(svc.countAnnouncements({ channel: 'global' }), 2, 'counts by channel');
assertEqual(svc.countAnnouncements({ priority: 'urgent' }), 1, 'counts by priority');
assertEqual(svc.countAnnouncements({ channel: 'system' }), 0, 'counts 0 for system');

// ─── getAnnouncementById ──────────────────────────────────────────────────────

section('getAnnouncementById');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'Find me', reason: 'test' });

const found = svc.getAnnouncementById(1);
assert(found !== null, 'finds record by id');
assertEqual(found.message, 'Find me', 'correct message');
assertEqual(found.reason, 'test', 'correct reason');

const notFound = svc.getAnnouncementById(999);
assertEqual(notFound, null, 'returns null for unknown id');

// ─── getLastAnnouncement ──────────────────────────────────────────────────────

section('getLastAnnouncement');
svc.reset();

svc.recordAnnouncement('admin1', { message: 'First' });
svc.recordAnnouncement('admin1', { message: 'Second' });
svc.recordAnnouncement('admin2', { message: 'Other admin' });

const last1 = svc.getLastAnnouncement('admin1');
assert(last1 !== null, 'finds last announcement for admin1');
assertEqual(last1.message, 'Second', 'returns the most recent one');

const last2 = svc.getLastAnnouncement('admin2');
assertEqual(last2.message, 'Other admin', 'finds last for admin2');

const lastNone = svc.getLastAnnouncement('admin99');
assertEqual(lastNone, null, 'returns null if admin has no announcements');

const lastNull = svc.getLastAnnouncement(null);
assertEqual(lastNull, null, 'returns null for null adminId');

// ─── EventEmitter ─────────────────────────────────────────────────────────────

section('EventEmitter');
svc.reset();

let eventFired = false;
let eventRecord = null;
svc.on(svc.EVENTS.ANNOUNCEMENT_RECORDED, ({ record }) => {
  eventFired = true;
  eventRecord = record;
});

svc.recordAnnouncement('admin1', { message: 'Event test' });
assert(eventFired, 'ANNOUNCEMENT_RECORDED event fired');
assert(eventRecord !== null, 'event carries record');
assertEqual(eventRecord.message, 'Event test', 'event record has correct message');

// ─── numeric actorAdminId ─────────────────────────────────────────────────────

section('numeric actorAdminId');
svc.reset();

r = svc.recordAnnouncement(7, { message: 'Numeric admin id' });
assert(r.success, 'accepts numeric actorAdminId');
assertEqual(r.record.actorAdminId, 7, 'stores numeric actorAdminId');

const byNumericAdmin = svc.getAnnouncementLog({ adminId: 7 });
assertEqual(byNumericAdmin.length, 1, 'filters by numeric adminId');

// ─── constants exported ───────────────────────────────────────────────────────

section('exported constants');
assert(typeof svc.ANNOUNCE_CHANNELS === 'object', 'ANNOUNCE_CHANNELS exported');
assert(typeof svc.ANNOUNCE_PRIORITIES === 'object', 'ANNOUNCE_PRIORITIES exported');
assert(typeof svc.ANNOUNCE_ERRORS === 'object', 'ANNOUNCE_ERRORS exported');
assert(typeof svc.EVENTS === 'object', 'EVENTS exported');
assertEqual(typeof svc.MAX_MESSAGE_LENGTH, 'number', 'MAX_MESSAGE_LENGTH exported');
assert(svc.MAX_MESSAGE_LENGTH > 0, 'MAX_MESSAGE_LENGTH is positive');

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
