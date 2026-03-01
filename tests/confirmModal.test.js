'use strict';

const ConfirmModal = require('../public/js/confirmModal');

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
    style: { display: '', cssText: '', left: '', top: '' },
    _onConfirm: null,
    _onCancel: null,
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

function makeDoc(modalEl) {
  var appendedEls = [];
  var createdEls = [];
  var doc = {
    documentElement: { clientWidth: 1024, clientHeight: 768 },
    body: {
      appendChild: function (el) { appendedEls.push(el); }
    },
    getElementById: function (id) {
      if (id === ConfirmModal.MODAL_ID && modalEl) return modalEl;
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
assert(typeof ConfirmModal.init === 'function', 'init is a function');
assert(typeof ConfirmModal.open === 'function', 'open is a function');
assert(typeof ConfirmModal.close === 'function', 'close is a function');
assert(typeof ConfirmModal.handleClick === 'function', 'handleClick is a function');
assert(typeof ConfirmModal.buildHtml === 'function', 'buildHtml is a function');
assert(typeof ConfirmModal.escapeHtml === 'function', 'escapeHtml is a function');
assert(typeof ConfirmModal.MODAL_ID === 'string', 'MODAL_ID is a string');
assertEqual(ConfirmModal.MODAL_ID, 'confirm-modal', 'MODAL_ID is confirm-modal');

// --- escapeHtml ---

console.log('\n[escapeHtml]');
assertEqual(ConfirmModal.escapeHtml('<b>'), '&lt;b&gt;', 'escapes < and >');
assertEqual(ConfirmModal.escapeHtml('"test"'), '&quot;test&quot;', 'escapes double quotes');
assertEqual(ConfirmModal.escapeHtml("it's"), 'it&#39;s', 'escapes single quotes');
assertEqual(ConfirmModal.escapeHtml('&amp;'), '&amp;amp;', 'escapes ampersand');
assertEqual(ConfirmModal.escapeHtml('safe'), 'safe', 'leaves safe strings unchanged');

// --- buildHtml ---

console.log('\n[buildHtml]');

var html = ConfirmModal.buildHtml('Drop this item?', 'Drop', 'Cancel');
assert(html.indexOf('Drop this item?') !== -1, 'buildHtml includes message');
assert(html.indexOf('data-confirm-action="confirm"') !== -1, 'buildHtml includes confirm button');
assert(html.indexOf('data-confirm-action="cancel"') !== -1, 'buildHtml includes cancel button');
assert(html.indexOf('confirm-modal-panel') !== -1, 'buildHtml includes confirm-modal-panel class');
assert(html.indexOf('confirm-modal-header') !== -1, 'buildHtml includes confirm-modal-header class');
assert(html.indexOf('confirm-modal-message') !== -1, 'buildHtml includes confirm-modal-message class');
assert(html.indexOf('Drop') !== -1, 'buildHtml uses custom confirm label');
assert(html.indexOf('Cancel') !== -1, 'buildHtml uses custom cancel label');

// Default labels
var htmlDefaults = ConfirmModal.buildHtml();
assert(htmlDefaults.indexOf('Are you sure?') !== -1, 'buildHtml uses default message');
assert(htmlDefaults.indexOf('Confirm') !== -1, 'buildHtml uses default confirm label');
assert(htmlDefaults.indexOf('Cancel') !== -1, 'buildHtml uses default cancel label');

// XSS prevention in message
var htmlXss = ConfirmModal.buildHtml('<script>alert(1)</script>');
assert(htmlXss.indexOf('<script>') === -1, 'buildHtml escapes message to prevent XSS');

// XSS prevention in labels
var htmlXssLabels = ConfirmModal.buildHtml('msg', '<evil>', '<also>');
assert(htmlXssLabels.indexOf('<evil>') === -1, 'buildHtml escapes confirm label XSS');
assert(htmlXssLabels.indexOf('<also>') === -1, 'buildHtml escapes cancel label XSS');

// null message falls back gracefully
var htmlNull = ConfirmModal.buildHtml(null);
assert(htmlNull.indexOf('Are you sure?') !== -1, 'buildHtml uses default for null message');

// --- init ---

console.log('\n[init]');

// init with null document does not throw
var initNull = ConfirmModal.init({ document: null });
assertEqual(initNull, null, 'init returns null when document is null');

// init creates element and appends to body
var docNoModal = makeDoc(null);
docNoModal.getElementById = function () { return null; };
var initEl = ConfirmModal.init({ document: docNoModal });
assert(initEl !== null, 'init returns created element');
assertEqual(docNoModal._appendedEls.length, 1, 'init appends element to body');
assert(docNoModal._appendedEls[0] === initEl, 'init appends the created element');

// init returns existing element if already present
var existingModal = makeEl(ConfirmModal.MODAL_ID);
var docWithModal = makeDoc(existingModal);
var returnedEl = ConfirmModal.init({ document: docWithModal });
assert(returnedEl === existingModal, 'init returns existing element if already present');
assertEqual(docWithModal._appendedEls.length, 0, 'init does not append when element already exists');

// created element has correct id
var docForId = makeDoc(null);
docForId.getElementById = function () { return null; };
var elForId = ConfirmModal.init({ document: docForId });
assertEqual(elForId.id, ConfirmModal.MODAL_ID, 'init sets correct id on created element');

// --- open ---

console.log('\n[open]');

var openModal = makeEl(ConfirmModal.MODAL_ID);
var confirmFired = false;
var cancelFired = false;

ConfirmModal.open('Are you sure you want to drop this?', {
  modalEl: openModal,
  onConfirm: function () { confirmFired = true; },
  onCancel: function () { cancelFired = true; }
});

assertEqual(openModal.style.display, 'flex', 'open sets display to flex');
assert(typeof openModal._onConfirm === 'function', 'open stores onConfirm callback');
assert(typeof openModal._onCancel === 'function', 'open stores onCancel callback');
assert(openModal.innerHTML.indexOf('Are you sure you want to drop this?') !== -1, 'open renders message in innerHTML');

// open with custom confirm/cancel labels
var labelModal = makeEl(ConfirmModal.MODAL_ID);
ConfirmModal.open('Delete character?', {
  modalEl: labelModal,
  confirmLabel: 'Delete',
  cancelLabel: 'Keep'
});
assert(labelModal.innerHTML.indexOf('Delete') !== -1, 'open uses custom confirmLabel');
assert(labelModal.innerHTML.indexOf('Keep') !== -1, 'open uses custom cancelLabel');

// open with null modalEl does not throw
ConfirmModal.open('test', { modalEl: null });
assert(true, 'open with null modalEl does not throw');

// open with no callbacks stores null
var noCallbackModal = makeEl(ConfirmModal.MODAL_ID);
ConfirmModal.open('test', { modalEl: noCallbackModal });
assertEqual(noCallbackModal._onConfirm, null, 'open stores null for missing onConfirm');
assertEqual(noCallbackModal._onCancel, null, 'open stores null for missing onCancel');

// --- close ---

console.log('\n[close]');

var closeModal = makeEl(ConfirmModal.MODAL_ID);
closeModal.style.display = 'flex';
closeModal._onConfirm = function () {};
closeModal._onCancel = function () {};

ConfirmModal.close({ modalEl: closeModal });
assertEqual(closeModal.style.display, 'none', 'close sets display to none');
assertEqual(closeModal._onConfirm, null, 'close clears _onConfirm');
assertEqual(closeModal._onCancel, null, 'close clears _onCancel');

// close with null modalEl does not throw
ConfirmModal.close({ modalEl: null });
assert(true, 'close with null modalEl does not throw');

// --- handleClick: confirm button ---

console.log('\n[handleClick - confirm]');

var confirmModal = makeEl(ConfirmModal.MODAL_ID);
confirmModal.style.display = 'flex';
var confirmCalled = false;
var cancelCalledOnConfirm = false;
confirmModal._onConfirm = function () { confirmCalled = true; };
confirmModal._onCancel = function () { cancelCalledOnConfirm = true; };

var confirmBtn = makeEl();
confirmBtn._attrs['data-confirm-action'] = 'confirm';

ConfirmModal.handleClick({ target: confirmBtn }, { modalEl: confirmModal });
assert(confirmCalled, 'handleClick fires onConfirm when confirm button clicked');
assert(!cancelCalledOnConfirm, 'handleClick does not fire onCancel when confirm button clicked');
assertEqual(confirmModal.style.display, 'none', 'handleClick closes modal after confirm');

// --- handleClick: cancel button ---

console.log('\n[handleClick - cancel]');

var cancelModal = makeEl(ConfirmModal.MODAL_ID);
cancelModal.style.display = 'flex';
var confirmCalledOnCancel = false;
var cancelCalled = false;
cancelModal._onConfirm = function () { confirmCalledOnCancel = true; };
cancelModal._onCancel = function () { cancelCalled = true; };

var cancelBtn = makeEl();
cancelBtn._attrs['data-confirm-action'] = 'cancel';

ConfirmModal.handleClick({ target: cancelBtn }, { modalEl: cancelModal });
assert(cancelCalled, 'handleClick fires onCancel when cancel button clicked');
assert(!confirmCalledOnCancel, 'handleClick does not fire onConfirm when cancel button clicked');
assertEqual(cancelModal.style.display, 'none', 'handleClick closes modal after cancel');

// --- handleClick: overlay background click ---

console.log('\n[handleClick - overlay background]');

var overlayModal = makeEl(ConfirmModal.MODAL_ID);
overlayModal.style.display = 'flex';
var overlayCancelCalled = false;
var overlayConfirmCalled = false;
overlayModal._onConfirm = function () { overlayConfirmCalled = true; };
overlayModal._onCancel = function () { overlayCancelCalled = true; };

// target is the modalEl itself (overlay background)
ConfirmModal.handleClick({ target: overlayModal }, { modalEl: overlayModal });
assert(overlayCancelCalled, 'handleClick fires onCancel when overlay background clicked');
assert(!overlayConfirmCalled, 'handleClick does not fire onConfirm when overlay background clicked');
assertEqual(overlayModal.style.display, 'none', 'handleClick closes modal when overlay background clicked');

// --- handleClick: no callbacks ---

console.log('\n[handleClick - no callbacks]');

var noCallModal = makeEl(ConfirmModal.MODAL_ID);
noCallModal.style.display = 'flex';
noCallModal._onConfirm = null;
noCallModal._onCancel = null;

var confirmBtnNoCall = makeEl();
confirmBtnNoCall._attrs['data-confirm-action'] = 'confirm';

ConfirmModal.handleClick({ target: confirmBtnNoCall }, { modalEl: noCallModal });
assert(true, 'handleClick with null onConfirm does not throw');
assertEqual(noCallModal.style.display, 'none', 'handleClick still closes modal when no callbacks');

var noCallModal2 = makeEl(ConfirmModal.MODAL_ID);
noCallModal2.style.display = 'flex';
noCallModal2._onConfirm = null;
noCallModal2._onCancel = null;

var cancelBtnNoCall = makeEl();
cancelBtnNoCall._attrs['data-confirm-action'] = 'cancel';

ConfirmModal.handleClick({ target: cancelBtnNoCall }, { modalEl: noCallModal2 });
assert(true, 'handleClick with null onCancel does not throw');

// --- handleClick: null safety ---

console.log('\n[handleClick - null safety]');

// null modalEl does not throw
ConfirmModal.handleClick({ target: makeEl() }, { modalEl: null });
assert(true, 'handleClick with null modalEl does not throw');

// null target does not throw
var safeModal = makeEl(ConfirmModal.MODAL_ID);
ConfirmModal.handleClick({ target: null }, { modalEl: safeModal });
assert(true, 'handleClick with null target does not throw');

// null event does not throw
ConfirmModal.handleClick(null, { modalEl: safeModal });
assert(true, 'handleClick with null event does not throw');

// unrecognized data-confirm-action attribute does not close or call callbacks
var unknownModal = makeEl(ConfirmModal.MODAL_ID);
unknownModal.style.display = 'flex';
var unknownConfirmCalled = false;
unknownModal._onConfirm = function () { unknownConfirmCalled = true; };

var unknownBtn = makeEl();
unknownBtn._attrs['data-confirm-action'] = 'unknown';

ConfirmModal.handleClick({ target: unknownBtn }, { modalEl: unknownModal });
assert(!unknownConfirmCalled, 'handleClick ignores unknown action attribute');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
