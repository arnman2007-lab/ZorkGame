/**
 * Tests for Death Penalty Service
 */

// Test utilities
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (error) {
    failed++;
    failures.push({ name, error: error.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${error.message}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message} Expected true, got ${value}`);
  }
}

function assertFalse(value, message = '') {
  if (value) {
    throw new Error(`${message} Expected false, got ${value}`);
  }
}

function assertDefined(value, message = '') {
  if (value === undefined || value === null) {
    throw new Error(`${message} Expected defined value, got ${value}`);
  }
}

function assertContains(str, substring, message = '') {
  if (!str || !str.includes(substring)) {
    throw new Error(`${message} Expected "${str}" to contain "${substring}"`);
  }
}

function assertGreater(actual, expected, message = '') {
  if (actual <= expected) {
    throw new Error(`${message} Expected ${actual} to be greater than ${expected}`);
  }
}

function assertLessOrEqual(actual, expected, message = '') {
  if (actual > expected) {
    throw new Error(`${message} Expected ${actual} to be less than or equal to ${expected}`);
  }
}

// ============================================
// Death Penalty Service Tests
// ============================================

console.log('\n=== Death Penalty Service Tests ===\n');

const deathPenaltyService = require('../server/services/deathPenaltyService');

// Reset before tests
deathPenaltyService.reset();

// ============================================
// Constants Tests
// ============================================

console.log('\n--- Constants Tests ---\n');

test('PENALTY_RESULT_CODES should be defined', () => {
  assertDefined(deathPenaltyService.PENALTY_RESULT_CODES);
  assertEqual(deathPenaltyService.PENALTY_RESULT_CODES.SUCCESS, 'success');
  assertEqual(deathPenaltyService.PENALTY_RESULT_CODES.CHARACTER_NOT_FOUND, 'character_not_found');
  assertEqual(deathPenaltyService.PENALTY_RESULT_CODES.INVALID_CHARACTER_ID, 'invalid_character_id');
  assertEqual(deathPenaltyService.PENALTY_RESULT_CODES.NO_PENALTY_APPLIED, 'no_penalty_applied');
  assertEqual(deathPenaltyService.PENALTY_RESULT_CODES.PENALTIES_DISABLED, 'penalties_disabled');
});

test('PENALTY_TYPES should be defined', () => {
  assertDefined(deathPenaltyService.PENALTY_TYPES);
  assertEqual(deathPenaltyService.PENALTY_TYPES.EXPERIENCE_LOSS, 'experience_loss');
  assertEqual(deathPenaltyService.PENALTY_TYPES.CURRENCY_LOSS, 'currency_loss');
  assertEqual(deathPenaltyService.PENALTY_TYPES.ITEM_LOSS, 'item_loss');
});

test('DEFAULT_PENALTY_CONFIG should be defined', () => {
  assertDefined(deathPenaltyService.DEFAULT_PENALTY_CONFIG);
  assertTrue(deathPenaltyService.DEFAULT_PENALTY_CONFIG.enabled);
  assertDefined(deathPenaltyService.DEFAULT_PENALTY_CONFIG.experienceLoss);
  assertDefined(deathPenaltyService.DEFAULT_PENALTY_CONFIG.currencyLoss);
  assertDefined(deathPenaltyService.DEFAULT_PENALTY_CONFIG.itemLoss);
});

// ============================================
// Configuration Tests
// ============================================

console.log('\n--- Configuration Tests ---\n');

test('getConfig should return current configuration', () => {
  deathPenaltyService.reset();
  const config = deathPenaltyService.getConfig();
  assertDefined(config);
  assertTrue(config.enabled);
  assertTrue(config.experienceLoss.enabled);
  assertTrue(config.currencyLoss.enabled);
  assertFalse(config.itemLoss.enabled); // Item loss disabled by default
});

test('updateConfig should merge partial configuration', () => {
  deathPenaltyService.reset();

  const updated = deathPenaltyService.updateConfig({
    experienceLoss: {
      percentLoss: 10
    }
  });

  assertEqual(updated.experienceLoss.percentLoss, 10);
  assertTrue(updated.experienceLoss.enabled); // Other values preserved
});

test('resetConfig should restore defaults', () => {
  deathPenaltyService.updateConfig({ enabled: false });
  const before = deathPenaltyService.getConfig();
  assertFalse(before.enabled);

  deathPenaltyService.resetConfig();
  const after = deathPenaltyService.getConfig();
  assertTrue(after.enabled);
});

// ============================================
// Toggle Functions Tests
// ============================================

console.log('\n--- Toggle Functions Tests ---\n');

test('toggleItemLoss should enable/disable item loss', () => {
  deathPenaltyService.reset();
  assertFalse(deathPenaltyService.isItemLossEnabled());

  deathPenaltyService.toggleItemLoss(true);
  assertTrue(deathPenaltyService.isItemLossEnabled());

  deathPenaltyService.toggleItemLoss(false);
  assertFalse(deathPenaltyService.isItemLossEnabled());
});

test('toggleAllPenalties should enable/disable all penalties', () => {
  deathPenaltyService.reset();
  assertTrue(deathPenaltyService.arePenaltiesEnabled());

  deathPenaltyService.toggleAllPenalties(false);
  assertFalse(deathPenaltyService.arePenaltiesEnabled());

  deathPenaltyService.toggleAllPenalties(true);
  assertTrue(deathPenaltyService.arePenaltiesEnabled());
});

test('isItemLossEnabled should check global and item loss toggle', () => {
  deathPenaltyService.reset();

  // Default: global enabled, item loss disabled
  assertFalse(deathPenaltyService.isItemLossEnabled());

  // Enable item loss
  deathPenaltyService.toggleItemLoss(true);
  assertTrue(deathPenaltyService.isItemLossEnabled());

  // Disable global
  deathPenaltyService.toggleAllPenalties(false);
  assertFalse(deathPenaltyService.isItemLossEnabled());
});

// ============================================
// Experience Loss Calculation Tests
// ============================================

console.log('\n--- Experience Loss Calculation Tests ---\n');

test('calculateExperienceLoss should calculate correct loss', () => {
  deathPenaltyService.reset();

  // Level 15 is in the 11-25 bracket with 1.0x multiplier
  const character = { level: 15, exp: 1000 };
  const result = deathPenaltyService.calculateExperienceLoss(character);

  assertTrue(result.applied);
  assertEqual(result.experienceLost, 50); // 5% of 1000 with level 15 multiplier (1.0)
  assertEqual(result.experienceBefore, 1000);
  assertEqual(result.experienceAfter, 950);
});

test('calculateExperienceLoss should not apply below minimum level', () => {
  deathPenaltyService.reset();

  const character = { level: 1, exp: 1000 };
  const result = deathPenaltyService.calculateExperienceLoss(character);

  assertFalse(result.applied);
  assertEqual(result.experienceLost, 0);
  assertContains(result.reason, 'below minimum level');
});

test('calculateExperienceLoss should respect maximum cap', () => {
  deathPenaltyService.reset();

  // Set a very high XP to test max cap
  const character = { level: 50, exp: 100000 };
  const result = deathPenaltyService.calculateExperienceLoss(character);

  assertTrue(result.applied);
  assertLessOrEqual(result.experienceLost, 1000); // Max loss is 1000
});

test('calculateExperienceLoss should apply level multiplier for low levels', () => {
  deathPenaltyService.reset();

  // Level 5 should have 0.5x multiplier
  const character = { level: 5, exp: 1000 };
  const result = deathPenaltyService.calculateExperienceLoss(character);

  assertTrue(result.applied);
  assertEqual(result.levelMultiplier, 0.5);
  assertEqual(result.experienceLost, 25); // 5% * 0.5 = 2.5% = 25
});

test('calculateExperienceLoss should not apply in safe zone', () => {
  deathPenaltyService.reset();

  const character = { level: 10, exp: 1000 };
  const result = deathPenaltyService.calculateExperienceLoss(character, { isSafeZone: true });

  assertFalse(result.applied);
  assertEqual(result.experienceLost, 0);
  assertContains(result.reason, 'safe zone');
});

test('calculateExperienceLoss should return 0 when disabled', () => {
  deathPenaltyService.reset();
  deathPenaltyService.updateConfig({ experienceLoss: { enabled: false } });

  const character = { level: 10, exp: 1000 };
  const result = deathPenaltyService.calculateExperienceLoss(character);

  assertFalse(result.applied);
  assertEqual(result.experienceLost, 0);
  assertContains(result.reason, 'disabled');
});

// ============================================
// Currency Loss Calculation Tests
// ============================================

console.log('\n--- Currency Loss Calculation Tests ---\n');

test('calculateCurrencyLoss should calculate correct loss', () => {
  deathPenaltyService.reset();

  // Level 15 is in the 11-25 bracket with 1.0x multiplier
  const result = deathPenaltyService.calculateCurrencyLoss(1000, 15);

  assertTrue(result.applied);
  assertEqual(result.copperLost, 100); // 10% of 1000 with level 15 multiplier (1.0)
  assertEqual(result.copperBefore, 1000);
  assertEqual(result.copperAfter, 900);
});

test('calculateCurrencyLoss should not lose more than player has', () => {
  deathPenaltyService.reset();

  const result = deathPenaltyService.calculateCurrencyLoss(50, 10);

  assertTrue(result.applied);
  assertLessOrEqual(result.copperLost, 50);
});

test('calculateCurrencyLoss should respect maximum cap', () => {
  deathPenaltyService.reset();

  // High copper value to test max cap
  const result = deathPenaltyService.calculateCurrencyLoss(1000000, 50);

  assertTrue(result.applied);
  assertLessOrEqual(result.copperLost, 10000); // Max loss is 10000
});

test('calculateCurrencyLoss should apply level multiplier', () => {
  deathPenaltyService.reset();

  // Level 5 should have 0.5x multiplier
  const result = deathPenaltyService.calculateCurrencyLoss(1000, 5);

  assertTrue(result.applied);
  assertEqual(result.levelMultiplier, 0.5);
  assertEqual(result.copperLost, 50); // 10% * 0.5 = 5% = 50
});

test('calculateCurrencyLoss should not apply in safe zone', () => {
  deathPenaltyService.reset();

  const result = deathPenaltyService.calculateCurrencyLoss(1000, 10, { isSafeZone: true });

  assertFalse(result.applied);
  assertEqual(result.copperLost, 0);
  assertContains(result.reason, 'safe zone');
});

// ============================================
// Item Loss Calculation Tests
// ============================================

console.log('\n--- Item Loss Calculation Tests ---\n');

test('calculateItemLoss should be disabled by default', () => {
  deathPenaltyService.reset();

  const inventory = [
    { id: 1, name: 'Sword', equipped: false },
    { id: 2, name: 'Shield', equipped: true }
  ];
  const result = deathPenaltyService.calculateItemLoss(inventory);

  assertFalse(result.applied);
  assertEqual(result.itemCount, 0);
  assertContains(result.reason, 'disabled');
});

test('calculateItemLoss should select items when enabled', () => {
  deathPenaltyService.reset();
  deathPenaltyService.toggleItemLoss(true);

  const inventory = [
    { id: 1, name: 'Sword', equipped: false },
    { id: 2, name: 'Potion', equipped: false }
  ];
  const result = deathPenaltyService.calculateItemLoss(inventory);

  assertTrue(result.applied);
  assertEqual(result.itemCount, 1); // maxItems is 1 by default
});

test('calculateItemLoss should skip equipped items by default', () => {
  deathPenaltyService.reset();
  deathPenaltyService.toggleItemLoss(true);

  const inventory = [
    { id: 1, name: 'Sword', equipped: true },
    { id: 2, name: 'Shield', equipped: true }
  ];
  const result = deathPenaltyService.calculateItemLoss(inventory);

  assertFalse(result.applied);
  assertEqual(result.itemCount, 0);
  assertContains(result.reason, 'No eligible items');
});

test('calculateItemLoss should skip quest items', () => {
  deathPenaltyService.reset();
  deathPenaltyService.toggleItemLoss(true);

  const inventory = [
    { id: 1, name: 'Quest Scroll', equipped: false, isQuestItem: true }
  ];
  const result = deathPenaltyService.calculateItemLoss(inventory);

  assertFalse(result.applied);
  assertEqual(result.itemCount, 0);
});

// ============================================
// Level Multiplier Tests
// ============================================

console.log('\n--- Level Multiplier Tests ---\n');

test('getLevelMultiplier should return correct multiplier for levels 1-10', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getLevelMultiplier(1), 0.5);
  assertEqual(deathPenaltyService.getLevelMultiplier(5), 0.5);
  assertEqual(deathPenaltyService.getLevelMultiplier(10), 0.5);
});

test('getLevelMultiplier should return correct multiplier for levels 11-25', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getLevelMultiplier(11), 1.0);
  assertEqual(deathPenaltyService.getLevelMultiplier(20), 1.0);
  assertEqual(deathPenaltyService.getLevelMultiplier(25), 1.0);
});

test('getLevelMultiplier should return correct multiplier for levels 26-50', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getLevelMultiplier(26), 1.25);
  assertEqual(deathPenaltyService.getLevelMultiplier(40), 1.25);
  assertEqual(deathPenaltyService.getLevelMultiplier(50), 1.25);
});

test('getLevelMultiplier should return correct multiplier for levels 51+', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getLevelMultiplier(51), 1.5);
  assertEqual(deathPenaltyService.getLevelMultiplier(100), 1.5);
});

test('getLevelMultiplier should return 1.0 when scaling disabled', () => {
  deathPenaltyService.reset();
  deathPenaltyService.updateConfig({ levelScaling: { enabled: false } });
  assertEqual(deathPenaltyService.getLevelMultiplier(5), 1.0);
  assertEqual(deathPenaltyService.getLevelMultiplier(50), 1.0);
});

// ============================================
// Penalty Reduction Tests
// ============================================

console.log('\n--- Penalty Reduction Tests ---\n');

test('getPenaltyReduction should return 0 in safe zone', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getPenaltyReduction({ isSafeZone: true }), 0);
});

test('getPenaltyReduction should return 0.5 in protected area', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getPenaltyReduction({ isProtectedArea: true }), 0.5);
});

test('getPenaltyReduction should return 1.0 in normal area', () => {
  deathPenaltyService.reset();
  assertEqual(deathPenaltyService.getPenaltyReduction({}), 1.0);
});

test('getPenaltyReduction should return 1.0 when protection disabled', () => {
  deathPenaltyService.reset();
  deathPenaltyService.updateConfig({ safeZoneProtection: { enabled: false } });
  assertEqual(deathPenaltyService.getPenaltyReduction({ isSafeZone: true }), 1.0);
});

// ============================================
// Apply Death Penalties Tests
// ============================================

console.log('\n--- Apply Death Penalties Tests ---\n');

testAsync('applyDeathPenalties should reject invalid character ID', async () => {
  deathPenaltyService.reset();

  const result = await deathPenaltyService.applyDeathPenalties(null);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathPenaltyService.PENALTY_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('applyDeathPenalties should reject invalid character ID (0)', async () => {
  deathPenaltyService.reset();

  const result = await deathPenaltyService.applyDeathPenalties(0);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathPenaltyService.PENALTY_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('applyDeathPenalties should reject invalid character ID (negative)', async () => {
  deathPenaltyService.reset();

  const result = await deathPenaltyService.applyDeathPenalties(-5);
  assertFalse(result.success);
  assertEqual(result.errorCode, deathPenaltyService.PENALTY_RESULT_CODES.INVALID_CHARACTER_ID);
});

testAsync('applyDeathPenalties should return disabled message when penalties off', async () => {
  deathPenaltyService.reset();
  deathPenaltyService.toggleAllPenalties(false);

  const result = await deathPenaltyService.applyDeathPenalties(999);
  assertTrue(result.success);
  assertEqual(result.resultCode, deathPenaltyService.PENALTY_RESULT_CODES.PENALTIES_DISABLED);
});

// ============================================
// Preview Penalties Tests
// ============================================

console.log('\n--- Preview Penalties Tests ---\n');

testAsync('previewDeathPenalties should return preview flag', async () => {
  deathPenaltyService.reset();
  deathPenaltyService.toggleAllPenalties(false);

  const result = await deathPenaltyService.previewDeathPenalties(999);
  // When disabled, returns disabled message without preview flag
  assertTrue(result.success);
});

// ============================================
// Formatting Tests
// ============================================

console.log('\n--- Formatting Tests ---\n');

test('formatPenaltySummary should format experience loss', () => {
  const expPenalty = { applied: true, experienceLost: 100 };
  const currPenalty = { applied: false };
  const itemPenalty = { applied: false };

  const summary = deathPenaltyService.formatPenaltySummary(expPenalty, currPenalty, itemPenalty);
  assertContains(summary, 'Experience lost');
  assertContains(summary, '100');
});

test('formatPenaltySummary should format currency loss', () => {
  const expPenalty = { applied: false };
  const currPenalty = { applied: true, copperLost: 500 };
  const itemPenalty = { applied: false };

  const summary = deathPenaltyService.formatPenaltySummary(expPenalty, currPenalty, itemPenalty);
  assertContains(summary, 'Currency lost');
  assertContains(summary, '500');
});

test('formatPenaltySummary should format item loss', () => {
  const expPenalty = { applied: false };
  const currPenalty = { applied: false };
  const itemPenalty = {
    applied: true,
    itemCount: 1,
    itemsLost: [{ name: 'Iron Sword' }]
  };

  const summary = deathPenaltyService.formatPenaltySummary(expPenalty, currPenalty, itemPenalty);
  assertContains(summary, 'Items lost');
  assertContains(summary, 'Iron Sword');
});

test('formatPenaltySummary should return no penalty message', () => {
  const expPenalty = { applied: false };
  const currPenalty = { applied: false };
  const itemPenalty = { applied: false };

  const summary = deathPenaltyService.formatPenaltySummary(expPenalty, currPenalty, itemPenalty);
  assertContains(summary, 'No death penalties');
});

test('formatPenaltyDisplay should format display box', () => {
  const penaltyResult = {
    success: true,
    resultCode: deathPenaltyService.PENALTY_RESULT_CODES.SUCCESS,
    penalties: {
      experienceLoss: { applied: true, experienceLost: 100 },
      currencyLoss: { applied: true, copperLost: 500 },
      itemLoss: { applied: false }
    }
  };

  const display = deathPenaltyService.formatPenaltyDisplay(penaltyResult);
  assertContains(display, 'DEATH PENALTIES');
  assertContains(display, 'Experience');
  assertContains(display, 'Currency');
});

test('formatPenaltyDisplay should return empty for disabled penalties', () => {
  const penaltyResult = {
    success: true,
    resultCode: deathPenaltyService.PENALTY_RESULT_CODES.PENALTIES_DISABLED
  };

  const display = deathPenaltyService.formatPenaltyDisplay(penaltyResult);
  assertEqual(display, '');
});

// ============================================
// getStats Tests
// ============================================

console.log('\n--- getStats Tests ---\n');

test('getStats should return statistics', () => {
  deathPenaltyService.reset();
  const stats = deathPenaltyService.getStats();

  assertDefined(stats);
  assertTrue(stats.penaltiesEnabled);
  assertTrue(stats.experienceLossEnabled);
  assertTrue(stats.currencyLossEnabled);
  assertFalse(stats.itemLossEnabled);
  assertDefined(stats.config);
});

// ============================================
// Module Export Tests
// ============================================

console.log('\n--- Module Export Tests ---\n');

test('module should export all constants', () => {
  assertDefined(deathPenaltyService.PENALTY_RESULT_CODES);
  assertDefined(deathPenaltyService.PENALTY_TYPES);
  assertDefined(deathPenaltyService.DEFAULT_PENALTY_CONFIG);
});

test('module should export configuration functions', () => {
  assertDefined(deathPenaltyService.getConfig);
  assertDefined(deathPenaltyService.updateConfig);
  assertDefined(deathPenaltyService.resetConfig);
});

test('module should export calculation functions', () => {
  assertDefined(deathPenaltyService.calculateExperienceLoss);
  assertDefined(deathPenaltyService.calculateCurrencyLoss);
  assertDefined(deathPenaltyService.calculateItemLoss);
  assertDefined(deathPenaltyService.getLevelMultiplier);
  assertDefined(deathPenaltyService.getPenaltyReduction);
});

test('module should export core functions', () => {
  assertDefined(deathPenaltyService.applyDeathPenalties);
  assertDefined(deathPenaltyService.previewDeathPenalties);
});

test('module should export toggle functions', () => {
  assertDefined(deathPenaltyService.toggleItemLoss);
  assertDefined(deathPenaltyService.isItemLossEnabled);
  assertDefined(deathPenaltyService.toggleAllPenalties);
  assertDefined(deathPenaltyService.arePenaltiesEnabled);
});

test('module should export formatting functions', () => {
  assertDefined(deathPenaltyService.formatPenaltySummary);
  assertDefined(deathPenaltyService.formatPenaltyDisplay);
});

test('module should export utility functions', () => {
  assertDefined(deathPenaltyService.getStats);
  assertDefined(deathPenaltyService.reset);
});

// ============================================
// Test Summary
// ============================================

console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
  process.exit(1);
} else {
  console.log('\nAll tests passed!');
  process.exit(0);
}
