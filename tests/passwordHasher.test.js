/**
 * Password Hasher Utility Tests
 */

const assert = require('assert');

// Import the password hasher utility
const passwordHasher = require('../server/utils/passwordHasher');

/**
 * Test runner
 */
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

async function runTests() {
  console.log('Testing Password Hasher Utility\n');

  // Reset configuration before tests
  passwordHasher.reset();

  // ============================================
  // Configuration Tests
  // ============================================
  console.log('--- Configuration ---');

  test('should have default salt rounds of 12', () => {
    assert.strictEqual(passwordHasher.getSaltRounds(), 12);
    assert.strictEqual(passwordHasher.DEFAULT_SALT_ROUNDS, 12);
  });

  test('should allow configuring salt rounds', () => {
    passwordHasher.configure({ saltRounds: 10 });
    assert.strictEqual(passwordHasher.getSaltRounds(), 10);
    passwordHasher.reset();
  });

  test('should reset to default salt rounds', () => {
    passwordHasher.configure({ saltRounds: 14 });
    assert.strictEqual(passwordHasher.getSaltRounds(), 14);
    passwordHasher.reset();
    assert.strictEqual(passwordHasher.getSaltRounds(), 12);
  });

  test('should throw error for invalid salt rounds (string)', () => {
    let threw = false;
    try {
      passwordHasher.configure({ saltRounds: 'invalid' });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('saltRounds must be a positive number'));
    }
    assert.ok(threw, 'Should have thrown an error');
    passwordHasher.reset();
  });

  test('should throw error for invalid salt rounds (zero)', () => {
    let threw = false;
    try {
      passwordHasher.configure({ saltRounds: 0 });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('saltRounds must be a positive number'));
    }
    assert.ok(threw, 'Should have thrown an error');
    passwordHasher.reset();
  });

  test('should throw error for invalid salt rounds (negative)', () => {
    let threw = false;
    try {
      passwordHasher.configure({ saltRounds: -5 });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('saltRounds must be a positive number'));
    }
    assert.ok(threw, 'Should have thrown an error');
    passwordHasher.reset();
  });

  // ============================================
  // hashPassword (async) Tests
  // ============================================
  console.log('\n--- hashPassword (async) ---');

  // Use lower salt rounds for faster tests
  passwordHasher.configure({ saltRounds: 4 });

  await asyncTest('should hash a password', async () => {
    const password = 'testPassword123';
    const hash = await passwordHasher.hashPassword(password);

    assert.ok(hash, 'Hash should be generated');
    assert.ok(typeof hash === 'string', 'Hash should be a string');
    assert.ok(hash.startsWith('$2'), 'Hash should be a bcrypt hash');
    assert.ok(hash.length > 50, 'Hash should be at least 50 characters');
    assert.notStrictEqual(hash, password, 'Hash should not equal password');
  });

  await asyncTest('should generate different hashes for the same password', async () => {
    const password = 'testPassword123';
    const hash1 = await passwordHasher.hashPassword(password);
    const hash2 = await passwordHasher.hashPassword(password);

    assert.notStrictEqual(hash1, hash2, 'Hashes should be different due to salt');
  });

  await asyncTest('should throw error for empty password', async () => {
    let threw = false;
    try {
      await passwordHasher.hashPassword('');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for null password', async () => {
    let threw = false;
    try {
      await passwordHasher.hashPassword(null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for undefined password', async () => {
    let threw = false;
    try {
      await passwordHasher.hashPassword(undefined);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for non-string password', async () => {
    let threw = false;
    try {
      await passwordHasher.hashPassword(12345);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should hash passwords with special characters', async () => {
    const password = 'P@$$w0rd!#$%^&*()';
    const hash = await passwordHasher.hashPassword(password);

    assert.ok(hash, 'Hash should be generated for special characters');
    const isValid = await passwordHasher.verifyPassword(password, hash);
    assert.strictEqual(isValid, true);
  });

  await asyncTest('should hash very long passwords', async () => {
    const password = 'a'.repeat(100);
    const hash = await passwordHasher.hashPassword(password);

    assert.ok(hash, 'Hash should be generated for long password');
    const isValid = await passwordHasher.verifyPassword(password, hash);
    assert.strictEqual(isValid, true);
  });

  await asyncTest('should hash passwords with unicode characters', async () => {
    const password = 'пароль密码パスワード';
    const hash = await passwordHasher.hashPassword(password);

    assert.ok(hash, 'Hash should be generated for unicode');
    const isValid = await passwordHasher.verifyPassword(password, hash);
    assert.strictEqual(isValid, true);
  });

  // ============================================
  // hashPasswordSync Tests
  // ============================================
  console.log('\n--- hashPasswordSync ---');

  test('should hash a password synchronously', () => {
    const password = 'testPassword123';
    const hash = passwordHasher.hashPasswordSync(password);

    assert.ok(hash, 'Hash should be generated');
    assert.ok(hash.startsWith('$2'), 'Hash should be a bcrypt hash');
  });

  test('should throw error for empty password (sync)', () => {
    let threw = false;
    try {
      passwordHasher.hashPasswordSync('');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for null password (sync)', () => {
    let threw = false;
    try {
      passwordHasher.hashPasswordSync(null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  // ============================================
  // verifyPassword (async) Tests
  // ============================================
  console.log('\n--- verifyPassword (async) ---');

  await asyncTest('should verify correct password', async () => {
    const password = 'testPassword123';
    const hash = await passwordHasher.hashPassword(password);
    const isValid = await passwordHasher.verifyPassword(password, hash);

    assert.strictEqual(isValid, true);
  });

  await asyncTest('should reject incorrect password', async () => {
    const password = 'testPassword123';
    const hash = await passwordHasher.hashPassword(password);
    const isValid = await passwordHasher.verifyPassword('wrongPassword', hash);

    assert.strictEqual(isValid, false);
  });

  await asyncTest('should be case sensitive', async () => {
    const password = 'TestPassword123';
    const hash = await passwordHasher.hashPassword(password);

    const isValidSameCase = await passwordHasher.verifyPassword(password, hash);
    const isValidDifferentCase = await passwordHasher.verifyPassword('testpassword123', hash);

    assert.strictEqual(isValidSameCase, true);
    assert.strictEqual(isValidDifferentCase, false);
  });

  await asyncTest('should throw error for empty password in verify', async () => {
    const hash = await passwordHasher.hashPassword('testPassword123');
    let threw = false;
    try {
      await passwordHasher.verifyPassword('', hash);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for null password in verify', async () => {
    const hash = await passwordHasher.hashPassword('testPassword123');
    let threw = false;
    try {
      await passwordHasher.verifyPassword(null, hash);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for empty hash', async () => {
    let threw = false;
    try {
      await passwordHasher.verifyPassword('testPassword123', '');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Hash must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw error for null hash', async () => {
    let threw = false;
    try {
      await passwordHasher.verifyPassword('testPassword123', null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Hash must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should return false for invalid hash format', async () => {
    const isValid = await passwordHasher.verifyPassword('testPassword123', 'not-a-valid-hash');
    assert.strictEqual(isValid, false);
  });

  // ============================================
  // verifyPasswordSync Tests
  // ============================================
  console.log('\n--- verifyPasswordSync ---');

  test('should verify correct password synchronously', () => {
    const password = 'testPassword123';
    const hash = passwordHasher.hashPasswordSync(password);
    const isValid = passwordHasher.verifyPasswordSync(password, hash);

    assert.strictEqual(isValid, true);
  });

  test('should reject incorrect password synchronously', () => {
    const password = 'testPassword123';
    const hash = passwordHasher.hashPasswordSync(password);
    const isValid = passwordHasher.verifyPasswordSync('wrongPassword', hash);

    assert.strictEqual(isValid, false);
  });

  test('should throw error for empty password in verifySync', () => {
    const hash = passwordHasher.hashPasswordSync('testPassword123');
    let threw = false;
    try {
      passwordHasher.verifyPasswordSync('', hash);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Password must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should return false for invalid hash format in verifySync', () => {
    const isValid = passwordHasher.verifyPasswordSync('testPassword123', 'not-a-valid-hash');
    assert.strictEqual(isValid, false);
  });

  // ============================================
  // needsRehash Tests
  // ============================================
  console.log('\n--- needsRehash ---');

  await asyncTest('should return false for hash with current salt rounds', async () => {
    const hash = await passwordHasher.hashPassword('testPassword123');
    const needsRehash = passwordHasher.needsRehash(hash);

    assert.strictEqual(needsRehash, false);
  });

  await asyncTest('should return true for hash with lower salt rounds', async () => {
    // Create hash with current low salt rounds (4)
    const hash = await passwordHasher.hashPassword('testPassword123');

    // Increase salt rounds
    passwordHasher.configure({ saltRounds: 12 });
    const needsRehash = passwordHasher.needsRehash(hash);

    assert.strictEqual(needsRehash, true);

    // Reset for remaining tests
    passwordHasher.configure({ saltRounds: 4 });
  });

  test('should return true for null hash in needsRehash', () => {
    const needsRehash = passwordHasher.needsRehash(null);
    assert.strictEqual(needsRehash, true);
  });

  test('should return true for empty hash in needsRehash', () => {
    const needsRehash = passwordHasher.needsRehash('');
    assert.strictEqual(needsRehash, true);
  });

  test('should return true for invalid hash format in needsRehash', () => {
    const needsRehash = passwordHasher.needsRehash('not-a-valid-hash');
    assert.strictEqual(needsRehash, true);
  });

  // ============================================
  // validatePassword Tests
  // ============================================
  console.log('\n--- validatePassword ---');

  test('should pass for valid password meeting default requirements', () => {
    const result = passwordHasher.validatePassword('testPassword123');
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.errors, []);
  });

  test('should fail for short password', () => {
    const result = passwordHasher.validatePassword('short');
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('at least 8 characters')));
  });

  test('should fail for long password', () => {
    const result = passwordHasher.validatePassword('a'.repeat(129));
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('at most 128 characters')));
  });

  test('should fail for null password in validate', () => {
    const result = passwordHasher.validatePassword(null);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('required')));
  });

  test('should fail for empty password in validate', () => {
    const result = passwordHasher.validatePassword('');
    assert.strictEqual(result.valid, false);
    // Empty string is falsy, so it triggers 'required' error
    assert.ok(result.errors.some(e => e.includes('required')));
  });

  test('should respect custom minLength', () => {
    const result = passwordHasher.validatePassword('abc', { minLength: 3 });
    assert.strictEqual(result.valid, true);
  });

  test('should respect custom maxLength', () => {
    const result = passwordHasher.validatePassword('abcdefghij', { maxLength: 5 });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('at most 5 characters')));
  });

  test('should enforce uppercase requirement', () => {
    const result = passwordHasher.validatePassword('testpassword123', { requireUppercase: true });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('uppercase')));

    const result2 = passwordHasher.validatePassword('testPassword123', { requireUppercase: true });
    assert.strictEqual(result2.valid, true);
  });

  test('should enforce lowercase requirement', () => {
    const result = passwordHasher.validatePassword('TESTPASSWORD123', { requireLowercase: true });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('lowercase')));

    const result2 = passwordHasher.validatePassword('TESTpassword123', { requireLowercase: true });
    assert.strictEqual(result2.valid, true);
  });

  test('should enforce number requirement', () => {
    const result = passwordHasher.validatePassword('testPassword', { requireNumber: true });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('number')));

    const result2 = passwordHasher.validatePassword('testPassword1', { requireNumber: true });
    assert.strictEqual(result2.valid, true);
  });

  test('should enforce special character requirement', () => {
    const result = passwordHasher.validatePassword('testPassword123', { requireSpecial: true });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('special character')));

    const result2 = passwordHasher.validatePassword('testPassword123!', { requireSpecial: true });
    assert.strictEqual(result2.valid, true);
  });

  test('should collect multiple validation errors', () => {
    const result = passwordHasher.validatePassword('abc', {
      minLength: 8,
      requireUppercase: true,
      requireNumber: true,
      requireSpecial: true
    });

    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.length >= 3);
  });

  // ============================================
  // Module Exports Tests
  // ============================================
  console.log('\n--- Module Exports ---');

  test('should export all expected functions', () => {
    assert.ok(typeof passwordHasher.configure === 'function');
    assert.ok(typeof passwordHasher.reset === 'function');
    assert.ok(typeof passwordHasher.getSaltRounds === 'function');
    assert.ok(typeof passwordHasher.hashPassword === 'function');
    assert.ok(typeof passwordHasher.verifyPassword === 'function');
    assert.ok(typeof passwordHasher.hashPasswordSync === 'function');
    assert.ok(typeof passwordHasher.verifyPasswordSync === 'function');
    assert.ok(typeof passwordHasher.needsRehash === 'function');
    assert.ok(typeof passwordHasher.validatePassword === 'function');
  });

  test('should export DEFAULT_SALT_ROUNDS constant', () => {
    assert.ok(typeof passwordHasher.DEFAULT_SALT_ROUNDS === 'number');
    assert.strictEqual(passwordHasher.DEFAULT_SALT_ROUNDS, 12);
  });

  // Reset configuration at the end
  passwordHasher.reset();

  // ============================================
  // Summary
  // ============================================
  console.log('\n' + '='.repeat(50));
  console.log(`Tests completed: ${passed + failed}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log('='.repeat(50));

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
