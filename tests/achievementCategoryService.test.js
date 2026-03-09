/**
 * Tests for Achievement Category Service
 */

const {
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
} = require('../server/services/achievementCategoryService');

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ============================================
// Constants
// ============================================

function testConstants() {
  console.log('\n--- Constants ---');

  assert(typeof CATEGORIES === 'object' && CATEGORIES !== null, 'CATEGORIES is an object');
  assert(CATEGORIES.COMBAT      === 'combat',      'CATEGORIES.COMBAT = combat');
  assert(CATEGORIES.EXPLORATION === 'exploration', 'CATEGORIES.EXPLORATION = exploration');
  assert(CATEGORIES.CRAFTING    === 'crafting',    'CATEGORIES.CRAFTING = crafting');
  assert(CATEGORIES.SOCIAL      === 'social',      'CATEGORIES.SOCIAL = social');
  assert(CATEGORIES.ECONOMY     === 'economy',     'CATEGORIES.ECONOMY = economy');
  assert(CATEGORIES.GENERAL     === 'general',     'CATEGORIES.GENERAL = general');

  assert(typeof CATEGORY_METADATA === 'object', 'CATEGORY_METADATA is an object');
  for (const cat of Object.values(CATEGORIES)) {
    const meta = CATEGORY_METADATA[cat];
    assert(meta && typeof meta.name === 'string', `CATEGORY_METADATA[${cat}].name is a string`);
    assert(meta && typeof meta.icon === 'string', `CATEGORY_METADATA[${cat}].icon is a string`);
    assert(meta && typeof meta.description === 'string', `CATEGORY_METADATA[${cat}].description is a string`);
  }
}

// ============================================
// getCategories
// ============================================

function testGetCategories() {
  console.log('\n--- getCategories ---');

  const cats = getCategories();
  assert(Array.isArray(cats), 'getCategories returns an array');
  assert(cats.includes('combat'),      'getCategories includes combat');
  assert(cats.includes('exploration'), 'getCategories includes exploration');
  assert(cats.includes('crafting'),    'getCategories includes crafting');
  assert(cats.includes('social'),      'getCategories includes social');
  assert(cats.includes('economy'),     'getCategories includes economy');
  assert(cats.includes('general'),     'getCategories includes general');
}

// ============================================
// getCategoryList
// ============================================

function testGetCategoryList() {
  console.log('\n--- getCategoryList ---');

  const list = getCategoryList();
  assert(Array.isArray(list), 'getCategoryList returns an array');
  assert(list.length === getCategories().length, 'getCategoryList length matches category count');

  for (const item of list) {
    assert(typeof item.category    === 'string', `item.category is string (${item.category})`);
    assert(typeof item.name        === 'string', `item.name is string (${item.category})`);
    assert(typeof item.icon        === 'string', `item.icon is string (${item.category})`);
    assert(typeof item.description === 'string', `item.description is string (${item.category})`);
  }

  const categories = list.map(i => i.category);
  assert(categories.includes('combat'),      'getCategoryList includes combat entry');
  assert(categories.includes('exploration'), 'getCategoryList includes exploration entry');
  assert(categories.includes('crafting'),    'getCategoryList includes crafting entry');
}

// ============================================
// isValidCategory
// ============================================

function testIsValidCategory() {
  console.log('\n--- isValidCategory ---');

  assert(isValidCategory('combat')      === true,  'isValidCategory: combat is valid');
  assert(isValidCategory('exploration') === true,  'isValidCategory: exploration is valid');
  assert(isValidCategory('crafting')    === true,  'isValidCategory: crafting is valid');
  assert(isValidCategory('social')      === true,  'isValidCategory: social is valid');
  assert(isValidCategory('economy')     === true,  'isValidCategory: economy is valid');
  assert(isValidCategory('general')     === true,  'isValidCategory: general is valid');

  assert(isValidCategory('invalid')     === false, 'isValidCategory: unknown string is false');
  assert(isValidCategory('')            === false, 'isValidCategory: empty string is false');
  assert(isValidCategory(null)          === false, 'isValidCategory: null is false');
  assert(isValidCategory(undefined)     === false, 'isValidCategory: undefined is false');
  assert(isValidCategory(42)            === false, 'isValidCategory: number is false');
  assert(isValidCategory('COMBAT')      === false, 'isValidCategory: uppercase is false (case-sensitive)');
}

// ============================================
// getCategoryInfo
// ============================================

function testGetCategoryInfo() {
  console.log('\n--- getCategoryInfo ---');

  let info = getCategoryInfo('combat');
  assert(info !== null, 'getCategoryInfo: combat returns non-null');
  assert(typeof info.name === 'string', 'getCategoryInfo: combat has name');
  assert(typeof info.icon === 'string', 'getCategoryInfo: combat has icon');
  assert(typeof info.description === 'string', 'getCategoryInfo: combat has description');

  info = getCategoryInfo('crafting');
  assert(info !== null, 'getCategoryInfo: crafting returns non-null');

  info = getCategoryInfo('exploration');
  assert(info !== null, 'getCategoryInfo: exploration returns non-null');

  // Unknown category returns null
  info = getCategoryInfo('unknown');
  assertEqual(info, null, 'getCategoryInfo: unknown category returns null');

  info = getCategoryInfo(null);
  assertEqual(info, null, 'getCategoryInfo: null returns null');

  // Returns a copy (not mutating the original)
  const info1 = getCategoryInfo('combat');
  const info2 = getCategoryInfo('combat');
  info1.name = 'MODIFIED';
  assert(info2.name !== 'MODIFIED', 'getCategoryInfo: returns independent copy');
}

// ============================================
// normaliseCategory
// ============================================

function testNormaliseCategory() {
  console.log('\n--- normaliseCategory ---');

  assertEqual(normaliseCategory('combat'),      'combat',   'normaliseCategory: combat stays combat');
  assertEqual(normaliseCategory('exploration'), 'exploration', 'normaliseCategory: exploration unchanged');
  assertEqual(normaliseCategory('crafting'),    'crafting', 'normaliseCategory: crafting unchanged');
  assertEqual(normaliseCategory('general'),     'general',  'normaliseCategory: general unchanged');

  assertEqual(normaliseCategory('unknown'), 'general', 'normaliseCategory: unknown -> general');
  assertEqual(normaliseCategory(''),        'general', 'normaliseCategory: empty -> general');
  assertEqual(normaliseCategory(null),      'general', 'normaliseCategory: null -> general');
  assertEqual(normaliseCategory(undefined), 'general', 'normaliseCategory: undefined -> general');
}

// ============================================
// filterByCategory
// ============================================

function testFilterByCategory() {
  console.log('\n--- filterByCategory ---');

  const achievements = [
    { id: 1, name: 'First Blood',   category: 'combat'      },
    { id: 2, name: 'World Traveler',category: 'exploration' },
    { id: 3, name: 'Master Smith',  category: 'crafting'    },
    { id: 4, name: 'Warrior',       category: 'combat'      },
    { id: 5, name: 'Guild Leader',  category: 'social'      }
  ];

  let result = filterByCategory(achievements, 'combat');
  assertEqual(result.length, 2, 'filterByCategory: 2 combat achievements');
  assert(result.every(a => a.category === 'combat'), 'filterByCategory: all results are combat');

  result = filterByCategory(achievements, 'exploration');
  assertEqual(result.length, 1, 'filterByCategory: 1 exploration achievement');

  result = filterByCategory(achievements, 'crafting');
  assertEqual(result.length, 1, 'filterByCategory: 1 crafting achievement');

  result = filterByCategory(achievements, 'economy');
  assertEqual(result.length, 0, 'filterByCategory: 0 economy achievements');

  // Invalid inputs
  result = filterByCategory(null, 'combat');
  assertEqual(result, [], 'filterByCategory: null achievements returns []');

  result = filterByCategory(achievements, 'invalid');
  assertEqual(result, [], 'filterByCategory: invalid category returns []');

  result = filterByCategory([], 'combat');
  assertEqual(result, [], 'filterByCategory: empty array returns []');

  // Null entries in array are skipped
  result = filterByCategory([null, { id: 1, category: 'combat' }, undefined], 'combat');
  assertEqual(result.length, 1, 'filterByCategory: skips null/undefined entries');
}

// ============================================
// groupByCategory
// ============================================

function testGroupByCategory() {
  console.log('\n--- groupByCategory ---');

  const achievements = [
    { id: 1, category: 'combat'      },
    { id: 2, category: 'exploration' },
    { id: 3, category: 'crafting'    },
    { id: 4, category: 'combat'      },
    { id: 5, category: 'unknown'     }  // normalised to general
  ];

  const groups = groupByCategory(achievements);

  assert(typeof groups === 'object' && groups !== null, 'groupByCategory: returns object');
  assert(Array.isArray(groups.combat),      'groupByCategory: combat is array');
  assert(Array.isArray(groups.exploration), 'groupByCategory: exploration is array');
  assert(Array.isArray(groups.crafting),    'groupByCategory: crafting is array');
  assert(Array.isArray(groups.general),     'groupByCategory: general is array');

  assertEqual(groups.combat.length,      2, 'groupByCategory: 2 combat');
  assertEqual(groups.exploration.length, 1, 'groupByCategory: 1 exploration');
  assertEqual(groups.crafting.length,    1, 'groupByCategory: 1 crafting');
  assertEqual(groups.general.length,     1, 'groupByCategory: unknown normalised to general');
  assertEqual(groups.social.length,      0, 'groupByCategory: 0 social');

  // Non-array input
  const empty = groupByCategory(null);
  assert(typeof empty === 'object', 'groupByCategory: null input returns object');
  for (const cat of Object.values(CATEGORIES)) {
    assertEqual(empty[cat], [], `groupByCategory: null input - ${cat} is []`);
  }
}

// ============================================
// getCategoryProgress
// ============================================

function testGetCategoryProgress() {
  console.log('\n--- getCategoryProgress ---');

  const allAchievements = [
    { id: 1,  category: 'combat',      points: 10 },
    { id: 2,  category: 'combat',      points: 20 },
    { id: 3,  category: 'combat',      points: 30 },
    { id: 4,  category: 'exploration', points: 15 },
    { id: 5,  category: 'exploration', points: 25 },
    { id: 6,  category: 'crafting',    points: 10 },
    { id: 7,  category: 'general',     points: 5  }
  ];

  // Nothing unlocked
  let progress = getCategoryProgress(allAchievements, []);
  assert(typeof progress === 'object', 'getCategoryProgress: returns object');
  assertEqual(progress.combat.total,          3,  'getCategoryProgress: combat total = 3');
  assertEqual(progress.combat.unlocked,       0,  'getCategoryProgress: combat unlocked = 0');
  assertEqual(progress.combat.points,         60, 'getCategoryProgress: combat points = 60');
  assertEqual(progress.combat.earnedPoints,   0,  'getCategoryProgress: combat earnedPoints = 0');
  assertEqual(progress.combat.percentComplete,0,  'getCategoryProgress: combat percent = 0');

  // Unlock some
  progress = getCategoryProgress(allAchievements, [1, 4]);
  assertEqual(progress.combat.unlocked,         1,  'getCategoryProgress: 1 combat unlocked');
  assertEqual(progress.combat.earnedPoints,     10, 'getCategoryProgress: combat earnedPoints = 10');
  assertEqual(progress.combat.percentComplete,  33, 'getCategoryProgress: combat percent ~33%');
  assertEqual(progress.exploration.unlocked,    1,  'getCategoryProgress: 1 exploration unlocked');
  assertEqual(progress.exploration.earnedPoints,15, 'getCategoryProgress: exploration earnedPoints = 15');

  // Fully complete a category
  progress = getCategoryProgress(allAchievements, [4, 5]);
  assertEqual(progress.exploration.unlocked,       2,   'getCategoryProgress: exploration fully unlocked');
  assertEqual(progress.exploration.earnedPoints,   40,  'getCategoryProgress: exploration full earnedPoints = 40');
  assertEqual(progress.exploration.percentComplete,100, 'getCategoryProgress: exploration percent = 100');

  // Works with Set
  progress = getCategoryProgress(allAchievements, new Set([1, 2, 3]));
  assertEqual(progress.combat.unlocked,         3,   'getCategoryProgress: Set input - all combat unlocked');
  assertEqual(progress.combat.percentComplete,  100, 'getCategoryProgress: Set input - 100%');

  // Non-array allAchievements
  progress = getCategoryProgress(null, [1]);
  assert(typeof progress === 'object', 'getCategoryProgress: null achievements returns object');
  assertEqual(progress.combat.total, 0, 'getCategoryProgress: null achievements - total = 0');

  // Achievement with no points (defaults to 0)
  const achsNoPoints = [
    { id: 10, category: 'combat', points: 0 },
    { id: 11, category: 'combat'             }
  ];
  progress = getCategoryProgress(achsNoPoints, [10, 11]);
  assertEqual(progress.combat.earnedPoints, 0, 'getCategoryProgress: 0 or undefined points does not add to earnedPoints');

  // All categories present in result
  for (const cat of Object.values(CATEGORIES)) {
    assert(cat in progress, `getCategoryProgress: result has category ${cat}`);
  }
}

// ============================================
// Run all tests
// ============================================

testConstants();
testGetCategories();
testGetCategoryList();
testIsValidCategory();
testGetCategoryInfo();
testNormaliseCategory();
testFilterByCategory();
testGroupByCategory();
testGetCategoryProgress();

console.log(`\n================================`);
console.log(`Achievement Category Service Tests`);
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log(`================================`);

if (failed > 0) process.exit(1);
