'use strict';

/**
 * Cheat Report System for Players
 *
 * Allows players to report suspected cheaters. Reports are rate-limited per
 * reporter and accumulated per target. When a target accumulates enough reports
 * they are automatically forwarded to the manual review queue.
 *
 * Usage:
 *   const { submitReport, getReports, resolveReport } = require('./cheatReportService');
 *   submitReport(reporterId, targetId, 'speed_hack', 'They moved across the map instantly');
 */

const { addToQueue } = require('./manualReviewQueueService');

// ─── Configuration ────────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  // Minutes a reporter must wait before reporting the same target again
  cooldownMinutes: 60,
  // Number of unique player reports against a target before auto-queuing for review
  autoQueueThreshold: 3,
  // Maximum reports stored per target (oldest pruned beyond this)
  maxReportsPerTarget: 50,
  // Maximum total reports in the system
  maxTotalReports: 5000,
};

let config = { ...DEFAULT_CONFIG };

// ─── Valid Cheat Types ─────────────────────────────────────────────────────────

const CHEAT_TYPES = [
  'speed_hack',
  'teleport_hack',
  'item_duplication',
  'currency_exploit',
  'bot_behavior',
  'harassment',
  'other',
];

// ─── Error Constants ──────────────────────────────────────────────────────────

const ERRORS = {
  MISSING_REPORTER: 'reporter_id_required',
  MISSING_TARGET: 'target_id_required',
  SELF_REPORT: 'cannot_report_self',
  INVALID_TYPE: 'invalid_cheat_type',
  COOLDOWN_ACTIVE: 'report_cooldown_active',
  NOT_FOUND: 'report_not_found',
};

// ─── Internal State ───────────────────────────────────────────────────────────

let nextReportId = 1;

// Map<reportId, Report>
const reports = new Map();

// Map<`${reporterId}:${targetId}`, lastReportTimestamp> — rate limiting
const cooldownMap = new Map();

// ─── Helpers ──────────────────────────────────────────────────────────────────

function cooldownKey(reporterId, targetId) {
  return `${reporterId}:${targetId}`;
}

function isCoolingDown(reporterId, targetId) {
  const key = cooldownKey(reporterId, targetId);
  const lastReport = cooldownMap.get(key);
  if (!lastReport) return false;
  const elapsedMs = Date.now() - lastReport;
  return elapsedMs < config.cooldownMinutes * 60 * 1000;
}

function getRemainingCooldownMs(reporterId, targetId) {
  const key = cooldownKey(reporterId, targetId);
  const lastReport = cooldownMap.get(key);
  if (!lastReport) return 0;
  const elapsed = Date.now() - lastReport;
  const total = config.cooldownMinutes * 60 * 1000;
  return Math.max(0, total - elapsed);
}

/**
 * Count how many unique reporters have filed a report against a given target
 * that are still pending/active (not dismissed).
 */
function countUniqueReportersForTarget(targetId) {
  const seen = new Set();
  for (const report of reports.values()) {
    if (report.targetId === targetId && report.status !== 'dismissed') {
      seen.add(report.reporterId);
    }
  }
  return seen.size;
}

/**
 * Prune oldest reports for a target when over the per-target limit.
 */
function pruneTargetReports(targetId) {
  const targetReports = [];
  for (const [id, report] of reports.entries()) {
    if (report.targetId === targetId) targetReports.push({ id, submittedAt: report.submittedAt });
  }
  if (targetReports.length <= config.maxReportsPerTarget) return;
  targetReports.sort((a, b) => a.submittedAt - b.submittedAt);
  const toDelete = targetReports.slice(0, targetReports.length - config.maxReportsPerTarget);
  for (const { id } of toDelete) reports.delete(id);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Submit a cheat report against another player.
 *
 * @param {string} reporterId - Character/user ID of the reporting player
 * @param {string} targetId   - Character/user ID of the suspected cheater
 * @param {string} cheatType  - One of CHEAT_TYPES
 * @param {string} [details]  - Optional free-text description
 * @returns {{ success: boolean, reportId?: number, error?: string, cooldownRemainingMs?: number }}
 */
function submitReport(reporterId, targetId, cheatType, details = '') {
  if (!reporterId) return { success: false, error: ERRORS.MISSING_REPORTER };
  if (!targetId) return { success: false, error: ERRORS.MISSING_TARGET };
  if (String(reporterId) === String(targetId)) return { success: false, error: ERRORS.SELF_REPORT };
  if (!CHEAT_TYPES.includes(cheatType)) return { success: false, error: ERRORS.INVALID_TYPE };

  if (isCoolingDown(reporterId, targetId)) {
    return {
      success: false,
      error: ERRORS.COOLDOWN_ACTIVE,
      cooldownRemainingMs: getRemainingCooldownMs(reporterId, targetId),
    };
  }

  // Enforce global cap — prune oldest report across all targets
  if (reports.size >= config.maxTotalReports) {
    let oldest = null;
    for (const [id, r] of reports.entries()) {
      if (!oldest || r.submittedAt < oldest.submittedAt) oldest = { id, submittedAt: r.submittedAt };
    }
    if (oldest) reports.delete(oldest.id);
  }

  const reportId = nextReportId++;
  reports.set(reportId, {
    id: reportId,
    reporterId: String(reporterId),
    targetId: String(targetId),
    cheatType,
    details: details || '',
    status: 'pending',
    submittedAt: Date.now(),
    resolvedAt: null,
    resolvedBy: null,
    resolution: null,
  });

  // Set cooldown
  cooldownMap.set(cooldownKey(reporterId, targetId), Date.now());

  // Prune per-target overflow
  pruneTargetReports(String(targetId));

  // Auto-queue for moderator review when threshold reached
  const uniqueReporters = countUniqueReportersForTarget(String(targetId));
  if (uniqueReporters >= config.autoQueueThreshold) {
    addToQueue(
      `user:${targetId}`,
      {
        reasons: [`Player reports: ${cheatType} (${uniqueReporters} reporters)`],
        severity: uniqueReporters >= config.autoQueueThreshold * 2 ? 'high' : 'medium',
        count: uniqueReporters,
      },
      { source: 'player_report' }
    );
  }

  return { success: true, reportId };
}

/**
 * Get reports, optionally filtered.
 *
 * @param {{ targetId?: string, reporterId?: string, status?: string, cheatType?: string }} [filter]
 * @returns {object[]}
 */
function getReports(filter = {}) {
  const results = [];
  for (const report of reports.values()) {
    if (filter.targetId && report.targetId !== String(filter.targetId)) continue;
    if (filter.reporterId && report.reporterId !== String(filter.reporterId)) continue;
    if (filter.status && report.status !== filter.status) continue;
    if (filter.cheatType && report.cheatType !== filter.cheatType) continue;
    results.push({ ...report });
  }
  return results.sort((a, b) => b.submittedAt - a.submittedAt);
}

/**
 * Get a single report by ID.
 * @param {number} reportId
 * @returns {object|null}
 */
function getReport(reportId) {
  const r = reports.get(reportId);
  return r ? { ...r } : null;
}

/**
 * Get a summary of reports against a target.
 *
 * @param {string} targetId
 * @returns {{ total: number, pending: number, uniqueReporters: number, byType: object }}
 */
function getTargetSummary(targetId) {
  const summary = { total: 0, pending: 0, uniqueReporters: 0, byType: {} };
  const reporters = new Set();
  for (const report of reports.values()) {
    if (report.targetId !== String(targetId)) continue;
    summary.total++;
    if (report.status === 'pending') summary.pending++;
    reporters.add(report.reporterId);
    summary.byType[report.cheatType] = (summary.byType[report.cheatType] || 0) + 1;
  }
  summary.uniqueReporters = reporters.size;
  return summary;
}

/**
 * Resolve (dismiss or action) a report.
 *
 * @param {number} reportId
 * @param {string} moderatorId
 * @param {'dismissed'|'actioned'} resolution
 * @param {string} [notes]
 * @returns {{ success: boolean, error?: string }}
 */
function resolveReport(reportId, moderatorId, resolution, notes = '') {
  const report = reports.get(reportId);
  if (!report) return { success: false, error: ERRORS.NOT_FOUND };
  if (!['dismissed', 'actioned'].includes(resolution)) {
    return { success: false, error: 'invalid_resolution' };
  }
  report.status = resolution;
  report.resolvedAt = Date.now();
  report.resolvedBy = String(moderatorId);
  report.resolution = notes || resolution;
  return { success: true };
}

/**
 * Get report statistics.
 * @returns {{ total: number, pending: number, dismissed: number, actioned: number }}
 */
function getStats() {
  const stats = { total: 0, pending: 0, dismissed: 0, actioned: 0 };
  for (const report of reports.values()) {
    stats.total++;
    if (report.status === 'pending') stats.pending++;
    else if (report.status === 'dismissed') stats.dismissed++;
    else if (report.status === 'actioned') stats.actioned++;
  }
  return stats;
}

/**
 * Update configuration (merges with current config).
 * @param {object} partial
 */
function updateConfig(partial) {
  config = { ...config, ...partial };
}

/**
 * Reset to default configuration.
 */
function resetConfig() {
  config = { ...DEFAULT_CONFIG };
}

/**
 * Clear all state (for testing).
 */
function clearAll() {
  reports.clear();
  cooldownMap.clear();
  nextReportId = 1;
}

module.exports = {
  submitReport,
  getReports,
  getReport,
  getTargetSummary,
  resolveReport,
  getStats,
  updateConfig,
  resetConfig,
  clearAll,
  CHEAT_TYPES,
  ERRORS,
  DEFAULT_CONFIG,
};
