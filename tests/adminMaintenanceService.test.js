'use strict';

const assert = require('assert');
const maintenance = require('../server/services/adminMaintenanceService');

function pass(msg) { console.log('  PASS:', msg); }
function fail(msg, err) { console.error('  FAIL:', msg, err ? err.message || err : ''); process.exitCode = 1; }

function run(name, fn) {
  maintenance.reset();
  try { fn(); pass(name); }
  catch (err) { fail(name, err); }
  finally { maintenance.reset(); }
}

console.log('\n=== adminMaintenanceService tests ===\n');

// ─── getStatus ────────────────────────────────────────────────────────────────
run('getStatus() returns disabled by default', () => {
  const s = maintenance.getStatus();
  assert.strictEqual(s.enabled, false);
  assert.strictEqual(s.message, null);
  assert.strictEqual(s.enabledAt, null);
  assert.strictEqual(s.enabledBy, null);
});

run('getStatus() returns a copy (mutation does not affect state)', () => {
  const s = maintenance.getStatus();
  s.enabled = true;
  assert.strictEqual(maintenance.getStatus().enabled, false);
});

// ─── isInMaintenance ─────────────────────────────────────────────────────────
run('isInMaintenance() returns false by default', () => {
  assert.strictEqual(maintenance.isInMaintenance(), false);
});

run('isInMaintenance() returns true after enable', () => {
  maintenance.enableMaintenance('admin1');
  assert.strictEqual(maintenance.isInMaintenance(), true);
});

// ─── enableMaintenance ───────────────────────────────────────────────────────
run('enableMaintenance() succeeds with valid actor', () => {
  const result = maintenance.enableMaintenance('admin1');
  assert.strictEqual(result.success, true);
  assert.ok(result.status);
  assert.strictEqual(result.status.enabled, true);
});

run('enableMaintenance() sets enabledBy to string of actor', () => {
  maintenance.enableMaintenance(42);
  assert.strictEqual(maintenance.getStatus().enabledBy, '42');
});

run('enableMaintenance() records enabledAt timestamp', () => {
  const before = new Date().toISOString();
  maintenance.enableMaintenance('admin1');
  const after = new Date().toISOString();
  const at = maintenance.getStatus().enabledAt;
  assert.ok(at >= before && at <= after);
});

run('enableMaintenance() stores message', () => {
  maintenance.enableMaintenance('admin1', { message: 'Down for updates' });
  assert.strictEqual(maintenance.getStatus().message, 'Down for updates');
});

run('enableMaintenance() allows null/missing message', () => {
  maintenance.enableMaintenance('admin1');
  assert.strictEqual(maintenance.getStatus().message, null);
});

run('enableMaintenance() fails without actorAdminId', () => {
  const result = maintenance.enableMaintenance(null);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.MISSING_ACTOR);
});

run('enableMaintenance() fails with undefined actorAdminId', () => {
  const result = maintenance.enableMaintenance(undefined);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.MISSING_ACTOR);
});

run('enableMaintenance() allows actorAdminId of 0', () => {
  const result = maintenance.enableMaintenance(0);
  assert.strictEqual(result.success, true);
});

run('enableMaintenance() fails if already enabled', () => {
  maintenance.enableMaintenance('admin1');
  const result = maintenance.enableMaintenance('admin2');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.ALREADY_ENABLED);
});

run('enableMaintenance() fails if message exceeds MAX_MESSAGE_LENGTH', () => {
  const msg = 'x'.repeat(maintenance.MAX_MESSAGE_LENGTH + 1);
  const result = maintenance.enableMaintenance('admin1', { message: msg });
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.MESSAGE_TOO_LONG);
});

run('enableMaintenance() allows message exactly at MAX_MESSAGE_LENGTH', () => {
  const msg = 'x'.repeat(maintenance.MAX_MESSAGE_LENGTH);
  const result = maintenance.enableMaintenance('admin1', { message: msg });
  assert.strictEqual(result.success, true);
});

run('enableMaintenance() emits MAINTENANCE_ENABLED event', () => {
  let fired = false;
  const handler = () => { fired = true; };
  maintenance.on(maintenance.EVENTS.MAINTENANCE_ENABLED, handler);
  maintenance.enableMaintenance('admin1');
  maintenance.off(maintenance.EVENTS.MAINTENANCE_ENABLED, handler);
  assert.strictEqual(fired, true);
});

run('MAINTENANCE_ENABLED event payload has status and entry', () => {
  let payload = null;
  const handler = (data) => { payload = data; };
  maintenance.on(maintenance.EVENTS.MAINTENANCE_ENABLED, handler);
  maintenance.enableMaintenance('admin1', { message: 'Updating' });
  maintenance.off(maintenance.EVENTS.MAINTENANCE_ENABLED, handler);
  assert.ok(payload);
  assert.strictEqual(payload.status.enabled, true);
  assert.strictEqual(payload.entry.action, 'enable');
  assert.strictEqual(payload.entry.message, 'Updating');
});

// ─── disableMaintenance ──────────────────────────────────────────────────────
run('disableMaintenance() succeeds after enabling', () => {
  maintenance.enableMaintenance('admin1');
  const result = maintenance.disableMaintenance('admin2');
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.status.enabled, false);
});

run('disableMaintenance() clears all state fields', () => {
  maintenance.enableMaintenance('admin1', { message: 'Updating' });
  maintenance.disableMaintenance('admin2');
  const s = maintenance.getStatus();
  assert.strictEqual(s.enabled, false);
  assert.strictEqual(s.message, null);
  assert.strictEqual(s.enabledAt, null);
  assert.strictEqual(s.enabledBy, null);
});

run('disableMaintenance() fails without actorAdminId', () => {
  maintenance.enableMaintenance('admin1');
  const result = maintenance.disableMaintenance(null);
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.MISSING_ACTOR);
});

run('disableMaintenance() allows actorAdminId of 0', () => {
  maintenance.enableMaintenance('admin1');
  const result = maintenance.disableMaintenance(0);
  assert.strictEqual(result.success, true);
});

run('disableMaintenance() fails if not in maintenance mode', () => {
  const result = maintenance.disableMaintenance('admin1');
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.NOT_ENABLED);
});

run('disableMaintenance() accepts optional reason', () => {
  maintenance.enableMaintenance('admin1');
  const result = maintenance.disableMaintenance('admin2', { reason: 'Update complete' });
  assert.strictEqual(result.success, true);
});

run('disableMaintenance() fails if reason exceeds MAX_REASON_LENGTH', () => {
  maintenance.enableMaintenance('admin1');
  const reason = 'x'.repeat(maintenance.MAX_REASON_LENGTH + 1);
  const result = maintenance.disableMaintenance('admin2', { reason });
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.error, maintenance.MAINTENANCE_ERRORS.REASON_TOO_LONG);
});

run('disableMaintenance() allows reason exactly at MAX_REASON_LENGTH', () => {
  maintenance.enableMaintenance('admin1');
  const reason = 'x'.repeat(maintenance.MAX_REASON_LENGTH);
  const result = maintenance.disableMaintenance('admin2', { reason });
  assert.strictEqual(result.success, true);
});

run('disableMaintenance() emits MAINTENANCE_DISABLED event', () => {
  maintenance.enableMaintenance('admin1');
  let fired = false;
  const handler = () => { fired = true; };
  maintenance.on(maintenance.EVENTS.MAINTENANCE_DISABLED, handler);
  maintenance.disableMaintenance('admin2');
  maintenance.off(maintenance.EVENTS.MAINTENANCE_DISABLED, handler);
  assert.strictEqual(fired, true);
});

run('MAINTENANCE_DISABLED event payload has status and entry', () => {
  maintenance.enableMaintenance('admin1');
  let payload = null;
  const handler = (data) => { payload = data; };
  maintenance.on(maintenance.EVENTS.MAINTENANCE_DISABLED, handler);
  maintenance.disableMaintenance('admin2', { reason: 'Done' });
  maintenance.off(maintenance.EVENTS.MAINTENANCE_DISABLED, handler);
  assert.ok(payload);
  assert.strictEqual(payload.status.enabled, false);
  assert.strictEqual(payload.entry.action, 'disable');
  assert.strictEqual(payload.entry.reason, 'Done');
});

// ─── toggle cycle ─────────────────────────────────────────────────────────────
run('enable then disable then enable again works', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  const result = maintenance.enableMaintenance('admin2', { message: 'Second maintenance' });
  assert.strictEqual(result.success, true);
  assert.strictEqual(maintenance.getStatus().message, 'Second maintenance');
});

// ─── getLog ───────────────────────────────────────────────────────────────────
run('getLog() returns empty array initially', () => {
  const entries = maintenance.getLog();
  assert.deepStrictEqual(entries, []);
});

run('getLog() records enable action', () => {
  maintenance.enableMaintenance('admin1', { message: 'Hello' });
  const entries = maintenance.getLog();
  assert.strictEqual(entries.length, 1);
  assert.strictEqual(entries[0].action, 'enable');
  assert.strictEqual(entries[0].actorAdminId, 'admin1');
  assert.strictEqual(entries[0].message, 'Hello');
});

run('getLog() records disable action', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin2', { reason: 'Done' });
  const entries = maintenance.getLog();
  assert.strictEqual(entries.length, 2);
  // newest first
  assert.strictEqual(entries[0].action, 'disable');
  assert.strictEqual(entries[0].reason, 'Done');
  assert.strictEqual(entries[1].action, 'enable');
});

run('getLog() returns newest first', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  maintenance.enableMaintenance('admin1');
  const entries = maintenance.getLog();
  assert.strictEqual(entries[0].action, 'enable');
  assert.strictEqual(entries[2].action, 'enable');
});

run('getLog() filters by adminId', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin2');
  const entries = maintenance.getLog({ adminId: 'admin2' });
  assert.strictEqual(entries.length, 1);
  assert.strictEqual(entries[0].actorAdminId, 'admin2');
});

run('getLog() filters by action', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  maintenance.enableMaintenance('admin1');
  const enables = maintenance.getLog({ action: 'enable' });
  assert.strictEqual(enables.length, 2);
  enables.forEach(e => assert.strictEqual(e.action, 'enable'));
});

run('getLog() supports limit and offset', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  maintenance.enableMaintenance('admin1');
  const page = maintenance.getLog({ limit: 2, offset: 1 });
  assert.strictEqual(page.length, 2);
});

run('getLog() limit defaults to 50', () => {
  for (let i = 0; i < 60; i++) {
    if (i % 2 === 0) maintenance.enableMaintenance('a');
    else maintenance.disableMaintenance('a');
  }
  const entries = maintenance.getLog();
  assert.strictEqual(entries.length, 50);
});

run('getLog() entries have id field', () => {
  maintenance.enableMaintenance('admin1');
  const entries = maintenance.getLog();
  assert.ok(typeof entries[0].id === 'number');
});

run('getLog() ids are sequential', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  const entries = maintenance.getLog({ limit: 10 });
  // newest first, so entries[0].id > entries[1].id
  assert.ok(entries[0].id > entries[1].id);
});

// ─── countLog ─────────────────────────────────────────────────────────────────
run('countLog() returns 0 initially', () => {
  assert.strictEqual(maintenance.countLog(), 0);
});

run('countLog() returns total entries', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  assert.strictEqual(maintenance.countLog(), 2);
});

run('countLog() filters by action', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin1');
  maintenance.enableMaintenance('admin1');
  assert.strictEqual(maintenance.countLog({ action: 'enable' }), 2);
  assert.strictEqual(maintenance.countLog({ action: 'disable' }), 1);
});

run('countLog() filters by adminId', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.disableMaintenance('admin2');
  assert.strictEqual(maintenance.countLog({ adminId: 'admin1' }), 1);
  assert.strictEqual(maintenance.countLog({ adminId: 'admin2' }), 1);
});

// ─── reset ────────────────────────────────────────────────────────────────────
run('reset() clears maintenance state', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.reset();
  assert.strictEqual(maintenance.isInMaintenance(), false);
  const s = maintenance.getStatus();
  assert.strictEqual(s.enabled, false);
  assert.strictEqual(s.message, null);
});

run('reset() clears audit log', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.reset();
  assert.strictEqual(maintenance.countLog(), 0);
});

run('reset() resets id counter (next log entry starts at 1)', () => {
  maintenance.enableMaintenance('admin1');
  maintenance.reset();
  maintenance.enableMaintenance('admin1');
  const entries = maintenance.getLog();
  assert.strictEqual(entries[0].id, 1);
});

// ─── exports ──────────────────────────────────────────────────────────────────
run('MAINTENANCE_ERRORS has expected keys', () => {
  assert.ok(maintenance.MAINTENANCE_ERRORS.MISSING_ACTOR);
  assert.ok(maintenance.MAINTENANCE_ERRORS.ALREADY_ENABLED);
  assert.ok(maintenance.MAINTENANCE_ERRORS.NOT_ENABLED);
  assert.ok(maintenance.MAINTENANCE_ERRORS.MESSAGE_TOO_LONG);
  assert.ok(maintenance.MAINTENANCE_ERRORS.REASON_TOO_LONG);
});

run('EVENTS has MAINTENANCE_ENABLED and MAINTENANCE_DISABLED', () => {
  assert.ok(maintenance.EVENTS.MAINTENANCE_ENABLED);
  assert.ok(maintenance.EVENTS.MAINTENANCE_DISABLED);
});

run('MAX_MESSAGE_LENGTH is 500', () => {
  assert.strictEqual(maintenance.MAX_MESSAGE_LENGTH, 500);
});

run('MAX_REASON_LENGTH is 500', () => {
  assert.strictEqual(maintenance.MAX_REASON_LENGTH, 500);
});

console.log('\n=== Done ===\n');
