/**
 * Bank Command
 * Handles player interactions with the bank: deposits, withdrawals,
 * transfers, and balance checks.
 *
 * Usage:
 *   bank balance
 *   bank deposit 500
 *   bank withdraw 200
 *   bank transfer <characterId> 100
 *   bank history
 *   bank help
 */

const bank = require('../services/bankService');

// Subcommand types
const SUBCOMMAND_TYPES = {
  BALANCE:  'balance',
  DEPOSIT:  'deposit',
  WITHDRAW: 'withdraw',
  TRANSFER: 'transfer',
  HISTORY:  'history',
  HELP:     'help'
};

// Command aliases
const ALIASES = ['bank', 'banker', 'banking', 'vault'];

// Subcommand aliases
const SUBCOMMAND_ALIASES = {
  balance:  ['balance', 'bal', 'gold', 'funds', 'check'],
  deposit:  ['deposit', 'dep', 'store', 'save'],
  withdraw: ['withdraw', 'withdrawal', 'take', 'get', 'pull'],
  transfer: ['transfer', 'send', 'give', 'pay'],
  history:  ['history', 'hist', 'log', 'transactions', 'recent'],
  help:     ['help', '?', 'commands']
};

/**
 * Parse a bank command input string
 * @param {string} input - Raw command input (e.g. "bank deposit 500")
 * @returns {{type: string, amount?: number, targetCharacterId?: string, error?: string}}
 */
function parseBankCommand(input) {
  if (!input || typeof input !== 'string') {
    return { type: SUBCOMMAND_TYPES.HELP };
  }

  const parts = input.trim().split(/\s+/);
  // Strip leading 'bank'/'banker' etc if present
  if (ALIASES.includes(parts[0]?.toLowerCase())) {
    parts.shift();
  }

  if (parts.length === 0) {
    return { type: SUBCOMMAND_TYPES.BALANCE };
  }

  const sub = parts[0].toLowerCase();

  // Resolve subcommand alias
  let resolvedType = null;
  for (const [type, aliases] of Object.entries(SUBCOMMAND_ALIASES)) {
    if (aliases.includes(sub)) {
      resolvedType = type;
      break;
    }
  }

  if (!resolvedType) {
    // Try treating the first token as an amount (e.g. "bank 500" → deposit intent)
    const amount = parseFloat(parts[0]);
    if (!isNaN(amount)) {
      return { type: SUBCOMMAND_TYPES.DEPOSIT, amount, error: 'Please specify: bank deposit <amount>' };
    }
    return { type: SUBCOMMAND_TYPES.HELP, error: `Unknown subcommand: ${parts[0]}` };
  }

  switch (resolvedType) {
    case 'balance':
    case 'history':
    case 'help':
      return { type: resolvedType };

    case 'deposit':
    case 'withdraw': {
      if (parts.length < 2) {
        return { type: resolvedType, error: `Please specify an amount. Usage: bank ${resolvedType} <amount>` };
      }
      const amount = parseFloat(parts[1]);
      if (isNaN(amount)) {
        return { type: resolvedType, error: `Invalid amount: ${parts[1]}` };
      }
      return { type: resolvedType, amount };
    }

    case 'transfer': {
      if (parts.length < 3) {
        return { type: resolvedType, error: 'Usage: bank transfer <characterId> <amount>' };
      }
      const targetCharacterId = parts[1];
      const amount = parseFloat(parts[2]);
      if (isNaN(amount)) {
        return { type: resolvedType, error: `Invalid amount: ${parts[2]}` };
      }
      return { type: resolvedType, targetCharacterId, amount };
    }

    default:
      return { type: SUBCOMMAND_TYPES.HELP };
  }
}

/**
 * Execute a bank command for a character
 * @param {string} characterId
 * @param {string} input - Raw command input
 * @returns {{success: boolean, message: string, type: string}}
 */
function executeBankCommand(characterId, input) {
  if (!characterId) {
    return { success: false, message: 'No character specified.', type: SUBCOMMAND_TYPES.HELP };
  }

  const parsed = parseBankCommand(input);

  // If parse resulted in an error message, show it then show help
  if (parsed.error) {
    return { success: false, message: parsed.error, type: parsed.type };
  }

  switch (parsed.type) {
    case SUBCOMMAND_TYPES.BALANCE: {
      const formatted = bank.formatBalance(characterId);
      return { success: true, message: formatted, type: SUBCOMMAND_TYPES.BALANCE };
    }

    case SUBCOMMAND_TYPES.DEPOSIT: {
      const amount = Math.floor(parsed.amount);
      const result = bank.deposit(characterId, amount);
      const message = bank.formatTransactionResult(result, bank.TRANSACTION_TYPES.DEPOSIT);
      return { success: result.success, message, type: SUBCOMMAND_TYPES.DEPOSIT, result };
    }

    case SUBCOMMAND_TYPES.WITHDRAW: {
      const amount = Math.floor(parsed.amount);
      const result = bank.withdraw(characterId, amount);
      const message = bank.formatTransactionResult(result, bank.TRANSACTION_TYPES.WITHDRAWAL);
      return { success: result.success, message, type: SUBCOMMAND_TYPES.WITHDRAW, result };
    }

    case SUBCOMMAND_TYPES.TRANSFER: {
      const amount = Math.floor(parsed.amount);
      const result = bank.transfer(characterId, parsed.targetCharacterId, amount);
      const message = bank.formatTransactionResult(result, bank.TRANSACTION_TYPES.TRANSFER);
      return { success: result.success, message, type: SUBCOMMAND_TYPES.TRANSFER, result };
    }

    case SUBCOMMAND_TYPES.HISTORY: {
      const history = bank.getTransactionHistory(characterId, 10);
      const message = bank.formatTransactionHistory(history);
      return { success: true, message, type: SUBCOMMAND_TYPES.HISTORY };
    }

    case SUBCOMMAND_TYPES.HELP:
    default:
      return { success: true, message: formatHelpResult(), type: SUBCOMMAND_TYPES.HELP };
  }
}

/**
 * Format help text for bank command
 * @returns {string}
 */
function formatHelpResult() {
  return [
    '=== Bank Commands ===',
    'bank balance           - Check your bank balance',
    'bank deposit <amount>  - Deposit copper into your account',
    'bank withdraw <amount> - Withdraw copper from your account',
    'bank transfer <id> <amount> - Send funds to another character',
    'bank history           - View recent transactions',
    'bank help              - Show this help message',
    '',
    'Currency: 100 copper = 1 silver, 100 silver = 1 gold',
    '',
    'Aliases: banker, banking, vault'
  ].join('\n');
}

module.exports = {
  SUBCOMMAND_TYPES,
  ALIASES,
  SUBCOMMAND_ALIASES,
  parseBankCommand,
  executeBankCommand,
  formatHelpResult
};
