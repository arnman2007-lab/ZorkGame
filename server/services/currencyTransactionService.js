'use strict';
/**
 * Currency Transaction Service
 * Handles adding, removing, and transferring currency between characters.
 *
 * Currency is stored across three columns: currency_gold, currency_silver, currency_copper.
 * All public-facing amounts (previousBalance, newBalance, amount) remain in copper units
 * so callers don't need to know the denomination split.
 */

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

// ── Internal helpers ──────────────────────────────────────────────────────────

/** Default exchange rates (matches bank_settings defaults) */
const DEFAULT_CPS = 100;
const DEFAULT_SPG = 100;
const DEFAULT_CPG = DEFAULT_CPS * DEFAULT_SPG;

/** Compute total copper from denomination columns */
function _totalCopper(row) {
  return ((row.currency_gold || 0) * DEFAULT_CPG)
       + ((row.currency_silver || 0) * DEFAULT_CPS)
       + (row.currency_copper || 0);
}

/** Break a copper total into denomination object */
function _breakdown(totalCopper) {
  return {
    gold:   Math.floor(totalCopper / DEFAULT_CPG),
    silver: Math.floor((totalCopper % DEFAULT_CPG) / DEFAULT_CPS),
    copper: totalCopper % DEFAULT_CPS,
  };
}

/** SELECT clause for denomination columns */
const DENOM_COLS = 'id, name, currency_gold, currency_silver, currency_copper';

/** Fetch character with all denomination columns */
async function _fetchChar(characterId, db_) {
  const rows = await db_.query(`SELECT ${DENOM_COLS} FROM characters WHERE id = ?`, [characterId]);
  return (rows && rows.length > 0) ? rows[0] : null;
}

/** Write new denomination split for a character's wallet */
async function _writeWallet(characterId, newTotalCopper, db_) {
  const b = _breakdown(Math.max(0, newTotalCopper));
  await db_.query(
    'UPDATE characters SET currency_gold = ?, currency_silver = ?, currency_copper = ? WHERE id = ?',
    [b.gold, b.silver, b.copper, characterId]
  );
}

function _formatCopper(amount) {
  const g = Math.floor(amount / DEFAULT_CPG);
  const s = Math.floor((amount % DEFAULT_CPG) / DEFAULT_CPS);
  const c = amount % DEFAULT_CPS;
  const parts = [];
  if (g) parts.push(g + 'g');
  if (s) parts.push(s + 's');
  if (c || !parts.length) parts.push(c + 'c');
  return parts.join(' ');
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateAmount(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) return { valid: false, error: 'Amount must be a number' };
  if (!Number.isFinite(amount)) return { valid: false, error: 'Amount must be finite' };
  if (amount <= 0) return { valid: false, error: 'Amount must be greater than zero' };
  if (!Number.isInteger(amount)) return { valid: false, error: 'Amount must be a whole number (copper)' };
  return { valid: true, error: null };
}

function validateCharacterId(characterId) {
  if (typeof characterId !== 'number' || isNaN(characterId)) return { valid: false, error: 'Character ID must be a number' };
  if (!Number.isInteger(characterId) || characterId <= 0) return { valid: false, error: 'Character ID must be a positive integer' };
  return { valid: true, error: null };
}

// ── Public API ────────────────────────────────────────────────────────────────

async function addCurrency(characterId, amount, options = {}) {
  const charValidation = validateCharacterId(characterId);
  if (!charValidation.valid) return { success: false, type: TRANSACTION_TYPES.ADD, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: charValidation.error };

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) return { success: false, type: TRANSACTION_TYPES.ADD, errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT, error: amountValidation.error };

  try {
    if ('characterData' in options) {
      // Testing mode — simulate with injected data (kept as copper for test compat)
      const character = options.characterData;
      if (!character) return { success: false, type: TRANSACTION_TYPES.ADD, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Character not found' };
      const previousBalance = _totalCopper(character);
      const newBalance = previousBalance + amount;
      return { success: true, type: TRANSACTION_TYPES.ADD, characterId, amount, previousBalance, newBalance, reason: options.reason || null, formatted: _formatCopper(amount), formattedNewBalance: _formatCopper(newBalance) };
    }

    const db_ = options.db || require('../database');
    const character = await _fetchChar(characterId, db_);
    if (!character) return { success: false, type: TRANSACTION_TYPES.ADD, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Character not found' };

    const previousBalance = _totalCopper(character);
    const newBalance = previousBalance + amount;
    await _writeWallet(characterId, newBalance, db_);

    return { success: true, type: TRANSACTION_TYPES.ADD, characterId, amount, previousBalance, newBalance, reason: options.reason || null, formatted: _formatCopper(amount), formattedNewBalance: _formatCopper(newBalance) };
  } catch (error) {
    return { success: false, type: TRANSACTION_TYPES.ADD, errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR, error: error.message || 'Database error during add transaction' };
  }
}

async function removeCurrency(characterId, amount, options = {}) {
  const charValidation = validateCharacterId(characterId);
  if (!charValidation.valid) return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: charValidation.error };

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT, error: amountValidation.error };

  try {
    if ('characterData' in options) {
      const character = options.characterData;
      if (!character) return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Character not found' };
      const previousBalance = _totalCopper(character);
      if (previousBalance < amount) {
        return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS, error: 'Insufficient funds', currentBalance: previousBalance, requested: amount, shortfall: amount - previousBalance, formattedShortfall: _formatCopper(amount - previousBalance) };
      }
      const newBalance = previousBalance - amount;
      return { success: true, type: TRANSACTION_TYPES.REMOVE, characterId, amount, previousBalance, newBalance, reason: options.reason || null, formatted: _formatCopper(amount), formattedNewBalance: _formatCopper(newBalance) };
    }

    const db_ = options.db || require('../database');
    const character = await _fetchChar(characterId, db_);
    if (!character) return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Character not found' };

    const previousBalance = _totalCopper(character);
    if (previousBalance < amount) {
      return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS, error: 'Insufficient funds', currentBalance: previousBalance, requested: amount, shortfall: amount - previousBalance, formattedShortfall: _formatCopper(amount - previousBalance) };
    }

    const newBalance = previousBalance - amount;
    await _writeWallet(characterId, newBalance, db_);

    return { success: true, type: TRANSACTION_TYPES.REMOVE, characterId, amount, previousBalance, newBalance, reason: options.reason || null, formatted: _formatCopper(amount), formattedNewBalance: _formatCopper(newBalance) };
  } catch (error) {
    return { success: false, type: TRANSACTION_TYPES.REMOVE, errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR, error: error.message || 'Database error during remove transaction' };
  }
}

async function transferCurrency(fromCharacterId, toCharacterId, amount, options = {}) {
  const fromValidation = validateCharacterId(fromCharacterId);
  if (!fromValidation.valid) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Invalid sender: ' + fromValidation.error };

  const toValidation = validateCharacterId(toCharacterId);
  if (!toValidation.valid) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Invalid recipient: ' + toValidation.error };

  if (fromCharacterId === toCharacterId) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.SAME_CHARACTER, error: 'Cannot transfer currency to yourself' };

  const amountValidation = validateAmount(amount);
  if (!amountValidation.valid) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_AMOUNT, error: amountValidation.error };

  try {
    if ('fromCharacterData' in options && 'toCharacterData' in options) {
      const fromChar = options.fromCharacterData;
      const toChar   = options.toCharacterData;
      if (!fromChar) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Sender not found' };
      if (!toChar)   return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Recipient not found' };
      const fromPrevious = _totalCopper(fromChar);
      if (fromPrevious < amount) {
        return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS, error: 'Insufficient funds for transfer', currentBalance: fromPrevious, requested: amount, shortfall: amount - fromPrevious, formattedShortfall: _formatCopper(amount - fromPrevious) };
      }
      const fromNew  = fromPrevious - amount;
      const toPrevious = _totalCopper(toChar);
      const toNew = toPrevious + amount;
      return { success: true, type: TRANSACTION_TYPES.TRANSFER, fromCharacterId, toCharacterId, amount, fromPreviousBalance: fromPrevious, fromNewBalance: fromNew, toPreviousBalance: toPrevious, toNewBalance: toNew, reason: options.reason || null, formatted: _formatCopper(amount) };
    }

    const db_ = options.db || require('../database');
    const fromChar = await _fetchChar(fromCharacterId, db_);
    if (!fromChar) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Sender not found' };

    const toChar = await _fetchChar(toCharacterId, db_);
    if (!toChar) return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INVALID_CHARACTER, error: 'Recipient not found' };

    const fromPrevious = _totalCopper(fromChar);
    if (fromPrevious < amount) {
      return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.INSUFFICIENT_FUNDS, error: 'Insufficient funds for transfer', currentBalance: fromPrevious, requested: amount, shortfall: amount - fromPrevious, formattedShortfall: _formatCopper(amount - fromPrevious) };
    }

    const fromNew  = fromPrevious - amount;
    const toPrevious = _totalCopper(toChar);
    const toNew = toPrevious + amount;

    await _writeWallet(fromCharacterId, fromNew, db_);
    await _writeWallet(toCharacterId,   toNew,   db_);

    return { success: true, type: TRANSACTION_TYPES.TRANSFER, fromCharacterId, toCharacterId, amount, fromPreviousBalance: fromPrevious, fromNewBalance: fromNew, toPreviousBalance: toPrevious, toNewBalance: toNew, reason: options.reason || null, formatted: _formatCopper(amount) };
  } catch (error) {
    return { success: false, type: TRANSACTION_TYPES.TRANSFER, errorCode: TRANSACTION_RESULT_CODES.DATABASE_ERROR, error: error.message || 'Database error during transfer transaction' };
  }
}

function formatTransactionResult(result) {
  if (!result) return 'Transaction failed.';
  if (!result.success) return result.error || 'Transaction failed.';
  switch (result.type) {
    case TRANSACTION_TYPES.ADD:      return `Received ${result.formatted}. Balance: ${result.formattedNewBalance}`;
    case TRANSACTION_TYPES.REMOVE:   return `Spent ${result.formatted}. Balance: ${result.formattedNewBalance}`;
    case TRANSACTION_TYPES.TRANSFER: return `Transferred ${result.formatted}.`;
    default: return 'Transaction complete.';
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
