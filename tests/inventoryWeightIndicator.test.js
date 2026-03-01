'use strict';

const InventoryWeightIndicator = require('../public/js/inventoryWeightIndicator');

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

// --- minimal DOM mock ---
function makeEl(idOrTag) {
  var el = {
    id: idOrTag || '',
    innerHTML: '',
    textContent: '',
    style: {},
    _children: [],
    appendChild: function (child) { el._children.push(child); },
    querySelector: function () { return null; }
  };
  return el;
}

function makeDoc(elementsById) {
  var byId = elementsById || {};
  return {
    getElementById: function (id) { return byId[id] || null; },
    createElement: function (tag) { return makeEl(tag); }
  };
}

// ==============================================================
console.log('\n=== InventoryWeightIndicator Tests ===\n');

// --- exports ---
console.log('--- Module Exports ---');
assert(typeof InventoryWeightIndicator === 'object', 'module is an object');
assertEqual(InventoryWeightIndicator.DEFAULT_MAX_WEIGHT, 100.0, 'DEFAULT_MAX_WEIGHT is 100');
assertEqual(InventoryWeightIndicator.WRAP_ID,  'inv-weight-indicator', 'WRAP_ID correct');
assertEqual(InventoryWeightIndicator.TEXT_ID,  'inv-weight-text',      'TEXT_ID correct');
assertEqual(InventoryWeightIndicator.BAR_ID,   'inv-weight-bar',       'BAR_ID correct');
assert(typeof InventoryWeightIndicator.calcWeight  === 'function', 'calcWeight is a function');
assert(typeof InventoryWeightIndicator.calcPercent === 'function', 'calcPercent is a function');
assert(typeof InventoryWeightIndicator.getBarColor === 'function', 'getBarColor is a function');
assert(typeof InventoryWeightIndicator.buildHtml   === 'function', 'buildHtml is a function');
assert(typeof InventoryWeightIndicator.render      === 'function', 'render is a function');
assert(typeof InventoryWeightIndicator.update      === 'function', 'update is a function');
assert(typeof InventoryWeightIndicator.init        === 'function', 'init is a function');

// --- calcWeight ---
console.log('\n--- calcWeight ---');
assertEqual(InventoryWeightIndicator.calcWeight([]), 0, 'empty array returns 0');
assertEqual(InventoryWeightIndicator.calcWeight(null), 0, 'null returns 0');
assertEqual(InventoryWeightIndicator.calcWeight('foo'), 0, 'string returns 0');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 10, quantity: 1}]), 10, 'single item weight 10');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 5, quantity: 3}]), 15, 'quantity multiplied');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 2.5, quantity: 4}]), 10, 'decimal weight');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 10}, {weight: 5, quantity: 2}]), 20, 'multiple items');
assertEqual(InventoryWeightIndicator.calcWeight([null, {weight: 10, quantity: 1}]), 10, 'null item skipped');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 0.1, quantity: 3}]), 0.3, 'small decimal weight');
assertEqual(InventoryWeightIndicator.calcWeight([{name: 'No weight'}]), 0, 'item without weight = 0');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: 10, quantity: 0}]), 0, 'zero quantity = 0');
assertEqual(InventoryWeightIndicator.calcWeight([{weight: -5, quantity: 1}]), 0, 'negative weight ignored');

// --- calcPercent ---
console.log('\n--- calcPercent ---');
assertEqual(InventoryWeightIndicator.calcPercent(0, 100), 0,    'zero weight = 0%');
assertEqual(InventoryWeightIndicator.calcPercent(50, 100), 50,  '50 of 100 = 50%');
assertEqual(InventoryWeightIndicator.calcPercent(100, 100), 100,'100 of 100 = 100%');
assertEqual(InventoryWeightIndicator.calcPercent(110, 100), 110,'overweight 110%');
assertEqual(InventoryWeightIndicator.calcPercent(75, 100), 75,  '75 of 100 = 75%');
assertEqual(InventoryWeightIndicator.calcPercent(0, 200), 0,    'different max, 0 weight');
assertEqual(InventoryWeightIndicator.calcPercent(100, 200), 50, '100 of 200 = 50%');
// fallback to DEFAULT_MAX_WEIGHT when max is invalid
assertEqual(InventoryWeightIndicator.calcPercent(50, 0),   50,  'max=0 falls back to default 100');
assertEqual(InventoryWeightIndicator.calcPercent(50, -1),  50,  'max=-1 falls back to default 100');
assertEqual(InventoryWeightIndicator.calcPercent(50, null), 50, 'max=null falls back to default 100');
// fallback on invalid current
assertEqual(InventoryWeightIndicator.calcPercent(-10, 100), 0,  'negative current treated as 0');
assertEqual(InventoryWeightIndicator.calcPercent(null, 100), 0, 'null current treated as 0');

// --- getBarColor ---
console.log('\n--- getBarColor ---');
assertEqual(InventoryWeightIndicator.getBarColor(0),   'rgb(34 197 94)',  'color at 0% is green');
assertEqual(InventoryWeightIndicator.getBarColor(50),  'rgb(34 197 94)',  'color at 50% is green');
assertEqual(InventoryWeightIndicator.getBarColor(74),  'rgb(34 197 94)',  'color at 74% is green');
assertEqual(InventoryWeightIndicator.getBarColor(75),  'rgb(234 179 8)',  'color at 75% is yellow');
assertEqual(InventoryWeightIndicator.getBarColor(90),  'rgb(234 179 8)',  'color at 90% is yellow');
assertEqual(InventoryWeightIndicator.getBarColor(99),  'rgb(234 179 8)',  'color at 99% is yellow');
assertEqual(InventoryWeightIndicator.getBarColor(100), 'rgb(239 68 68)',  'color at 100% is red');
assertEqual(InventoryWeightIndicator.getBarColor(150), 'rgb(239 68 68)',  'color at 150% is red');

// --- buildHtml ---
console.log('\n--- buildHtml ---');
var html0 = InventoryWeightIndicator.buildHtml(0, 100);
assert(html0.includes('id="inv-weight-indicator"'), 'buildHtml contains WRAP_ID');
assert(html0.includes('id="inv-weight-text"'),      'buildHtml contains TEXT_ID');
assert(html0.includes('id="inv-weight-bar"'),       'buildHtml contains BAR_ID');
assert(html0.includes('0 / 100'),                   'buildHtml shows 0 / 100 at zero weight');
assert(!html0.includes('OVER'),                     'no OVER label at 0%');
assert(html0.includes('rgb(34 197 94)'),            'green color at 0%');

var html50 = InventoryWeightIndicator.buildHtml(50, 100);
assert(html50.includes('50 / 100'),   'buildHtml shows 50 / 100');
assert(html50.includes('width:50%'),  'bar width is 50%');
assert(!html50.includes('OVER'),      'no OVER label at 50%');

var html75 = InventoryWeightIndicator.buildHtml(75, 100);
assert(html75.includes('rgb(234 179 8)'), 'yellow color at 75%');

var html100 = InventoryWeightIndicator.buildHtml(100, 100);
assert(html100.includes('rgb(239 68 68)'), 'red color at 100%');
assert(!html100.includes('OVER'),          'no OVER label at exactly 100%');

var htmlOver = InventoryWeightIndicator.buildHtml(110, 100);
assert(htmlOver.includes('OVER'),        'OVER label when overweight');
assert(htmlOver.includes('width:100%'),  'bar capped at 100% when over');
assert(htmlOver.includes('rgb(239 68 68)'), 'red color when overweight');

// fallback to DEFAULT_MAX_WEIGHT when max invalid
var htmlFallback = InventoryWeightIndicator.buildHtml(50, 0);
assert(htmlFallback.includes('50 / 100'), 'fallback to DEFAULT_MAX_WEIGHT when max=0');

// --- render ---
console.log('\n--- render ---');
var container = makeEl('container');
InventoryWeightIndicator.render(container, 30, 100);
assert(container.innerHTML.includes('inv-weight-indicator'), 'render sets innerHTML with indicator');
assert(container.innerHTML.includes('30 / 100'), 'render shows correct values');

var containerNull = null;
InventoryWeightIndicator.render(containerNull, 0, 100);
assert(true, 'render with null container does not throw');

// --- update ---
console.log('\n--- update ---');
var textEl = makeEl(InventoryWeightIndicator.TEXT_ID);
var barEl  = makeEl(InventoryWeightIndicator.BAR_ID);
var mockDoc = makeDoc({
  'inv-weight-text': textEl,
  'inv-weight-bar':  barEl
});

var result = InventoryWeightIndicator.update(80, 100, { document: mockDoc });
assertEqual(result, true, 'update returns true when elements found');
assertEqual(textEl.textContent, '80 / 100', 'update sets text to 80 / 100');
assertEqual(textEl.style.color, 'rgb(234 179 8)', 'update sets yellow color at 80%');
assertEqual(barEl.style.width,  '80%', 'update sets bar width to 80%');
assertEqual(barEl.style.background, 'rgb(234 179 8)', 'update sets bar color to yellow at 80%');

// update overweight
var textEl2 = makeEl(InventoryWeightIndicator.TEXT_ID);
var barEl2  = makeEl(InventoryWeightIndicator.BAR_ID);
var mockDoc2 = makeDoc({
  'inv-weight-text': textEl2,
  'inv-weight-bar':  barEl2
});
var result2 = InventoryWeightIndicator.update(120, 100, { document: mockDoc2 });
assertEqual(result2, true, 'update returns true when overweight');
assert(textEl2.textContent.includes('OVER'), 'update shows OVER when overweight');
assertEqual(barEl2.style.width, '100%', 'bar capped at 100% when overweight');
assertEqual(barEl2.style.background, 'rgb(239 68 68)', 'bar is red when overweight');

// update with direct element refs (textEl/barEl options)
var textEl3 = makeEl(InventoryWeightIndicator.TEXT_ID);
var barEl3  = makeEl(InventoryWeightIndicator.BAR_ID);
var result3 = InventoryWeightIndicator.update(0, 100, {
  document: makeDoc({}),
  textEl: textEl3,
  barEl: barEl3
});
assertEqual(result3, true, 'update works with direct element refs in options');
assertEqual(textEl3.textContent, '0 / 100', 'direct element ref update sets correct text');

// update returns false when elements not found
var emptyDoc = makeDoc({});
var result4 = InventoryWeightIndicator.update(50, 100, { document: emptyDoc });
assertEqual(result4, false, 'update returns false when elements not found');

// update returns false without document
var result5 = InventoryWeightIndicator.update(50, 100, {});
assertEqual(result5, false, 'update returns false without document');

// --- init ---
console.log('\n--- init ---');
var initContainer = makeEl('inv-weight-panel');
var initDoc = makeDoc({});
var initResult = InventoryWeightIndicator.init({
  containerEl: initContainer,
  document: initDoc,
  current: 25,
  max: 100
});
assert(initResult === initContainer, 'init returns containerEl');
assert(initContainer.innerHTML.includes('25 / 100'), 'init renders correct initial values');

var initResult2 = InventoryWeightIndicator.init({ containerEl: initContainer, document: initDoc });
assert(initResult2 === initContainer, 'init works with no current/max (defaults to 0/100)');
assert(initContainer.innerHTML.includes('0 / 100'), 'init defaults to 0 / 100');

// init returns null with no containerEl
var nullResult = InventoryWeightIndicator.init({ document: initDoc });
assertEqual(nullResult, null, 'init returns null without containerEl');

// init returns null with no options
var nullResult2 = InventoryWeightIndicator.init(null);
assertEqual(nullResult2, null, 'init returns null with null options');

// ==============================================================
console.log('\n=== Test Summary ===');
console.log('Passed:', passed);
console.log('Failed:', failed);
console.log('Total:', passed + failed);

if (failed > 0) {
  process.exit(1);
}
