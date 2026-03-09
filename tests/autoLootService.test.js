'use strict';

const assert = require('assert');
const svc = require('../server/services/autoLootService');
const npcLootSvc = require('../server/services/npcLootTableService');

function pass(msg) { console.log('  PASS:', msg); }
function fail(msg, err) { console.error('  FAIL:', msg, err ? err.message || err : ''); process.exitCode = 1; }

function run(name, fn) {
  svc.reset();
  npcLootSvc.reset();
  try { fn(); pass(name); }
  catch (err) { fail(name, err); }
  finally { svc.reset(); npcLootSvc.reset(); }
}

console.log('\n=== autoLootService tests ===\n');

// ─── enableAutoLoot ───────────────────────────────────────────────────────────

run('enableAutoLoot() succeeds for valid character', () => {
  const r = svc.enableAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.characterId, 1);
  assert.strictEqual(r.enabled, true);
});

run('enableAutoLoot() fails for invalid characterId (null)', () => {
  const r = svc.enableAutoLoot(null);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('enableAutoLoot() fails for invalid characterId (0)', () => {
  const r = svc.enableAutoLoot(0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('enableAutoLoot() fails for invalid characterId (string)', () => {
  const r = svc.enableAutoLoot('1');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('enableAutoLoot() fails for invalid characterId (float)', () => {
  const r = svc.enableAutoLoot(1.5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('enableAutoLoot() is idempotent (enabling twice is fine)', () => {
  svc.enableAutoLoot(1);
  const r = svc.enableAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.enabled, true);
});

// ─── disableAutoLoot ──────────────────────────────────────────────────────────

run('disableAutoLoot() succeeds for valid character', () => {
  svc.enableAutoLoot(1);
  const r = svc.disableAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.enabled, false);
});

run('disableAutoLoot() fails for invalid characterId', () => {
  const r = svc.disableAutoLoot(-1);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('disableAutoLoot() is idempotent (disabling when already off is fine)', () => {
  const r = svc.disableAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.enabled, false);
});

// ─── isAutoLootEnabled ────────────────────────────────────────────────────────

run('isAutoLootEnabled() returns false initially', () => {
  assert.strictEqual(svc.isAutoLootEnabled(1), false);
});

run('isAutoLootEnabled() returns true after enable', () => {
  svc.enableAutoLoot(1);
  assert.strictEqual(svc.isAutoLootEnabled(1), true);
});

run('isAutoLootEnabled() returns false after disable', () => {
  svc.enableAutoLoot(1);
  svc.disableAutoLoot(1);
  assert.strictEqual(svc.isAutoLootEnabled(1), false);
});

run('isAutoLootEnabled() returns false for invalid id', () => {
  assert.strictEqual(svc.isAutoLootEnabled(null), false);
  assert.strictEqual(svc.isAutoLootEnabled(0), false);
  assert.strictEqual(svc.isAutoLootEnabled('abc'), false);
});

run('isAutoLootEnabled() is independent per character', () => {
  svc.enableAutoLoot(1);
  assert.strictEqual(svc.isAutoLootEnabled(1), true);
  assert.strictEqual(svc.isAutoLootEnabled(2), false);
});

// ─── toggleAutoLoot ───────────────────────────────────────────────────────────

run('toggleAutoLoot() enables when disabled', () => {
  const r = svc.toggleAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.enabled, true);
});

run('toggleAutoLoot() disables when enabled', () => {
  svc.enableAutoLoot(1);
  const r = svc.toggleAutoLoot(1);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.enabled, false);
});

run('toggleAutoLoot() fails for invalid characterId', () => {
  const r = svc.toggleAutoLoot(0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

// ─── processAutoLoot - disabled ───────────────────────────────────────────────

run('processAutoLoot() returns AUTO_LOOT_DISABLED when not enabled', () => {
  const r = svc.processAutoLoot(1, 5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.AUTO_LOOT_DISABLED);
  assert.strictEqual(r.collected, false);
});

run('processAutoLoot() fails for invalid characterId', () => {
  const r = svc.processAutoLoot(null, 5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_CHARACTER);
});

run('processAutoLoot() fails for invalid npcId (0)', () => {
  svc.enableAutoLoot(1);
  const r = svc.processAutoLoot(1, 0);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_NPC);
});

run('processAutoLoot() fails for invalid npcId (float)', () => {
  svc.enableAutoLoot(1);
  const r = svc.processAutoLoot(1, 2.5);
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_NPC);
});

run('processAutoLoot() fails for invalid npcId (string)', () => {
  svc.enableAutoLoot(1);
  const r = svc.processAutoLoot(1, '5');
  assert.strictEqual(r.success, false);
  assert.strictEqual(r.error, svc.ERRORS.INVALID_NPC);
});

// ─── processAutoLoot - no loot table ─────────────────────────────────────────

run('processAutoLoot() succeeds with no loot for NPC without a table', () => {
  svc.enableAutoLoot(1);
  // NPC 999 has no loot table registered; generateLoot returns success:true, drops:[]
  const r = svc.processAutoLoot(1, 999);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.collected, true);
  assert.deepStrictEqual(r.drops, []);
  assert.strictEqual(r.currency, 0);
});

// ─── processAutoLoot - with loot table ───────────────────────────────────────

run('processAutoLoot() collects guaranteed loot from NPC table', () => {
  npcLootSvc.registerLootTable({
    npcId: 10,
    guaranteedItems: [{ itemType: 'sword', qty: 1 }],
    currencyMin: 0,
    currencyMax: 0
  });
  svc.enableAutoLoot(1);
  const r = svc.processAutoLoot(1, 10, { rng: () => 0.99 }); // rng > any chance so no extras
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.collected, true);
  assert.ok(r.drops.some(d => d.itemType === 'sword'));
});

run('processAutoLoot() collects currency from NPC table', () => {
  npcLootSvc.registerLootTable({
    npcId: 20,
    currencyMin: 10,
    currencyMax: 10
  });
  svc.enableAutoLoot(5);
  const r = svc.processAutoLoot(5, 20);
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.currency, 10);
});

run('processAutoLoot() respects luckMultiplier option', () => {
  npcLootSvc.registerLootTable({
    npcId: 30,
    entries: [{ itemType: 'potion', chance: 0.5, minQty: 1, maxQty: 1 }]
  });
  svc.enableAutoLoot(1);
  // With luckMultiplier=2 and rng=0.9, adjusted chance=1.0, so potion always drops
  const r = svc.processAutoLoot(1, 30, { rng: () => 0.9, luckMultiplier: 2 });
  assert.strictEqual(r.success, true);
  assert.ok(r.drops.some(d => d.itemType === 'potion'));
});

run('processAutoLoot() returns message string', () => {
  npcLootSvc.registerLootTable({
    npcId: 40,
    guaranteedItems: [{ itemType: 'shield', qty: 2 }]
  });
  svc.enableAutoLoot(1);
  const r = svc.processAutoLoot(1, 40);
  assert.strictEqual(typeof r.message, 'string');
  assert.ok(r.message.length > 0);
});

// ─── formatLootMessage ────────────────────────────────────────────────────────

run('formatLootMessage() returns "nothing to collect" for empty drops/currency', () => {
  const msg = svc.formatLootMessage([], 0);
  assert.ok(msg.includes('nothing'));
});

run('formatLootMessage() includes item type and qty', () => {
  const msg = svc.formatLootMessage([{ itemType: 'helmet', qty: 1 }], 0);
  assert.ok(msg.includes('helmet'));
  assert.ok(msg.includes('x1'));
});

run('formatLootMessage() includes multiple items', () => {
  const msg = svc.formatLootMessage(
    [{ itemType: 'sword', qty: 1 }, { itemType: 'potion', qty: 3 }], 0
  );
  assert.ok(msg.includes('sword'));
  assert.ok(msg.includes('potion'));
});

run('formatLootMessage() includes currency', () => {
  const msg = svc.formatLootMessage([], 50);
  assert.ok(msg.includes('50 copper'));
});

run('formatLootMessage() handles null drops array gracefully', () => {
  const msg = svc.formatLootMessage(null, 0);
  assert.strictEqual(typeof msg, 'string');
});

// ─── Events ───────────────────────────────────────────────────────────────────

run('AUTO_LOOT_ENABLED event fires on enableAutoLoot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.AUTO_LOOT_ENABLED, (d) => { fired = d; });
  svc.enableAutoLoot(7);
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 7);
});

run('AUTO_LOOT_DISABLED event fires on disableAutoLoot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.AUTO_LOOT_DISABLED, (d) => { fired = d; });
  svc.enableAutoLoot(8);
  svc.disableAutoLoot(8);
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 8);
});

run('LOOT_COLLECTED event fires on successful processAutoLoot()', () => {
  let fired = null;
  svc.on(svc.EVENTS.LOOT_COLLECTED, (d) => { fired = d; });
  npcLootSvc.registerLootTable({
    npcId: 50,
    guaranteedItems: [{ itemType: 'gem', qty: 1 }]
  });
  svc.enableAutoLoot(3);
  svc.processAutoLoot(3, 50);
  assert.ok(fired !== null);
  assert.strictEqual(fired.characterId, 3);
  assert.strictEqual(fired.npcId, 50);
  assert.ok(Array.isArray(fired.drops));
});

run('LOOT_COLLECTED event does not fire when auto-loot is disabled', () => {
  let fired = false;
  svc.on(svc.EVENTS.LOOT_COLLECTED, () => { fired = true; });
  svc.processAutoLoot(1, 5);
  assert.strictEqual(fired, false);
});

run('off() removes event listener', () => {
  let count = 0;
  const handler = () => { count++; };
  svc.on(svc.EVENTS.AUTO_LOOT_ENABLED, handler);
  svc.enableAutoLoot(1);
  svc.off(svc.EVENTS.AUTO_LOOT_ENABLED, handler);
  svc.enableAutoLoot(2);
  assert.strictEqual(count, 1);
});

// ─── Constants ────────────────────────────────────────────────────────────────

run('ERRORS exports required codes', () => {
  assert.ok(svc.ERRORS.INVALID_CHARACTER);
  assert.ok(svc.ERRORS.INVALID_NPC);
  assert.ok(svc.ERRORS.AUTO_LOOT_DISABLED);
});

run('EVENTS exports required event names', () => {
  assert.ok(svc.EVENTS.AUTO_LOOT_ENABLED);
  assert.ok(svc.EVENTS.AUTO_LOOT_DISABLED);
  assert.ok(svc.EVENTS.LOOT_COLLECTED);
});

console.log('\n=== Done ===\n');
