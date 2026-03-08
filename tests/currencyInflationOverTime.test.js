'use strict';

/**
 * Tests: Currency Inflation Over Time
 * Validates that the game economy's currency supply grows at an acceptable rate
 * and does not suffer from runaway inflation or severe deflation.
 */

const {
  DAILY_INFLOW_PER_PLAYER,
  DAILY_OUTFLOW_PER_PLAYER,
  INFLATION_THRESHOLDS,
  simulatePlayerDay,
  simulateInflation,
  validateInflation,
  calculateExpectedRanges,
  deterministicInRange,
} = require('../server/services/currencyInflationService');

// ============================================
// Minimal test harness
// ============================================

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  assert(actual === expected, `${message} (expected ${expected}, got ${actual})`);
}

function assertInRange(value, min, max, message) {
  assert(
    value >= min && value <= max,
    `${message} (expected ${min}..${max}, got ${value.toFixed ? value.toFixed(4) : value})`
  );
}

function describe(label, fn) {
  console.log(`\n${label}`);
  fn();
}

// ============================================
// Tests
// ============================================

describe('Constants and configuration', () => {
  assert(typeof DAILY_INFLOW_PER_PLAYER === 'object', 'DAILY_INFLOW_PER_PLAYER is exported');
  assert(typeof DAILY_OUTFLOW_PER_PLAYER === 'object', 'DAILY_OUTFLOW_PER_PLAYER is exported');
  assert(typeof INFLATION_THRESHOLDS === 'object', 'INFLATION_THRESHOLDS is exported');

  assert('combatLoot' in DAILY_INFLOW_PER_PLAYER, 'combatLoot faucet exists');
  assert('questRewards' in DAILY_INFLOW_PER_PLAYER, 'questRewards faucet exists');
  assert('npcSales' in DAILY_INFLOW_PER_PLAYER, 'npcSales faucet exists');

  assert('shopPurchases' in DAILY_OUTFLOW_PER_PLAYER, 'shopPurchases sink exists');
  assert('auctionFees' in DAILY_OUTFLOW_PER_PLAYER, 'auctionFees sink exists');
  assert('craftingMats' in DAILY_OUTFLOW_PER_PLAYER, 'craftingMats sink exists');

  // Each source must have min <= max
  for (const [key, range] of Object.entries(DAILY_INFLOW_PER_PLAYER)) {
    assert(range.min >= 0, `inflow.${key}.min >= 0`);
    assert(range.max >= range.min, `inflow.${key}.max >= min`);
  }
  for (const [key, range] of Object.entries(DAILY_OUTFLOW_PER_PLAYER)) {
    assert(range.min >= 0, `outflow.${key}.min >= 0`);
    assert(range.max >= range.min, `outflow.${key}.max >= min`);
  }

  assert(INFLATION_THRESHOLDS.maxAvgDailyInflationRate > 0, 'maxAvgDailyInflationRate > 0');
  assert(INFLATION_THRESHOLDS.minSinkRatio > 0, 'minSinkRatio > 0');
  assert(INFLATION_THRESHOLDS.maxSinkRatio > INFLATION_THRESHOLDS.minSinkRatio, 'maxSinkRatio > minSinkRatio');
  assert(INFLATION_THRESHOLDS.maxNetCopperPerPlayerPerDay > 0, 'maxNetCopperPerPlayerPerDay > 0');
});

describe('deterministicInRange', () => {
  assert(deterministicInRange(5, 5, 0) === 5, 'returns min when min == max');
  assert(deterministicInRange(0, 10, 0) >= 0, 'result >= min');
  assert(deterministicInRange(0, 10, 0) <= 10, 'result <= max');
  assert(deterministicInRange(0, 10, 3) === deterministicInRange(0, 10, 3), 'same seed → same result');
  assert(deterministicInRange(0, 100, 0) !== deterministicInRange(0, 100, 50), 'different seeds can differ');
});

describe('simulatePlayerDay', () => {
  const day = simulatePlayerDay(42);

  assert(typeof day.inflow === 'number', 'returns inflow');
  assert(typeof day.outflow === 'number', 'returns outflow');
  assert(typeof day.net === 'number', 'returns net');
  assert(day.net === day.inflow - day.outflow, 'net = inflow - outflow');

  // inflow must fall within total possible range
  const minInflow = Object.values(DAILY_INFLOW_PER_PLAYER).reduce((s, r) => s + r.min, 0);
  const maxInflow = Object.values(DAILY_INFLOW_PER_PLAYER).reduce((s, r) => s + r.max, 0);
  assertInRange(day.inflow, minInflow, maxInflow, 'inflow within expected range');

  const minOutflow = Object.values(DAILY_OUTFLOW_PER_PLAYER).reduce((s, r) => s + r.min, 0);
  const maxOutflow = Object.values(DAILY_OUTFLOW_PER_PLAYER).reduce((s, r) => s + r.max, 0);
  assertInRange(day.outflow, minOutflow, maxOutflow, 'outflow within expected range');

  // Same seed gives same result (deterministic)
  const day2 = simulatePlayerDay(42);
  assertEqual(day.inflow, day2.inflow, 'same seed → same inflow');
  assertEqual(day.outflow, day2.outflow, 'same seed → same outflow');

  // Different seeds can differ
  const day3 = simulatePlayerDay(99);
  assert(
    day.inflow !== day3.inflow || day.outflow !== day3.outflow,
    'different seeds produce different values'
  );
});

describe('simulateInflation - structure', () => {
  const result = simulateInflation({ playerCount: 10, durationDays: 7, initialSupply: 5000 });

  assert(typeof result === 'object', 'returns object');
  assertEqual(result.playerCount, 10, 'playerCount stored');
  assertEqual(result.durationDays, 7, 'durationDays stored');
  assertEqual(result.startingSupply, 5000, 'startingSupply stored');
  assert(typeof result.finalSupply === 'number', 'finalSupply is number');
  assert(typeof result.totalInflationRate === 'number', 'totalInflationRate is number');
  assert(typeof result.avgDailyInflationRate === 'number', 'avgDailyInflationRate is number');
  assert(typeof result.maxDailyInflationRate === 'number', 'maxDailyInflationRate is number');
  assert(typeof result.avgNetCopperPerPlayerPerDay === 'number', 'avgNetCopperPerPlayerPerDay is number');
  assert(typeof result.avgSinkRatio === 'number', 'avgSinkRatio is number');
  assert(Array.isArray(result.snapshots), 'snapshots is array');
  assertEqual(result.snapshots.length, 7, 'one snapshot per day');
});

describe('simulateInflation - snapshot fields', () => {
  const result = simulateInflation({ playerCount: 5, durationDays: 3, initialSupply: 2500 });

  for (const snap of result.snapshots) {
    assert(typeof snap.day === 'number', `day ${snap.day}: has day field`);
    assert(typeof snap.supplyBefore === 'number', `day ${snap.day}: has supplyBefore`);
    assert(typeof snap.inflow === 'number', `day ${snap.day}: has inflow`);
    assert(typeof snap.outflow === 'number', `day ${snap.day}: has outflow`);
    assert(typeof snap.net === 'number', `day ${snap.day}: has net`);
    assert(typeof snap.supplyAfter === 'number', `day ${snap.day}: has supplyAfter`);
    assert(typeof snap.dailyInflationRate === 'number', `day ${snap.day}: has dailyInflationRate`);
    assert(snap.net === snap.inflow - snap.outflow, `day ${snap.day}: net = inflow - outflow`);
    assert(
      Math.abs(snap.supplyAfter - (snap.supplyBefore + snap.net)) < 0.001,
      `day ${snap.day}: supplyAfter = supplyBefore + net`
    );
  }

  // Day 1 supplyBefore should equal initialSupply
  assertEqual(result.snapshots[0].supplyBefore, 2500, 'day 1 supplyBefore matches initialSupply');

  // Chain: each day's supplyBefore = previous day's supplyAfter
  for (let i = 1; i < result.snapshots.length; i++) {
    assert(
      result.snapshots[i].supplyBefore === result.snapshots[i - 1].supplyAfter,
      `day ${result.snapshots[i].day}: supplyBefore chains from previous supplyAfter`
    );
  }
});

describe('simulateInflation - default initial supply', () => {
  const result = simulateInflation({ playerCount: 20, durationDays: 1 });
  assertEqual(result.startingSupply, 20 * 500, 'default initialSupply = playerCount * 500');
});

describe('validateInflation - balanced economy (30 players, 30 days)', () => {
  const result = simulateInflation({ playerCount: 30, durationDays: 30 });
  const validation = validateInflation(result);

  assert(typeof validation.valid === 'boolean', 'returns valid boolean');
  assert(Array.isArray(validation.violations), 'returns violations array');
  assert(validation.valid, `economy passes validation (violations: ${validation.violations.join(', ')})`);
  assertEqual(validation.violations.length, 0, 'no violations in balanced config');

  // Detailed rate checks
  assert(
    result.avgDailyInflationRate <= INFLATION_THRESHOLDS.maxAvgDailyInflationRate,
    `avg daily inflation rate ${(result.avgDailyInflationRate * 100).toFixed(2)}% <= 8%`
  );
  assert(
    result.avgSinkRatio >= INFLATION_THRESHOLDS.minSinkRatio,
    `sink ratio ${(result.avgSinkRatio * 100).toFixed(1)}% >= 40%`
  );
  assert(
    result.avgNetCopperPerPlayerPerDay <= INFLATION_THRESHOLDS.maxNetCopperPerPlayerPerDay,
    `net copper/player/day ${result.avgNetCopperPerPlayerPerDay.toFixed(1)} <= 80`
  );
  // Players should accumulate copper over time (feel of progress)
  assert(result.finalSupply > result.startingSupply, 'supply grows over 30 days (player wealth accumulation)');
});

describe('validateInflation - small server (5 players, 7 days)', () => {
  const result = simulateInflation({ playerCount: 5, durationDays: 7 });
  const validation = validateInflation(result);
  assert(validation.valid, `small server passes (violations: ${validation.violations.join(', ')})`);
});

describe('validateInflation - large server (100 players, 90 days)', () => {
  const result = simulateInflation({ playerCount: 100, durationDays: 90 });
  const validation = validateInflation(result);
  assert(validation.valid, `large server 90-day run passes (violations: ${validation.violations.join(', ')})`);

  // Supply should be meaningfully above starting level (economy is active)
  assert(result.finalSupply > result.startingSupply, 'supply grew over 90 days (players accumulate wealth)');
  // Avg daily rate should remain modest even over long run
  assert(
    result.avgDailyInflationRate <= INFLATION_THRESHOLDS.maxAvgDailyInflationRate,
    `avg daily rate ${(result.avgDailyInflationRate * 100).toFixed(2)}% stays under 8% even over 90 days`
  );
});

describe('calculateExpectedRanges', () => {
  const ranges = calculateExpectedRanges(10);

  assert(typeof ranges.minDailyInflow === 'number', 'minDailyInflow is number');
  assert(typeof ranges.maxDailyInflow === 'number', 'maxDailyInflow is number');
  assert(typeof ranges.minDailyOutflow === 'number', 'minDailyOutflow is number');
  assert(typeof ranges.maxDailyOutflow === 'number', 'maxDailyOutflow is number');
  assert(typeof ranges.minSinkRatio === 'number', 'minSinkRatio is number');
  assert(typeof ranges.maxSinkRatio === 'number', 'maxSinkRatio is number');

  assert(ranges.maxDailyInflow > ranges.minDailyInflow, 'inflow range is non-zero');
  assert(ranges.maxDailyOutflow > ranges.minDailyOutflow, 'outflow range is non-zero');
  assert(ranges.minSinkRatio > 0, 'minSinkRatio > 0');
  assert(ranges.maxSinkRatio <= 2.5, 'maxSinkRatio is not absurdly high');

  // 10 players — values should be 10× per-player values
  const perPlayerInflowMin = Object.values(DAILY_INFLOW_PER_PLAYER).reduce((s, r) => s + r.min, 0);
  assertEqual(ranges.minDailyInflow, perPlayerInflowMin * 10, 'minDailyInflow = perPlayer * playerCount');
});

describe('Economy sink/faucet balance', () => {
  // Per-player averages
  const avgInflow = Object.values(DAILY_INFLOW_PER_PLAYER)
    .reduce((s, r) => s + (r.min + r.max) / 2, 0);
  const avgOutflow = Object.values(DAILY_OUTFLOW_PER_PLAYER)
    .reduce((s, r) => s + (r.min + r.max) / 2, 0);

  assert(avgInflow > 0, `avg daily inflow ${avgInflow.toFixed(1)} > 0`);
  assert(avgOutflow > 0, `avg daily outflow ${avgOutflow.toFixed(1)} > 0`);

  const avgSinkRatio = avgOutflow / avgInflow;
  assertInRange(avgSinkRatio, 0.40, 1.20,
    `avg sink ratio ${(avgSinkRatio * 100).toFixed(1)}% within 40-120%`
  );

  const avgNet = avgInflow - avgOutflow;
  assert(avgNet >= 0, `avg net copper/player/day ${avgNet.toFixed(1)} >= 0 (no negative spiral)`);
  assert(avgNet <= 80, `avg net copper/player/day ${avgNet.toFixed(1)} <= 80 (not runaway)`);
});

// ============================================
// Summary
// ============================================

console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
if (failed > 0) process.exit(1);
