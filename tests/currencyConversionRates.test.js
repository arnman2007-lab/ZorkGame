/**
 * Balance Test: Currency Conversion Rates
 * Validates that conversion rates are correct and consistent across all paths.
 *
 * Exchange rates: 1 gold = 100 silver = 10000 copper
 */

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

const currency = require('../server/services/currencyService');

// ============================================
// Rate Definitions
// ============================================

test('Rate: 1 gold = exactly 100 silver', () => {
  assertEqual(currency.SILVER_PER_GOLD, 100);
});

test('Rate: 1 silver = exactly 100 copper', () => {
  assertEqual(currency.COPPER_PER_SILVER, 100);
});

test('Rate: 1 gold = exactly 10000 copper', () => {
  assertEqual(currency.COPPER_PER_GOLD, 10000);
});

test('Rate: silver/gold * copper/silver = copper/gold', () => {
  assertEqual(currency.SILVER_PER_GOLD * currency.COPPER_PER_SILVER, currency.COPPER_PER_GOLD);
});

// ============================================
// Multi-Step Conversion Consistency
// ============================================

test('Consistency: gold->copper direct == gold->silver->copper', () => {
  const directResult = currency.toCopper(1, 'gold');
  const step1 = currency.convert(1, 'gold', 'silver');
  const step2 = currency.toCopper(step1.amount, 'silver');
  assertEqual(directResult.copperAmount, step2.copperAmount);
});

test('Consistency: 5 gold direct == 5 gold via silver', () => {
  const direct = currency.toCopper(5, 'gold');
  const viaS = currency.convert(5, 'gold', 'silver');
  const copper = currency.toCopper(viaS.amount, 'silver');
  assertEqual(direct.copperAmount, copper.copperAmount);
});

test('Consistency: copper->silver->copper round-trip (no remainder)', () => {
  const start = 5000; // exactly 50 silver
  const toSilver = currency.convert(start, 'copper', 'silver');
  assertEqual(toSilver.remainder, 0);
  const backToCopper = currency.toCopper(toSilver.amount, 'silver');
  assertEqual(backToCopper.copperAmount, start);
});

test('Consistency: copper->gold->copper round-trip (no remainder)', () => {
  const start = 30000; // exactly 3 gold
  const toGold = currency.convert(start, 'copper', 'gold');
  assertEqual(toGold.remainder, 0);
  const backToCopper = currency.toCopper(toGold.amount, 'gold');
  assertEqual(backToCopper.copperAmount, start);
});

// ============================================
// Edge Values at Rate Boundaries
// ============================================

test('Boundary: 99 copper < 1 silver (no conversion)', () => {
  const result = currency.convert(99, 'copper', 'silver');
  assertEqual(result.amount, 0);
  assertEqual(result.remainder, 99);
});

test('Boundary: 100 copper = exactly 1 silver', () => {
  const result = currency.convert(100, 'copper', 'silver');
  assertEqual(result.amount, 1);
  assertEqual(result.remainder, 0);
});

test('Boundary: 101 copper = 1 silver + 1 copper remainder', () => {
  const result = currency.convert(101, 'copper', 'silver');
  assertEqual(result.amount, 1);
  assertEqual(result.remainder, 1);
});

test('Boundary: 9999 copper < 1 gold', () => {
  const result = currency.convert(9999, 'copper', 'gold');
  assertEqual(result.amount, 0);
  assertEqual(result.remainder, 9999);
});

test('Boundary: 10000 copper = exactly 1 gold', () => {
  const result = currency.convert(10000, 'copper', 'gold');
  assertEqual(result.amount, 1);
  assertEqual(result.remainder, 0);
});

test('Boundary: 99 silver < 1 gold (when only silver available)', () => {
  const copperEquiv = currency.toCopper(99, 'silver');
  const goldResult = currency.fromCopper(copperEquiv.copperAmount, 'gold');
  assertEqual(goldResult.amount, 0);
});

test('Boundary: 100 silver = exactly 1 gold', () => {
  const copperEquiv = currency.toCopper(100, 'silver');
  const goldResult = currency.fromCopper(copperEquiv.copperAmount, 'gold');
  assertEqual(goldResult.amount, 1);
  assertEqual(goldResult.remainder, 0);
});

// ============================================
// Game Economy Range Tests
// ============================================

test('Economy: starter player wealth (50-500 copper) converts cleanly', () => {
  // New player should have coins that make sense as copper
  for (const amount of [50, 100, 200, 500]) {
    const bd = currency.breakdown(amount);
    assertEqual(bd.result, 'success');
    // Verify round-trip
    const recombined = currency.combine(bd.gold, bd.silver, bd.copper);
    assertEqual(recombined.totalCopper, amount);
  }
});

test('Economy: mid-tier player wealth (1000-50000 copper) converts cleanly', () => {
  for (const amount of [1000, 5000, 10000, 25000, 50000]) {
    const bd = currency.breakdown(amount);
    assertEqual(bd.result, 'success');
    const recombined = currency.combine(bd.gold, bd.silver, bd.copper);
    assertEqual(recombined.totalCopper, amount);
  }
});

test('Economy: high-tier player wealth (100000-1000000 copper) converts cleanly', () => {
  for (const amount of [100000, 500000, 1000000]) {
    const bd = currency.breakdown(amount);
    assertEqual(bd.result, 'success');
    const recombined = currency.combine(bd.gold, bd.silver, bd.copper);
    assertEqual(recombined.totalCopper, amount);
  }
});

test('Economy: max safe integer copper does not overflow', () => {
  // Simulate very wealthy player (~1 million gold = 10 billion copper)
  const largeAmount = 10_000_000_000;
  const bd = currency.breakdown(largeAmount);
  assertEqual(bd.result, 'success');
  assertEqual(bd.gold, 1000000);
  assertEqual(bd.silver, 0);
  assertEqual(bd.copper, 0);
});

// ============================================
// Symmetry Tests
// ============================================

test('Symmetry: n gold -> copper == n * COPPER_PER_GOLD', () => {
  for (const n of [1, 5, 10, 100]) {
    const result = currency.toCopper(n, 'gold');
    assertEqual(result.copperAmount, n * currency.COPPER_PER_GOLD);
  }
});

test('Symmetry: n silver -> copper == n * COPPER_PER_SILVER', () => {
  for (const n of [1, 5, 10, 100]) {
    const result = currency.toCopper(n, 'silver');
    assertEqual(result.copperAmount, n * currency.COPPER_PER_SILVER);
  }
});

test('Symmetry: breakdown gold component == Math.floor(total / COPPER_PER_GOLD)', () => {
  for (const total of [9999, 10000, 10001, 55555, 100000]) {
    const bd = currency.breakdown(total);
    assertEqual(bd.gold, Math.floor(total / currency.COPPER_PER_GOLD));
  }
});

test('Symmetry: breakdown silver component == Math.floor(remainder / COPPER_PER_SILVER)', () => {
  for (const total of [9999, 10000, 12345, 55555]) {
    const bd = currency.breakdown(total);
    const remainder = total - bd.gold * currency.COPPER_PER_GOLD;
    assertEqual(bd.silver, Math.floor(remainder / currency.COPPER_PER_SILVER));
  }
});

// ============================================
// getRates consistency
// ============================================

test('getRates: matches constants', () => {
  const rates = currency.getRates();
  assertEqual(rates.copperPerSilver, currency.COPPER_PER_SILVER);
  assertEqual(rates.copperPerGold, currency.COPPER_PER_GOLD);
  assertEqual(rates.silverPerGold, currency.SILVER_PER_GOLD);
});

test('getRates: product consistency (silverPerGold * copperPerSilver = copperPerGold)', () => {
  const rates = currency.getRates();
  assertEqual(rates.silverPerGold * rates.copperPerSilver, rates.copperPerGold);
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
