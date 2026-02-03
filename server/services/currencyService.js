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
 * Format a copper amount as a human-readable currency string
 * Examples:
 *   10000 copper = "1g"
 *   10150 copper = "1g 1s 50c"
 *   150 copper = "1s 50c"
 *   50 copper = "50c"
 *   0 copper = "0c"
 *
 * @param {number} totalCopper - Total copper amount to format
 * @param {object} [options] - Formatting options
 * @param {boolean} [options.long=false] - Use long names (e.g., "1 gold" instead of "1g")
 * @param {boolean} [options.showAll=false] - Show all denominations even if zero (e.g., "0g 0s 50c")
 * @param {string} [options.separator=' '] - Separator between currency parts
 * @returns {{ result: string, formatted: string }}
 */
function formatCurrency(totalCopper, options) {
  if (typeof totalCopper !== 'number' || isNaN(totalCopper) || totalCopper < 0) {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, formatted: '' };
  }

  const opts = Object.assign({ long: false, showAll: false, separator: ' ' }, options || {});
  const bd = breakdown(totalCopper);

  if (bd.result !== CURRENCY_RESULT_CODES.SUCCESS) {
    return { result: bd.result, formatted: '' };
  }

  const parts = [];

  if (opts.long) {
    if (bd.gold > 0 || opts.showAll) {
      parts.push(bd.gold + ' gold');
    }
    if (bd.silver > 0 || opts.showAll) {
      parts.push(bd.silver + ' silver');
    }
    if (bd.copper > 0 || opts.showAll || parts.length === 0) {
      parts.push(bd.copper + ' copper');
    }
  } else {
    if (bd.gold > 0 || opts.showAll) {
      parts.push(bd.gold + 'g');
    }
    if (bd.silver > 0 || opts.showAll) {
      parts.push(bd.silver + 's');
    }
    if (bd.copper > 0 || opts.showAll || parts.length === 0) {
      parts.push(bd.copper + 'c');
    }
  }

  return {
    result: CURRENCY_RESULT_CODES.SUCCESS,
    formatted: parts.join(opts.separator)
  };
}

/**
 * Format a currency breakdown object (gold, silver, copper) as a display string
 * @param {number} gold - Gold amount
 * @param {number} silver - Silver amount
 * @param {number} copper - Copper amount
 * @param {object} [options] - Same options as formatCurrency
 * @returns {{ result: string, formatted: string }}
 */
function formatBreakdown(gold, silver, copper, options) {
  const combined = combine(gold, silver, copper);
  if (combined.result !== CURRENCY_RESULT_CODES.SUCCESS) {
    return { result: combined.result, formatted: '' };
  }
  return formatCurrency(combined.totalCopper, options);
}

/**
 * Parse a currency display string back to copper
 * Supports formats like "1g 2s 50c", "1 gold 2 silver 50 copper", "1g2s50c"
 * @param {string} currencyString - The string to parse
 * @returns {{ result: string, totalCopper: number }}
 */
function parseCurrencyString(currencyString) {
  if (typeof currencyString !== 'string' || currencyString.trim() === '') {
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, totalCopper: 0 };
  }

  const str = currencyString.trim().toLowerCase();
  let gold = 0;
  let silver = 0;
  let copper = 0;

  // Match patterns like "1g", "1 gold", "1 g"
  const goldMatch = str.match(/(\d+)\s*(?:g(?:old)?)\b/);
  const silverMatch = str.match(/(\d+)\s*(?:s(?:ilver)?)\b/);
  const copperMatch = str.match(/(\d+)\s*(?:c(?:opper)?)\b/);

  if (!goldMatch && !silverMatch && !copperMatch) {
    // Try plain number (treated as copper)
    const plainNum = parseInt(str, 10);
    if (!isNaN(plainNum) && plainNum >= 0 && String(plainNum) === str) {
      return { result: CURRENCY_RESULT_CODES.SUCCESS, totalCopper: plainNum };
    }
    return { result: CURRENCY_RESULT_CODES.INVALID_AMOUNT, totalCopper: 0 };
  }

  if (goldMatch) gold = parseInt(goldMatch[1], 10);
  if (silverMatch) silver = parseInt(silverMatch[1], 10);
  if (copperMatch) copper = parseInt(copperMatch[1], 10);

  const combined = combine(gold, silver, copper);
  return { result: combined.result, totalCopper: combined.totalCopper };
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
  formatCurrency,
  formatBreakdown,
  parseCurrencyString,
  CURRENCY_RESULT_CODES,
  CURRENCY_TYPES,
  COPPER_PER_SILVER,
  COPPER_PER_GOLD,
  SILVER_PER_GOLD
};
