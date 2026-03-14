/**
 * Tests for actionTimingValidationService.js
 */

const svc = require('../server/services/actionTimingValidationService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else {
    console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}
function section(name) { console.log(`\n--- ${name} ---`); }

const { ACTION_COOLDOWNS, BURST_WINDOW_MS, HIGH_SEVERITY_THRESHOLD } = svc.config;

// ─── Input validation ─────────────────────────────────────────────────────────

section('Input validation');
svc.clearAll();

let r = svc.validateActionTiming({ characterId: null, actionType: 'movement' });
assert(!r.allowed, 'rejects null characterId');
assertEqual(r.errorCode, 'INVALID_CHARACTER', 'correct error code for null characterId');

r = svc.validateActionTiming({ characterId: 'abc', actionType: 'movement' });
assert(!r.allowed, 'rejects string characterId');
assertEqual(r.errorCode, 'INVALID_CHARACTER', 'correct error code for string characterId');

r = svc.validateActionTiming({ characterId: 1, actionType: null });
assert(!r.allowed, 'rejects null actionType');
assertEqual(r.errorCode, 'INVALID_ACTION_TYPE', 'correct error code for null actionType');

r = svc.validateActionTiming({ characterId: 1, actionType: 42 });
assert(!r.allowed, 'rejects numeric actionType');
assertEqual(r.errorCode, 'INVALID_ACTION_TYPE', 'correct error code for numeric actionType');

// ─── First action is always allowed ──────────────────────────────────────────

section('First action');
svc.clearAll();

r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: 1000 });
assert(r.allowed, 'first movement allowed');
assertEqual(r.remainingCooldownMs, 0, 'no remaining cooldown on allowed action');

r = svc.validateActionTiming({ characterId: 1, actionType: 'attack', nowMs: 1000 });
assert(r.allowed, 'first attack allowed');

// ─── Cooldown enforcement ─────────────────────────────────────────────────────

section('Cooldown enforcement');
svc.clearAll();

const movementCooldown = ACTION_COOLDOWNS.movement; // 500

// Record an action at t=1000
svc.recordAction(1, 'movement', 1000);

// Try again at t=1000 + cooldown - 1 (still on cooldown)
r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: 1000 + movementCooldown - 1 });
assert(!r.allowed, 'movement blocked within cooldown window');
assertEqual(r.errorCode, 'ACTION_TOO_FAST', 'correct error code');
assert(r.remainingCooldownMs > 0, 'positive remaining cooldown returned');
assertEqual(r.remainingCooldownMs, 1, 'remaining cooldown is exactly 1ms');

// Try again at t=1000 + cooldown (exactly on boundary — should be allowed)
r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: 1000 + movementCooldown });
assert(r.allowed, 'movement allowed exactly at cooldown boundary');

// ─── Different action types are independent ───────────────────────────────────

section('Independent action types');
svc.clearAll();

svc.recordAction(1, 'attack', 1000);

// movement has its own cooldown, unaffected by attack
r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: 1001 });
assert(r.allowed, 'movement not blocked by attack cooldown');

// attack is blocked
r = svc.validateActionTiming({ characterId: 1, actionType: 'attack', nowMs: 1001 });
assert(!r.allowed, 'attack blocked by its own cooldown');

// ─── Different characters are independent ─────────────────────────────────────

section('Character isolation');
svc.clearAll();

svc.recordAction(1, 'movement', 1000);

r = svc.validateActionTiming({ characterId: 2, actionType: 'movement', nowMs: 1001 });
assert(r.allowed, 'char 2 not affected by char 1 cooldown');

r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: 1001 });
assert(!r.allowed, 'char 1 still blocked');

// ─── getRemainingCooldown ─────────────────────────────────────────────────────

section('getRemainingCooldown');
svc.clearAll();

assertEqual(svc.getRemainingCooldown(1, 'attack', 1000), 0, 'no cooldown before first action');

svc.recordAction(1, 'attack', 1000);
const attackCooldown = ACTION_COOLDOWNS.attack; // 800
assertEqual(svc.getRemainingCooldown(1, 'attack', 1000), attackCooldown, 'full cooldown immediately after action');
assertEqual(svc.getRemainingCooldown(1, 'attack', 1000 + 400), 400, 'half cooldown halfway through');
assertEqual(svc.getRemainingCooldown(1, 'attack', 1000 + attackCooldown), 0, 'zero remaining at boundary');
assertEqual(svc.getRemainingCooldown(1, 'attack', 1000 + attackCooldown + 1), 0, 'zero remaining after boundary');

// ─── Burst / violation tracking ───────────────────────────────────────────────

section('Burst violation tracking');
svc.clearAll();

// Record a movement then spam it to accumulate violations
svc.recordAction(5, 'movement', 0);

let status = svc.getViolationStatus(5, BURST_WINDOW_MS);
assertEqual(status.violationCount, 0, 'no violations yet');
assert(!status.isBursting, 'not bursting yet');

// Trigger violations
for (let i = 1; i <= HIGH_SEVERITY_THRESHOLD; i++) {
  svc.validateActionTiming({ characterId: 5, actionType: 'movement', nowMs: i * 10 }); // too fast
}

status = svc.getViolationStatus(5, HIGH_SEVERITY_THRESHOLD * 10 + 1);
assertEqual(status.violationCount, HIGH_SEVERITY_THRESHOLD, `${HIGH_SEVERITY_THRESHOLD} violations recorded`);
assert(status.isBursting, 'isBursting true after threshold reached');

// Violations outside the window should be pruned
const farFuture = BURST_WINDOW_MS + HIGH_SEVERITY_THRESHOLD * 10 + 2;
status = svc.getViolationStatus(5, farFuture);
assertEqual(status.violationCount, 0, 'old violations pruned from window');
assert(!status.isBursting, 'not bursting after window expires');

// ─── Unknown action type uses default cooldown ────────────────────────────────

section('Default cooldown for unknown action types');
svc.clearAll();

svc.recordAction(1, 'unknown_action', 1000);
r = svc.validateActionTiming({ characterId: 1, actionType: 'unknown_action', nowMs: 1001 });
assert(!r.allowed, 'unknown action type blocked by default cooldown');
assertEqual(r.errorCode, 'ACTION_TOO_FAST', 'correct error code for default cooldown');

// ─── resetCharacterState ──────────────────────────────────────────────────────

section('resetCharacterState');
svc.clearAll();

svc.recordAction(7, 'movement', 1000);
r = svc.validateActionTiming({ characterId: 7, actionType: 'movement', nowMs: 1100 });
assert(!r.allowed, 'blocked before reset');

svc.resetCharacterState(7);
r = svc.validateActionTiming({ characterId: 7, actionType: 'movement', nowMs: 1100 });
assert(r.allowed, 'allowed after state reset');

// ─── Safety cap: stale timestamps are ignored ─────────────────────────────────

section('Safety cap for stale timestamps');
svc.clearAll();

const { MAX_COOLDOWN_SAFETY_CAP_MS } = svc.config;
// Inject a timestamp far in the past (beyond the safety cap)
svc.recordAction(1, 'movement', 0);
r = svc.validateActionTiming({ characterId: 1, actionType: 'movement', nowMs: MAX_COOLDOWN_SAFETY_CAP_MS + 1 });
assert(r.allowed, 'action allowed when last timestamp is beyond safety cap');

// ─── recordAction after validate ─────────────────────────────────────────────

section('recordAction updates timing correctly');
svc.clearAll();

svc.recordAction(1, 'craft', 1000);
svc.recordAction(1, 'craft', 1000 + ACTION_COOLDOWNS.craft); // update after cooldown
r = svc.validateActionTiming({ characterId: 1, actionType: 'craft', nowMs: 1000 + ACTION_COOLDOWNS.craft + 1 });
assert(!r.allowed, 'craft blocked after second recordAction');
r = svc.validateActionTiming({ characterId: 1, actionType: 'craft', nowMs: 1000 + ACTION_COOLDOWNS.craft * 2 });
assert(r.allowed, 'craft allowed after second cooldown expires');

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) process.exit(1);
