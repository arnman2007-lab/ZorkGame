/**
 * Money Command
 * Parses and executes the "money" command to check player wealth
 */

const currencyService = require('../services/currencyService');

// Money command aliases
const MONEY_ALIASES = [
  'money',
  'gold',
  'wealth',
  'balance',
  'cash',
  'coins',
  'purse',
  'check balance',
  'check money',
  'check gold',
  'check wealth'
];

/**
 * Check if input is a money command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a money command
 */
function isMoneyCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  return MONEY_ALIASES.includes(normalized);
}

/**
 * Parse a money command
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parseMoneyCommand(input) {
  if (input === null || input === undefined || typeof input !== 'string') {
    return {
      isMoney: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isMoney: false,
      error: 'Empty input'
    };
  }

  if (MONEY_ALIASES.includes(normalized)) {
    return {
      isMoney: true,
      originalInput: input
    };
  }

  return {
    isMoney: false,
    originalInput: input
  };
}

/**
 * Execute the money command for a character
 * @param {number} characterId - ID of the character
 * @param {Object} [options] - Options
 * @param {Object} [options.db] - Database connection (for dependency injection)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @returns {Promise<Object>} Result containing currency information
 */
async function executeMoney(characterId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  try {
    let character;

    if ('characterData' in options) {
      // Use injected character data (for testing without DB)
      character = options.characterData;
    } else if (options.db) {
      // Use injected database connection
      const rows = await options.db.query(
        'SELECT id, name, currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      character = rows && rows.length > 0 ? rows[0] : null;
    } else {
      // Default: try to require database module
      const db = require('../database');
      const rows = await db.query(
        'SELECT id, name, currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      character = rows && rows.length > 0 ? rows[0] : null;
    }

    if (!character) {
      return {
        success: false,
        error: 'Character not found',
        errorCode: 'CHARACTER_NOT_FOUND'
      };
    }

    const totalCopper = ((character.currency_gold||0)*10000) + ((character.currency_silver||0)*100) + (character.currency_copper||0);

    // Get breakdown
    const bd = currencyService.breakdown(totalCopper);

    // Get formatted strings
    const shortFormat = currencyService.formatCurrency(totalCopper);
    const longFormat = currencyService.formatCurrency(totalCopper, { long: true });
    const fullFormat = currencyService.formatCurrency(totalCopper, { long: true, showAll: true });

    return {
      success: true,
      characterId,
      characterName: character.name,
      totalCopper,
      gold: bd.gold,
      silver: bd.silver,
      copper: bd.copper,
      formatted: shortFormat.formatted,
      formattedLong: longFormat.formatted,
      formattedFull: fullFormat.formatted
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'An error occurred while checking money',
      errorCode: 'MONEY_ERROR'
    };
  }
}

/**
 * Execute the money command using parsed input
 * @param {number} characterId - ID of the character
 * @param {string} input - Player input to parse and execute
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Result
 */
async function executeMoneyCommand(characterId, input, options = {}) {
  const parsed = parseMoneyCommand(input);

  if (!parsed.isMoney) {
    return {
      success: false,
      isMoneyCommand: false,
      error: 'Not a money command',
      errorCode: 'NOT_MONEY_COMMAND'
    };
  }

  const result = await executeMoney(characterId, options);
  return {
    ...result,
    isMoneyCommand: true
  };
}

/**
 * Format money result for text output
 * @param {Object} moneyResult - Result from executeMoney
 * @returns {string} Formatted text description
 */
function formatMoneyResult(moneyResult) {
  if (!moneyResult || !moneyResult.success) {
    return moneyResult?.error || 'Could not check your money.';
  }

  if (moneyResult.totalCopper === 0) {
    return 'Your purse is empty. You have no money.';
  }

  const lines = [
    `You have ${moneyResult.formattedLong}.`
  ];

  // Show breakdown if more than one denomination
  const denominations = [moneyResult.gold, moneyResult.silver, moneyResult.copper].filter(d => d > 0).length;
  if (denominations > 1) {
    lines.push(`  (${moneyResult.formatted})`);
  }

  // Show total in copper if player has gold or silver
  if (moneyResult.gold > 0 || moneyResult.silver > 0) {
    lines.push(`  Total: ${moneyResult.totalCopper} copper`);
  }

  return lines.join('\n');
}

/**
 * Get all money command aliases
 * @returns {Array<string>} Array of money command aliases
 */
function getMoneyAliases() {
  return [...MONEY_ALIASES];
}

module.exports = {
  isMoneyCommand,
  parseMoneyCommand,
  executeMoney,
  executeMoneyCommand,
  formatMoneyResult,
  getMoneyAliases,
  MONEY_ALIASES
};
