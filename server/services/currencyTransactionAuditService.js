/**
 * Currency Transaction Audit Service
 * Records all currency transactions and detects suspicious financial patterns
 * such as large transfers, rapid transaction bursts, and failed transaction spam.
 *
 * Integrates with suspiciousActivityDetector for automatic flagging.
 */

const { reportSuspiciousActivity } = require('../middleware/suspiciousActivityDetector');

// ---------------------------------------------------------------------------
// Thresholds & config
// ---------------------------------------------------------------------------
const LARGE_TRANSACTION_THRESHOLD_COPPER = 100000; // 10 gold = suspicious single transaction
const RAPID_WINDOW_MS = 60000;                      // 1-minute sliding window
const RAPID_TRANSACTION_LIMIT = 20;                 // >20 transactions/minute = suspicious
const FAILED_BURST_LIMIT = 10;                      // >10 failed transactions/minute = suspicious
const AUDIT_LOG_MAX_SIZE = 10000;                   // cap in-memory log to avoid unbounded growth

// ---------------------------------------------------------------------------
// In-memory stores
// ---------------------------------------------------------------------------

/** Full audit log (capped). Each entry is an audit record. */
const auditLog = [];

/**
 * Per-character sliding window history.
 * Map<characterId, { transactions: Array<{ts, success}> }>
 */
const characterHistory = new Map();

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function getHistory(characterId) {
  if (!characterHistory.has(characterId)) {
    characterHistory.set(characterId, { transactions: [] });
  }
  return characterHistory.get(characterId);
}

function pruneWindow(transactions, nowMs) {
  const cutoff = nowMs - RAPID_WINDOW_MS;
  return transactions.filter(t => t.ts > cutoff);
}

function buildAuditRecord(params, nowMs) {
  return {
    ts: nowMs,
    type: params.type,
    characterId: params.characterId || null,
    fromCharacterId: params.fromCharacterId || null,
    toCharacterId: params.toCharacterId || null,
    amount: params.amount,
    previousBalance: params.previousBalance != null ? params.previousBalance : null,
    newBalance: params.newBalance != null ? params.newBalance : null,
    reason: params.reason || null,
    success: params.success !== false   // default true
  };
}

function appendToAuditLog(record) {
  auditLog.push(record);
  if (auditLog.length > AUDIT_LOG_MAX_SIZE) {
    // Drop oldest entries
    auditLog.splice(0, auditLog.length - AUDIT_LOG_MAX_SIZE);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Record a currency transaction and run anomaly detection.
 *
 * @param {Object} params
 * @param {string}  params.type               - 'add' | 'remove' | 'transfer'
 * @param {number}  [params.characterId]      - Recipient/owner character ID (add/remove)
 * @param {number}  [params.fromCharacterId]  - Sender (transfer)
 * @param {number}  [params.toCharacterId]    - Receiver (transfer)
 * @param {number}  params.amount             - Amount in copper
 * @param {number}  [params.previousBalance]  - Balance before the transaction
 * @param {number}  [params.newBalance]       - Balance after the transaction
 * @param {string}  [params.reason]           - Human-readable reason
 * @param {boolean} [params.success]          - Whether the transaction succeeded (default true)
 * @param {number}  [params.nowMs]            - Override current time (for testing)
 * @returns {{ recorded: boolean, anomalies: string[] }}
 */
function recordTransaction(params, nowMs = Date.now()) {
  if (!params || typeof params.amount !== 'number') {
    return { recorded: false, anomalies: [] };
  }

  const record = buildAuditRecord(params, nowMs);
  appendToAuditLog(record);

  const anomalies = [];

  // Determine which character IDs to update history for
  const actorIds = new Set();
  if (params.characterId) actorIds.add(params.characterId);
  if (params.fromCharacterId) actorIds.add(params.fromCharacterId);
  if (params.toCharacterId) actorIds.add(params.toCharacterId);

  for (const charId of actorIds) {
    const history = getHistory(charId);
    history.transactions = pruneWindow(history.transactions, nowMs);
    history.transactions.push({ ts: nowMs, success: record.success });

    const total = history.transactions.length;
    const failures = history.transactions.filter(t => !t.success).length;

    // Anomaly: rapid transaction burst
    if (total > RAPID_TRANSACTION_LIMIT) {
      const severity = total > RAPID_TRANSACTION_LIMIT * 2 ? 'high' : 'medium';
      const msg = `Rapid currency transactions: ${total} within ${RAPID_WINDOW_MS / 1000}s (limit: ${RAPID_TRANSACTION_LIMIT})`;
      reportSuspiciousActivity(`character:${charId}`, msg, severity);
      anomalies.push(`RAPID_TRANSACTIONS:character:${charId}`);
    }

    // Anomaly: failed transaction burst (duplication attempt)
    if (failures > FAILED_BURST_LIMIT) {
      const msg = `Failed transaction burst: ${failures} failed currency ops within ${RAPID_WINDOW_MS / 1000}s`;
      reportSuspiciousActivity(`character:${charId}`, msg, 'high');
      anomalies.push(`FAILED_BURST:character:${charId}`);
    }
  }

  // Anomaly: large single transaction (on successful transactions only)
  if (record.success && params.amount > LARGE_TRANSACTION_THRESHOLD_COPPER) {
    const primaryId = params.fromCharacterId || params.characterId;
    if (primaryId) {
      const msg = `Large currency transaction: ${params.amount} copper (${params.type}) — threshold: ${LARGE_TRANSACTION_THRESHOLD_COPPER}`;
      reportSuspiciousActivity(`character:${primaryId}`, msg, 'low');
      anomalies.push(`LARGE_TRANSACTION:character:${primaryId}`);
    }
  }

  return { recorded: true, anomalies };
}

/**
 * Retrieve audit log entries for a specific character.
 *
 * @param {number} characterId
 * @returns {Object[]} Filtered audit records (chronological)
 */
function getAuditLog(characterId) {
  if (!characterId) return [];
  return auditLog.filter(r =>
    r.characterId === characterId ||
    r.fromCharacterId === characterId ||
    r.toCharacterId === characterId
  );
}

/**
 * Retrieve recent transactions for a character within a sliding window.
 *
 * @param {number} characterId
 * @param {number} [windowMs] - Time window in ms (default: RAPID_WINDOW_MS)
 * @param {number} [nowMs]
 * @returns {Object[]} Audit records within the window
 */
function getRecentTransactions(characterId, windowMs = RAPID_WINDOW_MS, nowMs = Date.now()) {
  if (!characterId) return [];
  const cutoff = nowMs - windowMs;
  return auditLog.filter(r =>
    r.ts > cutoff && (
      r.characterId === characterId ||
      r.fromCharacterId === characterId ||
      r.toCharacterId === characterId
    )
  );
}

/**
 * Get all large-transaction anomaly records from the audit log.
 *
 * @param {number} [thresholdCopper] - Override the default threshold
 * @returns {Object[]} Audit records whose amount exceeded the threshold
 */
function getLargeTransactions(thresholdCopper = LARGE_TRANSACTION_THRESHOLD_COPPER) {
  return auditLog.filter(r => r.success && r.amount > thresholdCopper);
}

/**
 * Get all failed transaction records from the audit log.
 *
 * @returns {Object[]} Failed audit records
 */
function getFailedTransactions() {
  return auditLog.filter(r => !r.success);
}

/**
 * Get the total audit log (admin use only — may be large).
 *
 * @returns {Object[]} All audit records
 */
function getAllTransactions() {
  return [...auditLog];
}

/**
 * Get transaction count for a character in the sliding window (for rate checks).
 *
 * @param {number} characterId
 * @param {number} [nowMs]
 * @returns {{ total: number, failures: number }}
 */
function getCharacterRate(characterId, nowMs = Date.now()) {
  if (!characterHistory.has(characterId)) {
    return { total: 0, failures: 0 };
  }
  const history = getHistory(characterId);
  const recent = pruneWindow(history.transactions, nowMs);
  return {
    total: recent.length,
    failures: recent.filter(t => !t.success).length
  };
}

/**
 * Clear all state (for tests).
 */
function clearAll() {
  auditLog.splice(0, auditLog.length);
  characterHistory.clear();
}

// Exported config for tests
const config = {
  LARGE_TRANSACTION_THRESHOLD_COPPER,
  RAPID_WINDOW_MS,
  RAPID_TRANSACTION_LIMIT,
  FAILED_BURST_LIMIT,
  AUDIT_LOG_MAX_SIZE
};

module.exports = {
  recordTransaction,
  getAuditLog,
  getRecentTransactions,
  getLargeTransactions,
  getFailedTransactions,
  getAllTransactions,
  getCharacterRate,
  clearAll,
  config
};
