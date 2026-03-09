/**
 * Weather Forecast Service
 * Generates probabilistic weather forecasts using Markov chain propagation
 * over the transition probabilities defined in weatherService.js.
 */

const {
  WEATHER_TYPES,
  WEATHER_TRANSITIONS,
  getCurrentWeatherType,
  getEffectsForType,
  GLOBAL_REGION
} = require('./weatherService');

const DEFAULT_STEPS = 4;

// ==========================================
// Internal helpers
// ==========================================

/**
 * Build an initial probability distribution with 1.0 at startWeather.
 * @param {string} startWeather
 * @returns {Object}
 */
function initDistribution(startWeather) {
  const dist = {};
  for (const type of Object.values(WEATHER_TYPES)) {
    dist[type] = 0;
  }
  dist[startWeather] = 1.0;
  return dist;
}

/**
 * Propagate a probability distribution one step forward using the transition matrix.
 * @param {Object} dist - current distribution { weatherType: probability }
 * @returns {Object} next distribution
 */
function propagateOne(dist) {
  const next = {};
  for (const type of Object.values(WEATHER_TYPES)) {
    next[type] = 0;
  }
  for (const [fromType, prob] of Object.entries(dist)) {
    if (prob <= 0) continue;
    const transitions = WEATHER_TRANSITIONS[fromType] || [];
    for (const t of transitions) {
      next[t.next] = (next[t.next] || 0) + prob * t.prob;
    }
  }
  return next;
}

/**
 * Find the weather type with the highest probability in a distribution.
 * @param {Object} dist
 * @returns {{ type: string, probability: number }}
 */
function topEntry(dist) {
  let bestType = WEATHER_TYPES.CLEAR;
  let bestProb = 0;
  for (const [type, prob] of Object.entries(dist)) {
    if (prob > bestProb) {
      bestProb = prob;
      bestType = type;
    }
  }
  return { type: bestType, probability: bestProb };
}

// ==========================================
// Public API
// ==========================================

/**
 * Compute full probability distribution after N transition steps.
 * Useful for analytics or advanced forecasting.
 * @param {string} startWeather - starting weather type
 * @param {number} steps - number of forward steps
 * @returns {Object} { weatherType: probability }
 */
function computeForecastDistribution(startWeather, steps) {
  if (!startWeather || !Object.values(WEATHER_TYPES).includes(startWeather)) {
    startWeather = WEATHER_TYPES.CLEAR;
  }
  let dist = initDistribution(startWeather);
  for (let i = 0; i < steps; i++) {
    dist = propagateOne(dist);
  }
  return dist;
}

/**
 * Get sorted next-period probabilities from a weather type.
 * @param {string} weatherType
 * @returns {Array<{ type: string, probability: number }>}
 */
function getNextPeriodProbabilities(weatherType) {
  const transitions = WEATHER_TRANSITIONS[weatherType] || [];
  return transitions
    .map(t => ({ type: t.next, probability: t.prob }))
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Generate a multi-period weather forecast for a region.
 * Each forecast period includes the most likely weather, its probability,
 * a confidence label, and a list of alternatives above a threshold.
 * @param {string} [regionId=GLOBAL_REGION]
 * @param {number} [steps=DEFAULT_STEPS]
 * @returns {Array<ForecastPeriod>}
 *
 * @typedef {Object} ForecastPeriod
 * @property {number} period - 1-based period index
 * @property {string} mostLikely - weather type key
 * @property {number} probability - rounded to 2 decimal places
 * @property {string} confidence - 'high' | 'moderate' | 'low'
 * @property {Array<{ type: string, probability: number }>} alternatives - other options >= 10%
 * @property {Object} effects - weather effects object
 */
function generateForecast(regionId = GLOBAL_REGION, steps = DEFAULT_STEPS) {
  const currentWeather = getCurrentWeatherType(regionId);
  const forecast = [];
  let dist = initDistribution(currentWeather);

  for (let step = 1; step <= steps; step++) {
    dist = propagateOne(dist);

    const { type: mostLikelyType, probability: topProb } = topEntry(dist);

    const alternatives = Object.entries(dist)
      .filter(([, p]) => p >= 0.10)
      .sort((a, b) => b[1] - a[1])
      .map(([type, prob]) => ({ type, probability: Math.round(prob * 100) / 100 }));

    const confidence = step === 1 ? 'high' : step === 2 ? 'moderate' : 'low';

    forecast.push({
      period: step,
      mostLikely: mostLikelyType,
      probability: Math.round(topProb * 100) / 100,
      confidence,
      alternatives,
      effects: getEffectsForType(mostLikelyType)
    });
  }

  return forecast;
}

/**
 * Format forecast as a player-readable string.
 * @param {string} [regionId=GLOBAL_REGION]
 * @param {number} [steps=DEFAULT_STEPS]
 * @returns {string}
 */
function formatForecast(regionId = GLOBAL_REGION, steps = DEFAULT_STEPS) {
  const forecast = generateForecast(regionId, steps);
  const lines = ['=== Weather Forecast ==='];

  for (const f of forecast) {
    const pct = Math.round(f.probability * 100);
    lines.push(`Period ${f.period} [${f.confidence} confidence]: ${f.effects.description} (${pct}% likely)`);
    if (f.alternatives.length > 1) {
      const alt = f.alternatives[1];
      if (alt.probability >= 0.15) {
        const altEffects = getEffectsForType(alt.type);
        lines.push(`  Also possible: ${altEffects.description} (${Math.round(alt.probability * 100)}%)`);
      }
    }
  }

  return lines.join('\n');
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  DEFAULT_STEPS,
  computeForecastDistribution,
  getNextPeriodProbabilities,
  generateForecast,
  formatForecast
};
