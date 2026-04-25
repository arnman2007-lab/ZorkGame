/**
 * Currency Routes
 * Handles currency exchange endpoints for authenticated users
 */

const express = require('express');
const { ErrorCodes } = require('../utils/responseFormatter');
const { authenticate } = require('../middleware/authMiddleware');
const currencyService = require('../services/currencyService');

const router = express.Router();

/**
 * POST /api/currency/exchange
 * Exchange currency between denominations (e.g., copper to silver, gold to copper)
 *
 * Request headers:
 * - Authorization: Bearer <token>
 *
 * Request body:
 * - characterId: Character performing the exchange
 * - amount: Amount of source currency to exchange
 * - fromCurrency: Source currency type ('copper', 'silver', 'gold')
 * - toCurrency: Target currency type ('copper', 'silver', 'gold')
 *
 * Response:
 * - 200: Exchange completed successfully
 * - 400: Invalid parameters or same currency types
 * - 401: Not authenticated
 * - 403: Not authorized (character belongs to another user)
 * - 404: Character not found
 * - 422: Insufficient funds for exchange
 * - 500: Server error
 */
router.post('/exchange', authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { characterId, amount, fromCurrency, toCurrency } = req.body;

    // Validate required fields
    if (characterId === undefined || characterId === null) {
      return res.error('characterId is required', { code: ErrorCodes.MISSING_FIELD }, 400);
    }

    if (amount === undefined || amount === null) {
      return res.error('amount is required', { code: ErrorCodes.MISSING_FIELD }, 400);
    }

    if (!fromCurrency) {
      return res.error('fromCurrency is required', { code: ErrorCodes.MISSING_FIELD }, 400);
    }

    if (!toCurrency) {
      return res.error('toCurrency is required', { code: ErrorCodes.MISSING_FIELD }, 400);
    }

    // Validate characterId
    const parsedCharId = parseInt(characterId, 10);
    if (isNaN(parsedCharId) || parsedCharId <= 0) {
      return res.error('Invalid character ID', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate amount
    if (typeof amount !== 'number' || isNaN(amount) || !Number.isFinite(amount)) {
      return res.error('Amount must be a valid number', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      return res.error('Amount must be a positive integer', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Validate currency types
    const from = String(fromCurrency).toLowerCase();
    const to = String(toCurrency).toLowerCase();

    if (!currencyService.isValidCurrency(from)) {
      return res.error('Invalid fromCurrency. Must be copper, silver, or gold', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (!currencyService.isValidCurrency(to)) {
      return res.error('Invalid toCurrency. Must be copper, silver, or gold', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    if (from === to) {
      return res.error('fromCurrency and toCurrency must be different', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Calculate the copper cost of the exchange
    const copperCost = currencyService.toCopper(amount, from);
    if (copperCost.result !== currencyService.CURRENCY_RESULT_CODES.SUCCESS) {
      return res.error('Failed to calculate exchange cost', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Calculate what the player receives in the target currency
    const conversionResult = currencyService.fromCopper(copperCost.copperAmount, to);
    if (conversionResult.result !== currencyService.CURRENCY_RESULT_CODES.SUCCESS) {
      return res.error('Failed to calculate exchange result', { code: ErrorCodes.VALIDATION_ERROR }, 400);
    }

    // Look up the character and verify ownership
    const db = req.app.locals.db || require('../database');

    const characterRows = await db.query(
      'SELECT id, user_id, name, currency_gold, currency_silver, currency_copper FROM characters WHERE id = ?',
      [parsedCharId]
    );
    const character = characterRows && characterRows.length > 0 ? characterRows[0] : null;

    if (!character) {
      return res.notFound('Character not found');
    }

    if (character.user_id !== userId) {
      return res.forbidden('Not authorized to access this character');
    }

    const currentBalance = ((character.currency_gold||0)*10000) + ((character.currency_silver||0)*100) + (character.currency_copper||0);

    // Check if player can afford the exchange
    const affordCheck = currencyService.canAfford(currentBalance, copperCost.copperAmount);
    if (!affordCheck.canAfford) {
      return res.error('Insufficient funds for this exchange', {
        code: ErrorCodes.INSUFFICIENT_FUNDS,
        details: {
          currentBalance,
          currentBalanceFormatted: currencyService.formatCurrency(currentBalance).formatted,
          cost: copperCost.copperAmount,
          costFormatted: currencyService.formatCurrency(copperCost.copperAmount).formatted,
          shortfall: affordCheck.shortfall,
          shortfallFormatted: currencyService.formatCurrency(affordCheck.shortfall).formatted
        }
      }, 422);
    }

    // The exchange is value-neutral: remove copper cost, the balance stays the same
    // since internally everything is copper. But the response shows the conversion.
    // No actual DB update needed since all currency is stored as copper.
    // The exchange endpoint is informational/conversion utility.
    //
    // However, if there's a remainder (e.g., 150 copper -> 1 silver with 50 copper remainder),
    // we still return the conversion details for the client to display.

    const resultBreakdown = currencyService.breakdown(copperCost.copperAmount);

    return res.success({
      characterId: parsedCharId,
      characterName: character.name,
      exchange: {
        from: {
          amount: amount,
          currency: from
        },
        to: {
          amount: conversionResult.amount,
          currency: to,
          remainder: conversionResult.remainder,
          remainderFormatted: conversionResult.remainder > 0
            ? currencyService.formatCurrency(conversionResult.remainder).formatted
            : null
        },
        totalCopper: copperCost.copperAmount,
        totalFormatted: currencyService.formatCurrency(copperCost.copperAmount).formatted
      },
      balance: {
        current: currentBalance,
        formatted: currencyService.formatCurrency(currentBalance).formatted
      },
      rates: currencyService.getRates()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/currency/rates
 * Get current exchange rates between currency types
 *
 * Response:
 * - 200: Rates retrieved successfully
 */
router.get('/rates', (req, res) => {
  const rates = currencyService.getRates();

  return res.success({
    rates,
    conversions: {
      '1 gold': currencyService.formatCurrency(currencyService.COPPER_PER_GOLD).formatted,
      '1 silver': currencyService.formatCurrency(currencyService.COPPER_PER_SILVER).formatted,
      '1 copper': '1c'
    }
  });
});

/**
 * GET /api/currency/convert
 * Convert an amount between currencies (no authentication required, informational)
 *
 * Query parameters:
 * - amount: Amount to convert (required)
 * - from: Source currency type (required)
 * - to: Target currency type (required)
 *
 * Response:
 * - 200: Conversion calculated
 * - 400: Invalid parameters
 */
router.get('/convert', (req, res) => {
  const { amount, from, to } = req.query;

  if (!amount || !from || !to) {
    return res.error('amount, from, and to query parameters are required', { code: ErrorCodes.MISSING_FIELD }, 400);
  }

  const parsedAmount = parseInt(amount, 10);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    return res.error('Amount must be a positive integer', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const fromLower = String(from).toLowerCase();
  const toLower = String(to).toLowerCase();

  if (!currencyService.isValidCurrency(fromLower)) {
    return res.error('Invalid from currency. Must be copper, silver, or gold', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  if (!currencyService.isValidCurrency(toLower)) {
    return res.error('Invalid to currency. Must be copper, silver, or gold', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  const conversionResult = currencyService.convert(parsedAmount, fromLower, toLower);

  if (conversionResult.result !== currencyService.CURRENCY_RESULT_CODES.SUCCESS) {
    return res.error('Conversion failed', { code: ErrorCodes.VALIDATION_ERROR }, 400);
  }

  return res.success({
    from: {
      amount: parsedAmount,
      currency: fromLower
    },
    to: {
      amount: conversionResult.amount,
      currency: toLower,
      remainder: conversionResult.remainder
    }
  });
});

module.exports = router;
