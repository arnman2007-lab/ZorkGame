/**
 * Currency Conversion Service
 * Handles conversion between copper, silver, and gold currencies
 *
 * Exchange rates:
 *   1 gold = 100 silver = 10000 copper
 *   1 silver = 100 copper
 */

// Currency conversion rates (everything relative to copper)
const COPPER_PER_SILVER = 100;
const COPPER_PER_GOLD = 10000;
const SILVER_PER_GOLD = 100;

// Result codes
const CURRENCY_RESULT_CODES = {
  SUCCESS: 'success',
  INVALID_AMOUNT: 'invalid_amount',
  INVALID_CURRENCY: 'invalid_currency',
  INSUFFICIENT_FUNDS: 'insufficient_funds'
};

// Valid currency types
const CURRENCY_TYPES = {
  COPPER: 'copper',
  SILVER: 'silver',
  GOLD: 'gold'
};

/**
 * Convert any currency amount to its copper equivalent
 * @param {number} amount - The amount to convert
 * @param {string} fromCurrency - The currency type ('copper', 'silver', 'gold')
 * @returns {{ result: string, copperAmount: number }}
 */
function toCopper(amount, fromCurrency) {
  if (typeof amount !== 'number' || isNaN(amount) || amount < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, copperAmount: 0 };
  }

  const currency = (fromCurrency || '').toLowerCase();

  switch (currency) {
    case CURRENCY_TYPES.COPPER:
      return { result: CURRENCY_RESULT_CODES.SUCCESS, copperAmount: Math.floor(amount) };
    case CURRENCY_TYPES.SILVER:
      return { result: CURRENCY_RESULT_CODES.SUCCESS, copperAmount: Math.floor(amount * COPPER_PER_SILVER) };
    case CURRENCY_TYPES.GOLD:
      return { result: CURRENCY_RESULT_CODES.SUCCESS, copperAmount: Math.floor(amount * COPPER_PER_GOLD) };
    default:
      return { result: CURRENCY_RESULT_CODES.INVALID_CURRENCY, copperAmount: 0 };
  }
}

/**
 * Convert copper to a specific currency
 * @param {number} copperAmount - The copper amount to convert
 * @param {string} toCurrency - Target currency type ('copper', 'silver', 'gold')
 * @returns {{ result: string, amount: number, remainder: number }}
 */
function fromCopper(copperAmount, toCurrency) {
  if (typeof copperAmount !== 'number' || isNaN(copperAmount) || copperAmount < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, amount: 0, remainder: 0 };
  }

  const copper = Math.floor(copperAmount);
  const currency = (toCurrency || '').toLowerCase();

  switch (currency) {
    case CURRENCY_TYPES.COPPER:
      return { result: CURRENCY_RESULT_CODES.SUCCESS, amount: copper, remainder: 0 };
    case CURRENCY_TYPES.SILVER:
      return {
        result: CURRENCY_RESULT_CODES.SUCCESS,
        amount: Math.floor(copper / COPPER_PER_SILVER),
        remainder: copper % COPPER_PER_SILVER
      };
    case CURRENCY_TYPES.GOLD:
      return {
        result: CURRENCY_RESULT_CODES.SUCCESS,
        amount: Math.floor(copper / COPPER_PER_GOLD),
        remainder: copper % COPPER_PER_GOLD
      };
    default:
      return { result: CURRENCY_RESULT_CODES.INVALID_CURRENCY, amount: 0, remainder: 0 };
  }
}

/**
 * Break down a copper amount into gold, silver, and copper components
 * @param {number} totalCopper - Total copper amount
 * @returns {{ result: string, gold: number, silver: number, copper: number }}
 */
function breakdown(totalCopper) {
  if (typeof totalCopper !== 'number' || isNaN(totalCopper) || totalCopper < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, gold: 0, silver: 0, copper: 0 };
  }

  let remaining = Math.floor(totalCopper);

  const gold = Math.floor(remaining / COPPER_PER_GOLD);
  remaining -= gold * COPPER_PER_GOLD;

  const silver = Math.floor(remaining / COPPER_PER_SILVER);
  remaining -= silver * COPPER_PER_SILVER;

  return {
    result: CURRENCY_RESULT_CODES.SUCCESS,
    gold,
    silver,
    copper: remaining
  };
}

/**
 * Combine gold, silver, and copper into a total copper value
 * @param {number} gold - Gold amount
 * @param {number} silver - Silver amount
 * @param {number} copper - Copper amount
 * @returns {{ result: string, totalCopper: number }}
 */
function combine(gold, silver, copper) {
  gold = gold || 0;
  silver = silver || 0;
  copper = copper || 0;

  if (typeof gold !== 'number' || typeof silver !== 'number' || typeof copper !== 'number') {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, totalCopper: 0 };
  }

  if (isNaN(gold) || isNaN(silver) || isNaN(copper)) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, totalCopper: 0 };
  }

  if (gold < 0 || silver < 0 || copper < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, totalCopper: 0 };
  }

  const totalCopper = Math.floor(gold) * COPPER_PER_GOLD +
                      Math.floor(silver) * COPPER_PER_SILVER +
                      Math.floor(copper);

  return { result: CURRENCY_RESULT_CODES.SUCCESS, totalCopper };
}

/**
 * Convert between two currency types
 * @param {number} amount - Amount to convert
 * @param {string} fromCurrency - Source currency type
 * @param {string} toCurrency - Target currency type
 * @returns {{ result: string, amount: number, remainder: number }}
 */
function convert(amount, fromCurrency, toCurrency) {
  const copperResult = toCopper(amount, fromCurrency);
  if (copperResult.result !== CURRENCY_RESULT_CODES.SUCCESS) {
    return { result: copperResult.result, amount: 0, remainder: 0 };
  }

  return fromCopper(copperResult.copperAmount, toCurrency);
}

/**
 * Check if a player can afford a cost
 * @param {number} playerCopper - Player's total copper
 * @param {number} costCopper - Cost in copper
 * @returns {{ result: string, canAfford: boolean, shortfall: number }}
 */
function canAfford(playerCopper, costCopper) {
  if (typeof playerCopper !== 'number' || isNaN(playerCopper) || playerCopper < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, canAfford: false, shortfall: 0 };
  }
  if (typeof costCopper !== 'number' || isNaN(costCopper) || costCopper < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, canAfford: false, shortfall: 0 };
  }

  const afford = playerCopper >= costCopper;
  return {
    result: CURRENCY_RESULT_CODES.SUCCESS,
    canAfford: afford,
    shortfall: afford ? 0 : costCopper - playerCopper
  };
}

/**
 * Get the conversion rates
 * @returns {{ copperPerSilver: number, copperPerGold: number, silverPerGold: number }}
 */
function getRates() {
  return {
    copperPerSilver: COPPER_PER_SILVER,
    copperPerGold: COPPER_PER_GOLD,
    silverPerGold: SILVER_PER_GOLD
  };
}

/**
 * Validate a currency type string
 * @param {string} currencyType - The currency type to validate
 * @returns {boolean}
 */
function isValidCurrency(currencyType) {
  if (typeof currencyType !== 'string') return false;
  const lower = currencyType.toLowerCase();
  return lower === CURRENCY_TYPES.COPPER ||
         lower === CURRENCY_TYPES.SILVER ||
         lower === CURRENCY_TYPES.GOLD;
}

module.exports = {
  toCopper,
  fromCopper,
  breakdown,
  combine,
  convert,
  canAfford,
  getRates,
  isValidCurrency,
  CURRENCY_RESULT_CODES,
  CURRENCY_TYPES,
  COPPER_PER_SILVER,
  COPPER_PER_GOLD,
  SILVER_PER_GOLD
};
