/**
 * Tests for Currency Conversion Service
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

// Load the service
const currencyService = require('../server/services/currencyService');

// ============================================
// Constants tests
// ============================================

test('COPPER_PER_SILVER should be 100', () => {
  assertEqual(currencyService.COPPER_PER_SILVER, 100);
});

test('COPPER_PER_GOLD should be 10000', () => {
  assertEqual(currencyService.COPPER_PER_GOLD, 10000);
});

test('SILVER_PER_GOLD should be 100', () => {
  assertEqual(currencyService.SILVER_PER_GOLD, 100);
});

test('CURRENCY_TYPES should have copper, silver, gold', () => {
  assertEqual(currencyService.CURRENCY_TYPES.COPPER, 'copper');
  assertEqual(currencyService.CURRENCY_TYPES.SILVER, 'silver');
  assertEqual(currencyService.CURRENCY_TYPES.GOLD, 'gold');
});

test('CURRENCY_RESULT_CODES should have expected codes', () => {
  assertEqual(currencyService.CURRENCY_RESULT_CODES.SUCCESS, 'success');
  assertEqual(currencyService.CURRENCY_RESULT_CODES.INVALID_AMOUNT, 'invalid_amount');
  assertEqual(currencyService.CURRENCY_RESULT_CODES.INVALID_CURRENCY, 'invalid_currency');
  assertEqual(currencyService.CURRENCY_RESULT_CODES.INSUFFICIENT_FUNDS, 'insufficient_funds');
});

// ============================================
// toCopper tests
// ============================================

test('toCopper: copper to copper returns same amount', () => {
  const result = currencyService.toCopper(500, 'copper');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 500);
});

test('toCopper: silver to copper multiplies by 100', () => {
  const result = currencyService.toCopper(5, 'silver');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 500);
});

test('toCopper: gold to copper multiplies by 10000', () => {
  const result = currencyService.toCopper(2, 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 20000);
});

test('toCopper: 0 amount returns 0', () => {
  const result = currencyService.toCopper(0, 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 0);
});

test('toCopper: floors fractional amounts', () => {
  const result = currencyService.toCopper(5.7, 'copper');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 5);
});

test('toCopper: floors fractional silver conversion', () => {
  const result = currencyService.toCopper(1.5, 'silver');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 150);
});

test('toCopper: negative amount returns invalid_amount', () => {
  const result = currencyService.toCopper(-10, 'copper');
  assertEqual(result.result, 'invalid_amount');
  assertEqual(result.copperAmount, 0);
});

test('toCopper: NaN amount returns invalid_amount', () => {
  const result = currencyService.toCopper(NaN, 'copper');
  assertEqual(result.result, 'invalid_amount');
});

test('toCopper: string amount returns invalid_amount', () => {
  const result = currencyService.toCopper('abc', 'copper');
  assertEqual(result.result, 'invalid_amount');
});

test('toCopper: invalid currency returns invalid_currency', () => {
  const result = currencyService.toCopper(100, 'platinum');
  assertEqual(result.result, 'invalid_currency');
});

test('toCopper: null currency returns invalid_currency', () => {
  const result = currencyService.toCopper(100, null);
  assertEqual(result.result, 'invalid_currency');
});

test('toCopper: case insensitive currency', () => {
  const result = currencyService.toCopper(1, 'GOLD');
  assertEqual(result.result, 'success');
  assertEqual(result.copperAmount, 10000);
});

// ============================================
// fromCopper tests
// ============================================

test('fromCopper: copper to copper returns same', () => {
  const result = currencyService.fromCopper(500, 'copper');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 500);
  assertEqual(result.remainder, 0);
});

test('fromCopper: copper to silver divides by 100', () => {
  const result = currencyService.fromCopper(550, 'silver');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 5);
  assertEqual(result.remainder, 50);
});

test('fromCopper: copper to gold divides by 10000', () => {
  const result = currencyService.fromCopper(25000, 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 2);
  assertEqual(result.remainder, 5000);
});

test('fromCopper: exact conversion has 0 remainder', () => {
  const result = currencyService.fromCopper(10000, 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 1);
  assertEqual(result.remainder, 0);
});

test('fromCopper: less than one gold has 0 gold and remainder', () => {
  const result = currencyService.fromCopper(9999, 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 0);
  assertEqual(result.remainder, 9999);
});

test('fromCopper: negative returns invalid_amount', () => {
  const result = currencyService.fromCopper(-1, 'silver');
  assertEqual(result.result, 'invalid_amount');
});

test('fromCopper: invalid currency returns invalid_currency', () => {
  const result = currencyService.fromCopper(100, 'gems');
  assertEqual(result.result, 'invalid_currency');
});

// ============================================
// breakdown tests
// ============================================

test('breakdown: 0 copper breaks down to all zeros', () => {
  const result = currencyService.breakdown(0);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 0);
  assertEqual(result.silver, 0);
  assertEqual(result.copper, 0);
});

test('breakdown: 50 copper stays as copper', () => {
  const result = currencyService.breakdown(50);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 0);
  assertEqual(result.silver, 0);
  assertEqual(result.copper, 50);
});

test('breakdown: 100 copper = 1 silver', () => {
  const result = currencyService.breakdown(100);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 0);
  assertEqual(result.silver, 1);
  assertEqual(result.copper, 0);
});

test('breakdown: 10000 copper = 1 gold', () => {
  const result = currencyService.breakdown(10000);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 1);
  assertEqual(result.silver, 0);
  assertEqual(result.copper, 0);
});

test('breakdown: 12345 copper = 1g 23s 45c', () => {
  const result = currencyService.breakdown(12345);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 1);
  assertEqual(result.silver, 23);
  assertEqual(result.copper, 45);
});

test('breakdown: 99999 copper = 9g 99s 99c', () => {
  const result = currencyService.breakdown(99999);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 9);
  assertEqual(result.silver, 99);
  assertEqual(result.copper, 99);
});

test('breakdown: large amount handles correctly', () => {
  const result = currencyService.breakdown(1000000);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 100);
  assertEqual(result.silver, 0);
  assertEqual(result.copper, 0);
});

test('breakdown: negative amount returns invalid_amount', () => {
  const result = currencyService.breakdown(-100);
  assertEqual(result.result, 'invalid_amount');
});

test('breakdown: NaN returns invalid_amount', () => {
  const result = currencyService.breakdown(NaN);
  assertEqual(result.result, 'invalid_amount');
});

test('breakdown: fractional copper is floored', () => {
  const result = currencyService.breakdown(12345.67);
  assertEqual(result.result, 'success');
  assertEqual(result.gold, 1);
  assertEqual(result.silver, 23);
  assertEqual(result.copper, 45);
});

// ============================================
// combine tests
// ============================================

test('combine: 1g 0s 0c = 10000 copper', () => {
  const result = currencyService.combine(1, 0, 0);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 10000);
});

test('combine: 0g 1s 0c = 100 copper', () => {
  const result = currencyService.combine(0, 1, 0);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 100);
});

test('combine: 0g 0s 50c = 50 copper', () => {
  const result = currencyService.combine(0, 0, 50);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 50);
});

test('combine: 1g 23s 45c = 12345 copper', () => {
  const result = currencyService.combine(1, 23, 45);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 12345);
});

test('combine: all zeros = 0 copper', () => {
  const result = currencyService.combine(0, 0, 0);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 0);
});

test('combine: handles undefined as 0', () => {
  const result = currencyService.combine(undefined, undefined, 50);
  assertEqual(result.result, 'success');
  assertEqual(result.totalCopper, 50);
});

test('combine: negative gold returns invalid_amount', () => {
  const result = currencyService.combine(-1, 0, 0);
  assertEqual(result.result, 'invalid_amount');
});

test('combine: negative silver returns invalid_amount', () => {
  const result = currencyService.combine(0, -1, 0);
  assertEqual(result.result, 'invalid_amount');
});

test('combine: negative copper returns invalid_amount', () => {
  const result = currencyService.combine(0, 0, -1);
  assertEqual(result.result, 'invalid_amount');
});

test('combine: floors fractional values', () => {
  const result = currencyService.combine(1.9, 2.5, 3.7);
  assertEqual(result.result, 'success');
  // 1 * 10000 + 2 * 100 + 3 = 10203
  assertEqual(result.totalCopper, 10203);
});

// ============================================
// convert tests
// ============================================

test('convert: copper to silver', () => {
  const result = currencyService.convert(250, 'copper', 'silver');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 2);
  assertEqual(result.remainder, 50);
});

test('convert: silver to gold', () => {
  const result = currencyService.convert(150, 'silver', 'gold');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 1);
  assertEqual(result.remainder, 5000);
});

test('convert: gold to copper', () => {
  const result = currencyService.convert(3, 'gold', 'copper');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 30000);
  assertEqual(result.remainder, 0);
});

test('convert: same currency returns same amount', () => {
  const result = currencyService.convert(500, 'copper', 'copper');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 500);
  assertEqual(result.remainder, 0);
});

test('convert: gold to silver', () => {
  const result = currencyService.convert(2, 'gold', 'silver');
  assertEqual(result.result, 'success');
  assertEqual(result.amount, 200);
  assertEqual(result.remainder, 0);
});

test('convert: invalid from currency', () => {
  const result = currencyService.convert(100, 'platinum', 'copper');
  assertEqual(result.result, 'invalid_currency');
});

test('convert: invalid to currency', () => {
  const result = currencyService.convert(100, 'copper', 'platinum');
  assertEqual(result.result, 'invalid_currency');
});

test('convert: negative amount', () => {
  const result = currencyService.convert(-5, 'gold', 'copper');
  assertEqual(result.result, 'invalid_amount');
});

// ============================================
// canAfford tests
// ============================================

test('canAfford: player has enough', () => {
  const result = currencyService.canAfford(1000, 500);
  assertEqual(result.result, 'success');
  assertTrue(result.canAfford);
  assertEqual(result.shortfall, 0);
});

test('canAfford: exact amount', () => {
  const result = currencyService.canAfford(500, 500);
  assertEqual(result.result, 'success');
  assertTrue(result.canAfford);
  assertEqual(result.shortfall, 0);
});

test('canAfford: not enough', () => {
  const result = currencyService.canAfford(300, 500);
  assertEqual(result.result, 'success');
  assertFalse(result.canAfford);
  assertEqual(result.shortfall, 200);
});

test('canAfford: zero cost always affordable', () => {
  const result = currencyService.canAfford(0, 0);
  assertEqual(result.result, 'success');
  assertTrue(result.canAfford);
});

test('canAfford: negative player copper returns invalid_amount', () => {
  const result = currencyService.canAfford(-1, 100);
  assertEqual(result.result, 'invalid_amount');
});

test('canAfford: negative cost returns invalid_amount', () => {
  const result = currencyService.canAfford(100, -1);
  assertEqual(result.result, 'invalid_amount');
});

// ============================================
// getRates tests
// ============================================

test('getRates: returns correct rates', () => {
  const rates = currencyService.getRates();
  assertEqual(rates.copperPerSilver, 100);
  assertEqual(rates.copperPerGold, 10000);
  assertEqual(rates.silverPerGold, 100);
});

// ============================================
// isValidCurrency tests
// ============================================

test('isValidCurrency: copper is valid', () => {
  assertTrue(currencyService.isValidCurrency('copper'));
});

test('isValidCurrency: silver is valid', () => {
  assertTrue(currencyService.isValidCurrency('silver'));
});

test('isValidCurrency: gold is valid', () => {
  assertTrue(currencyService.isValidCurrency('gold'));
});

test('isValidCurrency: case insensitive', () => {
  assertTrue(currencyService.isValidCurrency('GOLD'));
  assertTrue(currencyService.isValidCurrency('Silver'));
  assertTrue(currencyService.isValidCurrency('COPPER'));
});

test('isValidCurrency: platinum is not valid', () => {
  assertFalse(currencyService.isValidCurrency('platinum'));
});

test('isValidCurrency: empty string is not valid', () => {
  assertFalse(currencyService.isValidCurrency(''));
});

test('isValidCurrency: number is not valid', () => {
  assertFalse(currencyService.isValidCurrency(123));
});

test('isValidCurrency: null is not valid', () => {
  assertFalse(currencyService.isValidCurrency(null));
});

// ============================================
// Round-trip tests (breakdown + combine)
// ============================================

test('round-trip: breakdown then combine preserves value', () => {
  const original = 54321;
  const parts = currencyService.breakdown(original);
  const recombined = currencyService.combine(parts.gold, parts.silver, parts.copper);
  assertEqual(recombined.totalCopper, original);
});

test('round-trip: combine then breakdown preserves parts', () => {
  const combined = currencyService.combine(5, 43, 21);
  const parts = currencyService.breakdown(combined.totalCopper);
  assertEqual(parts.gold, 5);
  assertEqual(parts.silver, 43);
  assertEqual(parts.copper, 21);
});

test('round-trip: toCopper then fromCopper for gold', () => {
  const copper = currencyService.toCopper(3, 'gold');
  const back = currencyService.fromCopper(copper.copperAmount, 'gold');
  assertEqual(back.amount, 3);
  assertEqual(back.remainder, 0);
});

// ============================================
// Summary
// ============================================

console.log(`\nTests passed: ${passed}`);
console.log(`Tests failed: ${failed}`);

if (failed > 0) {
  console.log('\nFailures:');
  failures.forEach(f => {
    console.log(`  - ${f.name}: ${f.error}`);
  });
  process.exit(1);
}
