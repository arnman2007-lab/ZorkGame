/**
 * Currency Transaction Service
 * Handles adding, removing, and transferring currency between characters
 * All currency amounts are stored and processed in copper (base unit)
 */

const currencyService = require('./currencyService');

const TRANSACTION_TYPES = {
  ADD: 'add',
  REMOVE: 'remove',
  TRANSFER: 'transfer'
};

const TRANSACTION_RESULT_CODES = {
  SUCCESS: 'success',
  INVALID_AMOUNT: 'invalid_amount',
  INVALID_CHARACTER: 'invalid_character',
  INSUFFICIENT_FUNDS: 'insufficient_funds',
  SAME_CHARACTER: 'same_character',
  DATABASE_ERROR: 'database_error'
};

/**
 * Validate a copper amount for transactions
 * @param {number} amount - Amount in copper
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateAmount(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { valid: false, error: 'Amount must be a number' };
  }
  if (!Number.isFinite(amount)) {
    return { valid: false, error: 'Amount must be finite' };
  }
  if (amount <= 0) {
    return { valid: false, error: 'Amount must be greater than zero' };
  }
  if (!Number.isInteger(amount)) {
    return { valid: false, error: 'Amount must be a whole number (copper)' };
  }
  return { valid: true, error: null };
}

/**
 * Validate a character ID
 * @param {number} characterId - Character ID
 * @returns {{ valid: boolean, error: string|null }}
 */
function validateCharacterId(characterId) {
  if (typeof characterId !== 'number' || isNaN(characterId)) {
    return { valid: false, error: 'Character ID must be a number' };
  }
  if (!Number.isInteger(characterId) || characterId <= 0) {
    return { valid: false, error: 'Character ID must be a positive integer' };
  }
  return { valid: true, error: null };
}

/**
 * Add currency to a character
 * @param {number} characterId - Character to add currency to
 * @param {number} amount - Amount of copper to add
 * @param {Object} [options] - Options
 * @param {Object} [options.db] - Database connection (dependency injection)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @param {string} [options.reason] - Reason for the transaction (for logging)
 * @returns {Promise<Object>} Transaction result
 */
async function addCurrency(characterId, amount, options = {}) {
  const charValidation = validateCharacterId(characterId);
  if (!charValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.ADD,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
      error: charValidation.error
    };
  }

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.ADD,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT,
      error: amountValidation.error
    };
  }

  try {
    let previousBalance;
    let newBalance;

    if ('characterData' in options) {
      // Testing mode with injected data
      const character = options.characterData;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.ADD,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;
      newBalance = previousBalance + amount;
    } else if (options.db) {
      // Database mode
      const rows = await options.db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      const character = rows && rows.length > 0 ? rows[0] : null;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.ADD,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;
      newBalance = previousBalance + amount;

      await options.db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [newBalance, characterId]
      );
    } else {
      const db = require('../database');
      const rows = await db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      const character = rows && rows.length > 0 ? rows[0] : null;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.ADD,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;
      newBalance = previousBalance + amount;

      await db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [newBalance, characterId]
      );
    }

    return {
      success: true,
      type: TRANSACTION_TYPES.ADD,
      characterId,
      amount,
      previousBalance,
      newBalance,
      reason: options.reason || null,
      formatted: currencyService.formatCurrency(amount).formatted,
      formattedNewBalance: currencyService.formatCurrency(newBalance).formatted
    };
  } catch (error) {
    return {
      success: false,
      type: TRANSACTION_TYPES.ADD,
      errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during add transaction'
    };
  }
}

/**
 * Remove currency from a character
 * @param {number} characterId - Character to remove currency from
 * @param {number} amount - Amount of copper to remove
 * @param {Object} [options] - Options
 * @param {Object} [options.db] - Database connection (dependency injection)
 * @param {Object} [options.characterData] - Pre-loaded character data (for testing)
 * @param {string} [options.reason] - Reason for the transaction (for logging)
 * @returns {Promise<Object>} Transaction result
 */
async function removeCurrency(characterId, amount, options = {}) {
  const charValidation = validateCharacterId(characterId);
  if (!charValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.REMOVE,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
      error: charValidation.error
    };
  }

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.REMOVE,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT,
      error: amountValidation.error
    };
  }

  try {
    let previousBalance;
    let newBalance;

    if ('characterData' in options) {
      const character = options.characterData;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;

      const affordCheck = currencyService.canAfford(previousBalance, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds',
          currentBalance: previousBalance,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      newBalance = previousBalance - amount;
    } else if (options.db) {
      const rows = await options.db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      const character = rows && rows.length > 0 ? rows[0] : null;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;

      const affordCheck = currencyService.canAfford(previousBalance, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds',
          currentBalance: previousBalance,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      newBalance = previousBalance - amount;

      await options.db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [newBalance, characterId]
      );
    } else {
      const db = require('../database');
      const rows = await db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [characterId]
      );
      const character = rows && rows.length > 0 ? rows[0] : null;
      if (!character) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Character not found'
        };
      }
      previousBalance = character.currency_copper || 0;

      const affordCheck = currencyService.canAfford(previousBalance, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.REMOVE,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds',
          currentBalance: previousBalance,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      newBalance = previousBalance - amount;

      await db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [newBalance, characterId]
      );
    }

    return {
      success: true,
      type: TRANSACTION_TYPES.REMOVE,
      characterId,
      amount,
      previousBalance,
      newBalance,
      reason: options.reason || null,
      formatted: currencyService.formatCurrency(amount).formatted,
      formattedNewBalance: currencyService.formatCurrency(newBalance).formatted
    };
  } catch (error) {
    return {
      success: false,
      type: TRANSACTION_TYPES.REMOVE,
      errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during remove transaction'
    };
  }
}

/**
 * Transfer currency between two characters
 * @param {number} fromCharacterId - Character sending currency
 * @param {number} toCharacterId - Character receiving currency
 * @param {number} amount - Amount of copper to transfer
 * @param {Object} [options] - Options
 * @param {Object} [options.db] - Database connection (dependency injection)
 * @param {Object} [options.fromCharacterData] - Pre-loaded sender data (for testing)
 * @param {Object} [options.toCharacterData] - Pre-loaded receiver data (for testing)
 * @param {string} [options.reason] - Reason for the transaction
 * @returns {Promise<Object>} Transaction result
 */
async function transferCurrency(fromCharacterId, toCharacterId, amount, options = {}) {
  const fromValidation = validateCharacterId(fromCharacterId);
  if (!fromValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.TRANSFER,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
      error: 'Invalid sender: ' + fromValidation.error
    };
  }

  const toValidation = validateCharacterId(toCharacterId);
  if (!toValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.TRANSFER,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
      error: 'Invalid recipient: ' + toValidation.error
    };
  }

  if (fromCharacterId === toCharacterId) {
    return {
      success: false,
      type: TRANSACTION_TYPES.TRANSFER,
      errorCode: TRANSACTION_RESULT_CODES.SAME_CHARACTER,
      error: 'Cannot transfer currency to yourself'
    };
  }

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) {
    return {
      success: false,
      type: TRANSACTION_TYPES.TRANSFER,
      errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT,
      error: amountValidation.error
    };
  }

  try {
    let fromPrevious, fromNew, toPrevious, toNew;

    if ('fromCharacterData' in options && 'toCharacterData' in options) {
      // Testing mode
      const fromChar = options.fromCharacterData;
      const toChar = options.toCharacterData;

      if (!fromChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Sender not found'
        };
      }
      if (!toChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Recipient not found'
        };
      }

      fromPrevious = fromChar.currency_copper || 0;

      const affordCheck = currencyService.canAfford(fromPrevious, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds for transfer',
          currentBalance: fromPrevious,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      fromNew = fromPrevious - amount;
      toPrevious = toChar.currency_copper || 0;
      toNew = toPrevious + amount;
    } else if (options.db) {
      // Database mode
      const fromRows = await options.db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [fromCharacterId]
      );
      const fromChar = fromRows && fromRows.length > 0 ? fromRows[0] : null;
      if (!fromChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Sender not found'
        };
      }

      const toRows = await options.db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [toCharacterId]
      );
      const toChar = toRows && toRows.length > 0 ? toRows[0] : null;
      if (!toChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Recipient not found'
        };
      }

      fromPrevious = fromChar.currency_copper || 0;

      const affordCheck = currencyService.canAfford(fromPrevious, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds for transfer',
          currentBalance: fromPrevious,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      fromNew = fromPrevious - amount;
      toPrevious = toChar.currency_copper || 0;
      toNew = toPrevious + amount;

      await options.db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [fromNew, fromCharacterId]
      );
      await options.db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [toNew, toCharacterId]
      );
    } else {
      const db = require('../database');
      const fromRows = await db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [fromCharacterId]
      );
      const fromChar = fromRows && fromRows.length > 0 ? fromRows[0] : null;
      if (!fromChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Sender not found'
        };
      }

      const toRows = await db.query(
        'SELECT id, name, currency_copper FROM characters WHERE id = ?',
        [toCharacterId]
      );
      const toChar = toRows && toRows.length > 0 ? toRows[0] : null;
      if (!toChar) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER,
          error: 'Recipient not found'
        };
      }

      fromPrevious = fromChar.currency_copper || 0;

      const affordCheck = currencyService.canAfford(fromPrevious, amount);
      if (!affordCheck.canAfford) {
        return {
          success: false,
          type: TRANSACTION_TYPES.TRANSFER,
          errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS,
          error: 'Insufficient funds for transfer',
          currentBalance: fromPrevious,
          requested: amount,
          shortfall: affordCheck.shortfall,
          formattedShortfall: currencyService.formatCurrency(affordCheck.shortfall).formatted
        };
      }

      fromNew = fromPrevious - amount;
      toPrevious = toChar.currency_copper || 0;
      toNew = toPrevious + amount;

      await db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [fromNew, fromCharacterId]
      );
      await db.query(
        'UPDATE characters SET currency_copper = ? WHERE id = ?',
        [toNew, toCharacterId]
      );
    }

    return {
      success: true,
      type: TRANSACTION_TYPES.TRANSFER,
      fromCharacterId,
      toCharacterId,
      amount,
      fromPreviousBalance: fromPrevious,
      fromNewBalance: fromNew,
      toPreviousBalance: toPrevious,
      toNewBalance: toNew,
      reason: options.reason || null,
      formatted: currencyService.formatCurrency(amount).formatted
    };
  } catch (error) {
    return {
      success: false,
      type: TRANSACTION_TYPES.TRANSFER,
      errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR,
      error: error.message || 'Database error during transfer transaction'
    };
  }
}

/**
 * Format a transaction result for display
 * @param {Object} result - Transaction result from add/remove/transfer
 * @returns {string} Formatted display string
 */
function formatTransactionResult(result) {
  if (!result) {
    return 'Transaction failed.';
  }

  if (!result.success) {
    return result.error || 'Transaction failed.';
  }

  switch (result.type) {
    case TRANSACTION_TYPES.ADD:
      return `Received ${result.formatted}. Balance: ${result.formattedNewBalance}`;
    case TRANSACTION_TYPES.REMOVE:
      return `Spent ${result.formatted}. Balance: ${result.formattedNewBalance}`;
    case TRANSACTION_TYPES.TRANSFER:
      return `Transferred ${result.formatted}.`;
    default:
      return 'Transaction complete.';
  }
}

module.exports = {
  addCurrency,
  removeCurrency,
  transferCurrency,
  validateAmount,
  validateCharacterId,
  formatTransactionResult,
  TRANSACTION_TYPES,
  TRANSACTION_RESULT_CODES
};
