'use strict';

const CombatVictoryDefeatModal = require('../public/js/combatVictoryDefeatModal');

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

function makeDoc(modalEl) {
  var appendedEls = [];
  var createdEls  = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatVictoryDefeatModal.MODAL_ID && modalEl !== undefined) return modalEl;
      return null;
    },
    createElement: function () {
      var el = makeEl();
      createdEls.push(el);
      return el;
    },
    _appendedEls: appendedEls,
    _createdEls:  createdEls
  };
  return doc;
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof CombatVictoryDefeatModal.MODAL_ID === 'string', 'MODAL_ID is a string');
assert(typeof CombatVictoryDefeatModal.buildHtml === 'function', 'buildHtml is a function');
assert(typeof CombatVictoryDefeatModal._escapeHtml === 'function', '_escapeHtml is a function');
assert(typeof CombatVictoryDefeatModal._buildLootHtml === 'function', '_buildLootHtml is a function');
assert(typeof CombatVictoryDefeatModal.init === 'function', 'init is a function');
assert(typeof CombatVictoryDefeatModal.show === 'function', 'show is a function');
assert(typeof CombatVictoryDefeatModal.hide === 'function', 'hide is a function');
assert(typeof CombatVictoryDefeatModal.update === 'function', 'update is a function');
assert(typeof CombatVictoryDefeatModal.isVisible === 'function', 'isVisible is a function');

// --- MODAL_ID ---

console.log('\n[MODAL_ID]');
assertEqual(CombatVictoryDefeatModal.MODAL_ID, 'combat-victory-defeat-modal', 'MODAL_ID is "combat-victory-defeat-modal"');

// --- _escapeHtml ---

console.log('\n[_escapeHtml]');
assertEqual(CombatVictoryDefeatModal._escapeHtml('hello'), 'hello', 'plain string unchanged');
assertEqual(CombatVictoryDefeatModal._escapeHtml('<b>bold</b>'), '&lt;b&gt;bold&lt;/b&gt;', 'escapes < and >');
assertEqual(CombatVictoryDefeatModal._escapeHtml('"quoted"'), '&quot;quoted&quot;', 'escapes double quotes');
assertEqual(CombatVictoryDefeatModal._escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(CombatVictoryDefeatModal._escapeHtml('a & b'), 'a &amp; b', 'escapes ampersand');
assertEqual(CombatVictoryDefeatModal._escapeHtml(123), '', '_escapeHtml returns "" for non-string');
assertEqual(CombatVictoryDefeatModal._escapeHtml(null), '', '_escapeHtml returns "" for null');

// --- buildHtml - victory ---

console.log('\n[buildHtml - victory defaults]');
var victoryHtml = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory' });
assert(typeof victoryHtml === 'string', 'returns string');
assert(victoryHtml.indexOf('Victory!') !== -1, 'shows "Victory!" title');
assert(victoryHtml.indexOf('Defeat!') === -1, 'does not show "Defeat!"');
assert(victoryHtml.indexOf('data-action="close-combat-modal"') !== -1, 'has close-combat-modal button');
assert(victoryHtml.indexOf('Continue') !== -1, 'Continue button label present');
assert(victoryHtml.indexOf('data-action="respawn"') === -1, 'no respawn button for victory');

console.log('\n[buildHtml - victory with enemyName]');
var victoryEnemy = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', enemyName: 'Goblin King' });
assert(victoryEnemy.indexOf('Goblin King') !== -1, 'shows enemy name');
assert(victoryEnemy.indexOf('vs Goblin King') !== -1, 'shows "vs enemyName"');

console.log('\n[buildHtml - victory with expGained]');
var victoryExp = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', expGained: 150 });
assert(victoryExp.indexOf('+150 XP') !== -1, 'shows +150 XP');

console.log('\n[buildHtml - victory zero expGained not shown]');
var victoryZeroExp = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', expGained: 0 });
assert(victoryZeroExp.indexOf('XP') === -1, 'zero exp not displayed');

console.log('\n[buildHtml - victory with loot]');
var loot = [{ name: 'Iron Sword', quantity: 1 }, { name: 'Health Potion', quantity: 3 }];
var victoryLoot = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', lootItems: loot });
assert(victoryLoot.indexOf('Iron Sword') !== -1, 'shows Iron Sword');
assert(victoryLoot.indexOf('Health Potion') !== -1, 'shows Health Potion');
assert(victoryLoot.indexOf('x3') !== -1, 'shows quantity x3');
assert(victoryLoot.indexOf('Loot') !== -1, 'shows Loot header');

console.log('\n[buildHtml - victory single quantity not shown]');
var singleLoot = [{ name: 'Gold Coin', quantity: 1 }];
var singleLootHtml = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', lootItems: singleLoot });
assert(singleLootHtml.indexOf('Gold Coin') !== -1, 'shows item name');
assert(singleLootHtml.indexOf('x1') === -1, 'quantity 1 not shown');

console.log('\n[buildHtml - victory empty loot array]');
var emptyLootHtml = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', lootItems: [] });
assert(emptyLootHtml.indexOf('Loot') === -1, 'no Loot header for empty array');

console.log('\n[buildHtml - victory with message]');
var victoryMsg = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', message: 'You are victorious!' });
assert(victoryMsg.indexOf('You are victorious!') !== -1, 'shows custom message');

// --- buildHtml - defeat ---

console.log('\n[buildHtml - defeat defaults]');
var defeatHtml = CombatVictoryDefeatModal.buildHtml({ outcome: 'defeat' });
assert(typeof defeatHtml === 'string', 'returns string');
assert(defeatHtml.indexOf('Defeat!') !== -1, 'shows "Defeat!" title');
assert(defeatHtml.indexOf('Victory!') === -1, 'does not show "Victory!"');
assert(defeatHtml.indexOf('data-action="respawn"') !== -1, 'has respawn button');
assert(defeatHtml.indexOf('Respawn') !== -1, 'Respawn button label present');
assert(defeatHtml.indexOf('data-action="close-combat-modal"') === -1, 'no continue button for defeat');

console.log('\n[buildHtml - defeat with enemyName]');
var defeatEnemy = CombatVictoryDefeatModal.buildHtml({ outcome: 'defeat', enemyName: 'Dragon' });
assert(defeatEnemy.indexOf('Dragon') !== -1, 'shows enemy name');

console.log('\n[buildHtml - defeat no loot shown]');
var defeatLoot = CombatVictoryDefeatModal.buildHtml({
  outcome: 'defeat',
  lootItems: [{ name: 'Gold', quantity: 1 }],
  expGained: 100
});
assert(defeatLoot.indexOf('Loot') === -1, 'no loot section for defeat');
assert(defeatLoot.indexOf('XP') === -1, 'no XP section for defeat');

console.log('\n[buildHtml - defeat with message]');
var defeatMsg = CombatVictoryDefeatModal.buildHtml({ outcome: 'defeat', message: 'You have been slain.' });
assert(defeatMsg.indexOf('You have been slain.') !== -1, 'shows custom message');

// --- buildHtml - defaults (no outcome) ---

console.log('\n[buildHtml - no outcome defaults to victory]');
var noOutcomeHtml = CombatVictoryDefeatModal.buildHtml({});
assert(noOutcomeHtml.indexOf('Victory!') !== -1, 'no outcome defaults to victory');

console.log('\n[buildHtml - null input]');
var nullHtml = CombatVictoryDefeatModal.buildHtml(null);
assert(typeof nullHtml === 'string', 'returns string for null input');
assert(nullHtml.indexOf('Victory!') !== -1, 'null defaults to victory');

console.log('\n[buildHtml - inner id]');
var innerIdHtml = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory' });
assert(innerIdHtml.indexOf('combat-victory-defeat-modal-inner') !== -1, 'inner div has expected id');

// --- XSS safety ---

console.log('\n[buildHtml - XSS in enemyName]');
var xssEnemy = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', enemyName: '<script>alert(1)</script>' });
assert(xssEnemy.indexOf('<script>') === -1, 'XSS in enemyName is escaped');
assert(xssEnemy.indexOf('&lt;script&gt;') !== -1, 'enemyName properly escaped');

console.log('\n[buildHtml - XSS in message]');
var xssMsg = CombatVictoryDefeatModal.buildHtml({ outcome: 'defeat', message: '<img onerror="x">' });
assert(xssMsg.indexOf('<img') === -1, 'XSS in message is escaped');

console.log('\n[buildHtml - XSS in loot item name]');
var xssLoot = CombatVictoryDefeatModal.buildHtml({ outcome: 'victory', lootItems: [{ name: '<b>Evil</b>', quantity: 1 }] });
assert(xssLoot.indexOf('<b>Evil</b>') === -1, 'XSS in loot name is escaped');
assert(xssLoot.indexOf('&lt;b&gt;') !== -1, 'loot name properly escaped');

// --- _buildLootHtml ---

console.log('\n[_buildLootHtml]');
var lootHtml = CombatVictoryDefeatModal._buildLootHtml([{ name: 'Sword', quantity: 1 }]);
assert(lootHtml.indexOf('Sword') !== -1, 'shows item name');
assert(lootHtml.indexOf('Loot') !== -1, 'shows Loot label');

var emptyLoot = CombatVictoryDefeatModal._buildLootHtml([]);
assertEqual(emptyLoot, '', 'empty array returns empty string');

var nullLoot = CombatVictoryDefeatModal._buildLootHtml(null);
assertEqual(nullLoot, '', 'null returns empty string');

var multiLoot = CombatVictoryDefeatModal._buildLootHtml([
  { name: 'Axe', quantity: 2 },
  { name: 'Gem', quantity: 1 }
]);
assert(multiLoot.indexOf('x2') !== -1, 'shows x2 for quantity 2');
assert(multiLoot.indexOf('Axe') !== -1, 'shows Axe');
assert(multiLoot.indexOf('Gem') !== -1, 'shows Gem');

// --- init ---

console.log('\n[init - creates element]');
var initDoc = makeDoc(null);
var initEl  = CombatVictoryDefeatModal.init({ document: initDoc });
assert(initEl !== null, 'init returns non-null when doc available');
assertEqual(initDoc._createdEls.length, 1, 'one element created');
assertEqual(initDoc._appendedEls.length, 1, 'element appended to body');
assertEqual(initDoc._createdEls[0].id, CombatVictoryDefeatModal.MODAL_ID, 'created element id set to MODAL_ID');

console.log('\n[init - sets id and style]');
var initDoc2 = makeDoc(null);
CombatVictoryDefeatModal.init({ document: initDoc2 });
var created = initDoc2._createdEls[0];
assertEqual(created.id, CombatVictoryDefeatModal.MODAL_ID, 'element id set to MODAL_ID');
assert(typeof created.style.cssText === 'string', 'style.cssText is a string');
assert(created.style.cssText.indexOf('display:none') !== -1, 'starts hidden');
assert(created.style.cssText.indexOf('position:fixed') !== -1, 'is fixed positioned');
assert(created.style.cssText.indexOf('z-index:110') !== -1, 'has z-index:110');

console.log('\n[init - returns existing element]');
var existingEl = makeEl(CombatVictoryDefeatModal.MODAL_ID);
var initDoc3   = makeDoc(existingEl);
var result3    = CombatVictoryDefeatModal.init({ document: initDoc3 });
assert(result3 === existingEl, 'returns existing element without creating new one');
assertEqual(initDoc3._createdEls.length, 0, 'no new element created');

console.log('\n[init - no document]');
var initNoDoc = CombatVictoryDefeatModal.init({});
assert(initNoDoc === null, 'init returns null when no document');

// --- show ---

console.log('\n[show - sets innerHTML and display]');
var showEl  = makeEl(CombatVictoryDefeatModal.MODAL_ID);
var showRes = CombatVictoryDefeatModal.show({ outcome: 'victory', enemyName: 'Orc' }, { modalEl: showEl });
assert(showRes === true, 'show returns true');
assertEqual(showEl.style.display, 'block', 'display set to block');
assert(showEl.innerHTML.indexOf('Victory!') !== -1, 'innerHTML contains Victory!');
assert(showEl.innerHTML.indexOf('Orc') !== -1, 'innerHTML contains enemy name');

console.log('\n[show - defeat]');
var showDefeatEl = makeEl(CombatVictoryDefeatModal.MODAL_ID);
CombatVictoryDefeatModal.show({ outcome: 'defeat' }, { modalEl: showDefeatEl });
assert(showDefeatEl.innerHTML.indexOf('Defeat!') !== -1, 'innerHTML contains Defeat!');

console.log('\n[show - returns false without element]');
var showFalse = CombatVictoryDefeatModal.show({ outcome: 'victory' }, { modalEl: null });
assert(showFalse === false, 'show returns false when modalEl is null');

// --- hide ---

console.log('\n[hide - sets display none and clears innerHTML]');
var hideEl       = makeEl(CombatVictoryDefeatModal.MODAL_ID);
hideEl.style.display = 'block';
hideEl.innerHTML = '<div>some content</div>';
var hideRes      = CombatVictoryDefeatModal.hide({ modalEl: hideEl });
assert(hideRes === true, 'hide returns true');
assertEqual(hideEl.style.display, 'none', 'display set to none');
assertEqual(hideEl.innerHTML, '', 'innerHTML cleared');

console.log('\n[hide - returns false without element]');
var hideFalse = CombatVictoryDefeatModal.hide({ modalEl: null });
assert(hideFalse === false, 'hide returns false when modalEl is null');

// --- update ---

console.log('\n[update - re-renders innerHTML]');
var updateEl = makeEl(CombatVictoryDefeatModal.MODAL_ID);
CombatVictoryDefeatModal.show({ outcome: 'victory' }, { modalEl: updateEl });
var updateRes = CombatVictoryDefeatModal.update({ outcome: 'defeat' }, { modalEl: updateEl });
assert(updateRes === true, 'update returns true');
assert(updateEl.innerHTML.indexOf('Defeat!') !== -1, 'updated to defeat');
assert(updateEl.innerHTML.indexOf('Victory!') === -1, 'victory removed');

console.log('\n[update - returns false without element]');
var updateFalse = CombatVictoryDefeatModal.update({ outcome: 'victory' }, { modalEl: null });
assert(updateFalse === false, 'update returns false when modalEl is null');

// --- isVisible ---

console.log('\n[isVisible]');
var visEl = makeEl(CombatVictoryDefeatModal.MODAL_ID);
visEl.style.display = '';
assert(!CombatVictoryDefeatModal.isVisible({ modalEl: visEl }), 'not visible when display is ""');

visEl.style.display = 'none';
assert(!CombatVictoryDefeatModal.isVisible({ modalEl: visEl }), 'not visible when display is "none"');

visEl.style.display = 'block';
assert(CombatVictoryDefeatModal.isVisible({ modalEl: visEl }), 'visible when display is "block"');

assert(!CombatVictoryDefeatModal.isVisible({ modalEl: null }), 'not visible when modalEl is null');

// --- show / hide / isVisible integration ---

console.log('\n[show/hide/isVisible integration]');
var intEl = makeEl(CombatVictoryDefeatModal.MODAL_ID);
assert(!CombatVictoryDefeatModal.isVisible({ modalEl: intEl }), 'hidden before show');
CombatVictoryDefeatModal.show({ outcome: 'victory' }, { modalEl: intEl });
assert(CombatVictoryDefeatModal.isVisible({ modalEl: intEl }), 'visible after show');
CombatVictoryDefeatModal.hide({ modalEl: intEl });
assert(!CombatVictoryDefeatModal.isVisible({ modalEl: intEl }), 'hidden after hide');

// --- Summary ---

console.log('\n---');
console.log('Total:', passed + failed, '| Passed:', passed, '| Failed:', failed);
if (failed > 0) process.exit(1);
