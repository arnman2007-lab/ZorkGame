'use strict';

const ExitMove = require('../public/js/exitMove');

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
  var listeners = {};
  var el = {
    id: id || '',
    innerHTML: '',
    style: { display: '', cssText: '' },
    _onCommand: null,
    _attrs: {},
    addEventListener: function (event, fn) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
    },
    getAttribute: function (k) {
      return el._attrs && el._attrs[k] !== undefined ? el._attrs[k] : null;
    },
    _fire: function (event, eventObj) {
      var fns = listeners[event] || [];
      fns.forEach(function (fn) { fn(eventObj || {}); });
    },
    _listeners: listeners
  };
  return el;
}

function makeDoc(containerEl) {
  var doc = {
    getElementById: function (id) {
      if (id === ExitMove.CONTAINER_ID && containerEl) return containerEl;
      return null;
    }
  };
  return doc;
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof ExitMove.init === 'function', 'init is a function');
assert(typeof ExitMove.render === 'function', 'render is a function');
assert(typeof ExitMove.handleClick === 'function', 'handleClick is a function');
assert(typeof ExitMove.buildHtml === 'function', 'buildHtml is a function');
assert(typeof ExitMove.escapeHtml === 'function', 'escapeHtml is a function');
assert(typeof ExitMove.CONTAINER_ID === 'string', 'CONTAINER_ID is a string');
assert(typeof ExitMove.EXIT_ATTR === 'string', 'EXIT_ATTR is a string');

// --- escapeHtml ---

console.log('\n[escapeHtml]');
assertEqual(ExitMove.escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(ExitMove.escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(ExitMove.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(ExitMove.escapeHtml('&amp;'), '&amp;amp;', 'escapes ampersand');
assertEqual(ExitMove.escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');
assertEqual(ExitMove.escapeHtml(42), '42', 'coerces non-string to string');

// --- buildHtml ---

console.log('\n[buildHtml]');

// empty / null
assertEqual(ExitMove.buildHtml([]), '', 'buildHtml returns empty string for empty array');
assertEqual(ExitMove.buildHtml(null), '', 'buildHtml returns empty string for null');
assertEqual(ExitMove.buildHtml(undefined), '', 'buildHtml returns empty string for undefined');

// single exit
var htmlSingle = ExitMove.buildHtml(['n']);
assert(htmlSingle.indexOf('Exits:') !== -1, 'buildHtml includes "Exits:" label');
assert(htmlSingle.indexOf(ExitMove.EXIT_ATTR + '="n"') !== -1, 'buildHtml includes exit attribute for single exit');
assert(htmlSingle.indexOf('>n<') !== -1, 'buildHtml includes direction text');

// multiple exits
var htmlMulti = ExitMove.buildHtml(['n', 'e', 'sw']);
assert(htmlMulti.indexOf(ExitMove.EXIT_ATTR + '="n"') !== -1, 'buildHtml includes n exit');
assert(htmlMulti.indexOf(ExitMove.EXIT_ATTR + '="e"') !== -1, 'buildHtml includes e exit');
assert(htmlMulti.indexOf(ExitMove.EXIT_ATTR + '="sw"') !== -1, 'buildHtml includes sw exit');
assert(htmlMulti.indexOf(', ') !== -1, 'buildHtml includes comma separator for multiple exits');

// XSS prevention
var htmlXss = ExitMove.buildHtml(['<script>']);
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes exit direction to prevent XSS');
assert(htmlXss.indexOf('&lt;script&gt;') !== -1, 'buildHtml has escaped version of direction');

// no trailing comma for last exit
var htmlTwo = ExitMove.buildHtml(['n', 's']);
var lastNIdx = htmlTwo.lastIndexOf(ExitMove.EXIT_ATTR + '="s"');
var afterLast = htmlTwo.slice(lastNIdx);
assert(afterLast.indexOf('</button>,') === -1, 'buildHtml does not add trailing comma after last exit');

// --- init ---

console.log('\n[init]');

// init with null containerEl (no document match)
var initNullResult = ExitMove.init({ containerEl: null });
assertEqual(initNullResult, null, 'init returns null when containerEl is null');

// init returns containerEl and attaches click listener
var initContainer = makeEl(ExitMove.CONTAINER_ID);
var returnedEl = ExitMove.init({ containerEl: initContainer });
assert(returnedEl === initContainer, 'init returns the container element');
assert(initContainer._listeners['click'] && initContainer._listeners['click'].length > 0,
  'init attaches a click listener to the container');

// init with document (no container found)
var docNoContainer = makeDoc(null);
var initDocNull = ExitMove.init({ document: docNoContainer });
assertEqual(initDocNull, null, 'init returns null when getElementById returns null');

// init with document + container
var docContainer = makeEl(ExitMove.CONTAINER_ID);
var docWithContainer = makeDoc(docContainer);
var initDocEl = ExitMove.init({ document: docWithContainer });
assert(initDocEl === docContainer, 'init returns container from document.getElementById');

// --- render ---

console.log('\n[render]');

var renderContainer = makeEl(ExitMove.CONTAINER_ID);
var renderCmd = null;
ExitMove.render(['n', 'e'], {
  containerEl: renderContainer,
  onCommand: function (cmd) { renderCmd = cmd; }
});
assert(renderContainer.innerHTML.length > 0, 'render sets innerHTML');
assert(renderContainer.innerHTML.indexOf(ExitMove.EXIT_ATTR) !== -1, 'render includes exit attr in innerHTML');
assert(typeof renderContainer._onCommand === 'function', 'render stores onCommand callback');

// render with empty exits clears innerHTML
var renderEmpty = makeEl(ExitMove.CONTAINER_ID);
renderEmpty.innerHTML = 'old content';
ExitMove.render([], { containerEl: renderEmpty });
assertEqual(renderEmpty.innerHTML, '', 'render clears innerHTML for empty exits');

// render with no containerEl does not throw
ExitMove.render(['n'], { containerEl: null });
assert(true, 'render with null containerEl does not throw');

// render with null onCommand stores null
var renderNoCmd = makeEl(ExitMove.CONTAINER_ID);
ExitMove.render(['n'], { containerEl: renderNoCmd });
assertEqual(renderNoCmd._onCommand, null, 'render stores null for missing onCommand');

// --- handleClick: fires command ---

console.log('\n[handleClick - fires command]');

var clickContainer = makeEl(ExitMove.CONTAINER_ID);
var clickCmd = null;
clickContainer._onCommand = function (cmd) { clickCmd = cmd; };

var exitBtn = makeEl();
exitBtn._attrs[ExitMove.EXIT_ATTR] = 'n';

ExitMove.handleClick({ target: exitBtn }, { containerEl: clickContainer });
assertEqual(clickCmd, 'n', 'handleClick fires onCommand with direction "n"');

// south direction
clickCmd = null;
var exitBtnS = makeEl();
exitBtnS._attrs[ExitMove.EXIT_ATTR] = 's';
ExitMove.handleClick({ target: exitBtnS }, { containerEl: clickContainer });
assertEqual(clickCmd, 's', 'handleClick fires onCommand with direction "s"');

// diagonal direction
clickCmd = null;
var exitBtnNe = makeEl();
exitBtnNe._attrs[ExitMove.EXIT_ATTR] = 'ne';
ExitMove.handleClick({ target: exitBtnNe }, { containerEl: clickContainer });
assertEqual(clickCmd, 'ne', 'handleClick fires onCommand with direction "ne"');

// --- handleClick: non-exit target ---

console.log('\n[handleClick - non-exit target]');

var nonExitContainer = makeEl(ExitMove.CONTAINER_ID);
var nonExitCmd = null;
nonExitContainer._onCommand = function (cmd) { nonExitCmd = cmd; };

// target without exit attr
var nonExitBtn = makeEl();
ExitMove.handleClick({ target: nonExitBtn }, { containerEl: nonExitContainer });
assertEqual(nonExitCmd, null, 'handleClick does not fire for non-exit target');

// target with empty exit attr
var emptyAttrBtn = makeEl();
emptyAttrBtn._attrs[ExitMove.EXIT_ATTR] = '';
ExitMove.handleClick({ target: emptyAttrBtn }, { containerEl: nonExitContainer });
assertEqual(nonExitCmd, null, 'handleClick does not fire for empty exit attr');

// --- handleClick: null onCommand ---

console.log('\n[handleClick - null onCommand]');

var nullCmdContainer = makeEl(ExitMove.CONTAINER_ID);
nullCmdContainer._onCommand = null;
var nullCmdBtn = makeEl();
nullCmdBtn._attrs[ExitMove.EXIT_ATTR] = 'w';
ExitMove.handleClick({ target: nullCmdBtn }, { containerEl: nullCmdContainer });
assert(true, 'handleClick with null onCommand does not throw');

// --- handleClick: null safety ---

console.log('\n[handleClick - null safety]');

// null containerEl does not throw
ExitMove.handleClick({ target: makeEl() }, { containerEl: null });
assert(true, 'handleClick with null containerEl does not throw');

// null target does not throw
var safeContainer = makeEl(ExitMove.CONTAINER_ID);
ExitMove.handleClick({ target: null }, { containerEl: safeContainer });
assert(true, 'handleClick with null target does not throw');

// null event does not throw
ExitMove.handleClick(null, { containerEl: safeContainer });
assert(true, 'handleClick with null event does not throw');

// --- event delegation integration ---

console.log('\n[event delegation integration]');

var integContainer = makeEl(ExitMove.CONTAINER_ID);
var integCmd = null;
ExitMove.init({ containerEl: integContainer });
integContainer._onCommand = function (cmd) { integCmd = cmd; };

var integBtn = makeEl();
integBtn._attrs[ExitMove.EXIT_ATTR] = 'e';

// Simulate click on container (event delegation)
integContainer._fire('click', { target: integBtn });
assertEqual(integCmd, 'e', 'click listener fires onCommand via event delegation');

// click on non-exit element inside container does not fire
integCmd = null;
var nonDir = makeEl();
integContainer._fire('click', { target: nonDir });
assertEqual(integCmd, null, 'click on non-exit element does not fire command');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
