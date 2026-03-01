'use strict';

const CombatTurnIndicator = require('../public/js/combatTurnIndicator');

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
    style: { display: '', cssText: '' }
  };
}

function makeDoc(indicatorEl) {
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatTurnIndicator.INDICATOR_ID && indicatorEl !== undefined) return indicatorEl;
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
assert(typeof CombatTurnIndicator.INDICATOR_ID === 'string', 'INDICATOR_ID is a string');
assert(typeof CombatTurnIndicator.buildHtml === 'function', 'buildHtml is a function');
assert(typeof CombatTurnIndicator._label === 'function', '_label is a function');
assert(typeof CombatTurnIndicator.init === 'function', 'init is a function');
assert(typeof CombatTurnIndicator.show === 'function', 'show is a function');
assert(typeof CombatTurnIndicator.hide === 'function', 'hide is a function');
assert(typeof CombatTurnIndicator.update === 'function', 'update is a function');
assert(typeof CombatTurnIndicator.isVisible === 'function', 'isVisible is a function');
assert(typeof CombatTurnIndicator.isPlayerTurn === 'function', 'isPlayerTurn is a function');

// --- _label ---

console.log('\n[_label]');
assertEqual(CombatTurnIndicator._label(true), 'Your Turn', '_label returns "Your Turn" for player');
assertEqual(CombatTurnIndicator._label(false), "Opponent's Turn", '_label returns "Opponent\'s Turn" for opponent');

// --- buildHtml ---

console.log('\n[buildHtml]');
var htmlPlayer = CombatTurnIndicator.buildHtml(true);
assert(typeof htmlPlayer === 'string', 'buildHtml returns a string');
assert(htmlPlayer.indexOf('Your Turn') !== -1, 'buildHtml includes "Your Turn" when isPlayerTurn is true');
assert(htmlPlayer.indexOf(CombatTurnIndicator.INDICATOR_ID) !== -1, 'buildHtml includes INDICATOR_ID');
assert(htmlPlayer.indexOf('combat-turn-pulse') !== -1, 'buildHtml includes pulse animation for player turn');

var htmlOpponent = CombatTurnIndicator.buildHtml(false);
assert(htmlOpponent.indexOf("Opponent's Turn") !== -1, 'buildHtml includes "Opponent\'s Turn" when isPlayerTurn is false');
assert(htmlOpponent.indexOf('animation:none') !== -1, 'buildHtml has no pulse animation for opponent turn');

// default: isPlayerTurn=undefined treated as true
var htmlDefault = CombatTurnIndicator.buildHtml();
assert(htmlDefault.indexOf('Your Turn') !== -1, 'buildHtml defaults to player turn when no arg given');

// green color for player, red for opponent
assert(htmlPlayer.indexOf('34 197 94') !== -1, 'buildHtml uses green color for player turn');
assert(htmlOpponent.indexOf('239 68 68') !== -1, 'buildHtml uses red color for opponent turn');

// --- init ---

console.log('\n[init]');
var resultNull = CombatTurnIndicator.init({ document: null });
assertEqual(resultNull, null, 'init returns null when document is null');

var docNoEl = makeDoc(null);
docNoEl.getElementById = function () { return null; };
var initEl = CombatTurnIndicator.init({ document: docNoEl });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoEl._appendedEls.length, 1, 'init appends element to body');
assert(initEl.id === CombatTurnIndicator.INDICATOR_ID, 'init sets correct element ID');
assertEqual(initEl.style.display, '', 'init does not force display (cssText handles it)');

// init returns existing element if already present
var existingEl = makeEl(CombatTurnIndicator.INDICATOR_ID);
var docWithEl = makeDoc(existingEl);
var returnedEl = CombatTurnIndicator.init({ document: docWithEl });
assert(returnedEl === existingEl, 'init returns existing element if already present');
assertEqual(docWithEl._appendedEls.length, 0, 'init does not re-append existing element');

// --- show ---

console.log('\n[show]');
var showEl = makeEl();
showEl.style.display = 'none';
var showResult = CombatTurnIndicator.show(true, { indicatorEl: showEl });
assert(showResult === true, 'show returns true on success');
assertEqual(showEl.style.display, 'block', 'show sets display to block');
assert(showEl.innerHTML.indexOf('Your Turn') !== -1, 'show renders "Your Turn" in innerHTML');

var showElOpp = makeEl();
showElOpp.style.display = 'none';
CombatTurnIndicator.show(false, { indicatorEl: showElOpp });
assert(showElOpp.innerHTML.indexOf("Opponent's Turn") !== -1, 'show renders "Opponent\'s Turn" in innerHTML');

// show with null returns false
var showFail = CombatTurnIndicator.show(true, { indicatorEl: null });
assert(showFail === false, 'show returns false when indicatorEl is null');

// --- hide ---

console.log('\n[hide]');
var hideEl = makeEl();
hideEl.style.display = 'block';
hideEl.innerHTML = '<div>Your Turn</div>';
var hideResult = CombatTurnIndicator.hide({ indicatorEl: hideEl });
assert(hideResult === true, 'hide returns true on success');
assertEqual(hideEl.style.display, 'none', 'hide sets display to none');
assertEqual(hideEl.innerHTML, '', 'hide clears innerHTML');

var hideFail = CombatTurnIndicator.hide({ indicatorEl: null });
assert(hideFail === false, 'hide returns false when indicatorEl is null');

// --- update ---

console.log('\n[update]');
var updateEl = makeEl();
updateEl.style.display = 'block';
updateEl.innerHTML = '<div>old</div>';
var updateResult = CombatTurnIndicator.update(true, { indicatorEl: updateEl });
assert(updateResult === true, 'update returns true on success');
assert(updateEl.innerHTML.indexOf('Your Turn') !== -1, 'update renders new turn state');
assertEqual(updateEl.style.display, 'block', 'update does not change visibility');

CombatTurnIndicator.update(false, { indicatorEl: updateEl });
assert(updateEl.innerHTML.indexOf("Opponent's Turn") !== -1, 'update switches to opponent turn');

var updateFail = CombatTurnIndicator.update(true, { indicatorEl: null });
assert(updateFail === false, 'update returns false when indicatorEl is null');

// --- isVisible ---

console.log('\n[isVisible]');
var visEl = makeEl();
visEl.style.display = 'none';
assert(CombatTurnIndicator.isVisible({ indicatorEl: visEl }) === false, 'isVisible returns false when display is none');

visEl.style.display = 'block';
assert(CombatTurnIndicator.isVisible({ indicatorEl: visEl }) === true, 'isVisible returns true when display is block');

visEl.style.display = '';
assert(CombatTurnIndicator.isVisible({ indicatorEl: visEl }) === false, 'isVisible returns false when display is empty string');

assert(CombatTurnIndicator.isVisible({ indicatorEl: null }) === false, 'isVisible returns false when indicatorEl is null');

// --- isPlayerTurn ---

console.log('\n[isPlayerTurn]');
var turnEl = makeEl();
turnEl.style.display = 'none';
assert(CombatTurnIndicator.isPlayerTurn({ indicatorEl: turnEl }) === null, 'isPlayerTurn returns null when hidden');

turnEl.style.display = 'block';
turnEl.innerHTML = CombatTurnIndicator.buildHtml(true);
assert(CombatTurnIndicator.isPlayerTurn({ indicatorEl: turnEl }) === true, 'isPlayerTurn returns true for player turn html');

turnEl.innerHTML = CombatTurnIndicator.buildHtml(false);
assert(CombatTurnIndicator.isPlayerTurn({ indicatorEl: turnEl }) === false, 'isPlayerTurn returns false for opponent turn html');

assert(CombatTurnIndicator.isPlayerTurn({ indicatorEl: null }) === null, 'isPlayerTurn returns null when indicatorEl is null');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
