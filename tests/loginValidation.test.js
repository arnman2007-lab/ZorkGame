/**
 * Tests for client-side login form validation.
 * Tests the isomorphic LoginValidation module.
 */

const assert = require('assert');
const LoginValidation = require('../public/js/loginValidation');

// --- validateIdentifier ---

function testValidateIdentifier() {
  // Valid identifiers (username-style)
  assert.deepStrictEqual(LoginValidation.validateIdentifier('alice'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validateIdentifier('abc'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validateIdentifier('user_01'), { valid: true, error: '' });

  // Valid identifiers (email-style)
  assert.deepStrictEqual(LoginValidation.validateIdentifier('alice@example.com'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validateIdentifier('user+tag@domain.org'), { valid: true, error: '' });

  // Empty
  const empty = LoginValidation.validateIdentifier('');
  assert.strictEqual(empty.valid, false);
  assert(empty.error.includes('required'), `Expected required error, got: ${empty.error}`);

  // Too short
  const short = LoginValidation.validateIdentifier('ab');
  assert.strictEqual(short.valid, false);
  assert(short.error.includes('3 characters'), `Expected length error, got: ${short.error}`);

  // Exactly 3 chars is valid
  assert.deepStrictEqual(LoginValidation.validateIdentifier('abc'), { valid: true, error: '' });

  console.log('  validateIdentifier: PASS');
}

// --- validatePassword ---

function testValidatePassword() {
  // Valid passwords (any non-empty string is acceptable at login)
  assert.deepStrictEqual(LoginValidation.validatePassword('password'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validatePassword('short'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validatePassword('P@ssw0rd!'), { valid: true, error: '' });
  assert.deepStrictEqual(LoginValidation.validatePassword('1'), { valid: true, error: '' });

  // Empty
  const empty = LoginValidation.validatePassword('');
  assert.strictEqual(empty.valid, false);
  assert(empty.error.includes('required'), `Expected required error, got: ${empty.error}`);

  console.log('  validatePassword: PASS');
}

// --- validateLoginForm ---

function testValidateLoginForm() {
  // Valid form
  const validResult = LoginValidation.validateLoginForm({
    identifier: 'alice',
    password: 'secret123',
  });
  assert.strictEqual(validResult.valid, true);
  assert.deepStrictEqual(validResult.errors, {});

  // Valid form with email identifier
  const validEmail = LoginValidation.validateLoginForm({
    identifier: 'alice@example.com',
    password: 'secret123',
  });
  assert.strictEqual(validEmail.valid, true);
  assert.deepStrictEqual(validEmail.errors, {});

  // Both fields empty
  const allEmpty = LoginValidation.validateLoginForm({
    identifier: '',
    password: '',
  });
  assert.strictEqual(allEmpty.valid, false);
  assert(allEmpty.errors.identifier, 'Should have identifier error');
  assert(allEmpty.errors.password, 'Should have password error');

  // Only identifier invalid
  const identifierInvalid = LoginValidation.validateLoginForm({
    identifier: 'ab',
    password: 'somepassword',
  });
  assert.strictEqual(identifierInvalid.valid, false);
  assert(identifierInvalid.errors.identifier, 'Should have identifier error');
  assert(!identifierInvalid.errors.password, 'Should not have password error');

  // Only password invalid
  const passwordInvalid = LoginValidation.validateLoginForm({
    identifier: 'alice',
    password: '',
  });
  assert.strictEqual(passwordInvalid.valid, false);
  assert(passwordInvalid.errors.password, 'Should have password error');
  assert(!passwordInvalid.errors.identifier, 'Should not have identifier error');

  console.log('  validateLoginForm: PASS');
}

// --- Run all tests ---

console.log('LoginValidation tests:');
try {
  testValidateIdentifier();
  testValidatePassword();
  testValidateLoginForm();
  console.log('\nAll loginValidation tests passed.');
} catch (err) {
  console.error('\nTest FAILED:', err.message);
  process.exit(1);
}
