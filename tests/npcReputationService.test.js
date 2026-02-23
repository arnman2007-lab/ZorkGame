/**
 * Tests for NPC Reputation Tracking Service
 * Tests: STANDING, getStanding, registerNpcFaction, getNpcFaction,
 *        getNpcReputation, setNpcReputation, adjustNpcReputation,
 *        getFactionReputation, setFactionReputation, adjustFactionReputation,
 *        getNpcStanding, getFactionStanding, isFriendly, isHostile, isKillOnSight,
 *        getReputationHistory, formatNpcReputation, formatFactionReputation, formatReputationSummary
 */

const svc = require('../server/services/npcReputationService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

function reset() { svc.reset(); }

console.log('\n=== NPC Reputation Service Tests ===\n');

// ==========================================
// Exports
// ==========================================
console.log('--- Export Tests ---');

test('exports STANDING constants', () => {
  const s = svc.STANDING;
  assertEqual(s.HATED, 'hated');
  assertEqual(s.HOSTILE, 'hostile');
  assertEqual(s.UNFRIENDLY, 'unfriendly');
  assertEqual(s.NEUTRAL, 'neutral');
  assertEqual(s.FRIENDLY, 'friendly');
  assertEqual(s.HONORED, 'honored');
  assertEqual(s.REVERED, 'revered');
  assertEqual(s.EXALTED, 'exalted');
});

test('exports CHANGE_REASON constants', () => {
  const r = svc.CHANGE_REASON;
  assertEqual(r.QUEST_COMPLETE, 'quest_complete');
  assertEqual(r.QUEST_ABANDON, 'quest_abandon');
  assertEqual(r.TRADE, 'trade');
  assertEqual(r.COMBAT_WIN, 'combat_win');
  assertEqual(r.GIFT, 'gift');
  assertEqual(r.THEFT, 'theft');
});

test('exports MIN_REPUTATION and MAX_REPUTATION', () => {
  assertEqual(svc.MIN_REPUTATION, -1000);
  assertEqual(svc.MAX_REPUTATION, 1000);
});

test('exports required functions', () => {
  const fns = [
    'getStanding', 'registerNpcFaction', 'getNpcFaction',
    'getNpcReputation', 'setNpcReputation', 'adjustNpcReputation',
    'getFactionReputation', 'setFactionReputation', 'adjustFactionReputation',
    'getNpcStanding', 'getFactionStanding',
    'isFriendly', 'isHostile', 'isKillOnSight',
    'getReputationHistory',
    'formatNpcReputation', 'formatFactionReputation', 'formatReputationSummary',
    'on', 'off', 'reset'
  ];
  for (const fn of fns) {
    assert(typeof svc[fn] === 'function', `Missing: ${fn}`);
  }
});

// ==========================================
// getStanding
// ==========================================
console.log('\n--- getStanding Tests ---');

test('returns exalted for 900+', () => {
  assertEqual(svc.getStanding(900), 'exalted');
  assertEqual(svc.getStanding(1000), 'exalted');
  assertEqual(svc.getStanding(901), 'exalted');
});

test('returns revered for 750 to 899', () => {
  assertEqual(svc.getStanding(750), 'revered');
  assertEqual(svc.getStanding(800), 'revered');
  assertEqual(svc.getStanding(899), 'revered');
});

test('returns honored for 500 to 749', () => {
  assertEqual(svc.getStanding(500), 'honored');
  assertEqual(svc.getStanding(600), 'honored');
  assertEqual(svc.getStanding(749), 'honored');
});

test('returns friendly for 100 to 499', () => {
  assertEqual(svc.getStanding(100), 'friendly');
  assertEqual(svc.getStanding(250), 'friendly');
  assertEqual(svc.getStanding(499), 'friendly');
});

test('returns neutral for -99 to 99', () => {
  assertEqual(svc.getStanding(0), 'neutral');
  assertEqual(svc.getStanding(99), 'neutral');
  assertEqual(svc.getStanding(-99), 'neutral');
});

test('returns unfriendly for -499 to -100', () => {
  assertEqual(svc.getStanding(-100), 'unfriendly');
  assertEqual(svc.getStanding(-300), 'unfriendly');
  assertEqual(svc.getStanding(-499), 'unfriendly');
});

test('returns hostile for -749 to -500', () => {
  assertEqual(svc.getStanding(-500), 'hostile');
  assertEqual(svc.getStanding(-600), 'hostile');
  assertEqual(svc.getStanding(-749), 'hostile');
});

test('returns hated for -750 and below', () => {
  assertEqual(svc.getStanding(-750), 'hated');
  assertEqual(svc.getStanding(-900), 'hated');
  assertEqual(svc.getStanding(-1000), 'hated');
});

// ==========================================
// NPC faction
// ==========================================
console.log('\n--- NPC Faction Tests ---');

test('registerNpcFaction registers NPC to faction', () => {
  reset();
  const result = svc.registerNpcFaction('npc1', 'townguards');
  assert(result);
  assertEqual(svc.getNpcFaction('npc1'), 'townguards');
});

test('getNpcFaction returns null for unregistered NPC', () => {
  reset();
  assertEqual(svc.getNpcFaction('unknown'), null);
});

test('registerNpcFaction returns false for missing npcId', () => {
  reset();
  const result = svc.registerNpcFaction(null, 'faction1');
  assert(!result);
});

test('registerNpcFaction returns false for missing factionId', () => {
  reset();
  const result = svc.registerNpcFaction('npc1', null);
  assert(!result);
});

// ==========================================
// getNpcReputation
// ==========================================
console.log('\n--- getNpcReputation Tests ---');

test('returns 0 for unknown character-NPC pair', () => {
  reset();
  assertEqual(svc.getNpcReputation('char1', 'npc1'), 0);
});

test('returns stored reputation value', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 250);
  assertEqual(svc.getNpcReputation('char1', 'npc1'), 250);
});

// ==========================================
// setNpcReputation
// ==========================================
console.log('\n--- setNpcReputation Tests ---');

test('sets reputation value', () => {
  reset();
  const result = svc.setNpcReputation('char1', 'npc1', 300);
  assert(result.success);
  assertEqual(result.value, 300);
  assertEqual(result.standing, 'friendly');
});

test('clamps value to MAX_REPUTATION', () => {
  reset();
  const result = svc.setNpcReputation('char1', 'npc1', 9999);
  assert(result.success);
  assertEqual(result.value, 1000);
});

test('clamps value to MIN_REPUTATION', () => {
  reset();
  const result = svc.setNpcReputation('char1', 'npc1', -9999);
  assert(result.success);
  assertEqual(result.value, -1000);
});

test('returns error for missing characterId', () => {
  reset();
  const result = svc.setNpcReputation(null, 'npc1', 100);
  assert(!result.success);
});

test('returns error for missing npcId', () => {
  reset();
  const result = svc.setNpcReputation('char1', null, 100);
  assert(!result.success);
});

test('returns error for non-numeric value', () => {
  reset();
  const result = svc.setNpcReputation('char1', 'npc1', 'high');
  assert(!result.success);
});

test('includes standing in result', () => {
  reset();
  const result = svc.setNpcReputation('char1', 'npc1', 600);
  assertEqual(result.standing, 'honored');
});

// ==========================================
// adjustNpcReputation
// ==========================================
console.log('\n--- adjustNpcReputation Tests ---');

test('increases reputation by positive amount', () => {
  reset();
  const result = svc.adjustNpcReputation('char1', 'npc1', 150);
  assert(result.success);
  assertEqual(result.newValue, 150);
  assertEqual(result.oldValue, 0);
});

test('decreases reputation by negative amount', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 200);
  const result = svc.adjustNpcReputation('char1', 'npc1', -100);
  assert(result.success);
  assertEqual(result.oldValue, 200);
  assertEqual(result.newValue, 100);
});

test('clamps at MAX_REPUTATION', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 950);
  const result = svc.adjustNpcReputation('char1', 'npc1', 200);
  assertEqual(result.newValue, 1000);
});

test('clamps at MIN_REPUTATION', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -950);
  const result = svc.adjustNpcReputation('char1', 'npc1', -200);
  assertEqual(result.newValue, -1000);
});

test('detects standing change', () => {
  reset();
  const result = svc.adjustNpcReputation('char1', 'npc1', 150);
  assert(result.standingChanged);
  assertEqual(result.oldStanding, 'neutral');
  assertEqual(result.newStanding, 'friendly');
});

test('no standing change when same tier', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 200);
  const result = svc.adjustNpcReputation('char1', 'npc1', 50);
  assert(!result.standingChanged);
});

test('returns error for missing characterId', () => {
  reset();
  const result = svc.adjustNpcReputation(null, 'npc1', 50);
  assert(!result.success);
});

test('returns error for non-numeric amount', () => {
  reset();
  const result = svc.adjustNpcReputation('char1', 'npc1', 'a lot');
  assert(!result.success);
});

test('faction bleed-through on NPC reputation change', () => {
  reset();
  svc.registerNpcFaction('npc1', 'guild1');
  svc.adjustNpcReputation('char1', 'npc1', 100, svc.CHANGE_REASON.QUEST_COMPLETE);
  // 25% bleed-through: 100 * 0.25 = 25
  assertEqual(svc.getFactionReputation('char1', 'guild1'), 25);
});

test('faction bleed-through on negative reputation change', () => {
  reset();
  svc.registerNpcFaction('npc1', 'guild1');
  svc.adjustNpcReputation('char1', 'npc1', -100, svc.CHANGE_REASON.THEFT);
  // 25% bleed-through: -100 * 0.25 = -25
  assertEqual(svc.getFactionReputation('char1', 'guild1'), -25);
});

test('no faction bleed-through for NPC without faction', () => {
  reset();
  svc.adjustNpcReputation('char1', 'npc_no_faction', 100);
  // No faction registered, so faction reputations should be empty
  assertEqual(svc.getFactionReputation('char1', 'any_faction'), 0);
});

// ==========================================
// Faction reputation
// ==========================================
console.log('\n--- Faction Reputation Tests ---');

test('getFactionReputation returns 0 for unknown', () => {
  reset();
  assertEqual(svc.getFactionReputation('char1', 'faction1'), 0);
});

test('setFactionReputation sets value', () => {
  reset();
  const result = svc.setFactionReputation('char1', 'faction1', 400);
  assert(result.success);
  assertEqual(result.value, 400);
  assertEqual(result.standing, 'friendly');
});

test('adjustFactionReputation increases value', () => {
  reset();
  svc.setFactionReputation('char1', 'faction1', 100);
  const result = svc.adjustFactionReputation('char1', 'faction1', 150);
  assert(result.success);
  assertEqual(result.newValue, 250);
});

test('adjustFactionReputation detects standing change', () => {
  reset();
  const result = svc.adjustFactionReputation('char1', 'faction1', 600);
  assert(result.standingChanged);
  assertEqual(result.newStanding, 'honored');
});

test('setFactionReputation clamps at bounds', () => {
  reset();
  const r1 = svc.setFactionReputation('char1', 'faction1', 5000);
  assertEqual(r1.value, 1000);
  const r2 = svc.setFactionReputation('char1', 'faction1', -5000);
  assertEqual(r2.value, -1000);
});

test('setFactionReputation returns error for missing factionId', () => {
  reset();
  const result = svc.setFactionReputation('char1', null, 100);
  assert(!result.success);
});

// ==========================================
// Standing queries
// ==========================================
console.log('\n--- Standing Query Tests ---');

test('getNpcStanding returns correct standing', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 750);
  assertEqual(svc.getNpcStanding('char1', 'npc1'), 'revered');
});

test('getFactionStanding returns correct standing', () => {
  reset();
  svc.setFactionReputation('char1', 'faction1', -200);
  assertEqual(svc.getFactionStanding('char1', 'faction1'), 'unfriendly');
});

test('isFriendly returns true at 100+', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 100);
  assert(svc.isFriendly('char1', 'npc1'));
});

test('isFriendly returns false below 100', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 99);
  assert(!svc.isFriendly('char1', 'npc1'));
});

test('isHostile returns true at -500 and below', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -500);
  assert(svc.isHostile('char1', 'npc1'));
});

test('isHostile returns false above -500', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -499);
  assert(!svc.isHostile('char1', 'npc1'));
});

test('isKillOnSight returns true at -750 and below', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -750);
  assert(svc.isKillOnSight('char1', 'npc1'));
});

test('isKillOnSight returns false above -750', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -749);
  assert(!svc.isKillOnSight('char1', 'npc1'));
});

test('new character is not hostile or kill-on-sight with any NPC', () => {
  reset();
  assert(!svc.isHostile('new_char', 'npc1'));
  assert(!svc.isKillOnSight('new_char', 'npc1'));
});

// ==========================================
// Reputation history
// ==========================================
console.log('\n--- Reputation History Tests ---');

test('getReputationHistory returns empty for new pair', () => {
  reset();
  const history = svc.getReputationHistory('char1', 'npc1');
  assert(Array.isArray(history));
  assertEqual(history.length, 0);
});

test('records history on adjustNpcReputation', () => {
  reset();
  svc.adjustNpcReputation('char1', 'npc1', 100, svc.CHANGE_REASON.QUEST_COMPLETE);
  const history = svc.getReputationHistory('char1', 'npc1');
  assertEqual(history.length, 1);
  assertEqual(history[0].amount, 100);
  assertEqual(history[0].reason, svc.CHANGE_REASON.QUEST_COMPLETE);
  assert(history[0].timestamp > 0);
});

test('history includes old and new values', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 50);
  svc.adjustNpcReputation('char1', 'npc1', 100);
  const history = svc.getReputationHistory('char1', 'npc1');
  assertEqual(history[0].oldValue, 50);
  assertEqual(history[0].newValue, 150);
});

test('history accumulates multiple changes', () => {
  reset();
  svc.adjustNpcReputation('char1', 'npc1', 50);
  svc.adjustNpcReputation('char1', 'npc1', -25);
  svc.adjustNpcReputation('char1', 'npc1', 75);
  const history = svc.getReputationHistory('char1', 'npc1');
  assertEqual(history.length, 3);
});

test('history respects limit parameter', () => {
  reset();
  for (let i = 0; i < 25; i++) {
    svc.adjustNpcReputation('char1', 'npc1', 1);
  }
  const history = svc.getReputationHistory('char1', 'npc1', 10);
  assertEqual(history.length, 10);
});

// ==========================================
// Formatting
// ==========================================
console.log('\n--- Formatting Tests ---');

test('formatNpcReputation for positive reputation', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 300);
  const formatted = svc.formatNpcReputation('char1', 'npc1', 'Blacksmith');
  assert(formatted.includes('Blacksmith'));
  assert(formatted.includes('friendly'));
  assert(formatted.includes('+300'));
});

test('formatNpcReputation for negative reputation', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -600);
  const formatted = svc.formatNpcReputation('char1', 'npc1', 'Guard');
  assert(formatted.includes('Guard'));
  assert(formatted.includes('hostile'));
  assert(formatted.includes('-600'));
});

test('formatNpcReputation uses default NPC name', () => {
  reset();
  const formatted = svc.formatNpcReputation('char1', 'npc1');
  assert(formatted.includes('NPC'));
});

test('formatFactionReputation shows faction name and standing', () => {
  reset();
  svc.setFactionReputation('char1', 'townguards', 600);
  const formatted = svc.formatFactionReputation('char1', 'townguards', 'Town Guards');
  assert(formatted.includes('Town Guards'));
  assert(formatted.includes('honored'));
  assert(formatted.includes('+600'));
});

test('formatReputationSummary includes basic info', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 200);
  const formatted = svc.formatReputationSummary('char1', 'npc1', 'Merchant');
  assert(formatted.includes('Merchant'));
  assert(formatted.includes('friendly'));
  assert(formatted.includes('+200'));
});

test('formatReputationSummary includes faction info when available', () => {
  reset();
  svc.registerNpcFaction('npc1', 'guild1');
  svc.setFactionReputation('char1', 'guild1', 150);
  const formatted = svc.formatReputationSummary('char1', 'npc1', 'Guild Member');
  assert(formatted.includes('guild1'));
  assert(formatted.includes('friendly'));
});

test('formatReputationSummary shows effects for high reputation', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 600);
  const formatted = svc.formatReputationSummary('char1', 'npc1', 'Trader');
  assert(formatted.includes('Friendly prices'));
  assert(formatted.includes('special quests'));
});

test('formatReputationSummary shows effects for low reputation', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', -600);
  const formatted = svc.formatReputationSummary('char1', 'npc1', 'Enemy');
  assert(formatted.includes('attack on sight'));
});

// ==========================================
// Event system
// ==========================================
console.log('\n--- Event Tests ---');

test('emits REPUTATION_CHANGED on setNpcReputation', () => {
  reset();
  let fired = false;
  svc.on(svc.REPUTATION_EVENTS.REPUTATION_CHANGED, () => { fired = true; });
  svc.setNpcReputation('char1', 'npc1', 100);
  assert(fired);
});

test('emits STANDING_CHANGED when tier changes', () => {
  reset();
  let standingChangeData = null;
  svc.on(svc.REPUTATION_EVENTS.STANDING_CHANGED, (data) => { standingChangeData = data; });
  svc.adjustNpcReputation('char1', 'npc1', 150); // neutral -> friendly
  assert(standingChangeData !== null);
  assertEqual(standingChangeData.oldStanding, 'neutral');
  assertEqual(standingChangeData.newStanding, 'friendly');
});

test('emits FACTION_REPUTATION_CHANGED on faction change', () => {
  reset();
  let fired = false;
  svc.on(svc.REPUTATION_EVENTS.FACTION_REPUTATION_CHANGED, () => { fired = true; });
  svc.adjustFactionReputation('char1', 'faction1', 100);
  assert(fired);
});

test('off removes event listener', () => {
  reset();
  let count = 0;
  const handler = () => count++;
  svc.on(svc.REPUTATION_EVENTS.REPUTATION_CHANGED, handler);
  svc.setNpcReputation('char1', 'npc1', 100);
  svc.off(svc.REPUTATION_EVENTS.REPUTATION_CHANGED, handler);
  svc.setNpcReputation('char1', 'npc1', 200);
  assertEqual(count, 1);
});

// ==========================================
// Integration scenarios
// ==========================================
console.log('\n--- Integration Tests ---');

test('complete reputation flow: quest completion builds reputation', () => {
  reset();
  const charId = 'player1';
  const npcId = 'questgiver1';
  const factionId = 'mages_guild';

  svc.registerNpcFaction(npcId, factionId);

  // Initial state
  assertEqual(svc.getNpcReputation(charId, npcId), 0);
  assertEqual(svc.getNpcStanding(charId, npcId), 'neutral');

  // Complete a quest (+200 rep)
  svc.adjustNpcReputation(charId, npcId, 200, svc.CHANGE_REASON.QUEST_COMPLETE);
  assertEqual(svc.getNpcStanding(charId, npcId), 'friendly');
  assert(svc.isFriendly(charId, npcId));

  // Faction gets 25% bleed-through
  assertEqual(svc.getFactionReputation(charId, factionId), 50);

  // Another quest (+300 rep)
  svc.adjustNpcReputation(charId, npcId, 300, svc.CHANGE_REASON.QUEST_COMPLETE);
  assertEqual(svc.getNpcStanding(charId, npcId), 'honored');

  // Check history
  const history = svc.getReputationHistory(charId, npcId);
  assertEqual(history.length, 2);
});

test('theft decreases reputation to hostile', () => {
  reset();
  svc.adjustNpcReputation('char1', 'shopkeeper1', -600, svc.CHANGE_REASON.THEFT);
  assert(svc.isHostile('char1', 'shopkeeper1'));
  assert(!svc.isKillOnSight('char1', 'shopkeeper1'));

  svc.adjustNpcReputation('char1', 'shopkeeper1', -200, svc.CHANGE_REASON.THEFT);
  assert(svc.isKillOnSight('char1', 'shopkeeper1'));
});

test('multiple characters have independent reputations', () => {
  reset();
  svc.setNpcReputation('char1', 'npc1', 500);
  svc.setNpcReputation('char2', 'npc1', -300);
  assertEqual(svc.getNpcStanding('char1', 'npc1'), 'honored');
  assertEqual(svc.getNpcStanding('char2', 'npc1'), 'unfriendly');
});

test('reset clears all state', () => {
  svc.setNpcReputation('charX', 'npcX', 500);
  svc.setFactionReputation('charX', 'factionX', 300);
  svc.registerNpcFaction('npcX', 'factionX');
  svc.reset();
  assertEqual(svc.getNpcReputation('charX', 'npcX'), 0);
  assertEqual(svc.getFactionReputation('charX', 'factionX'), 0);
  assertEqual(svc.getNpcFaction('npcX'), null);
});

// ==========================================
// Summary
// ==========================================
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);

if (failed > 0) {
  process.exit(1);
}
