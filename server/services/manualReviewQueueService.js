'use strict';

/**
 * Manual Review Queue for Moderators
 *
 * Manages a queue of flagged accounts/IPs that require human review.
 * Items are added automatically when suspicious activity is detected
 * below auto-ban thresholds, or manually by admins.
 *
 * Moderators can:
 *   - View the review queue (sorted by severity then age)
 *   - Dismiss an item  (false positive — clears the flag)
 *   - Ban an item      (hand off to automatedBanService)
 *   - Escalate an item (upgrade severity to high, keep in queue)
 *   - Watchlist an item (assign to self, keep monitoring)
 *
 * Usage:
 *   const { addToQueue, getQueue, reviewItem } = require('./manualReviewQueueService');
 *   addToQueue(key, flagInfo, { source: 'automated' });
 *   reviewItem(itemId, moderatorId, 'dismiss', { notes: 'False positive' });
 */

const { clearFlag } = require('../middleware/suspiciousActivityDetector');
const { banAccount } = require('./automatedBanService');

// ─── Internal State ───────────────────────────────────────────────────────────

let nextId = 1;

// Map<id, ReviewItem>
const reviewQueue = new Map();

// Completed review records (capped at MAX_HISTORY)
const reviewHistory = [];
const MAX_HISTORY = 500;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function severityRank(severity) {
  return severity === 'high' ? 3 : severity === 'medium' ? 2 : 1;
}

/**
 * Find a queue item by key (IP or user ID string).
 * @param {string} key
 * @returns {object|null}
 */
function keyInQueue(key) {
  for (const item of reviewQueue.values()) {
    if (item.key === key) return item;
  }
  return null;
}

function recordHistory(record) {
  reviewHistory.push(record);
  if (reviewHistory.length > MAX_HISTORY) {
    reviewHistory.splice(0, reviewHistory.length - MAX_HISTORY);
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Add a flagged entity to the review queue.
 * If the key is already in the queue, updates its info instead of duplicating.
 *
 * @param {string} key - IP address or 'user:ID'
 * @param {{ reasons: string[], severity: string, count: number }} flagInfo
 * @param {{ source?: string }} [options]
 * @returns {{ id: number, updated: boolean }}
 */
function addToQueue(key, flagInfo, options = {}) {
  if (!key || !flagInfo) throw new Error('key and flagInfo are required');

  const existing = keyInQueue(key);
  if (existing) {
    if (flagInfo.reasons) existing.reasons = flagInfo.reasons;
    if (flagInfo.severity) existing.severity = flagInfo.severity;
    if (flagInfo.count) existing.flagCount = flagInfo.count;
    existing.updatedAt = Date.now();
    return { id: existing.id, updated: true };
  }

  const id = nextId++;
  reviewQueue.set(id, {
    id,
    key,
    reasons: flagInfo.reasons || [],
    severity: flagInfo.severity || 'low',
    flagCount: flagInfo.count || 1,
    addedAt: Date.now(),
    updatedAt: null,
    source: options.source || 'automated',
    status: 'pending',
    assignedTo: null,
    notes: null,
  });
  return { id, updated: false };
}

/**
 * Get all items in the queue, sorted by severity (high first) then age (oldest first).
 *
 * @param {{ severity?: string, status?: string }} [filter]
 * @returns {object[]}
 */
function getQueue(filter = {}) {
  const items = [];
  for (const item of reviewQueue.values()) {
    if (filter.severity && item.severity !== filter.severity) continue;
    if (filter.status && item.status !== filter.status) continue;
    items.push({ ...item });
  }
  return items.sort((a, b) => {
    const rankDiff = severityRank(b.severity) - severityRank(a.severity);
    if (rankDiff !== 0) return rankDiff;
    return a.addedAt - b.addedAt; // older first within same severity
  });
}

/**
 * Get a single queue item by ID.
 * @param {number} id
 * @returns {object|null}
 */
function getItem(id) {
  const item = reviewQueue.get(id);
  return item ? { ...item } : null;
}

/**
 * Assign a queue item to a moderator and mark it in_progress.
 * @param {number} id
 * @param {string} moderatorId
 * @returns {boolean}
 */
function assignItem(id, moderatorId) {
  const item = reviewQueue.get(id);
  if (!item) return false;
  item.assignedTo = moderatorId;
  item.status = 'in_progress';
  return true;
}

/**
 * Review (resolve) a queue item.
 *
 * Actions:
 *   'dismiss'   — Clear the flag, remove from queue (false positive)
 *   'ban'       — Ban the account, clear the flag, remove from queue
 *   'escalate'  — Upgrade severity to 'high', reset to pending (keep in queue)
 *   'watchlist' — Assign to moderator, mark in_progress (keep in queue)
 *
 * @param {number} id
 * @param {string} moderatorId
 * @param {'dismiss'|'ban'|'escalate'|'watchlist'} action
 * @param {{ notes?: string, banDurationMs?: number|null }} [options]
 * @returns {{ success: boolean, error?: string }}
 */
function reviewItem(id, moderatorId, action, options = {}) {
  const item = reviewQueue.get(id);
  if (!item) return { success: false, error: 'Item not found' };
  if (!moderatorId) return { success: false, error: 'moderatorId is required' };

  const validActions = ['dismiss', 'ban', 'escalate', 'watchlist'];
  if (!validActions.includes(action)) {
    return { success: false, error: `Invalid action: ${action}` };
  }

  const historyRecord = {
    id,
    key: item.key,
    action,
    moderatorId,
    notes: options.notes || null,
    reviewedAt: Date.now(),
    severity: item.severity,
    reasons: item.reasons.slice(),
  };

  if (action === 'dismiss') {
    clearFlag(item.key);
    reviewQueue.delete(id);
    historyRecord.outcome = 'flag_cleared';

  } else if (action === 'ban') {
    const durationMs = options.banDurationMs !== undefined ? options.banDurationMs : null;
    const banReason = `Manual ban by moderator ${moderatorId}${options.notes ? ': ' + options.notes : ''}`;
    banAccount(item.key, banReason, durationMs, false);
    clearFlag(item.key);
    reviewQueue.delete(id);
    historyRecord.outcome = 'banned';
    historyRecord.banDurationMs = durationMs;

  } else if (action === 'escalate') {
    item.severity = 'high';
    item.notes = options.notes || item.notes;
    item.status = 'pending';
    item.assignedTo = null;
    historyRecord.outcome = 'escalated';

  } else if (action === 'watchlist') {
    item.status = 'in_progress';
    item.assignedTo = moderatorId;
    item.notes = options.notes || item.notes;
    historyRecord.outcome = 'watchlisted';
  }

  recordHistory(historyRecord);
  return { success: true };
}

/**
 * Remove an item from the queue without recording a review (admin override).
 * @param {number} id
 * @returns {boolean}
 */
function removeFromQueue(id) {
  return reviewQueue.delete(id);
}

/**
 * Get review history, most recent first.
 * @param {{ moderatorId?: string, action?: string }} [filter]
 * @returns {object[]}
 */
function getReviewHistory(filter = {}) {
  let results = reviewHistory.slice();
  if (filter.moderatorId) results = results.filter(r => r.moderatorId === filter.moderatorId);
  if (filter.action) results = results.filter(r => r.action === filter.action);
  return results.sort((a, b) => b.reviewedAt - a.reviewedAt);
}

/**
 * Get queue statistics summary.
 * @returns {{ total: number, pending: number, inProgress: number, bySeverity: object }}
 */
function getQueueStats() {
  const stats = {
    total: 0,
    pending: 0,
    inProgress: 0,
    bySeverity: { low: 0, medium: 0, high: 0 },
  };
  for (const item of reviewQueue.values()) {
    stats.total++;
    if (item.status === 'pending') stats.pending++;
    if (item.status === 'in_progress') stats.inProgress++;
    stats.bySeverity[item.severity] = (stats.bySeverity[item.severity] || 0) + 1;
  }
  return stats;
}

/**
 * Clear all state (for testing).
 */
function clearAll() {
  reviewQueue.clear();
  reviewHistory.length = 0;
  nextId = 1;
}

module.exports = {
  addToQueue,
  getQueue,
  getItem,
  assignItem,
  reviewItem,
  removeFromQueue,
  getReviewHistory,
  getQueueStats,
  clearAll,
};
