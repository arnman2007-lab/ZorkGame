'use strict';

const RegisterErrorDisplay = require('../public/js/registerErrorDisplay');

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

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(a, b, message) {
  if (a !== b) throw new Error(message || `Expected ${JSON.stringify(a)} to equal ${JSON.stringify(b)}`);
}

function assertNull(v, message) {
  if (v !== null) throw new Error(message || `Expected null, got ${JSON.stringify(v)}`);
}

console.log('Registration Error Display Tests');
console.log('================================');

// --- Network errors ---

test('network error returns network banner and no fields', () => {
  const result = { success: false, networkError: true, message: 'Network error.', data: null, status: 0 };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assert(banner.includes('Network error'), 'Banner should mention network error');
  assert(banner.includes('connection'), 'Banner should mention connection');
  assertEqual(Object.keys(fields).length, 0, 'No field errors on network failure');
});

// --- 409 Conflict: username taken ---

test('409 username conflict highlights username field', () => {
  const result = {
    success: false, networkError: false, status: 409,
    message: 'Username already exists',
    data: { message: 'Username already exists', code: 'ALREADY_EXISTS', details: { field: 'username' } },
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(fields.username, 'Username already exists', 'username field error should match API message');
  assert(!fields.email, 'No email field error');
  assert(!fields.password, 'No password field error');
  assert(banner, 'Banner should be set');
});

test('409 email conflict highlights email field', () => {
  const result = {
    success: false, networkError: false, status: 409,
    message: 'Email already exists',
    data: { message: 'Email already exists', code: 'ALREADY_EXISTS', details: { field: 'email' } },
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(fields.email, 'Email already exists', 'email field error should match API message');
  assert(!fields.username, 'No username field error');
  assert(!fields.password, 'No password field error');
  assert(banner, 'Banner should be set');
});

test('409 with no field detail returns generic banner only', () => {
  const result = {
    success: false, networkError: false, status: 409,
    message: 'User already exists',
    data: { message: 'User already exists', code: 'ALREADY_EXISTS' },
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assert(banner, 'Banner should be set');
  assertEqual(Object.keys(fields).length, 0, 'No field errors when no details.field');
});

// --- 400 Validation errors ---

test('400 with field errors highlights each field', () => {
  const result = {
    success: false, networkError: false, status: 400,
    message: 'Validation failed',
    data: {
      errors: {
        username: 'Username is required',
        email: 'Invalid email format',
        password: 'Password too short',
      },
    },
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(fields.username, 'Username is required');
  assertEqual(fields.email, 'Invalid email format');
  assertEqual(fields.password, 'Password too short');
  assert(banner, 'Banner should be set');
});

test('400 with only username error sets only username field', () => {
  const result = {
    success: false, networkError: false, status: 400,
    message: 'Validation failed',
    data: { errors: { username: 'Too short' } },
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(fields.username, 'Too short');
  assert(!fields.email, 'No email field error');
  assert(!fields.password, 'No password field error');
});

test('400 with no errors object falls back to message banner', () => {
  const result = {
    success: false, networkError: false, status: 400,
    message: 'Bad request',
    data: {},
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(banner, 'Bad request');
  assertEqual(Object.keys(fields).length, 0);
});

// --- Generic / other errors ---

test('500 server error returns message banner and no fields', () => {
  const result = {
    success: false, networkError: false, status: 500,
    message: 'Internal server error',
    data: {},
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assertEqual(banner, 'Internal server error');
  assertEqual(Object.keys(fields).length, 0);
});

test('unknown error with empty message falls back to default text', () => {
  const result = {
    success: false, networkError: false, status: 503,
    message: '',
    data: null,
  };
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assert(banner, 'Should return a non-empty banner');
  assert(banner.includes('Registration failed'), 'Default message mentions registration failed');
});

test('null data is handled safely', () => {
  const result = {
    success: false, networkError: false, status: 409,
    message: 'Conflict',
    data: null,
  };
  // Should not throw
  const { banner, fields } = RegisterErrorDisplay.processRegistrationError(result);
  assert(banner, 'Banner set even with null data');
});

// --- HTML checks ---

test('register.html loads registerErrorDisplay.js', () => {
  const fs = require('fs');
  const path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'register.html'), 'utf8');
  assert(html.includes('registerErrorDisplay.js'), 'HTML must load registerErrorDisplay.js');
});

test('register.html uses RegisterErrorDisplay.processRegistrationError', () => {
  const fs = require('fs');
  const path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'register.html'), 'utf8');
  assert(html.includes('RegisterErrorDisplay.processRegistrationError'), 'HTML must call processRegistrationError');
});

console.log('');
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
