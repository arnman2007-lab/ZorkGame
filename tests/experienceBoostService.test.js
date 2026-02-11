/**
 * Experience Boost Service Tests
 * Tests for experience boost items and buffs system
 */

// Test counters
let passed = 0;
let failed = 0;

// Simple test function
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    Error: ${error.message}`);
  }
}

// Assertion helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// ============================================
// Import module
// ============================================

const experienceBoostService = require('../server/services/experienceBoostService');

// ============================================
// Test Suite
// ============================================

console.log('\n=== Experience Boost Service Tests ===\n');

// ============================================
// Module Exports Tests
// ============================================

console.log('Module Exports:');

test('exports BOOST_TYPES constant', () => {
  assert(experienceBoostService.BOOST_TYPES, 'BOOST_TYPES should be exported');
  assert(experienceBoostService.BOOST_TYPES.SCROLL === 'scroll', 'SCROLL should be "scroll"');
  assert(experienceBoostService.BOOST_TYPES.POTION === 'potion', 'POTION should be "potion"');
  assert(experienceBoostService.BOOST_TYPES.BUFF === 'buff', 'BUFF should be "buff"');
  assert(experienceBoostService.BOOST_TYPES.ITEM === 'item', 'ITEM should be "item"');
  assert(experienceBoostService.BOOST_TYPES.EVENT === 'event', 'EVENT should be "event"');
  assert(experienceBoostService.BOOST_TYPES.VIP === 'vip', 'VIP should be "vip"');
});

test('exports BOOST_TIERS constant', () => {
  assert(experienceBoostService.BOOST_TIERS, 'BOOST_TIERS should be exported');
  assert(experienceBoostService.BOOST_TIERS.minor, 'minor tier should exist');
  assert(experienceBoostService.BOOST_TIERS.lesser, 'lesser tier should exist');
  assert(experienceBoostService.BOOST_TIERS.standard, 'standard tier should exist');
  assert(experienceBoostService.BOOST_TIERS.greater, 'greater tier should exist');
  assert(experienceBoostService.BOOST_TIERS.superior, 'superior tier should exist');
  assert(experienceBoostService.BOOST_TIERS.legendary, 'legendary tier should exist');
});

test('exports EXP_BOOST_ITEMS constant', () => {
  assert(experienceBoostService.EXP_BOOST_ITEMS, 'EXP_BOOST_ITEMS should be exported');
  assert(Object.keys(experienceBoostService.EXP_BOOST_ITEMS).length > 0, 'Should have boost items defined');
});

test('exports STACKING_RULES constant', () => {
  assert(experienceBoostService.STACKING_RULES, 'STACKING_RULES should be exported');
  assert(experienceBoostService.STACKING_RULES.maxTotalBonus !== undefined, 'maxTotalBonus should be defined');
  assert(experienceBoostService.STACKING_RULES.typeStacking, 'typeStacking should be defined');
});

test('exports boost tier functions', () => {
  assert(typeof experienceBoostService.getBoostTier === 'function', 'getBoostTier should be a function');
  assert(typeof experienceBoostService.getExpBoostItem === 'function', 'getExpBoostItem should be a function');
  assert(typeof experienceBoostService.getAllExpBoostItems === 'function', 'getAllExpBoostItems should be a function');
  assert(typeof experienceBoostService.isExpBoostItem === 'function', 'isExpBoostItem should be a function');
});

test('exports active boost management functions', () => {
  assert(typeof experienceBoostService.getActiveBoosts === 'function', 'getActiveBoosts should be a function');
  assert(typeof experienceBoostService.applyBoost === 'function', 'applyBoost should be a function');
  assert(typeof experienceBoostService.removeBoost === 'function', 'removeBoost should be a function');
  assert(typeof experienceBoostService.removeBoostsByType === 'function', 'removeBoostsByType should be a function');
  assert(typeof experienceBoostService.clearAllBoosts === 'function', 'clearAllBoosts should be a function');
  assert(typeof experienceBoostService.cleanupExpiredBoosts === 'function', 'cleanupExpiredBoosts should be a function');
});

test('exports multiplier calculation functions', () => {
  assert(typeof experienceBoostService.calculateExpBoostMultiplier === 'function', 'calculateExpBoostMultiplier should be a function');
  assert(typeof experienceBoostService.getExpBoostBonusForCharacter === 'function', 'getExpBoostBonusForCharacter should be a function');
});

test('exports item use functions', () => {
  assert(typeof experienceBoostService.useExpBoostItem === 'function', 'useExpBoostItem should be a function');
  assert(typeof experienceBoostService.registerEquippedExpBoostItem === 'function', 'registerEquippedExpBoostItem should be a function');
  assert(typeof experienceBoostService.unregisterEquippedExpBoostItem === 'function', 'unregisterEquippedExpBoostItem should be a function');
});

test('exports formatting functions', () => {
  assert(typeof experienceBoostService.formatDuration === 'function', 'formatDuration should be a function');
  assert(typeof experienceBoostService.formatActiveBoosts === 'function', 'formatActiveBoosts should be a function');
  assert(typeof experienceBoostService.formatBoostAppliedNotification === 'function', 'formatBoostAppliedNotification should be a function');
  assert(typeof experienceBoostService.formatBoostExpiredNotification === 'function', 'formatBoostExpiredNotification should be a function');
});

test('exports event boost functions', () => {
  assert(typeof experienceBoostService.createEventBoost === 'function', 'createEventBoost should be a function');
  assert(typeof experienceBoostService.applyEventBoost === 'function', 'applyEventBoost should be a function');
});

// ============================================
// Boost Tier Tests
// ============================================

console.log('\nBoost Tier Configuration:');

test('minor tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.minor;
  assert(tier.multiplier === 0.10, 'Minor should be +10%');
  assert(tier.duration === 1800, 'Minor should last 30 minutes');
  assert(tier.name === 'Minor', 'Minor should have correct name');
});

test('lesser tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.lesser;
  assert(tier.multiplier === 0.25, 'Lesser should be +25%');
  assert(tier.duration === 3600, 'Lesser should last 1 hour');
});

test('standard tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.standard;
  assert(tier.multiplier === 0.50, 'Standard should be +50%');
  assert(tier.duration === 3600, 'Standard should last 1 hour');
});

test('greater tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.greater;
  assert(tier.multiplier === 0.75, 'Greater should be +75%');
  assert(tier.duration === 3600, 'Greater should last 1 hour');
});

test('superior tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.superior;
  assert(tier.multiplier === 1.00, 'Superior should be +100%');
  assert(tier.duration === 3600, 'Superior should last 1 hour');
});

test('legendary tier has correct values', () => {
  const tier = experienceBoostService.BOOST_TIERS.legendary;
  assert(tier.multiplier === 1.50, 'Legendary should be +150%');
  assert(tier.duration === 1800, 'Legendary should last 30 minutes');
});

test('getBoostTier returns correct tier', () => {
  const tier = experienceBoostService.getBoostTier('standard');
  assert(tier !== null, 'Should return tier');
  assert(tier.multiplier === 0.50, 'Should return standard tier');
});

test('getBoostTier returns null for unknown tier', () => {
  const tier = experienceBoostService.getBoostTier('mythical');
  assert(tier === null, 'Should return null for unknown tier');
});

// ============================================
// Boost Item Tests
// ============================================

console.log('\nBoost Item Definitions:');

test('getExpBoostItem returns item definition', () => {
  const item = experienceBoostService.getExpBoostItem('scroll_of_experience');
  assert(item !== null, 'Should return item');
  assert(item.name === 'Scroll of Experience', 'Should have correct name');
  assert(item.tier === 'standard', 'Should have correct tier');
  assert(item.type === 'scroll', 'Should have correct type');
});

test('getExpBoostItem returns null for unknown item', () => {
  const item = experienceBoostService.getExpBoostItem('unknown_item');
  assert(item === null, 'Should return null for unknown item');
});

test('getAllExpBoostItems returns all items', () => {
  const items = experienceBoostService.getAllExpBoostItems();
  assert(Object.keys(items).length > 0, 'Should have items');
  assert(items.scroll_of_experience, 'Should include scroll_of_experience');
  assert(items.elixir_of_learning, 'Should include elixir_of_learning');
});

test('isExpBoostItem correctly identifies boost items', () => {
  assert(experienceBoostService.isExpBoostItem('scroll_of_experience') === true, 'Should identify valid item');
  assert(experienceBoostService.isExpBoostItem('random_sword') === false, 'Should reject non-boost item');
});

test('boost items have required properties', () => {
  const items = experienceBoostService.getAllExpBoostItems();

  for (const [id, item] of Object.entries(items)) {
    assert(item.id === id, `${id} should have matching id`);
    assert(item.name, `${id} should have name`);
    assert(item.description, `${id} should have description`);
    assert(item.type, `${id} should have type`);
    assert(item.tier, `${id} should have tier`);
    assert(item.rarity, `${id} should have rarity`);
  }
});

// ============================================
// Apply Boost Tests
// ============================================

console.log('\nApply Boost:');

// Clean up before tests
experienceBoostService.clearAllBoosts(1001);

test('applyBoost succeeds with valid data', () => {
  experienceBoostService.clearAllBoosts(1001);

  const result = experienceBoostService.applyBoost(1001, {
    type: 'scroll',
    tier: 'standard',
    name: 'Test Scroll'
  });

  assert(result.success === true, 'Should succeed');
  assert(result.boost, 'Should return boost object');
  assert(result.boost.multiplier === 0.50, 'Should have correct multiplier');
  assert(result.message.includes('+50%'), 'Message should include bonus');
});

test('applyBoost fails with invalid character ID', () => {
  const result = experienceBoostService.applyBoost(0, {
    type: 'scroll',
    tier: 'standard'
  });

  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'INVALID_CHARACTER', 'Should have correct error code');
});

test('applyBoost fails with missing boost data', () => {
  const result1 = experienceBoostService.applyBoost(1002, null);
  assert(result1.success === false, 'Should fail with null data');

  const result2 = experienceBoostService.applyBoost(1002, { type: 'scroll' });
  assert(result2.success === false, 'Should fail without tier');

  const result3 = experienceBoostService.applyBoost(1002, { tier: 'standard' });
  assert(result3.success === false, 'Should fail without type');
});

test('applyBoost fails with invalid tier', () => {
  const result = experienceBoostService.applyBoost(1002, {
    type: 'scroll',
    tier: 'mythical'
  });

  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'INVALID_TIER', 'Should have correct error code');
});

test('applyBoost prevents same-type stacking for scrolls', () => {
  experienceBoostService.clearAllBoosts(1003);

  // Apply first scroll
  const result1 = experienceBoostService.applyBoost(1003, {
    type: 'scroll',
    tier: 'standard',
    name: 'First Scroll'
  });
  assert(result1.success === true, 'First scroll should apply');

  // Try to apply second scroll of same or lower tier
  const result2 = experienceBoostService.applyBoost(1003, {
    type: 'scroll',
    tier: 'lesser',
    name: 'Second Scroll'
  });
  assert(result2.success === false, 'Second scroll should fail');
  assert(result2.errorCode === 'BOOST_ALREADY_ACTIVE', 'Should have correct error code');
});

test('applyBoost replaces lower tier with higher tier', () => {
  experienceBoostService.clearAllBoosts(1004);

  // Apply lesser scroll
  experienceBoostService.applyBoost(1004, {
    type: 'scroll',
    tier: 'lesser',
    name: 'Lesser Scroll'
  });

  // Apply greater scroll - should replace
  const result = experienceBoostService.applyBoost(1004, {
    type: 'scroll',
    tier: 'greater',
    name: 'Greater Scroll'
  });

  assert(result.success === true, 'Greater scroll should replace lesser');

  const boosts = experienceBoostService.getActiveBoosts(1004);
  assert(boosts.length === 1, 'Should only have one boost');
  assert(boosts[0].tier === 'greater', 'Should be the greater tier boost');
});

test('applyBoost allows different types to stack', () => {
  experienceBoostService.clearAllBoosts(1005);

  // Apply scroll
  experienceBoostService.applyBoost(1005, {
    type: 'scroll',
    tier: 'standard',
    name: 'Scroll'
  });

  // Apply potion - should also work
  const result = experienceBoostService.applyBoost(1005, {
    type: 'potion',
    tier: 'standard',
    name: 'Potion'
  });

  assert(result.success === true, 'Potion should stack with scroll');

  const boosts = experienceBoostService.getActiveBoosts(1005);
  assert(boosts.length === 2, 'Should have two boosts');
});

test('applyBoost supports permanent boosts', () => {
  experienceBoostService.clearAllBoosts(1006);

  const result = experienceBoostService.applyBoost(1006, {
    type: 'item',
    tier: 'minor',
    name: 'Permanent Item',
    permanent: true
  });

  assert(result.success === true, 'Should apply permanent boost');
  assert(result.boost.permanent === true, 'Should be marked permanent');
  assert(result.boost.expiresAt === null, 'Should have no expiry');
});

test('applyBoost supports custom multiplier', () => {
  experienceBoostService.clearAllBoosts(1007);

  const result = experienceBoostService.applyBoost(1007, {
    type: 'buff',
    tier: 'standard',
    name: 'Custom Buff',
    multiplier: 0.35
  });

  assert(result.success === true, 'Should apply custom boost');
  assert(result.boost.multiplier === 0.35, 'Should have custom multiplier');
});

test('applyBoost supports custom duration', () => {
  experienceBoostService.clearAllBoosts(1008);

  const result = experienceBoostService.applyBoost(1008, {
    type: 'scroll',
    tier: 'standard',
    name: 'Custom Duration',
    duration: 7200 // 2 hours
  });

  assert(result.success === true, 'Should apply custom duration boost');
  assert(result.boost.duration === 7200, 'Should have custom duration');
});

// ============================================
// Get Active Boosts Tests
// ============================================

console.log('\nGet Active Boosts:');

test('getActiveBoosts returns empty array for new character', () => {
  const boosts = experienceBoostService.getActiveBoosts(9999);
  assert(Array.isArray(boosts), 'Should return array');
  assert(boosts.length === 0, 'Should be empty');
});

test('getActiveBoosts returns applied boosts', () => {
  experienceBoostService.clearAllBoosts(1010);

  experienceBoostService.applyBoost(1010, {
    type: 'scroll',
    tier: 'standard',
    name: 'Test Boost'
  });

  const boosts = experienceBoostService.getActiveBoosts(1010);
  assert(boosts.length === 1, 'Should have one boost');
  assert(boosts[0].name === 'Test Boost', 'Should have correct name');
});

test('getActiveBoosts filters expired boosts', () => {
  experienceBoostService.clearAllBoosts(1011);

  // Apply a boost with very short duration (expired immediately)
  experienceBoostService.applyBoost(1011, {
    type: 'scroll',
    tier: 'standard',
    name: 'Expired Boost',
    duration: -1 // Already expired
  });

  const boosts = experienceBoostService.getActiveBoosts(1011);
  assert(boosts.length === 0, 'Should filter expired boost');
});

// ============================================
// Remove Boost Tests
// ============================================

console.log('\nRemove Boost:');

test('removeBoost removes specific boost', () => {
  experienceBoostService.clearAllBoosts(1020);

  const applyResult = experienceBoostService.applyBoost(1020, {
    type: 'scroll',
    tier: 'standard',
    name: 'Remove Test'
  });

  const boostId = applyResult.boost.id;
  const removeResult = experienceBoostService.removeBoost(1020, boostId);

  assert(removeResult.success === true, 'Should succeed');
  assert(removeResult.removedBoost.id === boostId, 'Should return removed boost');

  const boosts = experienceBoostService.getActiveBoosts(1020);
  assert(boosts.length === 0, 'Should have no boosts');
});

test('removeBoost fails for unknown boost', () => {
  experienceBoostService.clearAllBoosts(1021);

  experienceBoostService.applyBoost(1021, {
    type: 'scroll',
    tier: 'standard'
  });

  const result = experienceBoostService.removeBoost(1021, 'unknown_id');
  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'BOOST_NOT_FOUND', 'Should have correct error code');
});

test('removeBoost fails for character with no boosts', () => {
  experienceBoostService.clearAllBoosts(1022);

  const result = experienceBoostService.removeBoost(1022, 'any_id');
  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'NO_BOOSTS', 'Should have correct error code');
});

test('removeBoostsByType removes all boosts of a type', () => {
  experienceBoostService.clearAllBoosts(1023);

  // Apply multiple boosts of different types
  experienceBoostService.applyBoost(1023, { type: 'scroll', tier: 'standard' });
  experienceBoostService.applyBoost(1023, { type: 'potion', tier: 'standard' });
  experienceBoostService.applyBoost(1023, { type: 'buff', tier: 'standard' });
  experienceBoostService.applyBoost(1023, { type: 'buff', tier: 'lesser' }); // Buffs stack with self

  const result = experienceBoostService.removeBoostsByType(1023, 'buff');
  assert(result.success === true, 'Should succeed');
  assert(result.removedCount === 2, 'Should remove 2 buff boosts');

  const boosts = experienceBoostService.getActiveBoosts(1023);
  assert(boosts.length === 2, 'Should have 2 remaining boosts');
  assert(boosts.every(b => b.type !== 'buff'), 'Should have no buff boosts');
});

test('clearAllBoosts removes all boosts', () => {
  experienceBoostService.clearAllBoosts(1024);

  experienceBoostService.applyBoost(1024, { type: 'scroll', tier: 'standard' });
  experienceBoostService.applyBoost(1024, { type: 'potion', tier: 'standard' });

  const result = experienceBoostService.clearAllBoosts(1024);
  assert(result.success === true, 'Should succeed');
  assert(result.clearedCount === 2, 'Should clear 2 boosts');

  const boosts = experienceBoostService.getActiveBoosts(1024);
  assert(boosts.length === 0, 'Should have no boosts');
});

// ============================================
// Multiplier Calculation Tests
// ============================================

console.log('\nMultiplier Calculation:');

test('calculateExpBoostMultiplier returns 0 for no boosts', () => {
  experienceBoostService.clearAllBoosts(1030);

  const result = experienceBoostService.calculateExpBoostMultiplier(1030);
  assert(result.totalMultiplier === 0, 'Should return 0');
  assert(result.activeBoosts.length === 0, 'Should have no active boosts');
});

test('calculateExpBoostMultiplier returns correct single boost value', () => {
  experienceBoostService.clearAllBoosts(1031);

  experienceBoostService.applyBoost(1031, {
    type: 'scroll',
    tier: 'standard' // +50%
  });

  const result = experienceBoostService.calculateExpBoostMultiplier(1031);
  assert(result.totalMultiplier === 0.50, 'Should return 0.50');
});

test('calculateExpBoostMultiplier stacks different types', () => {
  experienceBoostService.clearAllBoosts(1032);

  experienceBoostService.applyBoost(1032, { type: 'scroll', tier: 'standard' }); // +50%
  experienceBoostService.applyBoost(1032, { type: 'potion', tier: 'lesser' }); // +25%

  const result = experienceBoostService.calculateExpBoostMultiplier(1032);
  assert(result.totalMultiplier === 0.75, 'Should return 0.75 (50% + 25%)');
});

test('calculateExpBoostMultiplier stacks buff type with self', () => {
  experienceBoostService.clearAllBoosts(1033);

  experienceBoostService.applyBoost(1033, { type: 'buff', tier: 'minor' }); // +10%
  experienceBoostService.applyBoost(1033, { type: 'buff', tier: 'lesser' }); // +25%

  const result = experienceBoostService.calculateExpBoostMultiplier(1033);
  assert(result.totalMultiplier === 0.35, 'Buffs should stack with self (10% + 25% = 35%)');
});

test('calculateExpBoostMultiplier caps at maximum', () => {
  experienceBoostService.clearAllBoosts(1034);

  // Apply many boosts to exceed cap
  experienceBoostService.applyBoost(1034, { type: 'scroll', tier: 'legendary' }); // +150%
  experienceBoostService.applyBoost(1034, { type: 'potion', tier: 'superior' }); // +100%
  experienceBoostService.applyBoost(1034, { type: 'buff', tier: 'superior' }); // +100%

  const result = experienceBoostService.calculateExpBoostMultiplier(1034);
  assert(result.totalMultiplier === 3.0, 'Should cap at 3.0 (300%)');
  assert(result.wasCapped === true, 'Should indicate it was capped');
  assert(result.uncappedMultiplier === 3.5, 'Uncapped should be 3.5');
});

test('getExpBoostBonusForCharacter returns multiplier value', () => {
  experienceBoostService.clearAllBoosts(1035);

  experienceBoostService.applyBoost(1035, {
    type: 'scroll',
    tier: 'greater' // +75%
  });

  const bonus = experienceBoostService.getExpBoostBonusForCharacter(1035);
  assert(bonus === 0.75, 'Should return 0.75');
});

// ============================================
// Item Use Tests
// ============================================

console.log('\nItem Use:');

test('useExpBoostItem applies boost from item', () => {
  experienceBoostService.clearAllBoosts(1040);

  const result = experienceBoostService.useExpBoostItem(1040, 'scroll_of_experience');

  assert(result.success === true, 'Should succeed');
  assert(result.itemConsumed === true, 'Item should be consumed');
  assert(result.itemId === 'scroll_of_experience', 'Should have item ID');
});

test('useExpBoostItem fails for unknown item', () => {
  const result = experienceBoostService.useExpBoostItem(1041, 'unknown_item');

  assert(result.success === false, 'Should fail');
  assert(result.errorCode === 'UNKNOWN_ITEM', 'Should have correct error code');
});

test('useExpBoostItem fails for equipped-only items', () => {
  const result = experienceBoostService.useExpBoostItem(1042, 'ring_of_the_scholar');

  assert(result.success === false, 'Should fail for equip-only item');
  assert(result.errorCode === 'REQUIRES_EQUIP', 'Should have correct error code');
});

test('registerEquippedExpBoostItem applies passive item bonus', () => {
  experienceBoostService.clearAllBoosts(1043);

  const result = experienceBoostService.registerEquippedExpBoostItem(1043, 'ring_of_the_scholar');

  assert(result.success === true, 'Should succeed');

  const boosts = experienceBoostService.getActiveBoosts(1043);
  assert(boosts.length === 1, 'Should have one boost');
  assert(boosts[0].permanent === true, 'Should be permanent');
});

test('unregisterEquippedExpBoostItem removes passive item bonus', () => {
  experienceBoostService.clearAllBoosts(1044);

  experienceBoostService.registerEquippedExpBoostItem(1044, 'ring_of_the_scholar');
  experienceBoostService.unregisterEquippedExpBoostItem(1044, 'ring_of_the_scholar');

  const boosts = experienceBoostService.getActiveBoosts(1044);
  assert(boosts.length === 0, 'Should have no boosts after unregister');
});

// ============================================
// Formatting Tests
// ============================================

console.log('\nFormatting:');

test('formatDuration formats seconds correctly', () => {
  assert(experienceBoostService.formatDuration(30) === '30s', '30 seconds');
  assert(experienceBoostService.formatDuration(60) === '1m', '1 minute');
  assert(experienceBoostService.formatDuration(90) === '1m 30s', '1 minute 30 seconds');
  assert(experienceBoostService.formatDuration(3600) === '1h', '1 hour');
  assert(experienceBoostService.formatDuration(3660) === '1h 1m', '1 hour 1 minute');
  assert(experienceBoostService.formatDuration(7200) === '2h', '2 hours');
});

test('formatActiveBoosts shows no boosts message', () => {
  experienceBoostService.clearAllBoosts(1050);

  const formatted = experienceBoostService.formatActiveBoosts(1050);
  assert(formatted === 'No active experience boosts.', 'Should show no boosts message');
});

test('formatActiveBoosts lists active boosts', () => {
  experienceBoostService.clearAllBoosts(1051);

  experienceBoostService.applyBoost(1051, {
    type: 'scroll',
    tier: 'standard',
    name: 'Test Scroll'
  });

  const formatted = experienceBoostService.formatActiveBoosts(1051);
  assert(formatted.includes('Active Experience Boosts'), 'Should have header');
  assert(formatted.includes('Test Scroll'), 'Should include boost name');
  assert(formatted.includes('+50%'), 'Should include multiplier');
  assert(formatted.includes('remaining'), 'Should show time remaining');
});

test('formatActiveBoosts shows total bonus', () => {
  experienceBoostService.clearAllBoosts(1052);

  experienceBoostService.applyBoost(1052, { type: 'scroll', tier: 'standard' });
  experienceBoostService.applyBoost(1052, { type: 'potion', tier: 'lesser' });

  const formatted = experienceBoostService.formatActiveBoosts(1052);
  assert(formatted.includes('Total Bonus'), 'Should show total');
  assert(formatted.includes('+75%'), 'Should show combined bonus');
});

test('formatBoostAppliedNotification formats correctly', () => {
  const boost = {
    name: 'Test Boost',
    multiplier: 0.50,
    duration: 3600
  };

  const formatted = experienceBoostService.formatBoostAppliedNotification(boost);
  assert(formatted.includes('EXPERIENCE BOOST ACTIVE'), 'Should have header');
  assert(formatted.includes('Test Boost'), 'Should include name');
  assert(formatted.includes('+50%'), 'Should include multiplier');
  assert(formatted.includes('1h'), 'Should include duration');
});

test('formatBoostExpiredNotification formats correctly', () => {
  const boost = {
    name: 'Test Boost',
    multiplier: 0.50
  };

  const formatted = experienceBoostService.formatBoostExpiredNotification(boost);
  assert(formatted.includes('Test Boost'), 'Should include name');
  assert(formatted.includes('expired'), 'Should mention expiration');
  assert(formatted.includes('+50%'), 'Should include multiplier');
});

// ============================================
// Event Boost Tests
// ============================================

console.log('\nEvent Boosts:');

test('createEventBoost creates valid event boost', () => {
  const result = experienceBoostService.createEventBoost('Double XP Weekend', 'superior', 172800);

  assert(result.success === true, 'Should succeed');
  assert(result.eventBoost.name === 'Double XP Weekend', 'Should have event name');
  assert(result.eventBoost.multiplier === 1.0, 'Should have correct multiplier');
  assert(result.eventBoost.duration === 172800, 'Should have correct duration');
});

test('createEventBoost fails with invalid tier', () => {
  const result = experienceBoostService.createEventBoost('Bad Event', 'invalid', 3600);

  assert(result.success === false, 'Should fail');
});

test('applyEventBoost applies event to character', () => {
  experienceBoostService.clearAllBoosts(1060);

  const eventResult = experienceBoostService.createEventBoost('XP Boost Event', 'greater', 7200);
  const applyResult = experienceBoostService.applyEventBoost(1060, eventResult.eventBoost);

  assert(applyResult.success === true, 'Should apply event boost');

  const boosts = experienceBoostService.getActiveBoosts(1060);
  assert(boosts.length === 1, 'Should have one boost');
  assert(boosts[0].type === 'event', 'Should be event type');
});

// ============================================
// Cleanup Tests
// ============================================

console.log('\nCleanup:');

test('cleanupExpiredBoosts removes expired boosts', () => {
  experienceBoostService.clearAllBoosts(1070);

  // Manually add an expired boost
  experienceBoostService.applyBoost(1070, {
    type: 'scroll',
    tier: 'standard',
    duration: -1 // Already expired
  });

  // Also add a valid boost
  experienceBoostService.applyBoost(1070, {
    type: 'potion',
    tier: 'standard',
    duration: 3600
  });

  experienceBoostService.cleanupExpiredBoosts();

  const boosts = experienceBoostService.getActiveBoosts(1070);
  assert(boosts.length === 1, 'Should only have valid boost');
  assert(boosts[0].type === 'potion', 'Should be the potion boost');
});

// ============================================
// Edge Cases
// ============================================

console.log('\nEdge Cases:');

test('handles permanent boost in formatting', () => {
  experienceBoostService.clearAllBoosts(1080);

  experienceBoostService.applyBoost(1080, {
    type: 'item',
    tier: 'minor',
    name: 'Permanent Boost',
    permanent: true
  });

  const formatted = experienceBoostService.formatActiveBoosts(1080);
  assert(formatted.includes('Permanent'), 'Should indicate permanent');
});

test('breakdown includes all stacked boosts', () => {
  experienceBoostService.clearAllBoosts(1081);

  experienceBoostService.applyBoost(1081, { type: 'buff', tier: 'minor' });
  experienceBoostService.applyBoost(1081, { type: 'buff', tier: 'lesser' });
  experienceBoostService.applyBoost(1081, { type: 'scroll', tier: 'standard' });

  const result = experienceBoostService.calculateExpBoostMultiplier(1081);
  assert(result.breakdown.length === 3, 'Breakdown should include all boosts');
});

test('tome_of_swift_learning is defined correctly', () => {
  const item = experienceBoostService.getExpBoostItem('tome_of_swift_learning');

  assert(item !== null, 'Item should exist');
  assert(item.permanent === true, 'Should be permanent');
  assert(item.requiresEquip === false, 'Should not require equip');
  assert(item.rarity === 'legendary', 'Should be legendary');
});

// ============================================
// Results Summary
// ============================================

console.log('\n=== Test Results ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  console.log('\n❌ Some tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All tests passed');
  process.exit(0);
}
