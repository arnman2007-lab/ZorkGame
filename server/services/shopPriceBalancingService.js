/**
 * Shop Price Balancing Service
 * Defines and validates balanced buy/sell price ratios for different shop types.
 * Buy price = what player pays to shop. Sell price = what shop pays player.
 */

/**
 * Balanced price ratios per shop type.
 * buyMultiplier: multiplier applied to item's base value for player purchases
 * sellMultiplier: multiplier applied to item's base value when shop buys from player
 * Sell must always be strictly less than buy to ensure shop profit margin.
 */
const SHOP_TYPE_RATIOS = {
  general:      { buyMultiplier: 1.00, sellMultiplier: 0.50 }, // Standard 2:1 ratio
  weapons:      { buyMultiplier: 1.10, sellMultiplier: 0.55 }, // Slight markup, same 2:1 internal ratio
  armor:        { buyMultiplier: 1.10, sellMultiplier: 0.55 }, // Same as weapons
  magic:        { buyMultiplier: 1.25, sellMultiplier: 0.50 }, // Premium buy, standard sell
  consumables:  { buyMultiplier: 1.00, sellMultiplier: 0.40 }, // Perishables have lower resale
  luxury:       { buyMultiplier: 1.50, sellMultiplier: 0.60 }, // High-end goods, better resale
  blackmarket:  { buyMultiplier: 0.80, sellMultiplier: 0.70 }, // Discounted buy, high resale (no questions asked)
  crafting:     { buyMultiplier: 1.00, sellMultiplier: 0.45 }, // Materials sell at slightly less
  food:         { buyMultiplier: 0.90, sellMultiplier: 0.35 }, // Cheap to buy, poor resale
  quest:        { buyMultiplier: 1.00, sellMultiplier: 0.00 }, // Quest shops don't buy from players
};

/**
 * Balance validation thresholds.
 * Ensures no shop type has ratios that are economically absurd.
 */
const BALANCE_THRESHOLDS = {
  minBuyMultiplier: 0.50,   // No shop sells for less than half base value
  maxBuyMultiplier: 2.00,   // No shop sells for more than double base value
  minSellMultiplier: 0.00,  // Some shops (quest) don't buy at all
  maxSellMultiplier: 0.85,  // Shop always retains at least 15% margin when reselling
  maxSellBuyRatio: 0.90,    // sell / buy ratio must be below 90% (shop must profit on resale)
};

/**
 * Validate that a single shop type's ratios are within balanced thresholds.
 * @param {string} shopType - Shop type name
 * @param {Object} ratios - { buyMultiplier, sellMultiplier }
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateShopTypeRatios(shopType, ratios) {
  const errors = [];
  const { buyMultiplier, sellMultiplier } = ratios;

  if (buyMultiplier < BALANCE_THRESHOLDS.minBuyMultiplier) {
    errors.push(`${shopType}: buyMultiplier ${buyMultiplier} is below minimum ${BALANCE_THRESHOLDS.minBuyMultiplier}`);
  }
  if (buyMultiplier > BALANCE_THRESHOLDS.maxBuyMultiplier) {
    errors.push(`${shopType}: buyMultiplier ${buyMultiplier} exceeds maximum ${BALANCE_THRESHOLDS.maxBuyMultiplier}`);
  }
  if (sellMultiplier < BALANCE_THRESHOLDS.minSellMultiplier) {
    errors.push(`${shopType}: sellMultiplier ${sellMultiplier} is below minimum ${BALANCE_THRESHOLDS.minSellMultiplier}`);
  }
  if (sellMultiplier > BALANCE_THRESHOLDS.maxSellMultiplier) {
    errors.push(`${shopType}: sellMultiplier ${sellMultiplier} exceeds maximum ${BALANCE_THRESHOLDS.maxSellMultiplier}`);
  }

  // Sell price must be strictly less than buy price (unless both are 0)
  if (buyMultiplier > 0 && sellMultiplier >= buyMultiplier) {
    errors.push(`${shopType}: sellMultiplier (${sellMultiplier}) must be less than buyMultiplier (${buyMultiplier})`);
  }

  // Sell/buy ratio check (only if buy > 0)
  if (buyMultiplier > 0) {
    const ratio = sellMultiplier / buyMultiplier;
    if (ratio > BALANCE_THRESHOLDS.maxSellBuyRatio) {
      errors.push(`${shopType}: sell/buy ratio ${ratio.toFixed(2)} exceeds maximum ${BALANCE_THRESHOLDS.maxSellBuyRatio}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate all shop type ratios against balance thresholds.
 * @returns {{ valid: boolean, errors: string[], results: Object }}
 */
function validateAllRatios() {
  const allErrors = [];
  const results = {};

  for (const [shopType, ratios] of Object.entries(SHOP_TYPE_RATIOS)) {
    const result = validateShopTypeRatios(shopType, ratios);
    results[shopType] = result;
    allErrors.push(...result.errors);
  }

  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    results
  };
}

/**
 * Get the ratios for a given shop type, falling back to 'general' if unknown.
 * @param {string} shopType
 * @returns {{ buyMultiplier: number, sellMultiplier: number }}
 */
function getRatiosForShopType(shopType) {
  return SHOP_TYPE_RATIOS[shopType] || SHOP_TYPE_RATIOS.general;
}

/**
 * Calculate effective buy and sell prices for an item.
 * @param {number} baseValueCopper - Item base value in copper
 * @param {string} shopType - Shop type
 * @returns {{ buyPrice: number, sellPrice: number, margin: number, shopType: string }}
 */
function calculateBalancedPrices(baseValueCopper, shopType) {
  const ratios = getRatiosForShopType(shopType);
  const buyPrice = Math.floor(baseValueCopper * ratios.buyMultiplier);
  const sellPrice = Math.floor(baseValueCopper * ratios.sellMultiplier);
  const margin = buyPrice - sellPrice;

  return {
    shopType,
    baseValue: baseValueCopper,
    buyPrice,
    sellPrice,
    margin,
    buyMultiplier: ratios.buyMultiplier,
    sellMultiplier: ratios.sellMultiplier
  };
}

/**
 * Get a summary of all shop types and their configured ratios.
 * @returns {Object[]} Array of shop type summaries
 */
function getShopTypeSummary() {
  return Object.entries(SHOP_TYPE_RATIOS).map(([shopType, ratios]) => ({
    shopType,
    buyMultiplier: ratios.buyMultiplier,
    sellMultiplier: ratios.sellMultiplier,
    sellBuyRatio: ratios.buyMultiplier > 0
      ? parseFloat((ratios.sellMultiplier / ratios.buyMultiplier).toFixed(4))
      : 0
  }));
}

module.exports = {
  SHOP_TYPE_RATIOS,
  BALANCE_THRESHOLDS,
  validateShopTypeRatios,
  validateAllRatios,
  getRatiosForShopType,
  calculateBalancedPrices,
  getShopTypeSummary
};
