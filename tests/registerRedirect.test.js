'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const RegisterRedirect = require('../public/js/registerRedirect');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.log(`  FAIL: ${description}`);
    console.log(`        ${err.message}`);
    failed++;
  }
}

function makeSuccessEl() {
  // Minimal DOM element stub
  return {
    textContent: '',
    classList: {
      _classes: new Set(['hidden']),
      remove(cls) { this._classes.delete(cls); },
      add(cls) { this._classes.add(cls); },
      contains(cls) { return this._classes.has(cls); },
    },
  };
}

console.log('RegisterRedirect Tests');
console.log('======================');

// --- handleRegistrationSuccess: shows message and unhides element ---

test('sets textContent to default success message', () => {
  const el = makeSuccessEl();
  let timerCalled = false;
  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: () => { timerCalled = true; },
    redirectFn: () => {},
  });
  assert(el.textContent.length > 0, 'textContent should be set');
  assert(el.textContent.includes('Account created'), `Expected "Account created" in message, got: "${el.textContent}"`);
});

test('removes "hidden" class from success element', () => {
  const el = makeSuccessEl();
  assert(el.classList.contains('hidden'), 'element should start hidden');
  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: () => {},
    redirectFn: () => {},
  });
  assert(!el.classList.contains('hidden'), 'hidden class should be removed');
});

// --- handleRegistrationSuccess: triggers redirect ---

test('calls redirectFn with default /login.html after delay', () => {
  const el = makeSuccessEl();
  let redirectUrl = null;
  let timerCallback = null;

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: (fn, delay) => { timerCallback = fn; },
    redirectFn: (url) => { redirectUrl = url; },
  });

  assert(timerCallback !== null, 'timerFn should be called');
  timerCallback(); // simulate timer firing
  assert.strictEqual(redirectUrl, '/login.html', 'Should redirect to /login.html');
});

test('respects custom loginUrl option', () => {
  const el = makeSuccessEl();
  let redirectUrl = null;

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: (fn) => fn(),
    redirectFn: (url) => { redirectUrl = url; },
    loginUrl: '/auth/login',
  });

  assert.strictEqual(redirectUrl, '/auth/login', 'Should use custom loginUrl');
});

test('respects custom delayMs option', () => {
  const el = makeSuccessEl();
  let capturedDelay = null;

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: (fn, delay) => { capturedDelay = delay; },
    redirectFn: () => {},
    delayMs: 3000,
  });

  assert.strictEqual(capturedDelay, 3000, 'Should pass custom delay to timer');
});

test('default delay is 1500ms', () => {
  const el = makeSuccessEl();
  let capturedDelay = null;

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: (fn, delay) => { capturedDelay = delay; },
    redirectFn: () => {},
  });

  assert.strictEqual(capturedDelay, 1500, 'Default delay should be 1500ms');
});

test('custom message option overrides default', () => {
  const el = makeSuccessEl();

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: () => {},
    redirectFn: () => {},
    message: 'Registration complete!',
  });

  assert.strictEqual(el.textContent, 'Registration complete!', 'Should use custom message');
});

test('redirect only fires after timer, not immediately', () => {
  const el = makeSuccessEl();
  let redirectCalled = false;

  RegisterRedirect.handleRegistrationSuccess(el, {
    timerFn: (fn, delay) => { /* do not fire */ },
    redirectFn: () => { redirectCalled = true; },
  });

  assert(!redirectCalled, 'redirect should not fire before timer');
});

// --- HTML integration checks ---

test('register.html loads registerRedirect.js', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'register.html'), 'utf8'
  );
  assert(html.includes('registerRedirect.js'), 'register.html must load registerRedirect.js');
});

test('register.html calls RegisterRedirect.handleRegistrationSuccess on success', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'register.html'), 'utf8'
  );
  assert(
    html.includes('RegisterRedirect.handleRegistrationSuccess'),
    'register.html must call RegisterRedirect.handleRegistrationSuccess'
  );
});

test('register.html has success display element', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'register.html'), 'utf8'
  );
  assert(html.includes('id="register-success"'), 'register.html must have id="register-success"');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
