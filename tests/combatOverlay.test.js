'use strict';

const CombatOverlay = require('../public/js/combatOverlay');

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
  var el = {
    id: id || '',
    innerHTML: '',
    style: { display: '', cssText: '' },
    addEventListener: function () {},
    removeEventListener: function () {}
  };
  return el;
}

function makeDoc(overlayEl) {
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatOverlay.OVERLAY_ID && overlayEl !== undefined) return overlayEl;
      return null;
    },
    createElement: function () {
      var el = makeEl();
      createdEls.push(el);
      return el;
    },
    _appendedEls: appendedEls,
    _createdEls: createdEls
  };
  return doc;
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof CombatOverlay.OVERLAY_ID === 'string', 'OVERLAY_ID is a string');
assert(typeof CombatOverlay.buildHtml === 'function', 'buildHtml is a function');
assert(typeof CombatOverlay._escapeHtml === 'function', '_escapeHtml is a function');
assert(typeof CombatOverlay._hpPercent === 'function', '_hpPercent is a function');
assert(typeof CombatOverlay._hpBarColor === 'function', '_hpBarColor is a function');
assert(typeof CombatOverlay.init === 'function', 'init is a function');
assert(typeof CombatOverlay.show === 'function', 'show is a function');
assert(typeof CombatOverlay.hide === 'function', 'hide is a function');
assert(typeof CombatOverlay.update === 'function', 'update is a function');
assert(typeof CombatOverlay.isVisible === 'function', 'isVisible is a function');

// --- _escapeHtml ---

console.log('\n[_escapeHtml]');
assertEqual(CombatOverlay._escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(CombatOverlay._escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(CombatOverlay._escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(CombatOverlay._escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');
assertEqual(CombatOverlay._escapeHtml(null), '', 'returns empty string for non-string input');

// --- _hpPercent ---

console.log('\n[_hpPercent]');
assertEqual(CombatOverlay._hpPercent(50, 100), 50, '50/100 = 50%');
assertEqual(CombatOverlay._hpPercent(100, 100), 100, '100/100 = 100%');
assertEqual(CombatOverlay._hpPercent(0, 100), 0, '0/100 = 0%');
assertEqual(CombatOverlay._hpPercent(0, 0), 0, '0/0 = 0% (no divide by zero)');
assertEqual(CombatOverlay._hpPercent(150, 100), 100, 'clamps to 100 when over');
assertEqual(CombatOverlay._hpPercent(-10, 100), 0, 'clamps to 0 when negative');

// --- _hpBarColor ---

console.log('\n[_hpBarColor]');
assert(typeof CombatOverlay._hpBarColor(100) === 'string', '_hpBarColor returns a string');
assert(CombatOverlay._hpBarColor(100).indexOf('34') !== -1, '100% is green');
assert(CombatOverlay._hpBarColor(50).indexOf('234') !== -1, '50% is yellow');
assert(CombatOverlay._hpBarColor(15).indexOf('239') !== -1, '15% is red');
assert(CombatOverlay._hpBarColor(30).indexOf('239') !== -1, '30% is red');
assert(CombatOverlay._hpBarColor(31).indexOf('234') !== -1, '31% is yellow');
assert(CombatOverlay._hpBarColor(60).indexOf('234') !== -1, '60% is yellow');
assert(CombatOverlay._hpBarColor(61).indexOf('34') !== -1, '61% is green');

// --- buildHtml ---

console.log('\n[buildHtml]');

var combat = {
  enemyName: 'Goblin',
  enemyHp: 30,
  enemyMaxHp: 50,
  playerHp: 80,
  playerMaxHp: 100,
  isPlayerTurn: true
};

var html = CombatOverlay.buildHtml(combat);
assert(typeof html === 'string', 'buildHtml returns a string');
assert(html.indexOf('Goblin') !== -1, 'buildHtml includes enemy name');
assert(html.indexOf('30') !== -1, 'buildHtml includes enemyHp value');
assert(html.indexOf('50') !== -1, 'buildHtml includes enemyMaxHp value');
assert(html.indexOf('80') !== -1, 'buildHtml includes playerHp value');
assert(html.indexOf('100') !== -1, 'buildHtml includes playerMaxHp value');
assert(html.indexOf('Your Turn') !== -1, 'buildHtml shows "Your Turn" when isPlayerTurn is true');
assert(html.indexOf('Combat') !== -1, 'buildHtml includes "Combat" label');
assert(html.indexOf(CombatOverlay.OVERLAY_ID) !== -1, 'buildHtml includes OVERLAY_ID');

var htmlEnemyTurn = CombatOverlay.buildHtml({ enemyName: 'Orc', enemyHp: 10, enemyMaxHp: 20, playerHp: 50, playerMaxHp: 100, isPlayerTurn: false });
assert(htmlEnemyTurn.indexOf('Enemy Turn') !== -1, 'buildHtml shows "Enemy Turn" when isPlayerTurn is false');

// buildHtml with null defaults gracefully
var htmlNull = CombatOverlay.buildHtml(null);
assert(typeof htmlNull === 'string', 'buildHtml returns string for null combat');
assert(htmlNull.indexOf('Unknown Enemy') !== -1, 'buildHtml uses "Unknown Enemy" fallback for null');

// XSS protection
var htmlXss = CombatOverlay.buildHtml({ enemyName: '<script>alert(1)</script>' });
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes enemy name to prevent XSS');

// --- init ---

console.log('\n[init]');

var resultNull = CombatOverlay.init({ document: null });
assertEqual(resultNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoOverlay = makeDoc(null);
docNoOverlay.getElementById = function (id) { return null; };
var initEl = CombatOverlay.init({ document: docNoOverlay });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoOverlay._appendedEls.length, 1, 'init appends element to body');
assert(docNoOverlay._appendedEls[0] === initEl, 'init appends the created element');
assert(initEl.id === CombatOverlay.OVERLAY_ID, 'init sets correct element ID');
assertEqual(initEl.style.display, 'none', 'init creates element hidden');

// init returns existing element if already present
var existingEl = makeEl(CombatOverlay.OVERLAY_ID);
var docWithOverlay = makeDoc(existingEl);
var returnedEl = CombatOverlay.init({ document: docWithOverlay });
assert(returnedEl === existingEl, 'init returns existing element if already present');
assertEqual(docWithOverlay._appendedEls.length, 0, 'init does not append when element already exists');

// --- show ---

console.log('\n[show]');

var showEl = makeEl();
showEl.style.display = 'none';
var showResult = CombatOverlay.show(combat, { overlayEl: showEl });
assert(showResult === true, 'show returns true on success');
assertEqual(showEl.style.display, 'block', 'show sets display to block');
assert(showEl.innerHTML.indexOf('Goblin') !== -1, 'show renders enemy name in innerHTML');

// show with null overlayEl returns false
var showFail = CombatOverlay.show(combat, { overlayEl: null });
assert(showFail === false, 'show returns false when overlayEl is null');

// --- hide ---

console.log('\n[hide]');

var hideEl = makeEl();
hideEl.style.display = 'block';
hideEl.innerHTML = '<div>combat stuff</div>';
var hideResult = CombatOverlay.hide({ overlayEl: hideEl });
assert(hideResult === true, 'hide returns true on success');
assertEqual(hideEl.style.display, 'none', 'hide sets display to none');
assertEqual(hideEl.innerHTML, '', 'hide clears innerHTML');

// hide with null overlayEl returns false
var hideFail = CombatOverlay.hide({ overlayEl: null });
assert(hideFail === false, 'hide returns false when overlayEl is null');

// --- update ---

console.log('\n[update]');

var updateEl = makeEl();
updateEl.style.display = 'block';
updateEl.innerHTML = '<div>old content</div>';

var updatedCombat = { enemyName: 'Troll', enemyHp: 5, enemyMaxHp: 80, playerHp: 60, playerMaxHp: 100, isPlayerTurn: false };
var updateResult = CombatOverlay.update(updatedCombat, { overlayEl: updateEl });
assert(updateResult === true, 'update returns true on success');
assert(updateEl.innerHTML.indexOf('Troll') !== -1, 'update renders new enemy name');
assertEqual(updateEl.style.display, 'block', 'update does not change visibility');

// update with null overlayEl returns false
var updateFail = CombatOverlay.update(combat, { overlayEl: null });
assert(updateFail === false, 'update returns false when overlayEl is null');

// --- isVisible ---

console.log('\n[isVisible]');

var visEl = makeEl();
visEl.style.display = 'none';
assert(CombatOverlay.isVisible({ overlayEl: visEl }) === false, 'isVisible returns false when display is none');

visEl.style.display = 'block';
assert(CombatOverlay.isVisible({ overlayEl: visEl }) === true, 'isVisible returns true when display is block');

visEl.style.display = '';
assert(CombatOverlay.isVisible({ overlayEl: visEl }) === false, 'isVisible returns false when display is empty string');

assert(CombatOverlay.isVisible({ overlayEl: null }) === false, 'isVisible returns false when overlayEl is null');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
