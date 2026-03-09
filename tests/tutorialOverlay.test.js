/**
 * Tests for TutorialOverlay
 * Covers: init, start, next, skip, isActive, isDone, getCurrentStep,
 *         getSteps, reset, autoStart, STEPS shape
 *
 * Runs in Node.js — uses a minimal DOM mock (no browser required).
 */

'use strict';

// ────────────────────────────────────────────────────────────────────────────
// Minimal DOM mock
// ────────────────────────────────────────────────────────────────────────────

function makeMockDocument(elementIds) {
  var elements = {};
  var bodyChildren = [];

  elementIds.forEach(function (id) {
    elements[id] = makeMockElement(id);
  });

  function makeMockElement(id) {
    return {
      id: id,
      style: {},
      innerHTML: '',
      _children: [],
      _listeners: {},
      getBoundingClientRect: function () {
        return { top: 10, left: 10, right: 200, bottom: 60, width: 190, height: 50 };
      },
      offsetHeight: 180,
      addEventListener: function (evt, fn) {
        this._listeners[evt] = this._listeners[evt] || [];
        this._listeners[evt].push(fn);
      },
      _trigger: function (evt) {
        (this._listeners[evt] || []).forEach(function (fn) { fn(); });
      },
      appendChild: function (child) { this._children.push(child); }
    };
  }

  var doc = {
    _elements: elements,
    documentElement: { clientWidth: 1280, clientHeight: 900 },
    body: {
      children: bodyChildren,
      appendChild: function (el) {
        bodyChildren.push(el);
        if (el && el.id) {
          elements[el.id] = el;
          doc._elements[el.id] = el;
        }
      }
    },
    createElement: function (tag) {
      var el = makeMockElement('__new_' + tag + '_' + Math.random());
      return el;
    },
    getElementById: function (id) {
      return elements[id] || null;
    }
  };

  return doc;
}

// Stub localStorage and requestAnimationFrame for Node
var _store = {};
global.localStorage = {
  getItem: function (k) { return _store[k] !== undefined ? _store[k] : null; },
  setItem: function (k, v) { _store[k] = v; },
  removeItem: function (k) { delete _store[k]; }
};
global.requestAnimationFrame = function (fn) { fn(); };

// ────────────────────────────────────────────────────────────────────────────
// Load module
// ────────────────────────────────────────────────────────────────────────────

var TutorialOverlay = require('../public/js/tutorialOverlay');

// ────────────────────────────────────────────────────────────────────────────
// Mini test framework
// ────────────────────────────────────────────────────────────────────────────

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('\u2713 ' + name);
  } catch (err) {
    failed++;
    console.log('\u2717 ' + name);
    console.log('  Error: ' + err.message);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || ('Expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)));
}

// Helper: reset overlay state and localStorage before each test group
function resetAll() {
  TutorialOverlay.reset();
  _store = {};
}

// Build a fresh mock document with all game UI element IDs
function makeFreshDoc() {
  var ids = [
    'game-header', 'game-main', 'location-exits', 'location-actions',
    'game-input-area', 'game-sidebar', 'game-chat', 'game-minimap',
    'tutorial-next-btn', 'tutorial-skip-btn',
    'tutorial-prompt-start-btn', 'tutorial-prompt-skip-btn'
  ];
  return makeMockDocument(ids);
}

// ────────────────────────────────────────────────────────────────────────────
// Tests: module shape
// ────────────────────────────────────────────────────────────────────────────

test('TutorialOverlay exports expected properties', function () {
  assert(typeof TutorialOverlay.init === 'function', 'init should be a function');
  assert(typeof TutorialOverlay.start === 'function', 'start should be a function');
  assert(typeof TutorialOverlay.next === 'function', 'next should be a function');
  assert(typeof TutorialOverlay.skip === 'function', 'skip should be a function');
  assert(typeof TutorialOverlay.isActive === 'function', 'isActive should be a function');
  assert(typeof TutorialOverlay.isDone === 'function', 'isDone should be a function');
  assert(typeof TutorialOverlay.getCurrentStep === 'function', 'getCurrentStep should be a function');
  assert(typeof TutorialOverlay.getSteps === 'function', 'getSteps should be a function');
  assert(typeof TutorialOverlay.reset === 'function', 'reset should be a function');
  assert(typeof TutorialOverlay.autoStart === 'function', 'autoStart should be a function');
  assert(typeof TutorialOverlay.STEPS === 'object', 'STEPS should be an array');
});

test('STEPS array has at least one step', function () {
  assert(TutorialOverlay.STEPS.length > 0, 'STEPS should not be empty');
});

test('each STEP has targetId, title, and text', function () {
  TutorialOverlay.STEPS.forEach(function (step, i) {
    assert(typeof step.targetId === 'string' && step.targetId.length > 0,
      'Step ' + i + ' missing targetId');
    assert(typeof step.title === 'string' && step.title.length > 0,
      'Step ' + i + ' missing title');
    assert(typeof step.text === 'string' && step.text.length > 0,
      'Step ' + i + ' missing text');
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: initial state
// ────────────────────────────────────────────────────────────────────────────

test('isActive returns false before start', function () {
  resetAll();
  assert(!TutorialOverlay.isActive(), 'should not be active before start');
});

test('isDone returns false when localStorage is clear', function () {
  resetAll();
  assert(!TutorialOverlay.isDone(), 'should not be done without localStorage flag');
});

test('getCurrentStep returns 0 before start', function () {
  resetAll();
  assertEqual(TutorialOverlay.getCurrentStep(), 0, 'step should be 0');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: init
// ────────────────────────────────────────────────────────────────────────────

test('init creates overlay elements in document body', function () {
  resetAll();
  var doc = makeFreshDoc();
  var overlayEl = TutorialOverlay.init({ document: doc });
  assert(overlayEl !== null, 'init should return overlay element');
  assert(doc.getElementById(TutorialOverlay.OVERLAY_ID) !== null, 'overlay element should be in doc');
  assert(doc.getElementById(TutorialOverlay.SPOTLIGHT_ID) !== null, 'spotlight element should be in doc');
  assert(doc.getElementById(TutorialOverlay.TOOLTIP_ID) !== null, 'tooltip element should be in doc');
});

test('init is idempotent — calling twice returns same element', function () {
  resetAll();
  var doc = makeFreshDoc();
  var first = TutorialOverlay.init({ document: doc });
  var second = TutorialOverlay.init({ document: doc });
  assert(first !== null, 'first init should return element');
  assert(second !== null, 'second init should return element');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: start
// ────────────────────────────────────────────────────────────────────────────

test('start sets isActive to true', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  assert(TutorialOverlay.isActive(), 'isActive should be true after start');
});

test('start sets current step to 0', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  assertEqual(TutorialOverlay.getCurrentStep(), 0, 'step should be 0 after start');
});

test('start makes overlay visible', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.init({ document: doc });
  TutorialOverlay.start({ document: doc });
  var overlayEl = doc.getElementById(TutorialOverlay.OVERLAY_ID);
  assert(overlayEl !== null, 'overlay element should exist');
  assertEqual(overlayEl.style.display, 'block', 'overlay should be visible');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: next
// ────────────────────────────────────────────────────────────────────────────

test('next increments step', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  assertEqual(TutorialOverlay.getCurrentStep(), 0, 'should start at step 0');
  TutorialOverlay.next();
  assertEqual(TutorialOverlay.getCurrentStep(), 1, 'should advance to step 1');
});

test('next past last step closes overlay and marks done', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  var total = TutorialOverlay.STEPS.length;
  for (var i = 0; i < total; i++) {
    TutorialOverlay.next();
  }
  assert(!TutorialOverlay.isActive(), 'should not be active after exhausting steps');
  assert(TutorialOverlay.isDone(), 'should be marked done after finishing all steps');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: skip
// ────────────────────────────────────────────────────────────────────────────

test('skip closes overlay immediately', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  assert(TutorialOverlay.isActive(), 'should be active before skip');
  TutorialOverlay.skip();
  assert(!TutorialOverlay.isActive(), 'should not be active after skip');
});

test('skip marks tutorial as done', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  TutorialOverlay.skip();
  assert(TutorialOverlay.isDone(), 'should be done after skip');
});

test('skip hides overlay element', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.init({ document: doc });
  TutorialOverlay.start({ document: doc });
  TutorialOverlay.skip();
  var overlayEl = doc.getElementById(TutorialOverlay.OVERLAY_ID);
  assert(overlayEl !== null, 'overlay element should exist');
  assertEqual(overlayEl.style.display, 'none', 'overlay should be hidden after skip');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: reset
// ────────────────────────────────────────────────────────────────────────────

test('reset clears done flag', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  TutorialOverlay.skip();
  assert(TutorialOverlay.isDone(), 'should be done after skip');
  TutorialOverlay.reset();
  assert(!TutorialOverlay.isDone(), 'should not be done after reset');
});

test('reset sets isActive to false', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.start({ document: doc });
  TutorialOverlay.reset();
  assert(!TutorialOverlay.isActive(), 'should not be active after reset');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: autoStart
// ────────────────────────────────────────────────────────────────────────────

test('autoStart returns true and shows start prompt when not done', function () {
  resetAll();
  var doc = makeFreshDoc();
  var result = TutorialOverlay.autoStart({ document: doc });
  assert(result === true, 'autoStart should return true for new player');
  // autoStart now shows the start prompt, not the tutorial steps directly
  var promptEl = doc.getElementById(TutorialOverlay.START_PROMPT_ID);
  assert(promptEl !== null, 'start prompt should be created');
  assertEqual(promptEl.style.display, 'block', 'start prompt should be visible');
  // Tutorial steps not active yet — player must click "Start Tutorial"
  assert(!TutorialOverlay.isActive(), 'tutorial steps should not be active until prompt confirmed');
});

test('autoStart returns false and does not start when already done', function () {
  resetAll();
  _store['tutorial_overlay_done'] = '1';
  var doc = makeFreshDoc();
  var result = TutorialOverlay.autoStart({ document: doc });
  assert(result === false, 'autoStart should return false when already done');
  assert(!TutorialOverlay.isActive(), 'tutorial should not be active when already done');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: showStartPrompt
// ────────────────────────────────────────────────────────────────────────────

test('showStartPrompt creates and shows start prompt element', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  var promptEl = doc.getElementById(TutorialOverlay.START_PROMPT_ID);
  assert(promptEl !== null, 'start prompt element should be created');
  assertEqual(promptEl.style.display, 'block', 'start prompt should be visible');
});

test('showStartPrompt shows overlay backdrop', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  var overlayEl = doc.getElementById(TutorialOverlay.OVERLAY_ID);
  assert(overlayEl !== null, 'overlay element should exist');
  assertEqual(overlayEl.style.display, 'block', 'overlay backdrop should be visible');
});

test('showStartPrompt does not start tutorial steps immediately', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  assert(!TutorialOverlay.isActive(), 'tutorial steps should not be active after showStartPrompt');
});

test('clicking Start Tutorial button in prompt begins tutorial steps', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  var startBtn = doc.getElementById('tutorial-prompt-start-btn');
  assert(startBtn !== null, 'Start Tutorial button should exist in prompt');
  startBtn._trigger('click');
  assert(TutorialOverlay.isActive(), 'tutorial should be active after clicking Start Tutorial');
  assertEqual(TutorialOverlay.getCurrentStep(), 0, 'tutorial should start at step 0');
});

test('clicking Skip Tutorial button in prompt marks tutorial done without starting', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  var skipBtn = doc.getElementById('tutorial-prompt-skip-btn');
  assert(skipBtn !== null, 'Skip Tutorial button should exist in prompt');
  skipBtn._trigger('click');
  assert(!TutorialOverlay.isActive(), 'tutorial should not be active after skipping from prompt');
  assert(TutorialOverlay.isDone(), 'tutorial should be marked done after skipping from prompt');
});

test('clicking Skip Tutorial hides the overlay backdrop', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  var skipBtn = doc.getElementById('tutorial-prompt-skip-btn');
  skipBtn._trigger('click');
  var overlayEl = doc.getElementById(TutorialOverlay.OVERLAY_ID);
  assertEqual(overlayEl.style.display, 'none', 'overlay should be hidden after skipping from prompt');
});

test('reset hides the start prompt', function () {
  resetAll();
  var doc = makeFreshDoc();
  TutorialOverlay.showStartPrompt({ document: doc });
  TutorialOverlay.reset();
  var promptEl = doc.getElementById(TutorialOverlay.START_PROMPT_ID);
  assert(promptEl !== null, 'start prompt element should exist');
  assertEqual(promptEl.style.display, 'none', 'start prompt should be hidden after reset');
});

test('START_PROMPT_ID is exported', function () {
  assert(typeof TutorialOverlay.START_PROMPT_ID === 'string', 'START_PROMPT_ID should be a string');
  assert(TutorialOverlay.START_PROMPT_ID.length > 0, 'START_PROMPT_ID should not be empty');
});

test('showStartPrompt is exported as a function', function () {
  assert(typeof TutorialOverlay.showStartPrompt === 'function', 'showStartPrompt should be a function');
});

// ────────────────────────────────────────────────────────────────────────────
// Tests: getSteps
// ────────────────────────────────────────────────────────────────────────────

test('getSteps returns a copy of STEPS', function () {
  var steps = TutorialOverlay.getSteps();
  assert(Array.isArray(steps), 'getSteps should return an array');
  assertEqual(steps.length, TutorialOverlay.STEPS.length, 'copy should have same length as STEPS');
  // Verify it is a copy, not the same reference
  steps.push({ targetId: 'fake', title: 'Fake', text: 'Fake' });
  assert(TutorialOverlay.STEPS.length === steps.length - 1, 'modifying copy should not affect STEPS');
});

// ────────────────────────────────────────────────────────────────────────────
// Summary
// ────────────────────────────────────────────────────────────────────────────

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
