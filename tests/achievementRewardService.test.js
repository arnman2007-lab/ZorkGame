/**
 * Tests for Achievement Reward Service
 */

const {
  REWARD_TYPES,
  EVENTS,
  CURRENCY_TYPES,
  on,
  off,
  parseRewards,
  applyRewards,
  handleAchievementUnlock,
  grantTitle,
  grantItem,
  grantCurrency,
  getCharacterTitles,
  getCharacterCurrency,
  getCharacterItems,
  reset
} = require('../server/services/achievementRewardService');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ============================================
// Constants
// ============================================

function testConstants() {
  console.log('\n--- Constants ---');
  reset();

  assert(typeof REWARD_TYPES.TITLE === 'string',    'REWARD_TYPES.TITLE defined');
  assert(typeof REWARD_TYPES.ITEM === 'string',     'REWARD_TYPES.ITEM defined');
  assert(typeof REWARD_TYPES.CURRENCY === 'string', 'REWARD_TYPES.CURRENCY defined');
  assert(typeof EVENTS.REWARDS_APPLIED === 'string', 'EVENTS.REWARDS_APPLIED defined');
  assert(Array.isArray(CURRENCY_TYPES), 'CURRENCY_TYPES is array');
  assert(CURRENCY_TYPES.includes('copper'), 'CURRENCY_TYPES has copper');
  assert(CURRENCY_TYPES.includes('silver'), 'CURRENCY_TYPES has silver');
  assert(CURRENCY_TYPES.includes('gold'),   'CURRENCY_TYPES has gold');
}

// ============================================
// parseRewards
// ============================================

function testParseRewards() {
  console.log('\n--- parseRewards ---');
  reset();

  // Null achievement → empty rewards
  let r = parseRewards(null);
  assertEqual(r.titles, [], 'parseRewards: null achievement → empty titles');
  assertEqual(r.items, [], 'parseRewards: null achievement → empty items');
  assertEqual(r.currency, { copper: 0, silver: 0, gold: 0 }, 'parseRewards: null achievement → zero currency');

  // No rewards_json → empty rewards
  r = parseRewards({ id: 1, name: 'Test' });
  assertEqual(r.titles, [], 'parseRewards: missing rewards_json → empty titles');

  // rewards_json as object
  r = parseRewards({
    id: 1,
    rewards_json: {
      titles: ['Hero', 'Slayer'],
      items: [{ itemId: 5, quantity: 2 }],
      currency: { copper: 100, silver: 5, gold: 1 }
    }
  });
  assertEqual(r.titles, ['Hero', 'Slayer'], 'parseRewards: titles parsed');
  assertEqual(r.items, [{ itemId: 5, quantity: 2 }], 'parseRewards: items parsed');
  assertEqual(r.currency, { copper: 100, silver: 5, gold: 1 }, 'parseRewards: currency parsed');

  // rewards_json as JSON string
  r = parseRewards({
    id: 2,
    rewards_json: JSON.stringify({ titles: ['Legend'], items: [], currency: { gold: 2 } })
  });
  assertEqual(r.titles, ['Legend'], 'parseRewards: JSON string titles parsed');
  assertEqual(r.currency.gold, 2, 'parseRewards: JSON string currency.gold = 2');

  // Invalid title entries filtered
  r = parseRewards({ id: 3, rewards_json: { titles: ['Valid', '', 123, null] } });
  assertEqual(r.titles, ['Valid'], 'parseRewards: invalid titles filtered');

  // Items with missing/invalid quantity default to 1
  r = parseRewards({ id: 4, rewards_json: { items: [{ itemId: 10 }] } });
  assertEqual(r.items[0].quantity, 1, 'parseRewards: missing item quantity defaults to 1');

  // Items with invalid itemId filtered
  r = parseRewards({ id: 5, rewards_json: { items: [{ itemId: 0, quantity: 1 }, { itemId: -1, quantity: 1 }, { itemId: 3, quantity: 1 }] } });
  assertEqual(r.items.length, 1, 'parseRewards: invalid itemId filtered');
  assertEqual(r.items[0].itemId, 3, 'parseRewards: valid itemId kept');

  // Negative/zero currency amounts default to 0
  r = parseRewards({ id: 6, rewards_json: { currency: { copper: -50, silver: 0, gold: 1 } } });
  assertEqual(r.currency.copper, 0, 'parseRewards: negative copper → 0');
  assertEqual(r.currency.silver, 0, 'parseRewards: zero silver → 0');
  assertEqual(r.currency.gold, 1, 'parseRewards: positive gold kept');
}

// ============================================
// grantTitle
// ============================================

function testGrantTitle() {
  console.log('\n--- grantTitle ---');
  reset();

  // Invalid characterId
  let r = grantTitle(0, 'Hero');
  assert(r.success === false, 'grantTitle: invalid characterId fails');
  assertEqual(r.error, 'invalid_character', 'grantTitle: invalid_character error');

  // Invalid title
  r = grantTitle(1, '');
  assert(r.success === false, 'grantTitle: empty title fails');
  assertEqual(r.error, 'invalid_title', 'grantTitle: invalid_title error');

  r = grantTitle(1, 123);
  assert(r.success === false, 'grantTitle: numeric title fails');

  // Valid grant
  r = grantTitle(1, 'Hero');
  assert(r.success === true, 'grantTitle: valid grant succeeds');
  assertEqual(r.title, 'Hero', 'grantTitle: returns title name');
  assert(r.alreadyHeld === false, 'grantTitle: first grant alreadyHeld = false');

  // Duplicate grant
  r = grantTitle(1, 'Hero');
  assert(r.success === true, 'grantTitle: duplicate grant succeeds');
  assert(r.alreadyHeld === true, 'grantTitle: duplicate alreadyHeld = true');

  // Different character independent
  r = grantTitle(2, 'Hero');
  assert(r.success === true, 'grantTitle: different character succeeds');
  assert(r.alreadyHeld === false, 'grantTitle: different character not already held');

  // Title trimmed
  r = grantTitle(3, '  Legend  ');
  assertEqual(r.title, 'Legend', 'grantTitle: title is trimmed');
}

// ============================================
// grantItem
// ============================================

function testGrantItem() {
  console.log('\n--- grantItem ---');
  reset();

  // Invalid characterId
  let r = grantItem(0, { itemId: 1, quantity: 1 });
  assert(r.success === false, 'grantItem: invalid characterId fails');
  assertEqual(r.error, 'invalid_character', 'grantItem: invalid_character error');

  // Invalid item
  r = grantItem(1, null);
  assert(r.success === false, 'grantItem: null item fails');
  assertEqual(r.error, 'invalid_item', 'grantItem: invalid_item error');

  r = grantItem(1, { itemId: 0, quantity: 1 });
  assert(r.success === false, 'grantItem: itemId 0 fails');

  r = grantItem(1, { itemId: -5, quantity: 1 });
  assert(r.success === false, 'grantItem: negative itemId fails');

  // Valid grant
  r = grantItem(1, { itemId: 10, quantity: 3 });
  assert(r.success === true, 'grantItem: valid grant succeeds');
  assertEqual(r.itemId, 10, 'grantItem: returns itemId');
  assertEqual(r.quantity, 3, 'grantItem: returns quantity');

  // Missing quantity defaults to 1
  r = grantItem(1, { itemId: 20 });
  assert(r.success === true, 'grantItem: missing quantity succeeds');
  assertEqual(r.quantity, 1, 'grantItem: missing quantity defaults to 1');

  // Multiple items for same character
  r = grantItem(1, { itemId: 5, quantity: 1 });
  const items = getCharacterItems(1);
  assert(items.items.length === 3, 'grantItem: multiple grants accumulate');
}

// ============================================
// grantCurrency
// ============================================

function testGrantCurrency() {
  console.log('\n--- grantCurrency ---');
  reset();

  // Invalid characterId
  let r = grantCurrency(0, { copper: 100 });
  assert(r.success === false, 'grantCurrency: invalid characterId fails');
  assertEqual(r.error, 'invalid_character', 'grantCurrency: invalid_character error');

  // Invalid currency object
  r = grantCurrency(1, null);
  assert(r.success === false, 'grantCurrency: null currency fails');
  assertEqual(r.error, 'invalid_currency', 'grantCurrency: invalid_currency error');

  r = grantCurrency(1, 'string');
  assert(r.success === false, 'grantCurrency: string currency fails');

  // Valid grant
  r = grantCurrency(1, { copper: 500, silver: 10, gold: 2 });
  assert(r.success === true, 'grantCurrency: valid grant succeeds');
  assertEqual(r.granted, { copper: 500, silver: 10, gold: 2 }, 'grantCurrency: granted matches');
  assertEqual(r.totalCurrency, { copper: 500, silver: 10, gold: 2 }, 'grantCurrency: totalCurrency correct');

  // Accumulates
  r = grantCurrency(1, { copper: 100 });
  assertEqual(r.totalCurrency.copper, 600, 'grantCurrency: copper accumulates');
  assertEqual(r.totalCurrency.silver, 10, 'grantCurrency: silver unchanged');

  // Zero/negative amounts ignored
  r = grantCurrency(2, { copper: 0, silver: -5, gold: 1 });
  assert(r.success === true, 'grantCurrency: zero/negative amounts ignored');
  assertEqual(r.granted, { copper: 0, silver: 0, gold: 1 }, 'grantCurrency: only positive gold granted');
  assertEqual(r.totalCurrency.copper, 0, 'grantCurrency: copper stays 0');
  assertEqual(r.totalCurrency.gold, 1, 'grantCurrency: gold = 1');
}

// ============================================
// applyRewards
// ============================================

function testApplyRewards() {
  console.log('\n--- applyRewards ---');
  reset();

  // Invalid characterId
  let r = applyRewards(0, { id: 1, rewards_json: {} });
  assert(r.success === false, 'applyRewards: invalid characterId fails');
  assertEqual(r.error, 'invalid_character', 'applyRewards: invalid_character error');

  // Invalid achievement
  r = applyRewards(1, null);
  assert(r.success === false, 'applyRewards: null achievement fails');
  assertEqual(r.error, 'invalid_achievement', 'applyRewards: invalid_achievement error');

  // Achievement with no rewards_json
  r = applyRewards(1, { id: 1, name: 'Empty' });
  assert(r.success === true, 'applyRewards: achievement with no rewards_json succeeds');
  assertEqual(r.rewards.titles, [], 'applyRewards: no titles granted');
  assertEqual(r.rewards.items, [], 'applyRewards: no items granted');
  assert(r.rewards.currency === null, 'applyRewards: no currency granted');

  // Full rewards
  const achievement = {
    id: 10,
    name: 'Dragon Slayer',
    rewards_json: {
      titles: ['Dragon Slayer', 'Hero'],
      items: [{ itemId: 55, quantity: 1 }, { itemId: 56, quantity: 3 }],
      currency: { copper: 1000, silver: 5, gold: 1 }
    }
  };

  r = applyRewards(2, achievement);
  assert(r.success === true, 'applyRewards: full rewards succeeds');
  assertEqual(r.rewards.titles, ['Dragon Slayer', 'Hero'], 'applyRewards: titles granted');
  assertEqual(r.rewards.items, [{ itemId: 55, quantity: 1 }, { itemId: 56, quantity: 3 }], 'applyRewards: items granted');
  assert(r.rewards.currency !== null, 'applyRewards: currency granted');

  // Verify state updated
  const titles = getCharacterTitles(2);
  assert(titles.titles.includes('Dragon Slayer'), 'applyRewards: Dragon Slayer title in state');
  assert(titles.titles.includes('Hero'), 'applyRewards: Hero title in state');

  const items = getCharacterItems(2);
  assertEqual(items.items.length, 2, 'applyRewards: 2 items in state');

  const currency = getCharacterCurrency(2);
  assertEqual(currency.currency.copper, 1000, 'applyRewards: copper in state');

  // Duplicate titles not re-applied
  r = applyRewards(2, achievement);
  assert(r.success === true, 'applyRewards: re-apply succeeds');
  assertEqual(r.rewards.titles, [], 'applyRewards: already-held titles not in granted list');
}

// ============================================
// handleAchievementUnlock
// ============================================

function testHandleAchievementUnlock() {
  console.log('\n--- handleAchievementUnlock ---');
  reset();

  // Invalid event
  let r = handleAchievementUnlock(null, () => null);
  assert(r.success === false, 'handleAchievementUnlock: null event fails');
  assertEqual(r.error, 'invalid_event', 'handleAchievementUnlock: invalid_event error');

  r = handleAchievementUnlock({ characterId: 0, achievementId: 1 }, () => null);
  assert(r.success === false, 'handleAchievementUnlock: invalid characterId fails');

  // Achievement not found → empty rewards
  r = handleAchievementUnlock({ characterId: 1, achievementId: 99 }, () => null);
  assert(r.success === true, 'handleAchievementUnlock: missing achievement succeeds');
  assertEqual(r.rewards.titles, [], 'handleAchievementUnlock: no titles for missing achievement');
  assertEqual(r.rewards.items, [], 'handleAchievementUnlock: no items for missing achievement');

  // No getter function → empty rewards
  r = handleAchievementUnlock({ characterId: 1, achievementId: 1 }, null);
  assert(r.success === true, 'handleAchievementUnlock: null getter succeeds');

  // Valid achievement with rewards
  const getAchievement = (id) => ({
    id,
    name: 'First Kill',
    rewards_json: {
      titles: ['Killer'],
      items: [{ itemId: 1, quantity: 1 }],
      currency: { copper: 50 }
    }
  });

  r = handleAchievementUnlock({ characterId: 5, achievementId: 1 }, getAchievement);
  assert(r.success === true, 'handleAchievementUnlock: valid achievement applies rewards');
  assertEqual(r.rewards.titles, ['Killer'], 'handleAchievementUnlock: title granted');
  assertEqual(r.rewards.items, [{ itemId: 1, quantity: 1 }], 'handleAchievementUnlock: item granted');
  assert(r.rewards.currency !== null, 'handleAchievementUnlock: currency granted');

  // Verify state
  const titles = getCharacterTitles(5);
  assert(titles.titles.includes('Killer'), 'handleAchievementUnlock: title in state');
  const currency = getCharacterCurrency(5);
  assertEqual(currency.currency.copper, 50, 'handleAchievementUnlock: copper in state');
}

// ============================================
// Retrieval functions
// ============================================

function testRetrieval() {
  console.log('\n--- Retrieval ---');
  reset();

  // getCharacterTitles - invalid
  let r = getCharacterTitles(0);
  assert(r.success === false, 'getCharacterTitles: invalid characterId fails');

  // getCharacterTitles - no titles
  r = getCharacterTitles(1);
  assert(r.success === true, 'getCharacterTitles: no titles returns success');
  assertEqual(r.titles, [], 'getCharacterTitles: empty array for no titles');

  // getCharacterTitles - with titles
  grantTitle(1, 'Wizard');
  grantTitle(1, 'Archmage');
  r = getCharacterTitles(1);
  assert(r.titles.includes('Wizard'),   'getCharacterTitles: Wizard included');
  assert(r.titles.includes('Archmage'), 'getCharacterTitles: Archmage included');

  // getCharacterCurrency - invalid
  r = getCharacterCurrency(0);
  assert(r.success === false, 'getCharacterCurrency: invalid characterId fails');

  // getCharacterCurrency - no currency
  r = getCharacterCurrency(2);
  assert(r.success === true, 'getCharacterCurrency: no currency returns success');
  assertEqual(r.currency, { copper: 0, silver: 0, gold: 0 }, 'getCharacterCurrency: zeros for no currency');

  // getCharacterCurrency - after grant
  grantCurrency(2, { gold: 3 });
  r = getCharacterCurrency(2);
  assertEqual(r.currency.gold, 3, 'getCharacterCurrency: gold = 3 after grant');

  // getCharacterItems - invalid
  r = getCharacterItems(0);
  assert(r.success === false, 'getCharacterItems: invalid characterId fails');

  // getCharacterItems - no items
  r = getCharacterItems(3);
  assert(r.success === true, 'getCharacterItems: no items returns success');
  assertEqual(r.items, [], 'getCharacterItems: empty array for no items');

  // getCharacterItems - after grant
  grantItem(3, { itemId: 7, quantity: 2 });
  r = getCharacterItems(3);
  assertEqual(r.items.length, 1, 'getCharacterItems: 1 item after grant');
  assertEqual(r.items[0], { itemId: 7, quantity: 2 }, 'getCharacterItems: correct item data');
}

// ============================================
// Event System
// ============================================

function testEvents() {
  console.log('\n--- Events ---');
  reset();

  const events = [];
  on(EVENTS.REWARDS_APPLIED, (d) => events.push(d));

  applyRewards(1, {
    id: 1,
    rewards_json: { titles: ['Test'], currency: { copper: 10 } }
  });

  assert(events.length === 1, 'Events: REWARDS_APPLIED fires on applyRewards');
  assertEqual(events[0].characterId, 1, 'Events: REWARDS_APPLIED has characterId');
  assertEqual(events[0].achievementId, 1, 'Events: REWARDS_APPLIED has achievementId');
  assert(Array.isArray(events[0].rewards.titles), 'Events: REWARDS_APPLIED has rewards.titles');

  // off() removes listener
  const extra = [];
  const listener = (d) => extra.push(d);
  on(EVENTS.REWARDS_APPLIED, listener);
  off(EVENTS.REWARDS_APPLIED, listener);
  applyRewards(1, { id: 2, rewards_json: { titles: ['New'] } });
  assert(extra.length === 0, 'Events: off() removes listener');

  // Throwing listener does not break others
  reset();
  const safe = [];
  on(EVENTS.REWARDS_APPLIED, () => { throw new Error('boom'); });
  on(EVENTS.REWARDS_APPLIED, (d) => safe.push(d));
  applyRewards(1, { id: 3, rewards_json: { titles: ['Safe'] } });
  assert(safe.length === 1, 'Events: throwing listener does not break others');
}

// ============================================
// reset()
// ============================================

function testReset() {
  console.log('\n--- reset ---');
  grantTitle(1, 'Test');
  grantCurrency(1, { gold: 10 });
  grantItem(1, { itemId: 1 });
  reset();

  assertEqual(getCharacterTitles(1).titles, [], 'reset: clears titles');
  assertEqual(getCharacterCurrency(1).currency, { copper: 0, silver: 0, gold: 0 }, 'reset: clears currency');
  assertEqual(getCharacterItems(1).items, [], 'reset: clears items');
}

// ============================================
// Run all tests
// ============================================

testConstants();
testParseRewards();
testGrantTitle();
testGrantItem();
testGrantCurrency();
testApplyRewards();
testHandleAchievementUnlock();
testRetrieval();
testEvents();
testReset();

console.log(`\n================================`);
console.log(`Achievement Reward Service Tests`);
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log(`================================`);

if (failed > 0) process.exit(1);
