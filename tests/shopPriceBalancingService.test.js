/**
 * Tests for Shop Price Balancing Service
 * Validates that buy/sell ratios are balanced across all shop types.
 */

const {
  SHOP_TYPE_RATIOS,
  BALANCE_THRESHOLDS,
  validateShopTypeRatios,
  validateAllRatios,
  getRatiosForShopType,
  calculateBalancedPrices,
  getShopTypeSummary
} = require('../server/services/shopPriceBalancingService');

let passed = 0;
let failed = 0;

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

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
}

// --- SHOP_TYPE_RATIOS Structure ---
console.log('\nSHOP_TYPE_RATIOS structure:');

test('All expected shop types are defined', () => {
  const expected = ['general', 'weapons', 'armor', 'magic', 'consumables', 'luxury', 'blackmarket', 'crafting', 'food', 'quest'];
  for (const type of expected) {
    assert(SHOP_TYPE_RATIOS[type] !== undefined, `Missing shop type: ${type}`);
  }
});

test('Every shop type has buyMultiplier and sellMultiplier', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    assert(typeof ratios.buyMultiplier === 'number', `${type}: buyMultiplier must be a number`);
    assert(typeof ratios.sellMultiplier === 'number', `${type}: sellMultiplier must be a number`);
  }
});

// --- Buy/Sell Ratio Balance Rules ---
console.log('\nBuy/sell ratio balance rules:');

test('General shop uses standard 1.0 buy / 0.5 sell ratio', () => {
  assertEqual(SHOP_TYPE_RATIOS.general.buyMultiplier, 1.00);
  assertEqual(SHOP_TYPE_RATIOS.general.sellMultiplier, 0.50);
});

test('Sell multiplier is always less than buy multiplier (shop profit margin)', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    if (ratios.buyMultiplier > 0) {
      assert(
        ratios.sellMultiplier < ratios.buyMultiplier,
        `${type}: sellMultiplier (${ratios.sellMultiplier}) must be < buyMultiplier (${ratios.buyMultiplier})`
      );
    }
  }
});

test('No sell multiplier exceeds max threshold (0.85)', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    assert(
      ratios.sellMultiplier <= BALANCE_THRESHOLDS.maxSellMultiplier,
      `${type}: sellMultiplier ${ratios.sellMultiplier} exceeds max ${BALANCE_THRESHOLDS.maxSellMultiplier}`
    );
  }
});

test('No buy multiplier exceeds max threshold (2.0)', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    assert(
      ratios.buyMultiplier <= BALANCE_THRESHOLDS.maxBuyMultiplier,
      `${type}: buyMultiplier ${ratios.buyMultiplier} exceeds max ${BALANCE_THRESHOLDS.maxBuyMultiplier}`
    );
  }
});

test('No buy multiplier is below min threshold (0.5)', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    assert(
      ratios.buyMultiplier >= BALANCE_THRESHOLDS.minBuyMultiplier,
      `${type}: buyMultiplier ${ratios.buyMultiplier} below min ${BALANCE_THRESHOLDS.minBuyMultiplier}`
    );
  }
});

test('Sell/buy ratio never exceeds 90% (maxSellBuyRatio)', () => {
  for (const [type, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    if (ratios.buyMultiplier > 0) {
      const ratio = ratios.sellMultiplier / ratios.buyMultiplier;
      assert(
        ratio <= BALANCE_THRESHOLDS.maxSellBuyRatio,
        `${type}: sell/buy ratio ${ratio.toFixed(2)} exceeds max ${BALANCE_THRESHOLDS.maxSellBuyRatio}`
      );
    }
  }
});

// --- validateShopTypeRatios ---
console.log('\nvalidateShopTypeRatios:');

test('Returns valid for a balanced shop type', () => {
  const result = validateShopTypeRatios('test', { buyMultiplier: 1.0, sellMultiplier: 0.5 });
  assert(result.valid === true, 'Expected valid');
  assert(result.errors.length === 0, 'Expected no errors');
});

test('Catches sellMultiplier >= buyMultiplier', () => {
  const result = validateShopTypeRatios('bad', { buyMultiplier: 0.5, sellMultiplier: 0.6 });
  assert(result.valid === false, 'Expected invalid');
  assert(result.errors.some(e => e.includes('must be less than buyMultiplier')), 'Expected sell >= buy error');
});

test('Catches buyMultiplier above maximum', () => {
  const result = validateShopTypeRatios('bad', { buyMultiplier: 3.0, sellMultiplier: 0.5 });
  assert(result.valid === false, 'Expected invalid');
  assert(result.errors.some(e => e.includes('exceeds maximum')), 'Expected max buy error');
});

test('Catches sellMultiplier above maximum (0.85)', () => {
  const result = validateShopTypeRatios('bad', { buyMultiplier: 1.0, sellMultiplier: 0.90 });
  assert(result.valid === false, 'Expected invalid');
  assert(result.errors.some(e => e.includes('exceeds maximum')), 'Expected max sell error');
});

test('Catches sell/buy ratio above 90%', () => {
  const result = validateShopTypeRatios('bad', { buyMultiplier: 1.0, sellMultiplier: 0.95 });
  assert(result.valid === false, 'Expected invalid');
});

test('Quest shop (sellMultiplier 0.0) is valid', () => {
  const result = validateShopTypeRatios('quest', { buyMultiplier: 1.0, sellMultiplier: 0.0 });
  assert(result.valid === true, 'Quest shop with 0.0 sell should be valid');
});

// --- validateAllRatios ---
console.log('\nvalidateAllRatios:');

test('All configured shop type ratios pass balance validation', () => {
  const result = validateAllRatios();
  if (!result.valid) {
    throw new Error(`Balance validation failed:\n${result.errors.join('\n')}`);
  }
});

test('validateAllRatios returns results for every shop type', () => {
  const result = validateAllRatios();
  for (const type of Object.keys(SHOP_TYPE_RATIOS)) {
    assert(result.results[type] !== undefined, `Missing result for shop type: ${type}`);
  }
});

// --- getRatiosForShopType ---
console.log('\ngetRatiosForShopType:');

test('Returns correct ratios for known shop type', () => {
  const ratios = getRatiosForShopType('weapons');
  assertEqual(ratios.buyMultiplier, 1.10);
  assertEqual(ratios.sellMultiplier, 0.55);
});

test('Returns general ratios for unknown shop type', () => {
  const ratios = getRatiosForShopType('nonexistent_shop');
  assertEqual(ratios.buyMultiplier, SHOP_TYPE_RATIOS.general.buyMultiplier);
  assertEqual(ratios.sellMultiplier, SHOP_TYPE_RATIOS.general.sellMultiplier);
});

// --- calculateBalancedPrices ---
console.log('\ncalculateBalancedPrices:');

test('Calculates correct buy/sell for general shop (100 copper base)', () => {
  const result = calculateBalancedPrices(100, 'general');
  assertEqual(result.buyPrice, 100);    // 100 * 1.0
  assertEqual(result.sellPrice, 50);   // 100 * 0.5
  assertEqual(result.margin, 50);
});

test('Calculates correct buy/sell for magic shop (100 copper base)', () => {
  const result = calculateBalancedPrices(100, 'magic');
  assertEqual(result.buyPrice, 125);   // 100 * 1.25
  assertEqual(result.sellPrice, 50);   // 100 * 0.50
  assertEqual(result.margin, 75);
});

test('Calculates correct buy/sell for luxury shop (1000 copper base)', () => {
  const result = calculateBalancedPrices(1000, 'luxury');
  assertEqual(result.buyPrice, 1500);  // 1000 * 1.5
  assertEqual(result.sellPrice, 600);  // 1000 * 0.6
  assertEqual(result.margin, 900);
});

test('Quest shop sell price is 0', () => {
  const result = calculateBalancedPrices(500, 'quest');
  assertEqual(result.sellPrice, 0);
});

test('Sell price is always less than buy price for all types on any base value', () => {
  const baseValue = 200;
  for (const shopType of Object.keys(SHOP_TYPE_RATIOS)) {
    const result = calculateBalancedPrices(baseValue, shopType);
    assert(
      result.sellPrice <= result.buyPrice,
      `${shopType}: sellPrice (${result.sellPrice}) must be <= buyPrice (${result.buyPrice})`
    );
  }
});

test('Prices floor to integers (no fractional copper)', () => {
  const result = calculateBalancedPrices(7, 'general'); // 7 * 0.5 = 3.5 -> 3
  assertEqual(result.sellPrice, 3);
  assertEqual(result.buyPrice, 7);
});

test('Blackmarket has smaller margin than general (discount buy + higher resale)', () => {
  const general = calculateBalancedPrices(100, 'general');
  const blackmarket = calculateBalancedPrices(100, 'blackmarket');
  assert(blackmarket.buyPrice < general.buyPrice, 'Blackmarket should have lower buy price');
  assert(blackmarket.sellPrice > general.sellPrice, 'Blackmarket should have higher sell price');
});

// --- getShopTypeSummary ---
console.log('\ngetShopTypeSummary:');

test('Returns summary for all shop types', () => {
  const summary = getShopTypeSummary();
  assertEqual(summary.length, Object.keys(SHOP_TYPE_RATIOS).length);
});

test('Summary entries have required fields', () => {
  const summary = getShopTypeSummary();
  for (const entry of summary) {
    assert(typeof entry.shopType === 'string', 'shopType must be string');
    assert(typeof entry.buyMultiplier === 'number', 'buyMultiplier must be number');
    assert(typeof entry.sellMultiplier === 'number', 'sellMultiplier must be number');
    assert(typeof entry.sellBuyRatio === 'number', 'sellBuyRatio must be number');
  }
});

test('sellBuyRatio in summary is correct for general shop', () => {
  const summary = getShopTypeSummary();
  const general = summary.find(s => s.shopType === 'general');
  assert(general !== undefined, 'general entry missing');
  assertEqual(general.sellBuyRatio, 0.5);
});

// --- Final results ---
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
