'use strict';

const CombatEnemyHealthBars = require('../public/js/combatEnemyHealthBars');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', JSON.stringify(expected), '| got:', JSON.stringify(actual));
    failed++;
  }
}

// --- DOM mock helpers ---

function makeEl(id) {
  return {
    id: id || '',
    innerHTML: '',
    style: { display: '', cssText: '' },
    addEventListener: function () {},
    removeEventListener: function () {}
  };
}

function makeDoc(containerEl) {
  var appendedEls = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatEnemyHealthBars.CONTAINER_ID && containerEl !== undefined) return containerEl;
      return null;
    },
    createElement: function () {
      return makeEl();
    },
    _appendedEls: appendedEls
  };
  return doc;
}

// --- API surface ---

console.log('\n=== API surface ===');
assert(typeof CombatEnemyHealthBars === 'object',            'CombatEnemyHealthBars is an object');
assert(typeof CombatEnemyHealthBars.CONTAINER_ID === 'string', 'exports CONTAINER_ID');
assert(typeof CombatEnemyHealthBars.buildBarHtml === 'function', 'exports buildBarHtml');
assert(typeof CombatEnemyHealthBars.buildHtml    === 'function', 'exports buildHtml');
assert(typeof CombatEnemyHealthBars._escapeHtml  === 'function', 'exports _escapeHtml');
assert(typeof CombatEnemyHealthBars._hpPercent   === 'function', 'exports _hpPercent');
assert(typeof CombatEnemyHealthBars._hpBarColor  === 'function', 'exports _hpBarColor');
assert(typeof CombatEnemyHealthBars._getEl       === 'function', 'exports _getEl');
assert(typeof CombatEnemyHealthBars.init         === 'function', 'exports init');
assert(typeof CombatEnemyHealthBars.show         === 'function', 'exports show');
assert(typeof CombatEnemyHealthBars.hide         === 'function', 'exports hide');
assert(typeof CombatEnemyHealthBars.update       === 'function', 'exports update');
assert(typeof CombatEnemyHealthBars.isVisible    === 'function', 'exports isVisible');

// --- Constants ---

console.log('\n=== Constants ===');
assertEqual(CombatEnemyHealthBars.CONTAINER_ID, 'combat-enemy-health-bars', 'CONTAINER_ID is correct');

// --- _escapeHtml ---

console.log('\n=== _escapeHtml ===');
assertEqual(CombatEnemyHealthBars._escapeHtml('<b>'),     '&lt;b&gt;',       'escapes < and >');
assertEqual(CombatEnemyHealthBars._escapeHtml('"test"'),  '&quot;test&quot;', 'escapes double quotes');
assertEqual(CombatEnemyHealthBars._escapeHtml("it's"),    'it&#39;s',         'escapes single quotes');
assertEqual(CombatEnemyHealthBars._escapeHtml('a & b'),   'a &amp; b',        'escapes ampersand');
assertEqual(CombatEnemyHealthBars._escapeHtml('safe'),    'safe',             'leaves safe string unchanged');
assertEqual(CombatEnemyHealthBars._escapeHtml(null),      '',                 'null returns empty string');
assertEqual(CombatEnemyHealthBars._escapeHtml(undefined), '',                 'undefined returns empty string');

// --- _hpPercent ---

console.log('\n=== _hpPercent ===');
assertEqual(CombatEnemyHealthBars._hpPercent(50, 100),  50,  '50/100 = 50%');
assertEqual(CombatEnemyHealthBars._hpPercent(100, 100), 100, '100/100 = 100%');
assertEqual(CombatEnemyHealthBars._hpPercent(0, 100),   0,   '0/100 = 0%');
assertEqual(CombatEnemyHealthBars._hpPercent(0, 0),     0,   '0/0 = 0% (no divide by zero)');
assertEqual(CombatEnemyHealthBars._hpPercent(150, 100), 100, 'clamps to 100 when over');
assertEqual(CombatEnemyHealthBars._hpPercent(-10, 100), 0,   'clamps to 0 when negative');

// --- _hpBarColor ---

console.log('\n=== _hpBarColor ===');
assert(typeof CombatEnemyHealthBars._hpBarColor(100) === 'string', '_hpBarColor returns a string');
assert(CombatEnemyHealthBars._hpBarColor(100).indexOf('34') !== -1,  '100% is green');
assert(CombatEnemyHealthBars._hpBarColor(50).indexOf('234') !== -1,  '50% is yellow');
assert(CombatEnemyHealthBars._hpBarColor(15).indexOf('239') !== -1,  '15% is red');
assert(CombatEnemyHealthBars._hpBarColor(30).indexOf('239') !== -1,  '30% is red');
assert(CombatEnemyHealthBars._hpBarColor(31).indexOf('234') !== -1,  '31% is yellow');
assert(CombatEnemyHealthBars._hpBarColor(60).indexOf('234') !== -1,  '60% is yellow');
assert(CombatEnemyHealthBars._hpBarColor(61).indexOf('34') !== -1,   '61% is green');

// --- buildBarHtml ---

console.log('\n=== buildBarHtml ===');

(function () {
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Goblin', hp: 30, maxHp: 50 });
  assert(typeof html === 'string',                 'buildBarHtml returns a string');
  assert(html.indexOf('Goblin') !== -1,            'buildBarHtml includes enemy name');
  assert(html.indexOf('30') !== -1,                'buildBarHtml includes current hp');
  assert(html.indexOf('50') !== -1,                'buildBarHtml includes max hp');
  assert(html.indexOf('enemy-hp-row') !== -1,      'buildBarHtml includes enemy-hp-row class');
  assert(html.indexOf('width:60%') !== -1,         'buildBarHtml sets correct bar width (60%)');
})();

(function () {
  // Low HP should be red
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Orc', hp: 5, maxHp: 100 });
  assert(html.indexOf('239 68 68') !== -1, 'low HP bar is red');
})();

(function () {
  // Medium HP should be yellow
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Troll', hp: 50, maxHp: 100 });
  assert(html.indexOf('234 179 8') !== -1, 'medium HP bar is yellow');
})();

(function () {
  // High HP should be green
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Dragon', hp: 90, maxHp: 100 });
  assert(html.indexOf('34 197 94') !== -1, 'high HP bar is green');
})();

(function () {
  // id attribute
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Skeleton', hp: 20, maxHp: 40, id: 'npc_7' });
  assert(html.indexOf('data-enemy-id="npc_7"') !== -1, 'buildBarHtml includes data-enemy-id when id provided');
})();

(function () {
  // numeric id
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Bandit', hp: 10, maxHp: 10, id: 42 });
  assert(html.indexOf('data-enemy-id="42"') !== -1, 'buildBarHtml handles numeric id');
})();

(function () {
  // no id → no data-enemy-id attribute
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Wolf', hp: 8, maxHp: 15 });
  assert(html.indexOf('data-enemy-id') === -1, 'buildBarHtml omits data-enemy-id when id not provided');
})();

(function () {
  // null input uses defaults
  var html = CombatEnemyHealthBars.buildBarHtml(null);
  assert(typeof html === 'string',               'buildBarHtml handles null input');
  assert(html.indexOf('Unknown Enemy') !== -1,   'buildBarHtml uses "Unknown Enemy" fallback');
})();

(function () {
  // XSS protection in name
  var html = CombatEnemyHealthBars.buildBarHtml({ name: '<script>evil()</script>', hp: 10, maxHp: 10 });
  assert(html.indexOf('<script>') === -1,     'buildBarHtml escapes script tags in name');
  assert(html.indexOf('&lt;script&gt;') !== -1, 'buildBarHtml HTML-encodes script tag');
})();

(function () {
  // 0 hp shows full red empty bar
  var html = CombatEnemyHealthBars.buildBarHtml({ name: 'Dead', hp: 0, maxHp: 100 });
  assert(html.indexOf('width:0%') !== -1, 'buildBarHtml shows 0% width for dead enemy');
})();

// --- buildHtml ---

console.log('\n=== buildHtml ===');

(function () {
  var html = CombatEnemyHealthBars.buildHtml([]);
  assert(typeof html === 'string', 'buildHtml returns string for empty array');
  assertEqual(html, '',            'buildHtml returns empty string for empty array');
})();

(function () {
  var enemies = [
    { name: 'Goblin', hp: 20, maxHp: 40 },
    { name: 'Orc',    hp: 60, maxHp: 80 }
  ];
  var html = CombatEnemyHealthBars.buildHtml(enemies);
  assert(typeof html === 'string',              'buildHtml returns a string');
  assert(html.indexOf('Goblin') !== -1,         'buildHtml includes first enemy name');
  assert(html.indexOf('Orc') !== -1,            'buildHtml includes second enemy name');
  assert(html.indexOf('Enemies') !== -1,        'buildHtml includes "Enemies" header');
})();

(function () {
  // single enemy
  var html = CombatEnemyHealthBars.buildHtml([{ name: 'Rat', hp: 3, maxHp: 5 }]);
  assert(html.indexOf('Rat') !== -1, 'buildHtml works for single enemy');
})();

(function () {
  // null input
  var html = CombatEnemyHealthBars.buildHtml(null);
  assert(typeof html === 'string', 'buildHtml handles null gracefully');
  assertEqual(html, '',            'buildHtml returns empty string for null');
})();

// --- _getEl ---

console.log('\n=== _getEl ===');

(function () {
  var el = makeEl(CombatEnemyHealthBars.CONTAINER_ID);
  var result = CombatEnemyHealthBars._getEl({ containerEl: el });
  assert(result === el, '_getEl returns containerEl directly when provided');
})();

(function () {
  var el = makeEl(CombatEnemyHealthBars.CONTAINER_ID);
  var doc = makeDoc(el);
  var result = CombatEnemyHealthBars._getEl({ document: doc });
  assert(result === el, '_getEl uses document.getElementById when containerEl not provided');
})();

(function () {
  var result = CombatEnemyHealthBars._getEl({});
  assert(result === null, '_getEl returns null without doc and without containerEl');
})();

(function () {
  var result = CombatEnemyHealthBars._getEl(null);
  assert(result === null, '_getEl returns null for null options');
})();

// --- init ---

console.log('\n=== init ===');

(function () {
  var result = CombatEnemyHealthBars.init({ document: null });
  assertEqual(result, null, 'init returns null when document is null');
})();

(function () {
  var doc = makeDoc(null);
  doc.getElementById = function () { return null; };
  var createdEl = null;
  doc.createElement = function () {
    createdEl = makeEl();
    return createdEl;
  };
  var el = CombatEnemyHealthBars.init({ document: doc });
  assert(el !== null, 'init returns created element');
  assertEqual(el.id, CombatEnemyHealthBars.CONTAINER_ID, 'init sets correct element ID');
  assert(doc._appendedEls.indexOf(el) !== -1, 'init appends element to body');
  assert(el.style.cssText.indexOf('display:none') !== -1, 'init creates element hidden');
  assert(el.style.cssText.indexOf('position:fixed') !== -1, 'init creates element with position:fixed');
})();

(function () {
  // init returns existing element without duplicate
  var existing = makeEl(CombatEnemyHealthBars.CONTAINER_ID);
  var doc = makeDoc(existing);
  var el = CombatEnemyHealthBars.init({ document: doc });
  assert(el === existing, 'init returns existing element when already present');
  assertEqual(doc._appendedEls.length, 0, 'init does not append when element already exists');
})();

// --- show ---

console.log('\n=== show ===');

(function () {
  var el = makeEl();
  el.style.display = 'none';
  var enemies = [{ name: 'Goblin', hp: 25, maxHp: 40 }];
  var result = CombatEnemyHealthBars.show(enemies, { containerEl: el });
  assert(result === true,                         'show returns true on success');
  assertEqual(el.style.display, 'block',          'show sets display to block');
  assert(el.innerHTML.indexOf('Goblin') !== -1,   'show renders enemy name in innerHTML');
})();

(function () {
  var result = CombatEnemyHealthBars.show([], { containerEl: null });
  assert(result === false, 'show returns false when containerEl is null');
})();

(function () {
  // show with empty enemies array clears the container
  var el = makeEl();
  el.style.display = 'none';
  CombatEnemyHealthBars.show([], { containerEl: el });
  assertEqual(el.innerHTML, '', 'show with empty enemies sets empty innerHTML');
})();

// --- hide ---

console.log('\n=== hide ===');

(function () {
  var el = makeEl();
  el.style.display = 'block';
  el.innerHTML = '<div>enemy stuff</div>';
  var result = CombatEnemyHealthBars.hide({ containerEl: el });
  assert(result === true,              'hide returns true on success');
  assertEqual(el.style.display, 'none', 'hide sets display to none');
  assertEqual(el.innerHTML, '',        'hide clears innerHTML');
})();

(function () {
  var result = CombatEnemyHealthBars.hide({ containerEl: null });
  assert(result === false, 'hide returns false when containerEl is null');
})();

// --- update ---

console.log('\n=== update ===');

(function () {
  var el = makeEl();
  el.style.display = 'block';
  el.innerHTML = '<div>old</div>';
  var enemies = [{ name: 'Dragon', hp: 50, maxHp: 200 }];
  var result = CombatEnemyHealthBars.update(enemies, { containerEl: el });
  assert(result === true,                        'update returns true on success');
  assert(el.innerHTML.indexOf('Dragon') !== -1,  'update renders new enemy data');
  assertEqual(el.style.display, 'block',         'update does not change visibility');
})();

(function () {
  var result = CombatEnemyHealthBars.update([], { containerEl: null });
  assert(result === false, 'update returns false when containerEl is null');
})();

// --- isVisible ---

console.log('\n=== isVisible ===');

(function () {
  var el = makeEl();
  el.style.display = 'none';
  assert(CombatEnemyHealthBars.isVisible({ containerEl: el }) === false, 'isVisible returns false when display is none');
})();

(function () {
  var el = makeEl();
  el.style.display = 'block';
  assert(CombatEnemyHealthBars.isVisible({ containerEl: el }) === true, 'isVisible returns true when display is block');
})();

(function () {
  var el = makeEl();
  el.style.display = '';
  assert(CombatEnemyHealthBars.isVisible({ containerEl: el }) === false, 'isVisible returns false when display is empty string');
})();

(function () {
  assert(CombatEnemyHealthBars.isVisible({ containerEl: null }) === false, 'isVisible returns false when containerEl is null');
})();

// --- integration: show/update/hide ---

console.log('\n=== integration ===');

(function () {
  var el = makeEl();
  el.style.display = 'none';

  var enemies = [
    { name: 'Goblin', hp: 20, maxHp: 40, id: 1 },
    { name: 'Orc',    hp: 60, maxHp: 80, id: 2 }
  ];

  CombatEnemyHealthBars.show(enemies, { containerEl: el });
  assert(CombatEnemyHealthBars.isVisible({ containerEl: el }) === true, 'show makes container visible');
  assert(el.innerHTML.indexOf('Goblin') !== -1, 'show renders Goblin');
  assert(el.innerHTML.indexOf('Orc') !== -1,    'show renders Orc');

  // Orc takes damage
  enemies[1].hp = 20;
  CombatEnemyHealthBars.update(enemies, { containerEl: el });
  assert(el.innerHTML.indexOf('20 / 80') !== -1, 'update reflects new Orc HP');

  CombatEnemyHealthBars.hide({ containerEl: el });
  assert(CombatEnemyHealthBars.isVisible({ containerEl: el }) === false, 'hide makes container invisible');
  assertEqual(el.innerHTML, '', 'hide clears innerHTML');
})();

// --- XSS safety ---

console.log('\n=== XSS safety ===');

(function () {
  var el = makeEl();
  var enemies = [{ name: '<img src=x onerror=alert(1)>', hp: 10, maxHp: 10 }];
  CombatEnemyHealthBars.show(enemies, { containerEl: el });
  assert(el.innerHTML.indexOf('<img') === -1,       'show escapes <img> tags in enemy name');
  assert(el.innerHTML.indexOf('&lt;img') !== -1,    'show HTML-encodes < in enemy name');
})();

// --- Summary ---

console.log('\n=== Summary ===');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) {
  process.exit(1);
}
