/**
 * Achievement Category Service
 * Defines achievement categories (combat, exploration, crafting, etc.)
 * and provides utilities for filtering achievements and computing per-category progress.
 */

// ============================================
// Category Definitions
// ============================================

const CATEGORIES = {
  COMBAT:      'combat',
  EXPLORATION: 'exploration',
  CRAFTING:    'crafting',
  SOCIAL:      'social',
  ECONOMY:     'economy',
  GENERAL:     'general'
};

/**
 * Metadata for each category.
 * icon: text label used in UI / display.
 * description: shown on achievement panel.
 */
const CATEGORY_METADATA = {
  [CATEGORIES.COMBAT]: {
    name:        'Combat',
    icon:        'sword',
    description: 'Achievements earned through battle — defeating enemies, surviving fights, and mastering combat skills.'
  },
  [CATEGORIES.EXPLORATION]: {
    name:        'Exploration',
    icon:        'compass',
    description: 'Achievements earned by discovering locations, traveling far, and uncovering the world\'s secrets.'
  },
  [CATEGORIES.CRAFTING]: {
    name:        'Crafting',
    icon:        'anvil',
    description: 'Achievements earned by crafting items, learning recipes, and mastering trade skills.'
  },
  [CATEGORIES.SOCIAL]: {
    name:        'Social',
    icon:        'speech-bubble',
    description: 'Achievements earned by interacting with other players — joining guilds, trading, and making friends.'
  },
  [CATEGORIES.ECONOMY]: {
    name:        'Economy',
    icon:        'coin',
    description: 'Achievements earned by accumulating wealth, trading in the auction house, and mastering commerce.'
  },
  [CATEGORIES.GENERAL]: {
    name:        'General',
    icon:        'star',
    description: 'Miscellaneous achievements that don\'t fit neatly into other categories.'
  }
};

const VALID_CATEGORIES = new Set(Object.values(CATEGORIES));

// ============================================
// Public API
// ============================================

/**
 * Get all category keys
 * @returns {string[]}
 */
function getCategories() {
  return Object.values(CATEGORIES);
}

/**
 * Get metadata for all categories
 * @returns {{ category: string, name: string, icon: string, description: string }[]}
 */
function getCategoryList() {
  return Object.values(CATEGORIES).map(cat => ({
    category:    cat,
    name:        CATEGORY_METADATA[cat].name,
    icon:        CATEGORY_METADATA[cat].icon,
    description: CATEGORY_METADATA[cat].description
  }));
}

/**
 * Check if a category string is valid
 * @param {string} category
 * @returns {boolean}
 */
function isValidCategory(category) {
  return typeof category === 'string' && VALID_CATEGORIES.has(category);
}

/**
 * Get metadata for a single category
 * @param {string} category
 * @returns {{ name: string, icon: string, description: string } | null}
 */
function getCategoryInfo(category) {
  if (!isValidCategory(category)) return null;
  return { ...CATEGORY_METADATA[category] };
}

/**
 * Normalise a category string: if unknown, return 'general'.
 * @param {string} category
 * @returns {string}
 */
function normaliseCategory(category) {
  return isValidCategory(category) ? category : CATEGORIES.GENERAL;
}

/**
 * Filter an array of achievement objects by category.
 * @param {Object[]} achievements - Each must have a `category` field.
 * @param {string} category
 * @returns {Object[]}
 */
function filterByCategory(achievements, category) {
  if (!Array.isArray(achievements)) return [];
  if (!isValidCategory(category)) return [];
  return achievements.filter(a => a && a.category === category);
}

/**
 * Group an array of achievement objects by their category.
 * @param {Object[]} achievements
 * @returns {Object.<string, Object[]>} category -> achievements[]
 */
function groupByCategory(achievements) {
  const groups = {};
  for (const cat of Object.values(CATEGORIES)) {
    groups[cat] = [];
  }
  if (!Array.isArray(achievements)) return groups;
  for (const a of achievements) {
    if (!a) continue;
    const cat = normaliseCategory(a.category);
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(a);
  }
  return groups;
}

/**
 * Compute per-category progress for a character.
 * @param {Object[]} allAchievements - Full list of achievement definitions (each with id, category, points).
 * @param {Set<string|number>|Array<string|number>} unlockedIds - Achievement IDs the character has unlocked.
 * @returns {Object.<string, { total: number, unlocked: number, points: number, earnedPoints: number, percentComplete: number }>}
 */
function getCategoryProgress(allAchievements, unlockedIds) {
  const unlockedSet = unlockedIds instanceof Set ? unlockedIds : new Set(unlockedIds || []);

  const result = {};
  for (const cat of Object.values(CATEGORIES)) {
    result[cat] = { total: 0, unlocked: 0, points: 0, earnedPoints: 0, percentComplete: 0 };
  }

  if (!Array.isArray(allAchievements)) return result;

  for (const a of allAchievements) {
    if (!a) continue;
    const cat = normaliseCategory(a.category);
    const pts = (typeof a.points === 'number' && a.points > 0) ? a.points : 0;

    result[cat].total  += 1;
    result[cat].points += pts;

    if (unlockedSet.has(a.id)) {
      result[cat].unlocked      += 1;
      result[cat].earnedPoints  += pts;
    }
  }

  // Compute percentage
  for (const cat of Object.values(CATEGORIES)) {
    const { total, unlocked } = result[cat];
    result[cat].percentComplete = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  }

  return result;
}

// ============================================
// Exports
// ============================================

module.exports = {
  CATEGORIES,
  CATEGORY_METADATA,
  getCategories,
  getCategoryList,
  isValidCategory,
  getCategoryInfo,
  normaliseCategory,
  filterByCategory,
  groupByCategory,
  getCategoryProgress
};
