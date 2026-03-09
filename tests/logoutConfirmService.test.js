'use strict';

const assert = require('assert');
const LogoutConfirmService = require('../public/js/logoutConfirmService.js');

// ---- Mock ConfirmModal ----

function makeMockModal() {
  var calls = [];
  var modal = {
    calls: calls,
    lastOptions: null,
    open: function (message, options) {
      calls.push({ message: message, options: options });
      modal.lastOptions = options;
    }
  };
  return modal;
}

// ---- Test runner ----

let passed = 0;
let failed = 0;

function test(name, fn) {
  LogoutConfirmService._reset();
  try {
    fn();
    console.log('  PASS:', name);
    passed++;
  } catch (e) {
    console.log('  FAIL:', name);
    console.log('       ', e.message);
    failed++;
  }
}

// ---- Tests ----

console.log('\n=== LogoutConfirmService Tests ===\n');

// isInCombat / setInCombat
test('isInCombat returns false by default', function () {
  assert.strictEqual(LogoutConfirmService.isInCombat(), false);
});

test('setInCombat(true) makes isInCombat() return true', function () {
  LogoutConfirmService.setInCombat(true);
  assert.strictEqual(LogoutConfirmService.isInCombat(), true);
});

test('setInCombat(false) makes isInCombat() return false', function () {
  LogoutConfirmService.setInCombat(true);
  LogoutConfirmService.setInCombat(false);
  assert.strictEqual(LogoutConfirmService.isInCombat(), false);
});

test('setInCombat coerces truthy values', function () {
  LogoutConfirmService.setInCombat(1);
  assert.strictEqual(LogoutConfirmService.isInCombat(), true);
});

test('setInCombat coerces falsy values', function () {
  LogoutConfirmService.setInCombat(0);
  assert.strictEqual(LogoutConfirmService.isInCombat(), false);
});

// _reset
test('_reset sets inCombat back to false', function () {
  LogoutConfirmService.setInCombat(true);
  LogoutConfirmService._reset();
  assert.strictEqual(LogoutConfirmService.isInCombat(), false);
});

// attemptLogout — not in combat
test('attemptLogout calls onLogout immediately when not in combat', function () {
  var called = false;
  LogoutConfirmService.attemptLogout(function () { called = true; });
  assert.strictEqual(called, true);
});

test('attemptLogout does not open modal when not in combat', function () {
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls.length, 0);
});

test('attemptLogout tolerates null onLogout when not in combat', function () {
  assert.doesNotThrow(function () {
    LogoutConfirmService.attemptLogout(null);
  });
});

test('attemptLogout tolerates undefined onLogout when not in combat', function () {
  assert.doesNotThrow(function () {
    LogoutConfirmService.attemptLogout(undefined);
  });
});

// attemptLogout — in combat, with modal
test('attemptLogout opens modal when in combat', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls.length, 1);
});

test('modal is opened with CONFIRM_MESSAGE', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls[0].message, LogoutConfirmService.CONFIRM_MESSAGE);
});

test('modal confirmLabel is "Logout"', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls[0].options.confirmLabel, 'Logout');
});

test('modal cancelLabel is "Stay"', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls[0].options.cancelLabel, 'Stay');
});

test('onLogout is NOT called immediately when in combat (waits for confirm)', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  var called = false;
  LogoutConfirmService.attemptLogout(function () { called = true; }, { confirmModal: modal });
  assert.strictEqual(called, false);
});

test('onLogout is called after modal onConfirm fires', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  var called = false;
  LogoutConfirmService.attemptLogout(function () { called = true; }, { confirmModal: modal });
  // Simulate user clicking Confirm
  modal.lastOptions.onConfirm();
  assert.strictEqual(called, true);
});

test('onLogout is NOT called when modal onConfirm is not fired', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  var called = false;
  LogoutConfirmService.attemptLogout(function () { called = true; }, { confirmModal: modal });
  // Simulate user clicking Cancel (onCancel is null - no action)
  assert.strictEqual(called, false);
});

test('modal onCancel is null', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(function () {}, { confirmModal: modal });
  assert.strictEqual(modal.calls[0].options.onCancel, null);
});

test('null onLogout is tolerated when modal confirm fires', function () {
  LogoutConfirmService.setInCombat(true);
  var modal = makeMockModal();
  LogoutConfirmService.attemptLogout(null, { confirmModal: modal });
  assert.doesNotThrow(function () {
    modal.lastOptions.onConfirm();
  });
});

// attemptLogout — in combat, without modal (falls back to window.confirm)
test('uses window.confirm fallback when no modal and in combat (confirm=true)', function () {
  LogoutConfirmService.setInCombat(true);
  var called = false;
  var fakeWindow = { confirm: function () { return true; } };
  LogoutConfirmService.attemptLogout(function () { called = true; }, { window: fakeWindow });
  assert.strictEqual(called, true);
});

test('uses window.confirm fallback when no modal and in combat (confirm=false)', function () {
  LogoutConfirmService.setInCombat(true);
  var called = false;
  var fakeWindow = { confirm: function () { return false; } };
  LogoutConfirmService.attemptLogout(function () { called = true; }, { window: fakeWindow });
  assert.strictEqual(called, false);
});

test('window.confirm receives CONFIRM_MESSAGE as argument', function () {
  LogoutConfirmService.setInCombat(true);
  var receivedMsg = null;
  var fakeWindow = { confirm: function (msg) { receivedMsg = msg; return false; } };
  LogoutConfirmService.attemptLogout(function () {}, { window: fakeWindow });
  assert.strictEqual(receivedMsg, LogoutConfirmService.CONFIRM_MESSAGE);
});

// CONFIRM_MESSAGE content
test('CONFIRM_MESSAGE mentions combat', function () {
  assert.ok(LogoutConfirmService.CONFIRM_MESSAGE.toLowerCase().includes('combat'));
});

test('CONFIRM_MESSAGE mentions logout', function () {
  assert.ok(LogoutConfirmService.CONFIRM_MESSAGE.toLowerCase().includes('logout'));
});

// Summary
console.log('\n--- Results ---');
console.log('Passed:', passed);
console.log('Failed:', failed);
if (failed > 0) process.exit(1);
