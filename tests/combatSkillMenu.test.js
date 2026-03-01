'use strict';

const CombatSkillMenu = require('../public/js/combatSkillMenu');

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
  var createdEls  = [];
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === CombatSkillMenu.CONTAINER_ID && containerEl !== undefined) return containerEl;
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
assert(typeof CombatSkillMenu.CONTAINER_ID === 'string', 'CONTAINER_ID is a string');
assert(typeof CombatSkillMenu.buildHtml === 'function', 'buildHtml is a function');
assert(typeof CombatSkillMenu.buildSkillHtml === 'function', 'buildSkillHtml is a function');
assert(typeof CombatSkillMenu._escapeHtml === 'function', '_escapeHtml is a function');
assert(typeof CombatSkillMenu.init === 'function', 'init is a function');
assert(typeof CombatSkillMenu.show === 'function', 'show is a function');
assert(typeof CombatSkillMenu.hide === 'function', 'hide is a function');
assert(typeof CombatSkillMenu.update === 'function', 'update is a function');
assert(typeof CombatSkillMenu.isVisible === 'function', 'isVisible is a function');

// --- CONTAINER_ID ---

console.log('\n[CONTAINER_ID]');
assertEqual(CombatSkillMenu.CONTAINER_ID, 'combat-skill-menu', 'CONTAINER_ID is "combat-skill-menu"');

// --- _escapeHtml ---

console.log('\n[_escapeHtml]');
assertEqual(CombatSkillMenu._escapeHtml('hello'), 'hello', 'plain string unchanged');
assertEqual(CombatSkillMenu._escapeHtml('<b>bold</b>'), '&lt;b&gt;bold&lt;/b&gt;', 'escapes < and >');
assertEqual(CombatSkillMenu._escapeHtml('"quoted"'), '&quot;quoted&quot;', 'escapes double quotes');
assertEqual(CombatSkillMenu._escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(CombatSkillMenu._escapeHtml('a & b'), 'a &amp; b', 'escapes ampersand');
assertEqual(CombatSkillMenu._escapeHtml(123), '', '_escapeHtml returns "" for non-string');
assertEqual(CombatSkillMenu._escapeHtml(null), '', '_escapeHtml returns "" for null');

// --- buildSkillHtml ---

console.log('\n[buildSkillHtml - basic]');
var basicSkill = { id: 'fireball', name: 'Fireball', description: 'Deal fire damage', manaCost: 20, canUse: true };
var basicHtml  = CombatSkillMenu.buildSkillHtml(basicSkill);
assert(typeof basicHtml === 'string', 'returns a string');
assert(basicHtml.indexOf('Fireball') !== -1, 'contains skill name');
assert(basicHtml.indexOf('20 MP') !== -1, 'contains mana cost');
assert(basicHtml.indexOf('Deal fire damage') !== -1, 'contains description');
assert(basicHtml.indexOf('data-action="use-skill"') !== -1, 'has data-action="use-skill"');
assert(basicHtml.indexOf('data-skill-id="fireball"') !== -1, 'has data-skill-id="fireball"');
assert(basicHtml.indexOf('disabled') === -1, 'no disabled attr when canUse is true');

console.log('\n[buildSkillHtml - disabled skill]');
var disabledSkill = { id: 'heal', name: 'Heal', manaCost: 30, canUse: false };
var disabledHtml  = CombatSkillMenu.buildSkillHtml(disabledSkill);
assert(disabledHtml.indexOf('disabled') !== -1, 'has disabled attr when canUse is false');
assert(disabledHtml.indexOf('30 MP') !== -1, 'contains mana cost for disabled skill');
assert(disabledHtml.indexOf('not-allowed') !== -1, 'cursor is not-allowed when disabled');

console.log('\n[buildSkillHtml - no description]');
var noDescSkill = { id: 'slash', name: 'Slash', canUse: true };
var noDescHtml  = CombatSkillMenu.buildSkillHtml(noDescSkill);
assert(noDescHtml.indexOf('Slash') !== -1, 'contains name');
assert(noDescHtml.indexOf('MP') === -1, 'no MP text when no manaCost');

console.log('\n[buildSkillHtml - zero manaCost]');
var freeSkill = { id: 'taunt', name: 'Taunt', manaCost: 0, canUse: true };
var freeHtml  = CombatSkillMenu.buildSkillHtml(freeSkill);
assert(freeHtml.indexOf('0 MP') !== -1, 'shows 0 MP for zero cost skill');

console.log('\n[buildSkillHtml - XSS in name]');
var xssSkill = { id: 'xss', name: '<script>alert(1)</script>', canUse: true };
var xssHtml  = CombatSkillMenu.buildSkillHtml(xssSkill);
assert(xssHtml.indexOf('<script>') === -1, 'XSS in name is escaped');
assert(xssHtml.indexOf('&lt;script&gt;') !== -1, 'XSS name escaped properly');

console.log('\n[buildSkillHtml - XSS in description]');
var xssDescSkill = { id: 'xss2', name: 'Normal', description: '<img onerror="x">', canUse: true };
var xssDescHtml  = CombatSkillMenu.buildSkillHtml(xssDescSkill);
assert(xssDescHtml.indexOf('<img') === -1, 'XSS in description is escaped');

console.log('\n[buildSkillHtml - XSS in id]');
var xssIdSkill = { id: '"onmouseover="evil()"', name: 'Bad', canUse: true };
var xssIdHtml  = CombatSkillMenu.buildSkillHtml(xssIdSkill);
assert(xssIdHtml.indexOf('"onmouseover=') === -1, 'XSS in id is escaped');

console.log('\n[buildSkillHtml - default values]');
var emptySkill = {};
var emptyHtml  = CombatSkillMenu.buildSkillHtml(emptySkill);
assert(emptyHtml.indexOf('Unknown Skill') !== -1, 'default name is "Unknown Skill"');
assert(typeof emptyHtml === 'string', 'returns string for empty skill');

console.log('\n[buildSkillHtml - canUse defaults to true]');
var noCanUseSkill = { id: 'strike', name: 'Strike' };
var noCanUseHtml  = CombatSkillMenu.buildSkillHtml(noCanUseSkill);
assert(noCanUseHtml.indexOf('disabled') === -1, 'no disabled when canUse not specified');

console.log('\n[buildSkillHtml - no id]');
var noIdSkill = { name: 'Unnamed', canUse: true };
var noIdHtml  = CombatSkillMenu.buildSkillHtml(noIdSkill);
assert(noIdHtml.indexOf('data-skill-id') === -1, 'no data-skill-id when id is absent');

// --- buildHtml ---

console.log('\n[buildHtml - empty array]');
var emptyMenuHtml = CombatSkillMenu.buildHtml([]);
assert(typeof emptyMenuHtml === 'string', 'buildHtml([]) returns string');
assert(emptyMenuHtml.indexOf('No skills available') !== -1, 'shows "No skills available" for empty array');
assert(emptyMenuHtml.indexOf('Select a Skill') !== -1, 'shows "Select a Skill" header');
assert(emptyMenuHtml.indexOf('data-action="close-skill-menu"') !== -1, 'has Cancel button with data-action');

console.log('\n[buildHtml - null/undefined input]');
var nullMenuHtml = CombatSkillMenu.buildHtml(null);
assert(typeof nullMenuHtml === 'string', 'buildHtml(null) returns string');
assert(nullMenuHtml.indexOf('No skills available') !== -1, 'null input shows "No skills available"');

var undefinedMenuHtml = CombatSkillMenu.buildHtml(undefined);
assert(typeof undefinedMenuHtml === 'string', 'buildHtml(undefined) returns string');

console.log('\n[buildHtml - with skills]');
var skills = [
  { id: 'fireball', name: 'Fireball', description: 'Fire damage', manaCost: 20, canUse: true },
  { id: 'shield',   name: 'Shield',   description: 'Block damage', manaCost: 10, canUse: false },
  { id: 'slash',    name: 'Slash',    canUse: true }
];
var skillMenuHtml = CombatSkillMenu.buildHtml(skills);
assert(skillMenuHtml.indexOf('Fireball') !== -1, 'contains Fireball');
assert(skillMenuHtml.indexOf('Shield') !== -1, 'contains Shield');
assert(skillMenuHtml.indexOf('Slash') !== -1, 'contains Slash');
assert(skillMenuHtml.indexOf('No skills available') === -1, 'does not show "No skills available"');
assert(skillMenuHtml.indexOf('Select a Skill') !== -1, 'header present with skills');

console.log('\n[buildHtml - inner container ID]');
var innerIdHtml = CombatSkillMenu.buildHtml([]);
assert(innerIdHtml.indexOf('combat-skill-menu-inner') !== -1, 'inner div has expected id');

// --- init ---

console.log('\n[init - creates element]');
var initDoc = makeDoc(null);
var initEl  = CombatSkillMenu.init({ document: initDoc });
assert(initEl !== null, 'init returns non-null when doc available');
assertEqual(initDoc._createdEls.length, 1, 'one element created');
assertEqual(initDoc._appendedEls.length, 1, 'element appended to body');
assertEqual(initDoc._createdEls[0].id, CombatSkillMenu.CONTAINER_ID, 'created element id set to CONTAINER_ID by init');

console.log('\n[init - sets id and style]');
var initDoc2 = makeDoc(null);
var initEl2  = CombatSkillMenu.init({ document: initDoc2 });
assert(initEl2 !== null, 'init returns element');
var created = initDoc2._createdEls[0];
assertEqual(created.id, CombatSkillMenu.CONTAINER_ID, 'element id set to CONTAINER_ID');
assert(typeof created.style.cssText === 'string', 'style.cssText is a string');
assert(created.style.cssText.indexOf('display:none') !== -1, 'starts hidden');
assert(created.style.cssText.indexOf('position:fixed') !== -1, 'is fixed positioned');
assert(created.style.cssText.indexOf('z-index:103') !== -1, 'has z-index:103');

console.log('\n[init - returns existing element]');
var existingEl = makeEl(CombatSkillMenu.CONTAINER_ID);
var initDoc3   = makeDoc(existingEl);
var result3    = CombatSkillMenu.init({ document: initDoc3 });
assert(result3 === existingEl, 'returns existing element without creating new one');
assertEqual(initDoc3._createdEls.length, 0, 'no new element created');

console.log('\n[init - no document]');
var initNoDoc = CombatSkillMenu.init({});
assert(initNoDoc === null, 'init returns null when no document');

// --- show ---

console.log('\n[show - sets innerHTML and display]');
var showEl  = makeEl(CombatSkillMenu.CONTAINER_ID);
var showRes = CombatSkillMenu.show([{ id: 's1', name: 'Strike', canUse: true }], { containerEl: showEl });
assert(showRes === true, 'show returns true');
assertEqual(showEl.style.display, 'block', 'display set to block');
assert(showEl.innerHTML.indexOf('Strike') !== -1, 'innerHTML contains skill name');

console.log('\n[show - returns false without element]');
var showFalse = CombatSkillMenu.show([], { containerEl: null });
assert(showFalse === false, 'show returns false when containerEl is null');

console.log('\n[show - empty skills]');
var showEmptyEl = makeEl(CombatSkillMenu.CONTAINER_ID);
CombatSkillMenu.show([], { containerEl: showEmptyEl });
assert(showEmptyEl.innerHTML.indexOf('No skills available') !== -1, 'shows "No skills available" for empty array');

// --- hide ---

console.log('\n[hide - sets display none and clears innerHTML]');
var hideEl       = makeEl(CombatSkillMenu.CONTAINER_ID);
hideEl.style.display = 'block';
hideEl.innerHTML = '<div>some content</div>';
var hideRes      = CombatSkillMenu.hide({ containerEl: hideEl });
assert(hideRes === true, 'hide returns true');
assertEqual(hideEl.style.display, 'none', 'display set to none');
assertEqual(hideEl.innerHTML, '', 'innerHTML cleared');

console.log('\n[hide - returns false without element]');
var hideFalse = CombatSkillMenu.hide({ containerEl: null });
assert(hideFalse === false, 'hide returns false when containerEl is null');

// --- update ---

console.log('\n[update - re-renders innerHTML]');
var updateEl  = makeEl(CombatSkillMenu.CONTAINER_ID);
var skill1    = { id: 'a', name: 'Ability A', canUse: true };
var skill2    = { id: 'b', name: 'Ability B', canUse: false };
CombatSkillMenu.show([skill1], { containerEl: updateEl });
var updateRes = CombatSkillMenu.update([skill2], { containerEl: updateEl });
assert(updateRes === true, 'update returns true');
assert(updateEl.innerHTML.indexOf('Ability B') !== -1, 'updated to new skills');
assert(updateEl.innerHTML.indexOf('Ability A') === -1, 'old skill removed');

console.log('\n[update - returns false without element]');
var updateFalse = CombatSkillMenu.update([], { containerEl: null });
assert(updateFalse === false, 'update returns false when containerEl is null');

// --- isVisible ---

console.log('\n[isVisible]');
var visEl         = makeEl(CombatSkillMenu.CONTAINER_ID);
visEl.style.display = '';
assert(!CombatSkillMenu.isVisible({ containerEl: visEl }), 'not visible when display is ""');

visEl.style.display = 'none';
assert(!CombatSkillMenu.isVisible({ containerEl: visEl }), 'not visible when display is "none"');

visEl.style.display = 'block';
assert(CombatSkillMenu.isVisible({ containerEl: visEl }), 'visible when display is "block"');

assert(!CombatSkillMenu.isVisible({ containerEl: null }), 'not visible when containerEl is null');

// --- show / hide / isVisible integration ---

console.log('\n[show/hide/isVisible integration]');
var intEl = makeEl(CombatSkillMenu.CONTAINER_ID);
assert(!CombatSkillMenu.isVisible({ containerEl: intEl }), 'hidden before show');
CombatSkillMenu.show([{ id: 'x', name: 'X', canUse: true }], { containerEl: intEl });
assert(CombatSkillMenu.isVisible({ containerEl: intEl }), 'visible after show');
CombatSkillMenu.hide({ containerEl: intEl });
assert(!CombatSkillMenu.isVisible({ containerEl: intEl }), 'hidden after hide');

// --- Cancel button presence ---

console.log('\n[Cancel button]');
var cancelHtml = CombatSkillMenu.buildHtml([]);
assert(cancelHtml.indexOf('data-action="close-skill-menu"') !== -1, 'Cancel button has data-action="close-skill-menu"');
assert(cancelHtml.indexOf('Cancel') !== -1, 'Cancel button has label text');

// --- Multiple skills and separator divs ---

console.log('\n[Multiple skills - separator divs]');
var multiSkills = [
  { id: 'a', name: 'Alpha', canUse: true },
  { id: 'b', name: 'Beta',  canUse: true },
  { id: 'c', name: 'Gamma', canUse: false }
];
var multiHtml = CombatSkillMenu.buildHtml(multiSkills);
assert(multiHtml.indexOf('Alpha') !== -1, 'Alpha present');
assert(multiHtml.indexOf('Beta') !== -1, 'Beta present');
assert(multiHtml.indexOf('Gamma') !== -1, 'Gamma present');

// --- Summary ---

console.log('\n---');
console.log('Total:', passed + failed, '| Passed:', passed, '| Failed:', failed);
if (failed > 0) process.exit(1);
