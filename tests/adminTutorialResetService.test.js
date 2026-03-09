'use strict';

const assert = require('assert');
const svc = require('../server/services/adminTutorialResetService');

function pass(msg) { console.log('  PASS:', msg); }
function fail(msg, err) { console.error('  FAIL:', msg, err ? err.message || err : ''); process.exitCode = 1; }

function run(name, fn) {
  svc.reset();
  try { fn(); pass(name); }
  catch (err) { fail(name, err); }
  finally { svc.reset(); }
}

console.log('\n=== adminTutorialResetService tests ===\n');

// ─── resetTutorialProgress - valid ───────────────────────────────────────────

run('resetTutorialProgress() succeeds with valid actor and character', () => {
  const r = svc.resetTutorialProgress('admin1', 42);
  assert.strictEqual(r.success, true);
  assert.ok(r.reset);
  assert.strictEqual(r.reset.characterId, 42);
  assert.strictEqual(r.reset.actorAdminId, 'admin1');
  assert.strictEqual(r.reset.resetReward, true);
  assert.strictEqual(r.reset.reason, null);
  assert.ok(typeof r.reset.id === 'number');
  assert.ok(typeof r.reset.resetAt === 'string');
});

run('resetTutorialProgress() coerces actorAdminId to string', () => {
  const r = svc.resetTutorialProgress(99, 1);
  assert.strictEqual(r.reset.actorAdminId, '99');
});

run('resetTutorialProgress() accepts resetReward=false option', () => {
  const r = svc.resetTutorialProgress('admin1', 1, { resetReward: false });
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.reset.resetReward, false);
});

run('resetTutorialProgress() defaults resetReward to true', () => {
  const r = svc.resetTutorialProgress('admin1', 1, {});
  assert.strictEqual(r.reset.resetReward, true);
});

run('resetTutorialProgress() stores reason when provided', () => {
  const r = svc.resetTutorialProgress('admin1', 1, { reason: 'Player requested reset' });
  assert.strictEqual(r.reset.reason, 'Player requested reset');
});

run('resetTutorialProgress() increments id per call', () => {
  const r1 = svc.resetTutorialProgress('admin1', 1);
  const r2 = svc.resetTutorialProgress('admin1', 2);
  assert.strictEqual(r2.reset.id, r1.reset.id + 1);
});

// ─── resetTutorialProgress - validation ──────────────────────────────────────

run('resetTutorialProgress() fails with null actorAdminId', () => {
  const r = svc.resetTutorialProgress(null, 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.MISSING_ACTOR);
});

run('resetTutorialProgress() fails with undefined actorAdminId', () => {
  const r = svc.resetTutorialProgress(undefined, 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.MISSING_ACTOR);
});

run('resetTutorialProgress() fails with empty string actorAdminId', () => {
  const r = svc.resetTutorialProgress('', 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.MISSING_ACTOR);
});

run('resetTutorialProgress() fails with 0 actorAdminId', () => {
  const r = svc.resetTutorialProgress(0, 1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.MISSING_ACTOR);
});

run('resetTutorialProgress() fails with null characterId', () => {
  const r = svc.resetTutorialProgress('admin1', null);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.INVALID_CHARACTER);
});

run('resetTutorialProgress() fails with 0 characterId', () => {
  const r = svc.resetTutorialProgress('admin1', 0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.INVALID_CHARACTER);
});

run('resetTutorialProgress() fails with negative characterId', () => {
  const r = svc.resetTutorialProgress('admin1', -5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.INVALID_CHARACTER);
});

run('resetTutorialProgress() fails with float characterId', () => {
  const r = svc.resetTutorialProgress('admin1', 1.5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.INVALID_CHARACTER);
});

run('resetTutorialProgress() fails with string characterId', () => {
  const r = svc.resetTutorialProgress('admin1', '42');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.INVALID_CHARACTER);
});

run('resetTutorialProgress() fails when reason exceeds max length', () => {
  const longReason = 'x'.repeat(svc.MAX_REASON_LENGTH + 1);
  const r = svc.resetTutorialProgress('admin1', 1, { reason: longReason });
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.RESET_ERRORS.REASON_TOO_LONG);
});

run('resetTutorialProgress() accepts reason at exact max length', () => {
  const maxReason = 'x'.repeat(svc.MAX_REASON_LENGTH);
  const r = svc.resetTutorialProgress('admin1', 1, { reason: maxReason });
  assert.strictEqual(r.success, true);
});

// ─── getResetLog ──────────────────────────────────────────────────────────────

run('getResetLog() returns empty array initially', () => {
  assert.deepStrictEqual(svc.getResetLog(), []);
});

run('getResetLog() returns all entries when no characterId filter', () => {
  svc.resetTutorialProgress('admin1', 1);
  svc.resetTutorialProgress('admin1', 2);
  assert.strictEqual(svc.getResetLog().length, 2);
});

run('getResetLog(characterId) filters by character', () => {
  svc.resetTutorialProgress('admin1', 1);
  svc.resetTutorialProgress('admin1', 2);
  svc.resetTutorialProgress('admin1', 1);
  const log = svc.getResetLog(1);
  assert.strictEqual(log.length, 2);
  assert.ok(log.every(e => e.characterId === 1));
});

run('getResetLog() returns a copy (external mutation does not affect state)', () => {
  svc.resetTutorialProgress('admin1', 1);
  const log = svc.getResetLog();
  log.push({ fake: true });
  assert.strictEqual(svc.getResetLog().length, 1);
});

// ─── wasReset ─────────────────────────────────────────────────────────────────

run('wasReset() returns false before any reset', () => {
  assert.strictEqual(svc.wasReset(1), false);
});

run('wasReset() returns true after reset', () => {
  svc.resetTutorialProgress('admin1', 1);
  assert.strictEqual(svc.wasReset(1), true);
});

run('wasReset() returns false for different character', () => {
  svc.resetTutorialProgress('admin1', 1);
  assert.strictEqual(svc.wasReset(2), false);
});

// ─── getLastReset ─────────────────────────────────────────────────────────────

run('getLastReset() returns null if character never reset', () => {
  assert.strictEqual(svc.getLastReset(1), null);
});

run('getLastReset() returns the most recent reset entry', () => {
  svc.resetTutorialProgress('admin1', 1, { reason: 'first' });
  svc.resetTutorialProgress('admin2', 1, { reason: 'second' });
  const last = svc.getLastReset(1);
  assert.strictEqual(last.reason, 'second');
  assert.strictEqual(last.actorAdminId, 'admin2');
});

run('getLastReset() returns null for unrelated character', () => {
  svc.resetTutorialProgress('admin1', 1);
  assert.strictEqual(svc.getLastReset(2), null);
});

// ─── countResets ─────────────────────────────────────────────────────────────

run('countResets() returns 0 initially', () => {
  assert.strictEqual(svc.countResets(), 0);
});

run('countResets() counts all resets', () => {
  svc.resetTutorialProgress('admin1', 1);
  svc.resetTutorialProgress('admin1', 2);
  assert.strictEqual(svc.countResets(), 2);
});

run('countResets(characterId) counts resets for specific character', () => {
  svc.resetTutorialProgress('admin1', 1);
  svc.resetTutorialProgress('admin1', 1);
  svc.resetTutorialProgress('admin1', 2);
  assert.strictEqual(svc.countResets(1), 2);
  assert.strictEqual(svc.countResets(2), 1);
});

// ─── Events ──────────────────────────────────────────────────────────────────

run('TUTORIAL_RESET event fires on successful reset', () => {
  let fired = null;
  svc.on(svc.EVENTS.TUTORIAL_RESET, (payload) => { fired = payload; });
  svc.resetTutorialProgress('admin1', 7, { resetReward: false, reason: 'test' });
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 7);
  assert.strictEqual(fired.actorAdminId, 'admin1');
  assert.strictEqual(fired.resetReward, false);
  assert.strictEqual(fired.reason, 'test');
});

run('TUTORIAL_RESET event does not fire on validation failure', () => {
  let fired = false;
  svc.on(svc.EVENTS.TUTORIAL_RESET, () => { fired = true; });
  svc.resetTutorialProgress(null, 1);
  assert.strictEqual(fired, false);
});

// ─── Constants ───────────────────────────────────────────────────────────────

run('RESET_ERRORS exports required error codes', () => {
  assert.ok(svc.RESET_ERRORS.MISSING_ACTOR);
  assert.ok(svc.RESET_ERRORS.INVALID_CHARACTER);
  assert.ok(svc.RESET_ERRORS.REASON_TOO_LONG);
});

run('EVENTS exports TUTORIAL_RESET', () => {
  assert.ok(svc.EVENTS.TUTORIAL_RESET);
});

run('MAX_REASON_LENGTH is a positive number', () => {
  assert.ok(typeof svc.MAX_REASON_LENGTH === 'number' && svc.MAX_REASON_LENGTH > 0);
});

console.log('\n=== Done ===\n');
