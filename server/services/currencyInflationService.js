/**
 * Currency Inflation Simulation Service
 * Models currency supply growth over time to detect inflation risks.
 * Simulates a population of players performing daily economic activities
 * (combat loot, quest rewards, shop purchases) over N game days.
 */

// ============================================
// Economy parameters
// ============================================

/**
 * Sources that inject new copper into the economy per player per day.
 * These are "faucets" — fresh currency created from nothing.
 */
const DAILY_INFLOW_PER_PLAYER = {
  combatLoot:    { min: 40,  max: 120 },  // ~80 avg copper from kills
  questRewards:  { min: 20,  max: 60  },  // 1-2 quests/day at 25-75c
  npcSales:      { min: 10,  max: 40  },  // selling loot to shops (new money enters)
};

/**
 * Sinks that remove copper from the economy per player per day.
 * These are "drains" — currency destroyed or returned to NPC control.
 */
const DAILY_OUTFLOW_PER_PLAYER = {
  shopPurchases: { min: 30,  max: 100 }, // buying items from NPC shops
  auctionFees:   { min: 0,   max: 20  }, // 5% listing + 10% sales tax
  craftingMats:  { min: 10,  max: 40  }, // buying raw materials from shops
};

/**
 * Thresholds used to evaluate whether inflation is within acceptable bounds.
 *
 * Note: In a game economy, players accumulating copper over time is intentional —
 * that's the "feeling of progress". The key checks are:
 *  - Sink ratio (drains must exist and remove a meaningful fraction of inflow)
 *  - Net copper per player per day (should not be so high that shops become trivial)
 *  - Average daily rate should stay moderate (peak days on small supply pools can spike)
 */
const INFLATION_THRESHOLDS = {
  maxAvgDailyInflationRate: 0.08, // avg daily supply growth should stay under 8%
  minSinkRatio: 0.40,             // sinks must remove at least 40% of daily inflow
  maxSinkRatio: 1.20,             // sinks should not exceed 120% of inflow (would be deflation)
  maxNetCopperPerPlayerPerDay: 80,// net gain per player per day should stay reasonable
  minNetCopperPerPlayerPerDay: 0, // net gain should be positive (players make progress)
};

// ============================================
// Simulation helpers
// ============================================

/**
 * Returns a deterministic value between min and max based on a seed offset.
 * Avoids Math.random() for reproducible test results.
 * @param {number} min
 * @param {number} max
 * @param {number} seed - integer offset for determinism
 * @returns {number}
 */
function deterministicInRange(min, max, seed) {
  const range = max - min;
  if (range === 0) return min;
  return min + (seed % (range + 1));
}

/**
 * Simulate one player's daily economic activity.
 * @param {number} daySeed - deterministic seed based on day index
 * @returns {{ inflow: number, outflow: number, net: number }}
 */
function simulatePlayerDay(daySeed) {
  let inflow = 0;
  let offset = daySeed;
  for (const [, range] of Object.entries(DAILY_INFLOW_PER_PLAYER)) {
    inflow += deterministicInRange(range.min, range.max, offset++);
  }

  let outflow = 0;
  for (const [, range] of Object.entries(DAILY_OUTFLOW_PER_PLAYER)) {
    outflow += deterministicInRange(range.min, range.max, offset++);
  }

  return { inflow, outflow, net: inflow - outflow };
}

/**
 * Run the full inflation simulation.
 * @param {Object} options
 * @param {number} options.playerCount - number of concurrent players
 * @param {number} options.durationDays - how many in-game days to simulate
 * @param {number} [options.initialSupply] - starting total copper in economy
 * @returns {Object} simulation result with daily snapshots and summary stats
 */
function simulateInflation({ playerCount, durationDays, initialSupply }) {
  const startingSupply = initialSupply !== undefined
    ? initialSupply
    : playerCount * 500; // each player starts with ~500 copper

  const snapshots = [];
  let currentSupply = startingSupply;

  for (let day = 1; day <= durationDays; day++) {
    let dayInflow = 0;
    let dayOutflow = 0;

    for (let p = 0; p < playerCount; p++) {
      const seed = day * 31 + p * 7; // deterministic per player per day
      const { inflow, outflow } = simulatePlayerDay(seed);
      dayInflow += inflow;
      dayOutflow += outflow;
    }

    const netChange = dayInflow - dayOutflow;
    const supplyBefore = currentSupply;
    currentSupply += netChange;
    const dailyRate = supplyBefore > 0 ? netChange / supplyBefore : 0;

    snapshots.push({
      day,
      supplyBefore,
      inflow: dayInflow,
      outflow: dayOutflow,
      net: netChange,
      supplyAfter: currentSupply,
      dailyInflationRate: dailyRate,
    });
  }

  const totalInflationRate = startingSupply > 0
    ? (currentSupply - startingSupply) / startingSupply
    : 0;

  const avgDailyRate = snapshots.reduce((sum, s) => sum + s.dailyInflationRate, 0) / snapshots.length;
  const maxDailyRate = Math.max(...snapshots.map(s => s.dailyInflationRate));
  const avgNetPerPlayer = snapshots.reduce((sum, s) => sum + s.net, 0) / (snapshots.length * playerCount);

  // Average sink ratio across all days
  const avgSinkRatio = snapshots.reduce((sum, s) => {
    return sum + (s.inflow > 0 ? s.outflow / s.inflow : 0);
  }, 0) / snapshots.length;

  return {
    playerCount,
    durationDays,
    startingSupply,
    finalSupply: currentSupply,
    totalInflationRate,
    avgDailyInflationRate: avgDailyRate,
    maxDailyInflationRate: maxDailyRate,
    avgNetCopperPerPlayerPerDay: avgNetPerPlayer,
    avgSinkRatio,
    snapshots,
  };
}

// ============================================
// Validation
// ============================================

/**
 * Validate simulation results against inflation thresholds.
 * @param {Object} result - from simulateInflation()
 * @returns {{ valid: boolean, violations: string[] }}
 */
function validateInflation(result) {
  const violations = [];
  const t = INFLATION_THRESHOLDS;

  if (result.avgDailyInflationRate > t.maxAvgDailyInflationRate) {
    violations.push(
      `Avg daily inflation rate ${(result.avgDailyInflationRate * 100).toFixed(2)}% exceeds threshold ${(t.maxAvgDailyInflationRate * 100).toFixed(2)}%`
    );
  }

  if (result.avgSinkRatio < t.minSinkRatio) {
    violations.push(
      `Avg sink ratio ${(result.avgSinkRatio * 100).toFixed(1)}% is below minimum ${(t.minSinkRatio * 100).toFixed(1)}%`
    );
  }

  if (result.avgSinkRatio > t.maxSinkRatio) {
    violations.push(
      `Avg sink ratio ${(result.avgSinkRatio * 100).toFixed(1)}% exceeds maximum ${(t.maxSinkRatio * 100).toFixed(1)}%`
    );
  }

  if (result.avgNetCopperPerPlayerPerDay > t.maxNetCopperPerPlayerPerDay) {
    violations.push(
      `Avg net copper/player/day ${result.avgNetCopperPerPlayerPerDay.toFixed(1)} exceeds threshold ${t.maxNetCopperPerPlayerPerDay}`
    );
  }

  if (result.avgNetCopperPerPlayerPerDay < t.minNetCopperPerPlayerPerDay) {
    violations.push(
      `Avg net copper/player/day ${result.avgNetCopperPerPlayerPerDay.toFixed(1)} is below minimum ${t.minNetCopperPerPlayerPerDay} (players losing money)`
    );
  }

  return { valid: violations.length === 0, violations };
}

/**
 * Calculate expected daily inflow/outflow ranges for a given player count.
 * Useful for verifying simulation math without running a full simulation.
 * @param {number} playerCount
 * @returns {{ minDailyInflow, maxDailyInflow, minDailyOutflow, maxDailyOutflow, minSinkRatio, maxSinkRatio }}
 */
function calculateExpectedRanges(playerCount) {
  const totalInflowMin = Object.values(DAILY_INFLOW_PER_PLAYER).reduce((s, r) => s + r.min, 0);
  const totalInflowMax = Object.values(DAILY_INFLOW_PER_PLAYER).reduce((s, r) => s + r.max, 0);
  const totalOutflowMin = Object.values(DAILY_OUTFLOW_PER_PLAYER).reduce((s, r) => s + r.min, 0);
  const totalOutflowMax = Object.values(DAILY_OUTFLOW_PER_PLAYER).reduce((s, r) => s + r.max, 0);

  return {
    minDailyInflow: totalInflowMin * playerCount,
    maxDailyInflow: totalInflowMax * playerCount,
    minDailyOutflow: totalOutflowMin * playerCount,
    maxDailyOutflow: totalOutflowMax * playerCount,
    // Worst-case sink ratio (low outflow / high inflow)
    minSinkRatio: totalOutflowMin / totalInflowMax,
    // Best-case sink ratio (high outflow / low inflow)
    maxSinkRatio: totalOutflowMax / totalInflowMin,
  };
}

// ============================================
// Exports
// ============================================

module.exports = {
  DAILY_INFLOW_PER_PLAYER,
  DAILY_OUTFLOW_PER_PLAYER,
  INFLATION_THRESHOLDS,
  simulatePlayerDay,
  simulateInflation,
  validateInflation,
  calculateExpectedRanges,
  deterministicInRange,
};
