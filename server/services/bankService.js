/**
 * Bank Service
 * Manages player bank accounts for currency storage, deposits, withdrawals,
 * and transfers. Banks are located at specific NPCs/locations.
 */

// Bank transaction types
const TRANSACTION_TYPES = {
  DEPOSIT:    'deposit',
  WITHDRAWAL: 'withdrawal',
  TRANSFER:   'transfer',
  INTEREST:   'interest',
  FEE:        'fee'
};

// Bank error codes
const BANK_ERRORS = {
  ACCOUNT_NOT_FOUND:    'account_not_found',
  INSUFFICIENT_FUNDS:   'insufficient_funds',
  INSUFFICIENT_BALANCE: 'insufficient_balance',
  INVALID_AMOUNT:       'invalid_amount',
  AMOUNT_TOO_SMALL:     'amount_too_small',
  EXCEEDS_CAPACITY:     'exceeds_capacity',
  INVALID_ACCOUNT:      'invalid_account'
};

// Default configuration
const DEFAULT_CONFIG = {
  maxBalance: 10000000,    // 10 million copper max
  minTransaction: 1,       // Minimum 1 copper
  transferFeePercent: 0,   // No transfer fee by default
  interestRatePercent: 0   // No interest by default
};

// Bank events
const BANK_EVENTS = {
  DEPOSIT:    'bank_deposit',
  WITHDRAWAL: 'bank_withdrawal',
  TRANSFER:   'bank_transfer',
  ACCOUNT_CREATED: 'bank_account_created'
};

/**
 * Bank accounts: characterId -> {balance, createdAt, transactionCount}
 * @type {Map<string, Object>}
 */
let accounts = new Map();

/**
 * Transaction history: characterId -> Array<Transaction>
 * @type {Map<string, Array>}
 */
let transactions = new Map();

/**
 * Bank configuration
 * @type {Object}
 */
let config = { ...DEFAULT_CONFIG };

/**
 * Event listeners
 * @type {Map<string, Set<Function>>}
 */
let eventListeners = new Map();

// ==========================================
// Internal helpers
// ==========================================

function emitEvent(event, data) {
  const listeners = eventListeners.get(event);
  if (listeners) {
    for (const listener of listeners) {
      try { listener(data); } catch (e) { /* ignore */ }
    }
  }
}

function recordTransaction(characterId, type, amount, balanceBefore, balanceAfter, metadata = {}) {
  if (!transactions.has(characterId)) transactions.set(characterId, []);
  transactions.get(characterId).push({
    type,
    amount,
    balanceBefore,
    balanceAfter,
    timestamp: Date.now(),
    ...metadata
  });
}

function validateAmount(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return { valid: false, error: 'Amount must be a number', code: BANK_ERRORS.INVALID_AMOUNT };
  }
  if (!Number.isInteger(amount) || amount < config.minTransaction) {
    return { valid: false, error: `Amount must be a positive integer (minimum ${config.minTransaction})`, code: BANK_ERRORS.AMOUNT_TOO_SMALL };
  }
  return { valid: true };
}

// ==========================================
// Account management
// ==========================================

/**
 * Create a bank account for a character
 * @param {string} characterId
 * @param {number} [initialBalance=0]
 * @returns {{success: boolean, error?: string, account?: Object}}
 */
function createAccount(characterId, initialBalance = 0) {
  if (!characterId) return { success: false, error: 'characterId is required' };
  if (accounts.has(characterId)) {
    return { success: false, error: `Account already exists for ${characterId}` };
  }
  if (typeof initialBalance !== 'number' || initialBalance < 0) {
    return { success: false, error: 'initialBalance must be a non-negative number' };
  }

  const account = {
    characterId,
    balance: Math.floor(initialBalance),
    createdAt: Date.now(),
    transactionCount: 0
  };

  accounts.set(characterId, account);

  if (initialBalance > 0) {
    recordTransaction(characterId, TRANSACTION_TYPES.DEPOSIT, Math.floor(initialBalance), 0, Math.floor(initialBalance), { note: 'Initial deposit' });
  }

  emitEvent(BANK_EVENTS.ACCOUNT_CREATED, { characterId, initialBalance: account.balance });

  return { success: true, account: { ...account } };
}

/**
 * Get account information
 * @param {string} characterId
 * @returns {Object|null}
 */
function getAccount(characterId) {
  const account = accounts.get(characterId);
  return account ? { ...account } : null;
}

/**
 * Check if an account exists
 * @param {string} characterId
 * @returns {boolean}
 */
function hasAccount(characterId) {
  return accounts.has(characterId);
}

/**
 * Get account balance
 * @param {string} characterId
 * @returns {number} Balance in copper, or 0 if no account
 */
function getBalance(characterId) {
  const account = accounts.get(characterId);
  return account ? account.balance : 0;
}

// ==========================================
// Transactions
// ==========================================

/**
 * Deposit currency into bank
 * @param {string} characterId
 * @param {number} amount - Amount in copper
 * @returns {{success: boolean, error?: string, errorCode?: string, newBalance?: number, deposited?: number}}
 */
function deposit(characterId, amount) {
  if (!characterId) return { success: false, error: 'characterId is required', errorCode: BANK_ERRORS.INVALID_ACCOUNT };

  const validation = validateAmount(amount);
  if (!validation.valid) return { success: false, error: validation.error, errorCode: validation.code };

  if (!accounts.has(characterId)) {
    // Auto-create account on first deposit
    createAccount(characterId);
  }

  const account = accounts.get(characterId);
  const newBalance = account.balance + amount;

  if (newBalance > config.maxBalance) {
    return {
      success: false,
      error: `Deposit would exceed maximum balance of ${config.maxBalance} copper`,
      errorCode: BANK_ERRORS.EXCEEDS_CAPACITY
    };
  }

  const oldBalance = account.balance;
  account.balance = newBalance;
  account.transactionCount++;

  recordTransaction(characterId, TRANSACTION_TYPES.DEPOSIT, amount, oldBalance, newBalance);
  emitEvent(BANK_EVENTS.DEPOSIT, { characterId, amount, oldBalance, newBalance });

  return { success: true, deposited: amount, newBalance };
}

/**
 * Withdraw currency from bank
 * @param {string} characterId
 * @param {number} amount - Amount in copper
 * @returns {{success: boolean, error?: string, errorCode?: string, newBalance?: number, withdrawn?: number}}
 */
function withdraw(characterId, amount) {
  if (!characterId) return { success: false, error: 'characterId is required', errorCode: BANK_ERRORS.INVALID_ACCOUNT };

  if (!accounts.has(characterId)) {
    return { success: false, error: `No bank account found for ${characterId}`, errorCode: BANK_ERRORS.ACCOUNT_NOT_FOUND };
  }

  const validation = validateAmount(amount);
  if (!validation.valid) return { success: false, error: validation.error, errorCode: validation.code };

  const account = accounts.get(characterId);

  if (account.balance < amount) {
    return {
      success: false,
      error: `Insufficient funds. Balance: ${account.balance}, requested: ${amount}`,
      errorCode: BANK_ERRORS.INSUFFICIENT_BALANCE
    };
  }

  const oldBalance = account.balance;
  account.balance -= amount;
  account.transactionCount++;

  recordTransaction(characterId, TRANSACTION_TYPES.WITHDRAWAL, amount, oldBalance, account.balance);
  emitEvent(BANK_EVENTS.WITHDRAWAL, { characterId, amount, oldBalance, newBalance: account.balance });

  return { success: true, withdrawn: amount, newBalance: account.balance };
}

/**
 * Transfer currency between two accounts
 * @param {string} fromCharacterId
 * @param {string} toCharacterId
 * @param {number} amount
 * @returns {{success: boolean, error?: string, errorCode?: string, fee?: number, netAmount?: number}}
 */
function transfer(fromCharacterId, toCharacterId, amount) {
  if (!fromCharacterId) return { success: false, error: 'fromCharacterId is required', errorCode: BANK_ERRORS.INVALID_ACCOUNT };
  if (!toCharacterId) return { success: false, error: 'toCharacterId is required', errorCode: BANK_ERRORS.INVALID_ACCOUNT };
  if (fromCharacterId === toCharacterId) return { success: false, error: 'Cannot transfer to same account' };

  if (!accounts.has(fromCharacterId)) {
    return { success: false, error: `No bank account for ${fromCharacterId}`, errorCode: BANK_ERRORS.ACCOUNT_NOT_FOUND };
  }
  if (!accounts.has(toCharacterId)) {
    return { success: false, error: `No bank account for ${toCharacterId}`, errorCode: BANK_ERRORS.ACCOUNT_NOT_FOUND };
  }

  const validation = validateAmount(amount);
  if (!validation.valid) return { success: false, error: validation.error, errorCode: validation.code };

  const fee = Math.floor(amount * config.transferFeePercent / 100);
  const totalDeducted = amount + fee;

  const fromAccount = accounts.get(fromCharacterId);
  if (fromAccount.balance < totalDeducted) {
    return {
      success: false,
      error: `Insufficient funds. Balance: ${fromAccount.balance}, needed: ${totalDeducted}${fee > 0 ? ` (including ${fee} fee)` : ''}`,
      errorCode: BANK_ERRORS.INSUFFICIENT_BALANCE
    };
  }

  const toAccount = accounts.get(toCharacterId);
  if (toAccount.balance + amount > config.maxBalance) {
    return { success: false, error: 'Recipient account would exceed maximum balance', errorCode: BANK_ERRORS.EXCEEDS_CAPACITY };
  }

  const fromOldBalance = fromAccount.balance;
  const toOldBalance = toAccount.balance;

  fromAccount.balance -= totalDeducted;
  toAccount.balance += amount;
  fromAccount.transactionCount++;
  toAccount.transactionCount++;

  recordTransaction(fromCharacterId, TRANSACTION_TYPES.TRANSFER, amount, fromOldBalance, fromAccount.balance, { to: toCharacterId, fee });
  recordTransaction(toCharacterId, TRANSACTION_TYPES.TRANSFER, amount, toOldBalance, toAccount.balance, { from: fromCharacterId });

  emitEvent(BANK_EVENTS.TRANSFER, {
    fromCharacterId, toCharacterId, amount, fee,
    fromNewBalance: fromAccount.balance, toNewBalance: toAccount.balance
  });

  return {
    success: true,
    transferred: amount,
    fee,
    netAmount: amount,
    fromNewBalance: fromAccount.balance,
    toNewBalance: toAccount.balance
  };
}

// ==========================================
// History
// ==========================================

/**
 * Get transaction history for a character
 * @param {string} characterId
 * @param {number} [limit=20]
 * @returns {Array}
 */
function getTransactionHistory(characterId, limit = 20) {
  const history = transactions.get(characterId) || [];
  return history.slice(-limit);
}

// ==========================================
// Configuration
// ==========================================

/**
 * Update bank configuration
 * @param {Object} newConfig
 * @returns {{success: boolean, config: Object}}
 */
function setConfig(newConfig) {
  const allowed = ['maxBalance', 'minTransaction', 'transferFeePercent', 'interestRatePercent'];
  for (const key of allowed) {
    if (newConfig[key] !== undefined) {
      if (typeof newConfig[key] !== 'number' || newConfig[key] < 0) {
        return { success: false, error: `${key} must be a non-negative number` };
      }
      config[key] = newConfig[key];
    }
  }
  return { success: true, config: { ...config } };
}

/**
 * Get bank configuration
 * @returns {Object}
 */
function getConfig() {
  return { ...config };
}

// ==========================================
// Formatting
// ==========================================

/**
 * Format currency amount as human-readable string
 * @param {number} copper - Amount in copper
 * @returns {string}
 */
function formatCurrency(copper) {
  if (copper === 0) return '0 copper';
  const gold = Math.floor(copper / 10000);
  const silver = Math.floor((copper % 10000) / 100);
  const copperRem = copper % 100;

  const parts = [];
  if (gold > 0) parts.push(`${gold} gold`);
  if (silver > 0) parts.push(`${silver} silver`);
  if (copperRem > 0) parts.push(`${copperRem} copper`);
  return parts.join(', ');
}

/**
 * Format account balance for display
 * @param {string} characterId
 * @returns {string}
 */
function formatBalance(characterId) {
  const account = accounts.get(characterId);
  if (!account) return 'No bank account. Visit a banker to open one.';
  return `Bank Balance: ${formatCurrency(account.balance)}`;
}

/**
 * Format transaction result
 * @param {Object} result
 * @param {string} type
 * @returns {string}
 */
function formatTransactionResult(result, type) {
  if (!result.success) return result.error || 'Transaction failed.';

  switch (type) {
    case TRANSACTION_TYPES.DEPOSIT:
      return `Deposited ${formatCurrency(result.deposited)}. New balance: ${formatCurrency(result.newBalance)}`;
    case TRANSACTION_TYPES.WITHDRAWAL:
      return `Withdrew ${formatCurrency(result.withdrawn)}. New balance: ${formatCurrency(result.newBalance)}`;
    case TRANSACTION_TYPES.TRANSFER:
      return `Transferred ${formatCurrency(result.transferred)}${result.fee > 0 ? ` (fee: ${formatCurrency(result.fee)})` : ''}. Your balance: ${formatCurrency(result.fromNewBalance)}`;
    default:
      return 'Transaction complete.';
  }
}

/**
 * Format transaction history for display
 * @param {Array} history
 * @returns {string}
 */
function formatTransactionHistory(history) {
  if (!history || history.length === 0) return 'No recent transactions.';

  const lines = ['=== Recent Transactions ==='];
  for (const tx of history.slice().reverse()) {
    const date = new Date(tx.timestamp).toISOString().split('T')[0];
    const sign = tx.type === TRANSACTION_TYPES.WITHDRAWAL || (tx.type === TRANSACTION_TYPES.TRANSFER && tx.to) ? '-' : '+';
    const note = tx.to ? ` → ${tx.to}` : tx.from ? ` ← ${tx.from}` : '';
    lines.push(`  ${date} ${tx.type.toUpperCase()}: ${sign}${formatCurrency(tx.amount)}${note} (Balance: ${formatCurrency(tx.balanceAfter)})`);
  }
  return lines.join('\n');
}

// ==========================================
// Event system
// ==========================================

function on(event, callback) {
  if (!eventListeners.has(event)) eventListeners.set(event, new Set());
  eventListeners.get(event).add(callback);
}

function off(event, callback) {
  const listeners = eventListeners.get(event);
  if (listeners) listeners.delete(callback);
}

// ==========================================
// State reset (for testing)
// ==========================================

function reset() {
  accounts.clear();
  transactions.clear();
  config = { ...DEFAULT_CONFIG };
  eventListeners.clear();
}

// ==========================================
// Exports
// ==========================================

module.exports = {
  TRANSACTION_TYPES,
  BANK_ERRORS,
  DEFAULT_CONFIG,
  BANK_EVENTS,
  // Account management
  createAccount,
  getAccount,
  hasAccount,
  getBalance,
  // Transactions
  deposit,
  withdraw,
  transfer,
  // History
  getTransactionHistory,
  // Configuration
  setConfig,
  getConfig,
  // Formatting
  formatCurrency,
  formatBalance,
  formatTransactionResult,
  formatTransactionHistory,
  // Events
  on,
  off,
  // Testing
  reset
};
