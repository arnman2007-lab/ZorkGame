/**
 * Tests for client-side registration form validation
 * Tests the isomorphic RegisterValidation module
 */

const assert = require('assert');
const RegisterValidation = require('../public/js/registerValidation');

// --- validateUsername ---

function testValidateUsername() {
  // Valid usernames
  assert.deepStrictEqual(RegisterValidation.validateUsername('Alice'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validateUsername('abc'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validateUsername('user_name_01'), { valid: true, error: '' });
  assert.deepStrictEqual(
    RegisterValidation.validateUsername('a'.repeat(20)),
    { valid: true, error: '' }
  );

  // Too short
  const short = RegisterValidation.validateUsername('ab');
  assert.strictEqual(short.valid, false);
  assert(short.error.includes('3 characters'), `Expected length error, got: ${short.error}`);

  // Too long
  const long = RegisterValidation.validateUsername('a'.repeat(21));
  assert.strictEqual(long.valid, false);
  assert(long.error.includes('20'), `Expected max length error, got: ${long.error}`);

  // Empty
  const empty = RegisterValidation.validateUsername('');
  assert.strictEqual(empty.valid, false);
  assert(empty.error.includes('required'), `Expected required error, got: ${empty.error}`);

  // Invalid characters
  const invalid = RegisterValidation.validateUsername('user name');
  assert.strictEqual(invalid.valid, false);
  assert(invalid.error.includes('letters'), `Expected char error, got: ${invalid.error}`);

  const withAt = RegisterValidation.validateUsername('user@name');
  assert.strictEqual(withAt.valid, false);

  console.log('  validateUsername: PASS');
}

// --- validateEmail ---

function testValidateEmail() {
  // Valid emails
  assert.deepStrictEqual(RegisterValidation.validateEmail('user@example.com'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validateEmail('a@b.co'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validateEmail('user+tag@domain.org'), { valid: true, error: '' });

  // Empty
  const empty = RegisterValidation.validateEmail('');
  assert.strictEqual(empty.valid, false);
  assert(empty.error.includes('required'), `Expected required error, got: ${empty.error}`);

  // Missing @
  const noAt = RegisterValidation.validateEmail('userexample.com');
  assert.strictEqual(noAt.valid, false);
  assert(noAt.error.includes('valid email'), `Expected format error, got: ${noAt.error}`);

  // Missing domain
  const noDomain = RegisterValidation.validateEmail('user@');
  assert.strictEqual(noDomain.valid, false);

  // Missing TLD
  const noTld = RegisterValidation.validateEmail('user@domain');
  assert.strictEqual(noTld.valid, false);

  // Spaces
  const withSpace = RegisterValidation.validateEmail('user @example.com');
  assert.strictEqual(withSpace.valid, false);

  console.log('  validateEmail: PASS');
}

// --- validatePassword ---

function testValidatePassword() {
  // Valid passwords
  assert.deepStrictEqual(RegisterValidation.validatePassword('Password1'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validatePassword('Secure99!'), { valid: true, error: '' });
  assert.deepStrictEqual(RegisterValidation.validatePassword('AbcDef12'), { valid: true, error: '' });

  // Empty
  const empty = RegisterValidation.validatePassword('');
  assert.strictEqual(empty.valid, false);
  assert(empty.error.includes('required'), `Expected required error, got: ${empty.error}`);

  // Too short
  const short = RegisterValidation.validatePassword('Pass1');
  assert.strictEqual(short.valid, false);
  assert(short.error.includes('8 characters'), `Expected length error, got: ${short.error}`);

  // No uppercase
  const noUpper = RegisterValidation.validatePassword('password1');
  assert.strictEqual(noUpper.valid, false);
  assert(noUpper.error.includes('uppercase'), `Expected uppercase error, got: ${noUpper.error}`);

  // No lowercase
  const noLower = RegisterValidation.validatePassword('PASSWORD1');
  assert.strictEqual(noLower.valid, false);
  assert(noLower.error.includes('lowercase'), `Expected lowercase error, got: ${noLower.error}`);

  // No number
  const noNum = RegisterValidation.validatePassword('PasswordAbc');
  assert.strictEqual(noNum.valid, false);
  assert(noNum.error.includes('number'), `Expected number error, got: ${noNum.error}`);

  console.log('  validatePassword: PASS');
}

// --- assessPasswordStrength ---

function testAssessPasswordStrength() {
  // Weak passwords
  assert.strictEqual(RegisterValidation.assessPasswordStrength('').strength, 'weak');
  assert.strictEqual(RegisterValidation.assessPasswordStrength('abc').strength, 'weak');
  assert.strictEqual(RegisterValidation.assessPasswordStrength('short1').strength, 'weak');

  // Medium passwords (8+ chars, 3-4 criteria met)
  // 'password' = 8 chars + lowercase = score 2 → still weak (only lowercase)
  const stillWeak = RegisterValidation.assessPasswordStrength('password');
  assert.strictEqual(stillWeak.strength, 'weak'); // only lowercase letters

  // 'Password1' = 8 chars + upper + lower + number = score 4 → medium
  const medium2 = RegisterValidation.assessPasswordStrength('Password1');
  assert.strictEqual(medium2.strength, 'medium'); // 8 chars, upper+lower+number = 4 score

  // Strong passwords (5+ score)
  const strong = RegisterValidation.assessPasswordStrength('P@ssw0rd123!');
  assert.strictEqual(strong.strength, 'strong');

  const strong2 = RegisterValidation.assessPasswordStrength('Abcdefgh1!XYZ');
  assert.strictEqual(strong2.strength, 'strong');

  // Score is a number
  const result = RegisterValidation.assessPasswordStrength('Password1');
  assert(typeof result.score === 'number', 'score should be a number');
  assert(result.score >= 0, 'score should be non-negative');

  console.log('  assessPasswordStrength: PASS');
}

// --- validateRegistrationForm ---

function testValidateRegistrationForm() {
  // Valid form
  const validResult = RegisterValidation.validateRegistrationForm({
    username: 'Alice',
    email: 'alice@example.com',
    password: 'Password1',
  });
  assert.strictEqual(validResult.valid, true);
  assert.deepStrictEqual(validResult.errors, {});

  // All fields invalid
  const allInvalid = RegisterValidation.validateRegistrationForm({
    username: '',
    email: 'notanemail',
    password: 'weak',
  });
  assert.strictEqual(allInvalid.valid, false);
  assert(allInvalid.errors.username, 'Should have username error');
  assert(allInvalid.errors.email, 'Should have email error');
  assert(allInvalid.errors.password, 'Should have password error');

  // Only email invalid
  const emailInvalid = RegisterValidation.validateRegistrationForm({
    username: 'ValidUser',
    email: 'bademail',
    password: 'Password1',
  });
  assert.strictEqual(emailInvalid.valid, false);
  assert(emailInvalid.errors.email, 'Should have email error');
  assert(!emailInvalid.errors.username, 'Should not have username error');
  assert(!emailInvalid.errors.password, 'Should not have password error');

  console.log('  validateRegistrationForm: PASS');
}

// --- Run all tests ---

console.log('RegisterValidation tests:');
try {
  testValidateUsername();
  testValidateEmail();
  testValidatePassword();
  testAssessPasswordStrength();
  testValidateRegistrationForm();
  console.log('\nAll registerValidation tests passed.');
} catch (err) {
  console.error('\nTest FAILED:', err.message);
  process.exit(1);
}
