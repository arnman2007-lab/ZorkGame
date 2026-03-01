'use strict';

const CombatActionButtons = require('../public/js/combatActionButtons');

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

function makeDoc(containerEl) {
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatActionButtons.CONTAINER_ID && containerEl !== undefined) return containerEl;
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
assert(typeof CombatActionButtons.CONTAINER_ID === 'string', 'CONTAINER_ID is a string');
assert(Array.isArray(CombatActionButtons.ACTIONS), 'ACTIONS is an array');
assert(typeof CombatActionButtons.ACTION_COLORS === 'object', 'ACTION_COLORS is an object');
assert(typeof CombatActionButtons.ACTION_LABELS === 'object', 'ACTION_LABELS is an object');
assert(typeof CombatActionButtons.buildHtml === 'function', 'buildHtml is a function');
assert(typeof CombatActionButtons._buttonHtml === 'function', '_buttonHtml is a function');
assert(typeof CombatActionButtons.init === 'function', 'init is a function');
assert(typeof CombatActionButtons.show === 'function', 'show is a function');
assert(typeof CombatActionButtons.hide === 'function', 'hide is a function');
assert(typeof CombatActionButtons.update === 'function', 'update is a function');
assert(typeof CombatActionButtons.isVisible === 'function', 'isVisible is a function');

// --- ACTIONS array ---

console.log('\n[ACTIONS]');
assertEqual(CombatActionButtons.ACTIONS.length, 4, 'ACTIONS has 4 entries');
assert(CombatActionButtons.ACTIONS.indexOf('attack') !== -1, 'ACTIONS includes "attack"');
assert(CombatActionButtons.ACTIONS.indexOf('defend') !== -1, 'ACTIONS includes "defend"');
assert(CombatActionButtons.ACTIONS.indexOf('flee') !== -1, 'ACTIONS includes "flee"');
assert(CombatActionButtons.ACTIONS.indexOf('skill') !== -1, 'ACTIONS includes "skill"');

// --- ACTION_COLORS and ACTION_LABELS ---

console.log('\n[ACTION_COLORS and ACTION_LABELS]');
assert(typeof CombatActionButtons.ACTION_COLORS.attack === 'string', 'ACTION_COLORS.attack is a string');
assert(typeof CombatActionButtons.ACTION_COLORS.defend === 'string', 'ACTION_COLORS.defend is a string');
assert(typeof CombatActionButtons.ACTION_COLORS.flee === 'string', 'ACTION_COLORS.flee is a string');
assert(typeof CombatActionButtons.ACTION_COLORS.skill === 'string', 'ACTION_COLORS.skill is a string');
assertEqual(CombatActionButtons.ACTION_LABELS.attack, 'Attack', 'ACTION_LABELS.attack is "Attack"');
assertEqual(CombatActionButtons.ACTION_LABELS.defend, 'Defend', 'ACTION_LABELS.defend is "Defend"');
assertEqual(CombatActionButtons.ACTION_LABELS.flee, 'Flee', 'ACTION_LABELS.flee is "Flee"');
assertEqual(CombatActionButtons.ACTION_LABELS.skill, 'Skill', 'ACTION_LABELS.skill is "Skill"');

// --- _buttonHtml ---

console.log('\n[_buttonHtml]');

var btnEnabled = CombatActionButtons._buttonHtml('attack', true);
assert(typeof btnEnabled === 'string', '_buttonHtml returns a string');
assert(btnEnabled.indexOf('data-action="attack"') !== -1, '_buttonHtml includes data-action attribute');
assert(btnEnabled.indexOf('Attack') !== -1, '_buttonHtml includes button label');
assert(btnEnabled.indexOf('disabled') === -1, '_buttonHtml does not include disabled when enabled');
assert(btnEnabled.indexOf('pointer') !== -1, '_buttonHtml uses pointer cursor when enabled');
assert(btnEnabled.indexOf('opacity:1') !== -1, '_buttonHtml uses full opacity when enabled');

var btnDisabled = CombatActionButtons._buttonHtml('attack', false);
assert(btnDisabled.indexOf('disabled') !== -1, '_buttonHtml includes disabled attribute when not enabled');
assert(btnDisabled.indexOf('not-allowed') !== -1, '_buttonHtml uses not-allowed cursor when disabled');
assert(btnDisabled.indexOf('0.45') !== -1, '_buttonHtml uses reduced opacity when disabled');

var btnFlee = CombatActionButtons._buttonHtml('flee', true);
assert(btnFlee.indexOf('data-action="flee"') !== -1, '_buttonHtml sets correct data-action for flee');
assert(btnFlee.indexOf('Flee') !== -1, '_buttonHtml uses correct label for flee');

var btnSkill = CombatActionButtons._buttonHtml('skill', true);
assert(btnSkill.indexOf('data-action="skill"') !== -1, '_buttonHtml sets correct data-action for skill');

// --- buildHtml ---

console.log('\n[buildHtml]');

var htmlPlayerTurn = CombatActionButtons.buildHtml({ isPlayerTurn: true });
assert(typeof htmlPlayerTurn === 'string', 'buildHtml returns a string');
assert(htmlPlayerTurn.indexOf(CombatActionButtons.CONTAINER_ID) !== -1, 'buildHtml includes CONTAINER_ID');
assert(htmlPlayerTurn.indexOf('data-action="attack"') !== -1, 'buildHtml includes attack button');
assert(htmlPlayerTurn.indexOf('data-action="defend"') !== -1, 'buildHtml includes defend button');
assert(htmlPlayerTurn.indexOf('data-action="flee"') !== -1, 'buildHtml includes flee button');
assert(htmlPlayerTurn.indexOf('data-action="skill"') !== -1, 'buildHtml includes skill button');
assert(htmlPlayerTurn.indexOf('not-allowed') === -1, 'buildHtml buttons are enabled on player turn');

var htmlEnemyTurn = CombatActionButtons.buildHtml({ isPlayerTurn: false });
assert(htmlEnemyTurn.indexOf('not-allowed') !== -1, 'buildHtml buttons are disabled on enemy turn');
assert(htmlEnemyTurn.indexOf('0.45') !== -1, 'buildHtml buttons have reduced opacity on enemy turn');

// buildHtml with null defaults to player turn
var htmlNull = CombatActionButtons.buildHtml(null);
assert(typeof htmlNull === 'string', 'buildHtml returns string for null input');
assert(htmlNull.indexOf('not-allowed') === -1, 'buildHtml defaults to player turn for null input');

// buildHtml with no arg defaults to player turn
var htmlDefault = CombatActionButtons.buildHtml();
assert(htmlDefault.indexOf('not-allowed') === -1, 'buildHtml defaults to player turn for no arg');

// --- init ---

console.log('\n[init]');

var resultNull = CombatActionButtons.init({ document: null });
assertEqual(resultNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoEl = makeDoc(null);
docNoEl.getElementById = function () { return null; };
var initEl = CombatActionButtons.init({ document: docNoEl });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoEl._appendedEls.length, 1, 'init appends element to body');
assert(docNoEl._appendedEls[0] === initEl, 'init appends the created element');
assert(initEl.id === CombatActionButtons.CONTAINER_ID, 'init sets correct element ID');

// init returns existing element if already present
var existingEl = makeEl(CombatActionButtons.CONTAINER_ID);
var docWithEl = makeDoc(existingEl);
var returnedEl = CombatActionButtons.init({ document: docWithEl });
assert(returnedEl === existingEl, 'init returns existing element if already present');
assertEqual(docWithEl._appendedEls.length, 0, 'init does not re-append existing element');

// --- show ---

console.log('\n[show]');

var showEl = makeEl();
showEl.style.display = 'none';
var showResult = CombatActionButtons.show({ isPlayerTurn: true }, { containerEl: showEl });
assert(showResult === true, 'show returns true on success');
assertEqual(showEl.style.display, 'block', 'show sets display to block');
assert(showEl.innerHTML.indexOf('data-action="attack"') !== -1, 'show renders attack button in innerHTML');
assert(showEl.innerHTML.indexOf('data-action="flee"') !== -1, 'show renders flee button in innerHTML');

// show with enemy turn disables buttons
var showElEnemy = makeEl();
CombatActionButtons.show({ isPlayerTurn: false }, { containerEl: showElEnemy });
assert(showElEnemy.innerHTML.indexOf('not-allowed') !== -1, 'show disables buttons for enemy turn');

// show with null containerEl returns false
var showFail = CombatActionButtons.show({ isPlayerTurn: true }, { containerEl: null });
assert(showFail === false, 'show returns false when containerEl is null');

// --- hide ---

console.log('\n[hide]');

var hideEl = makeEl();
hideEl.style.display = 'block';
hideEl.innerHTML = '<div>combat buttons</div>';
var hideResult = CombatActionButtons.hide({ containerEl: hideEl });
assert(hideResult === true, 'hide returns true on success');
assertEqual(hideEl.style.display, 'none', 'hide sets display to none');
assertEqual(hideEl.innerHTML, '', 'hide clears innerHTML');

var hideFail = CombatActionButtons.hide({ containerEl: null });
assert(hideFail === false, 'hide returns false when containerEl is null');

// --- update ---

console.log('\n[update]');

var updateEl = makeEl();
updateEl.style.display = 'block';
updateEl.innerHTML = '<div>old content</div>';
var updateResult = CombatActionButtons.update({ isPlayerTurn: true }, { containerEl: updateEl });
assert(updateResult === true, 'update returns true on success');
assert(updateEl.innerHTML.indexOf('data-action="attack"') !== -1, 'update renders new buttons');
assertEqual(updateEl.style.display, 'block', 'update does not change visibility');

// update switches to disabled state
CombatActionButtons.update({ isPlayerTurn: false }, { containerEl: updateEl });
assert(updateEl.innerHTML.indexOf('not-allowed') !== -1, 'update reflects enemy turn (disabled buttons)');

var updateFail = CombatActionButtons.update({ isPlayerTurn: true }, { containerEl: null });
assert(updateFail === false, 'update returns false when containerEl is null');

// --- isVisible ---

console.log('\n[isVisible]');

var visEl = makeEl();
visEl.style.display = 'none';
assert(CombatActionButtons.isVisible({ containerEl: visEl }) === false, 'isVisible returns false when display is none');

visEl.style.display = 'block';
assert(CombatActionButtons.isVisible({ containerEl: visEl }) === true, 'isVisible returns true when display is block');

visEl.style.display = '';
assert(CombatActionButtons.isVisible({ containerEl: visEl }) === false, 'isVisible returns false when display is empty string');

assert(CombatActionButtons.isVisible({ containerEl: null }) === false, 'isVisible returns false when containerEl is null');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
