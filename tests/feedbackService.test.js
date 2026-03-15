/**
 * Tests for feedbackService.js
 */

const svc = require('../server/services/feedbackService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── submitFeedback - valid ───────────────────────────────────────────────────

section('submitFeedback - valid');
svc.reset();

let r = svc.submitFeedback('player1', {
  message: 'The combat system feels great!',
  category: 'gameplay',
  rating: 5,
  subject: 'Combat feedback'
});
assert(r.success, 'creates valid feedback');
assert(r.feedback !== undefined, 'returns feedback object');
assert(typeof r.feedback.id === 'number', 'id is number');
assertEqual(r.feedback.message, 'The combat system feels great!', 'message stored');
assertEqual(r.feedback.category, 'gameplay', 'category stored');
assertEqual(r.feedback.rating, 5, 'rating stored');
assertEqual(r.feedback.subject, 'Combat feedback', 'subject stored');
assertEqual(r.feedback.status, 'new', 'status defaults to new');
assertEqual(r.feedback.playerId, 'player1', 'playerId stored');
assert(r.feedback.reviewedAt === null, 'reviewedAt starts null');
assert(typeof r.feedback.submittedAt === 'string', 'submittedAt set');

// Minimal required fields
r = svc.submitFeedback('player2', { message: 'Nice game!', category: 'other' });
assert(r.success, 'creates with minimal fields');
assertEqual(r.feedback.rating, null, 'rating defaults to null');
assertEqual(r.feedback.subject, '', 'subject defaults to empty string');

// Anonymous submission
r = svc.submitFeedback(null, { message: 'Anonymous feedback', category: 'suggestion' });
assert(r.success, 'accepts anonymous submission');
assert(r.feedback.playerId === null, 'playerId is null for anonymous');

// ─── submitFeedback - validation ──────────────────────────────────────────────

section('submitFeedback - validation');
svc.reset();

r = svc.submitFeedback('p', { message: '', category: 'gameplay' });
assert(!r.success, 'rejects empty message');
assertEqual(r.error, svc.ERRORS.MISSING_MESSAGE, 'error is message_required');

r = svc.submitFeedback('p', { message: 'Good game' });
assert(!r.success, 'rejects missing category');
assertEqual(r.error, svc.ERRORS.MISSING_CATEGORY, 'error is category_required');

r = svc.submitFeedback('p', { message: 'Good', category: 'invalid_cat' });
assert(!r.success, 'rejects invalid category');
assertEqual(r.error, svc.ERRORS.INVALID_CATEGORY, 'error is invalid_category');

r = svc.submitFeedback('p', { message: 'Good', category: 'gameplay', rating: 6 });
assert(!r.success, 'rejects out-of-range rating');
assertEqual(r.error, svc.ERRORS.INVALID_RATING, 'error is invalid_rating');

r = svc.submitFeedback('p', { message: 'Good', category: 'gameplay', rating: 0 });
assert(!r.success, 'rejects zero rating');

// ─── getFeedback ──────────────────────────────────────────────────────────────

section('getFeedback');
svc.reset();

svc.submitFeedback('p1', { message: 'Great UI', category: 'ui', rating: 4 });
r = svc.getFeedback(1);
assert(r.success, 'retrieves existing feedback');
assertEqual(r.feedback.id, 1, 'id matches');

r = svc.getFeedback(999);
assert(!r.success, 'returns not_found for missing id');
assertEqual(r.error, svc.ERRORS.NOT_FOUND, 'error is feedback_not_found');

// ─── getAllFeedback ───────────────────────────────────────────────────────────

section('getAllFeedback');
svc.reset();

svc.submitFeedback('p1', { message: 'A', category: 'gameplay' });
svc.submitFeedback('p2', { message: 'B', category: 'ui' });
svc.submitFeedback('p3', { message: 'C', category: 'gameplay' });

let all = svc.getAllFeedback();
assertEqual(all.length, 3, 'returns all entries');

let filtered = svc.getAllFeedback({ category: 'gameplay' });
assertEqual(filtered.length, 2, 'filters by category');

// ─── markReviewed ─────────────────────────────────────────────────────────────

section('markReviewed');
svc.reset();

svc.submitFeedback('p1', { message: 'Test', category: 'other' });
r = svc.markReviewed(1);
assert(r.success, 'marks feedback as reviewed');
assertEqual(r.feedback.status, 'reviewed', 'status is reviewed');
assert(typeof r.feedback.reviewedAt === 'string', 'reviewedAt is set');

r = svc.markReviewed(999);
assert(!r.success, 'returns not_found for missing id');

// ─── archiveFeedback ──────────────────────────────────────────────────────────

section('archiveFeedback');
svc.reset();

svc.submitFeedback('p1', { message: 'Old', category: 'suggestion' });
r = svc.archiveFeedback(1);
assert(r.success, 'archives feedback');
assertEqual(r.feedback.status, 'archived', 'status is archived');

r = svc.archiveFeedback(999);
assert(!r.success, 'returns not_found for missing id');

// ─── getSummary ───────────────────────────────────────────────────────────────

section('getSummary');
svc.reset();

svc.submitFeedback('p1', { message: 'A', category: 'gameplay', rating: 5 });
svc.submitFeedback('p2', { message: 'B', category: 'gameplay', rating: 4 });
svc.submitFeedback('p3', { message: 'C', category: 'ui' });
svc.markReviewed(2);

const summary = svc.getSummary();
assertEqual(summary.total, 3, 'total is 3');
assertEqual(summary.byCategory.gameplay, 2, 'gameplay count is 2');
assertEqual(summary.byCategory.ui, 1, 'ui count is 1');
assertEqual(summary.byRating[5], 1, 'rating 5 count is 1');
assertEqual(summary.byRating[4], 1, 'rating 4 count is 1');
assertEqual(summary.byStatus.new, 2, 'new status count is 2');
assertEqual(summary.byStatus.reviewed, 1, 'reviewed status count is 1');

// ─── CATEGORIES exported ──────────────────────────────────────────────────────

section('exports');
assert(Array.isArray(svc.CATEGORIES), 'CATEGORIES is array');
assert(svc.CATEGORIES.includes('gameplay'), 'CATEGORIES includes gameplay');
assert(svc.CATEGORIES.includes('suggestion'), 'CATEGORIES includes suggestion');
assert(Array.isArray(svc.RATINGS), 'RATINGS is array');
assertEqual(svc.RATINGS.length, 5, 'RATINGS has 5 values');

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
