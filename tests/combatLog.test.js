'use strict';

const CombatLog = require('../public/js/combatLog');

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
    scrollTop: 0,
    scrollHeight: 200,
    style: { display: '', cssText: '' }
  };
}

function makeDoc(containerEl) {
  var appendedEls = [];
  var createdEls = [];
  var elements = {};
  if (containerEl) {
    elements[CombatLog.CONTAINER_ID] = containerEl;
  }
  var doc = {
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      return elements[id] !== undefined ? elements[id] : null;
    },
    createElement: function () {
      var el = makeEl();
      createdEls.push(el);
      return el;
    },
    _appendedEls: appendedEls,
    _createdEls: createdEls,
    _elements: elements
  };
  return doc;
}

// helper: reset internal state between test groups
function resetState() {
  CombatLog.clear(); // clears _entries regardless of DOM
}

// --- API surface ---
console.log('\n=== API surface ===');
assert(typeof CombatLog === 'object',              'CombatLog is an object');
assert(typeof CombatLog.CONTAINER_ID === 'string', 'exports CONTAINER_ID');
assert(typeof CombatLog.MAX_ENTRIES  === 'number', 'exports MAX_ENTRIES');
assert(typeof CombatLog.ENTRY_COLORS === 'object', 'exports ENTRY_COLORS');
assert(typeof CombatLog.buildEntryHtml === 'function', 'exports buildEntryHtml');
assert(typeof CombatLog.buildHtml      === 'function', 'exports buildHtml');
assert(typeof CombatLog._escapeHtml    === 'function', 'exports _escapeHtml');
assert(typeof CombatLog._entryColor    === 'function', 'exports _entryColor');
assert(typeof CombatLog._getEl         === 'function', 'exports _getEl');
assert(typeof CombatLog.init           === 'function', 'exports init');
assert(typeof CombatLog.show           === 'function', 'exports show');
assert(typeof CombatLog.hide           === 'function', 'exports hide');
assert(typeof CombatLog.addEntry       === 'function', 'exports addEntry');
assert(typeof CombatLog.clear          === 'function', 'exports clear');
assert(typeof CombatLog.isVisible      === 'function', 'exports isVisible');
assert(typeof CombatLog.getEntries     === 'function', 'exports getEntries');

// --- Constants ---
console.log('\n=== Constants ===');
assertEqual(CombatLog.CONTAINER_ID, 'combat-log-display', 'CONTAINER_ID is combat-log-display');
assertEqual(CombatLog.MAX_ENTRIES, 20, 'MAX_ENTRIES is 20');
assert(typeof CombatLog.ENTRY_COLORS.damage_dealt    === 'string', 'ENTRY_COLORS.damage_dealt defined');
assert(typeof CombatLog.ENTRY_COLORS.damage_received === 'string', 'ENTRY_COLORS.damage_received defined');
assert(typeof CombatLog.ENTRY_COLORS.heal            === 'string', 'ENTRY_COLORS.heal defined');
assert(typeof CombatLog.ENTRY_COLORS.miss            === 'string', 'ENTRY_COLORS.miss defined');
assert(typeof CombatLog.ENTRY_COLORS.system          === 'string', 'ENTRY_COLORS.system defined');
assert(typeof CombatLog.ENTRY_COLORS.info            === 'string', 'ENTRY_COLORS.info defined');

// --- _escapeHtml ---
console.log('\n=== _escapeHtml ===');
assertEqual(CombatLog._escapeHtml('<script>'),       '&lt;script&gt;',    'escapes < >');
assertEqual(CombatLog._escapeHtml('"test"'),         '&quot;test&quot;',  'escapes double quotes');
assertEqual(CombatLog._escapeHtml("it's"),           'it&#39;s',          'escapes single quotes');
assertEqual(CombatLog._escapeHtml('a & b'),          'a &amp; b',         'escapes ampersand');
assertEqual(CombatLog._escapeHtml('safe text'),      'safe text',         'leaves safe text unchanged');
assertEqual(CombatLog._escapeHtml(42),               '',                  'non-string returns empty string');
assertEqual(CombatLog._escapeHtml(null),             '',                  'null returns empty string');
assertEqual(CombatLog._escapeHtml(undefined),        '',                  'undefined returns empty string');

// --- _entryColor ---
console.log('\n=== _entryColor ===');
assertEqual(CombatLog._entryColor('damage_dealt'),    CombatLog.ENTRY_COLORS.damage_dealt,    'damage_dealt color');
assertEqual(CombatLog._entryColor('damage_received'), CombatLog.ENTRY_COLORS.damage_received, 'damage_received color');
assertEqual(CombatLog._entryColor('heal'),            CombatLog.ENTRY_COLORS.heal,            'heal color');
assertEqual(CombatLog._entryColor('miss'),            CombatLog.ENTRY_COLORS.miss,            'miss color');
assertEqual(CombatLog._entryColor('system'),          CombatLog.ENTRY_COLORS.system,          'system color');
assertEqual(CombatLog._entryColor('info'),            CombatLog.ENTRY_COLORS.info,            'info color');
assertEqual(CombatLog._entryColor('unknown'),         CombatLog.ENTRY_COLORS.info,            'unknown type falls back to info color');
assertEqual(CombatLog._entryColor(undefined),         CombatLog.ENTRY_COLORS.info,            'undefined type falls back to info color');

// --- buildEntryHtml ---
console.log('\n=== buildEntryHtml ===');
(function () {
  var html = CombatLog.buildEntryHtml({ type: 'damage_dealt', message: 'You hit Goblin for 12 damage.' });
  assert(html.indexOf('You hit Goblin for 12 damage.') !== -1, 'buildEntryHtml includes message text');
  assert(html.indexOf(CombatLog.ENTRY_COLORS.damage_dealt) !== -1, 'buildEntryHtml includes damage_dealt color');
  assert(html.indexOf('<div') === 0, 'buildEntryHtml starts with <div');
  assert(html.indexOf('</div>') !== -1, 'buildEntryHtml closes with </div>');
})();

(function () {
  var html = CombatLog.buildEntryHtml({ type: 'damage_received', message: 'Goblin hits you for 5 damage.' });
  assert(html.indexOf(CombatLog.ENTRY_COLORS.damage_received) !== -1, 'damage_received entry uses correct color');
})();

(function () {
  var html = CombatLog.buildEntryHtml({ type: 'heal', message: 'You healed for 10 HP.' });
  assert(html.indexOf(CombatLog.ENTRY_COLORS.heal) !== -1, 'heal entry uses correct color');
})();

(function () {
  // XSS in message
  var html = CombatLog.buildEntryHtml({ type: 'info', message: '<img onerror=alert(1)>' });
  assert(html.indexOf('<img') === -1, 'buildEntryHtml escapes < in message');
  assert(html.indexOf('&lt;img') !== -1, 'buildEntryHtml has escaped &lt;img');
})();

(function () {
  // Missing / null fields
  var html = CombatLog.buildEntryHtml({});
  assert(typeof html === 'string', 'buildEntryHtml returns string for empty object');
  assert(html.indexOf(CombatLog.ENTRY_COLORS.info) !== -1, 'buildEntryHtml defaults to info color for empty type');
})();

(function () {
  var html = CombatLog.buildEntryHtml(null);
  assert(typeof html === 'string', 'buildEntryHtml handles null entry');
})();

// --- buildHtml ---
console.log('\n=== buildHtml ===');
(function () {
  var html = CombatLog.buildHtml([]);
  assert(typeof html === 'string',                   'buildHtml returns string for empty array');
  assert(html.indexOf('Combat Log') !== -1,          'buildHtml includes "Combat Log" header');
  assert(html.indexOf('combat-log-display-list') !== -1, 'buildHtml includes list element id');
})();

(function () {
  var entries = [
    { type: 'damage_dealt',    message: 'You hit Orc for 8 damage.' },
    { type: 'damage_received', message: 'Orc hits you for 4 damage.' }
  ];
  var html = CombatLog.buildHtml(entries);
  assert(html.indexOf('You hit Orc for 8 damage.') !== -1,   'buildHtml includes first entry');
  assert(html.indexOf('Orc hits you for 4 damage.') !== -1,  'buildHtml includes second entry');
  assert(html.indexOf(CombatLog.ENTRY_COLORS.damage_dealt)    !== -1, 'buildHtml has damage_dealt color');
  assert(html.indexOf(CombatLog.ENTRY_COLORS.damage_received) !== -1, 'buildHtml has damage_received color');
})();

(function () {
  var html = CombatLog.buildHtml(null);
  assert(typeof html === 'string', 'buildHtml handles null gracefully');
})();

(function () {
  // overflow-y:auto present for scrolling
  var html = CombatLog.buildHtml([]);
  assert(html.indexOf('overflow-y:auto') !== -1, 'buildHtml list has overflow-y:auto for scrolling');
})();

// --- _getEl ---
console.log('\n=== _getEl ===');
(function () {
  var el = makeEl('combat-log-display');
  var result = CombatLog._getEl({ containerEl: el });
  assert(result === el, '_getEl returns containerEl directly when provided');
})();

(function () {
  var el = makeEl('combat-log-display');
  var doc = makeDoc(el);
  var result = CombatLog._getEl({ document: doc });
  assert(result === el, '_getEl uses document.getElementById when containerEl not provided');
})();

(function () {
  var result = CombatLog._getEl({});
  assert(result === null, '_getEl returns null without doc and without containerEl');
})();

(function () {
  var result = CombatLog._getEl(null);
  assert(result === null, '_getEl returns null for null options');
})();

// --- init ---
console.log('\n=== init ===');
(function () {
  var result = CombatLog.init({});
  assert(result === null, 'init returns null without document');
})();

(function () {
  var doc = makeDoc();
  var el = CombatLog.init({ document: doc });
  assert(el !== null, 'init returns element when document provided');
  assertEqual(el.id, CombatLog.CONTAINER_ID, 'init creates element with correct id');
  assert(doc._appendedEls.indexOf(el) !== -1, 'init appends element to body');
  assert(el.style.cssText.indexOf('display:none') !== -1, 'init creates element hidden by default');
  assert(el.style.cssText.indexOf('position:fixed') !== -1, 'init creates element with position:fixed');
})();

(function () {
  // init returns existing element without creating a duplicate
  var existing = makeEl(CombatLog.CONTAINER_ID);
  var doc = makeDoc(existing);
  var el = CombatLog.init({ document: doc });
  assert(el === existing, 'init returns existing element without duplicate');
  assertEqual(doc._appendedEls.length, 0, 'init does not append when element already exists');
})();

// --- show ---
console.log('\n=== show ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  var result = CombatLog.show({ containerEl: el });
  assert(result === true, 'show returns true when container found');
  assertEqual(el.style.display, 'block', 'show sets display:block');
  assert(el.innerHTML.indexOf('Combat Log') !== -1, 'show renders buildHtml content');
})();

(function () {
  var result = CombatLog.show({});
  assert(result === false, 'show returns false when container not found');
})();

// --- hide ---
console.log('\n=== hide ===');
(function () {
  var el = makeEl(CombatLog.CONTAINER_ID);
  el.style.display = 'block';
  var result = CombatLog.hide({ containerEl: el });
  assert(result === true, 'hide returns true when container found');
  assertEqual(el.style.display, 'none', 'hide sets display:none');
})();

(function () {
  var result = CombatLog.hide({});
  assert(result === false, 'hide returns false when container not found');
})();

// --- isVisible ---
console.log('\n=== isVisible ===');
(function () {
  var el = makeEl(CombatLog.CONTAINER_ID);
  el.style.display = 'none';
  assert(CombatLog.isVisible({ containerEl: el }) === false, 'isVisible returns false when display:none');
})();

(function () {
  var el = makeEl(CombatLog.CONTAINER_ID);
  el.style.display = 'block';
  assert(CombatLog.isVisible({ containerEl: el }) === true, 'isVisible returns true when display:block');
})();

(function () {
  var el = makeEl(CombatLog.CONTAINER_ID);
  el.style.display = '';
  assert(CombatLog.isVisible({ containerEl: el }) === false, 'isVisible returns false when display is empty string');
})();

(function () {
  assert(CombatLog.isVisible({}) === false, 'isVisible returns false when container not found');
})();

// --- getEntries ---
console.log('\n=== getEntries ===');
(function () {
  resetState();
  var entries = CombatLog.getEntries();
  assert(Array.isArray(entries), 'getEntries returns an array');
  assertEqual(entries.length, 0, 'getEntries returns empty array initially (after reset)');
})();

// --- addEntry ---
console.log('\n=== addEntry ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  var listEl = makeEl(CombatLog.CONTAINER_ID + '-list');
  var result = CombatLog.addEntry({ type: 'damage_dealt', message: 'You hit Troll for 10 damage.' }, { containerEl: el, listEl: listEl });
  assert(result === true, 'addEntry returns true when container found');
  assertEqual(CombatLog.getEntries().length, 1, 'addEntry increases entry count to 1');
  assertEqual(CombatLog.getEntries()[0].type,    'damage_dealt',                'addEntry stores correct type');
  assertEqual(CombatLog.getEntries()[0].message, 'You hit Troll for 10 damage.', 'addEntry stores correct message');
  assert(el.innerHTML.indexOf('You hit Troll for 10 damage.') !== -1, 'addEntry re-renders DOM with new entry');
})();

(function () {
  resetState();
  var result = CombatLog.addEntry({ type: 'info', message: 'test' }, {});
  assert(result === false, 'addEntry returns false when container not found');
  assertEqual(CombatLog.getEntries().length, 1, 'addEntry still records entry even without DOM');
})();

(function () {
  // default type and message when fields are missing
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry({}, { containerEl: el });
  var entries = CombatLog.getEntries();
  assertEqual(entries[0].type,    'info', 'addEntry defaults type to info');
  assertEqual(entries[0].message, '',     'addEntry defaults message to empty string');
})();

(function () {
  // non-string type/message are ignored
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry({ type: 42, message: null }, { containerEl: el });
  var entries = CombatLog.getEntries();
  assertEqual(entries[0].type,    'info', 'addEntry ignores non-string type');
  assertEqual(entries[0].message, '',     'addEntry ignores non-string message');
})();

(function () {
  // null entry
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry(null, { containerEl: el });
  var entries = CombatLog.getEntries();
  assertEqual(entries.length, 1, 'addEntry handles null entry');
  assertEqual(entries[0].type, 'info', 'addEntry null entry defaults to info type');
})();

(function () {
  // MAX_ENTRIES enforcement
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  var limit = CombatLog.MAX_ENTRIES;
  for (var i = 0; i < limit + 5; i++) {
    CombatLog.addEntry({ type: 'info', message: 'msg' + i }, { containerEl: el });
  }
  assertEqual(CombatLog.getEntries().length, limit, 'addEntry caps entries at MAX_ENTRIES');
  // Oldest entries removed — first entry should be msg5
  assertEqual(CombatLog.getEntries()[0].message, 'msg5', 'addEntry removes oldest entries when over MAX_ENTRIES');
})();

(function () {
  // scrollTop set to scrollHeight after addEntry
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  var listEl = makeEl(CombatLog.CONTAINER_ID + '-list');
  listEl.scrollHeight = 500;
  listEl.scrollTop = 0;
  CombatLog.addEntry({ type: 'info', message: 'hello' }, { containerEl: el, listEl: listEl });
  assertEqual(listEl.scrollTop, 500, 'addEntry sets listEl.scrollTop to scrollHeight');
})();

(function () {
  // addEntry works with no listEl (scroll step is skipped gracefully)
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  var result = CombatLog.addEntry({ type: 'info', message: 'test' }, { containerEl: el });
  assert(result === true, 'addEntry succeeds without listEl option');
})();

// --- clear ---
console.log('\n=== clear ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry({ type: 'info', message: 'entry1' }, { containerEl: el });
  CombatLog.addEntry({ type: 'info', message: 'entry2' }, { containerEl: el });
  assertEqual(CombatLog.getEntries().length, 2, 'pre-clear: 2 entries');

  var result = CombatLog.clear({ containerEl: el });
  assert(result === true,                       'clear returns true when container found');
  assertEqual(CombatLog.getEntries().length, 0, 'clear resets entry list to empty');
  assert(el.innerHTML.indexOf('Combat Log') !== -1, 'clear re-renders empty log into DOM');
})();

(function () {
  // clear without container still resets entries
  resetState();
  CombatLog.addEntry({ type: 'info', message: 'x' }, {});
  assertEqual(CombatLog.getEntries().length, 1, 'pre-clear: 1 entry');
  var result = CombatLog.clear({});
  assert(result === false, 'clear returns false without container');
  assertEqual(CombatLog.getEntries().length, 0, 'clear resets entries even without container');
})();

// --- getEntries returns a copy ---
console.log('\n=== getEntries returns a copy ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry({ type: 'info', message: 'test' }, { containerEl: el });
  var copy1 = CombatLog.getEntries();
  var copy2 = CombatLog.getEntries();
  assert(copy1 !== copy2, 'getEntries returns new array each call (not same reference)');
  assertEqual(copy1.length, copy2.length, 'both copies have same length');
})();

// --- integration: show after addEntry ---
console.log('\n=== integration: show/hide/addEntry ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  el.style.display = 'none';

  CombatLog.show({ containerEl: el });
  assert(CombatLog.isVisible({ containerEl: el }) === true, 'show makes log visible');

  CombatLog.addEntry({ type: 'damage_dealt', message: 'Hit for 5.' }, { containerEl: el });
  CombatLog.addEntry({ type: 'damage_received', message: 'Received 3.' }, { containerEl: el });

  assert(el.innerHTML.indexOf('Hit for 5.')        !== -1, 'after addEntry DOM has first message');
  assert(el.innerHTML.indexOf('Received 3.')       !== -1, 'after addEntry DOM has second message');

  CombatLog.hide({ containerEl: el });
  assert(CombatLog.isVisible({ containerEl: el }) === false, 'hide makes log invisible');

  assertEqual(CombatLog.getEntries().length, 2, 'entries preserved after hide');
})();

// --- XSS safety in addEntry message ---
console.log('\n=== XSS safety ===');
(function () {
  resetState();
  var el = makeEl(CombatLog.CONTAINER_ID);
  CombatLog.addEntry({ type: 'info', message: '<script>evil()</script>' }, { containerEl: el });
  assert(el.innerHTML.indexOf('<script>') === -1,       'addEntry does not render raw <script> tags');
  assert(el.innerHTML.indexOf('&lt;script&gt;') !== -1, 'addEntry HTML-escapes script tags');
})();

// --- Summary ---
console.log('\n=== Summary ===');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) {
  process.exit(1);
}
