/**
 * Player Feedback Service
 * Allows players to submit general feedback about the game.
 */

const CATEGORIES = ['gameplay', 'ui', 'performance', 'suggestion', 'balance', 'other'];
const RATINGS = [1, 2, 3, 4, 5];
const STATUSES = ['new', 'reviewed', 'archived'];

const ERRORS = {
  MISSING_MESSAGE: 'message_required',
  MISSING_CATEGORY: 'category_required',
  INVALID_CATEGORY: 'invalid_category',
  INVALID_RATING: 'invalid_rating',
  INVALID_STATUS: 'invalid_status',
  NOT_FOUND: 'feedback_not_found'
};

const EVENTS = {
  FEEDBACK_SUBMITTED: 'FEEDBACK_SUBMITTED',
  FEEDBACK_REVIEWED: 'FEEDBACK_REVIEWED'
};

const feedbackStore = new Map();
let nextId = 1;

function validate(data) {
  if (!data.message || typeof data.message !== 'string' || !data.message.trim()) {
    return ERRORS.MISSING_MESSAGE;
  }
  if (!data.category) {
    return ERRORS.MISSING_CATEGORY;
  }
  if (!CATEGORIES.includes(data.category)) {
    return ERRORS.INVALID_CATEGORY;
  }
  if (data.rating !== undefined && !RATINGS.includes(data.rating)) {
    return ERRORS.INVALID_RATING;
  }
  if (data.status !== undefined && !STATUSES.includes(data.status)) {
    return ERRORS.INVALID_STATUS;
  }
  return null;
}

/**
 * Submit player feedback.
 * @param {string} playerId - player submitting
 * @param {object} data - { message, category, rating?, subject? }
 * @returns {{ success: boolean, feedback?: object, error?: string }}
 */
function submitFeedback(playerId, data) {
  const err = validate(data);
  if (err) return { success: false, error: err };

  const feedback = {
    id: nextId++,
    playerId: playerId || null,
    subject: data.subject ? String(data.subject).trim() : '',
    message: data.message.trim(),
    category: data.category,
    rating: RATINGS.includes(data.rating) ? data.rating : null,
    status: 'new',
    submittedAt: new Date().toISOString(),
    reviewedAt: null
  };

  feedbackStore.set(feedback.id, feedback);
  return { success: true, feedback };
}

/**
 * Get all feedback entries (admin use).
 * @param {{ category?: string, status?: string }} filters
 * @returns {object[]}
 */
function getAllFeedback(filters = {}) {
  let entries = Array.from(feedbackStore.values());
  if (filters.category) entries = entries.filter(f => f.category === filters.category);
  if (filters.status) entries = entries.filter(f => f.status === filters.status);
  return entries.sort((a, b) => b.id - a.id);
}

/**
 * Get a single feedback entry by id.
 * @param {number} id
 * @returns {{ success: boolean, feedback?: object, error?: string }}
 */
function getFeedback(id) {
  const feedback = feedbackStore.get(id);
  if (!feedback) return { success: false, error: ERRORS.NOT_FOUND };
  return { success: true, feedback };
}

/**
 * Mark feedback as reviewed.
 * @param {number} id
 * @returns {{ success: boolean, feedback?: object, error?: string }}
 */
function markReviewed(id) {
  const feedback = feedbackStore.get(id);
  if (!feedback) return { success: false, error: ERRORS.NOT_FOUND };
  feedback.status = 'reviewed';
  feedback.reviewedAt = new Date().toISOString();
  return { success: true, feedback };
}

/**
 * Archive feedback.
 * @param {number} id
 * @returns {{ success: boolean, feedback?: object, error?: string }}
 */
function archiveFeedback(id) {
  const feedback = feedbackStore.get(id);
  if (!feedback) return { success: false, error: ERRORS.NOT_FOUND };
  feedback.status = 'archived';
  return { success: true, feedback };
}

/**
 * Get summary stats.
 * @returns {{ total: number, byCategory: object, byRating: object, byStatus: object }}
 */
function getSummary() {
  const all = Array.from(feedbackStore.values());
  const byCategory = {};
  const byRating = {};
  const byStatus = {};

  for (const f of all) {
    byCategory[f.category] = (byCategory[f.category] || 0) + 1;
    byStatus[f.status] = (byStatus[f.status] || 0) + 1;
    if (f.rating !== null) {
      byRating[f.rating] = (byRating[f.rating] || 0) + 1;
    }
  }

  return { total: all.length, byCategory, byRating, byStatus };
}

/** Reset store (for testing). */
function reset() {
  feedbackStore.clear();
  nextId = 1;
}

module.exports = {
  submitFeedback,
  getAllFeedback,
  getFeedback,
  markReviewed,
  archiveFeedback,
  getSummary,
  reset,
  ERRORS,
  EVENTS,
  CATEGORIES,
  RATINGS
};
