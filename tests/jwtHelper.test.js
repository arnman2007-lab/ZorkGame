/**
 * JWT Helper Utility Tests
 */

const assert = require('assert');

// Import the JWT helper utility
const jwtHelper = require('../server/utils/jwtHelper');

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

// Test secret for testing
const TEST_SECRET = 'test-secret-key-for-jwt-testing-12345';

async function runTests() {
  console.log('Testing JWT Helper Utility\n');

  // Reset configuration before tests
  jwtHelper.reset();

  // ============================================
  // Configuration Tests
  // ============================================
  console.log('--- Configuration ---');

  test('should have default values', () => {
    const config = jwtHelper.getConfig();
    assert.strictEqual(config.expiresIn, '24h');
    assert.strictEqual(config.algorithm, 'HS256');
    assert.strictEqual(config.issuer, 'zork-mmorpg');
    assert.strictEqual(config.hasSecret, false);
  });

  test('should export default constants', () => {
    assert.strictEqual(jwtHelper.DEFAULT_EXPIRES_IN, '24h');
    assert.strictEqual(jwtHelper.DEFAULT_ALGORITHM, 'HS256');
  });

  test('should report not configured when no secret is set', () => {
    jwtHelper.reset();
    assert.strictEqual(jwtHelper.isConfigured(), false);
  });

  test('should allow configuring secret', () => {
    jwtHelper.configure({ secret: TEST_SECRET });
    assert.strictEqual(jwtHelper.isConfigured(), true);
    assert.strictEqual(jwtHelper.getConfig().hasSecret, true);
    jwtHelper.reset();
  });

  test('should allow configuring expiresIn', () => {
    jwtHelper.configure({ expiresIn: '7d' });
    assert.strictEqual(jwtHelper.getConfig().expiresIn, '7d');
    jwtHelper.reset();
  });

  test('should allow configuring algorithm', () => {
    jwtHelper.configure({ algorithm: 'HS384' });
    assert.strictEqual(jwtHelper.getConfig().algorithm, 'HS384');
    jwtHelper.reset();
  });

  test('should allow configuring issuer', () => {
    jwtHelper.configure({ issuer: 'custom-issuer' });
    assert.strictEqual(jwtHelper.getConfig().issuer, 'custom-issuer');
    jwtHelper.reset();
  });

  test('should throw error for invalid secret (empty string)', () => {
    let threw = false;
    try {
      jwtHelper.configure({ secret: '' });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Secret must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
    jwtHelper.reset();
  });

  test('should throw error for invalid secret (non-string)', () => {
    let threw = false;
    try {
      jwtHelper.configure({ secret: 12345 });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Secret must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
    jwtHelper.reset();
  });

  test('should throw error for invalid expiresIn (empty string)', () => {
    let threw = false;
    try {
      jwtHelper.configure({ expiresIn: '' });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('expiresIn must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
    jwtHelper.reset();
  });

  test('should reset to default values', () => {
    jwtHelper.configure({ secret: TEST_SECRET, expiresIn: '7d', issuer: 'test' });
    jwtHelper.reset();
    const config = jwtHelper.getConfig();
    assert.strictEqual(config.expiresIn, '24h');
    assert.strictEqual(config.issuer, 'zork-mmorpg');
    assert.strictEqual(config.hasSecret, false);
  });

  // ============================================
  // Token Generation Tests
  // ============================================
  console.log('\n--- generateToken ---');

  // Configure with test secret for token tests
  jwtHelper.configure({ secret: TEST_SECRET });

  test('should generate a token', () => {
    const payload = { userId: 1, username: 'testuser' };
    const token = jwtHelper.generateToken(payload);

    assert.ok(token, 'Token should be generated');
    assert.ok(typeof token === 'string', 'Token should be a string');
    assert.ok(token.includes('.'), 'Token should have JWT format');

    const parts = token.split('.');
    assert.strictEqual(parts.length, 3, 'Token should have 3 parts');
  });

  test('should throw error when secret is not configured', () => {
    jwtHelper.reset();
    let threw = false;
    try {
      jwtHelper.generateToken({ userId: 1 });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('JWT secret is not configured'));
    }
    assert.ok(threw, 'Should have thrown an error');
    jwtHelper.configure({ secret: TEST_SECRET });
  });

  test('should throw error for null payload', () => {
    let threw = false;
    try {
      jwtHelper.generateToken(null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Payload must be a non-null object'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for undefined payload', () => {
    let threw = false;
    try {
      jwtHelper.generateToken(undefined);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Payload must be a non-null object'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for array payload', () => {
    let threw = false;
    try {
      jwtHelper.generateToken([1, 2, 3]);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Payload must be a non-null object'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for string payload', () => {
    let threw = false;
    try {
      jwtHelper.generateToken('string payload');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Payload must be a non-null object'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should allow custom expiresIn per token', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateToken(payload, { expiresIn: '1h' });

    assert.ok(token, 'Token should be generated');

    const decoded = jwtHelper.decodeToken(token);
    assert.ok(decoded.exp, 'Token should have expiration');
  });

  test('should allow subject option', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateToken(payload, { subject: '123' });

    const decoded = jwtHelper.decodeToken(token);
    assert.strictEqual(decoded.sub, '123');
  });

  // ============================================
  // Token Verification Tests
  // ============================================
  console.log('\n--- verifyToken ---');

  test('should verify a valid token', () => {
    const payload = { userId: 1, username: 'testuser' };
    const token = jwtHelper.generateToken(payload);

    const decoded = jwtHelper.verifyToken(token);

    assert.strictEqual(decoded.userId, 1);
    assert.strictEqual(decoded.username, 'testuser');
    assert.ok(decoded.iat, 'Token should have issued at');
    assert.ok(decoded.exp, 'Token should have expiration');
    assert.strictEqual(decoded.iss, 'zork-mmorpg');
  });

  test('should throw error for invalid token', () => {
    let threw = false;
    try {
      jwtHelper.verifyToken('invalid.token.here');
    } catch (err) {
      threw = true;
      assert.strictEqual(err.code, 'INVALID_TOKEN');
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for empty token', () => {
    let threw = false;
    try {
      jwtHelper.verifyToken('');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Token must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for null token', () => {
    let threw = false;
    try {
      jwtHelper.verifyToken(null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Token must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for tampered token', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateToken(payload);

    // Tamper with the token
    const parts = token.split('.');
    parts[1] = parts[1] + 'tampered';
    const tamperedToken = parts.join('.');

    let threw = false;
    try {
      jwtHelper.verifyToken(tamperedToken);
    } catch (err) {
      threw = true;
      assert.strictEqual(err.code, 'INVALID_TOKEN');
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for token signed with different secret', () => {
    // Generate token with different secret
    jwtHelper.configure({ secret: 'different-secret' });
    const token = jwtHelper.generateToken({ userId: 1 });

    // Reset to original secret
    jwtHelper.configure({ secret: TEST_SECRET });

    let threw = false;
    try {
      jwtHelper.verifyToken(token);
    } catch (err) {
      threw = true;
      assert.strictEqual(err.code, 'INVALID_TOKEN');
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should throw TOKEN_EXPIRED for expired token', async () => {
    // Generate token with very short expiration
    const token = jwtHelper.generateToken({ userId: 1 }, { expiresIn: '1ms' });

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    let threw = false;
    try {
      jwtHelper.verifyToken(token);
    } catch (err) {
      threw = true;
      assert.strictEqual(err.code, 'TOKEN_EXPIRED');
      assert.ok(err.expiredAt instanceof Date);
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  await asyncTest('should allow ignoring expiration', async () => {
    // Generate token with very short expiration
    const token = jwtHelper.generateToken({ userId: 1 }, { expiresIn: '1ms' });

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 10));

    // Should not throw with ignoreExpiration
    const decoded = jwtHelper.verifyToken(token, { ignoreExpiration: true });
    assert.strictEqual(decoded.userId, 1);
  });

  // ============================================
  // Token Decode Tests
  // ============================================
  console.log('\n--- decodeToken ---');

  test('should decode a token without verification', () => {
    const payload = { userId: 1, username: 'testuser' };
    const token = jwtHelper.generateToken(payload);

    const decoded = jwtHelper.decodeToken(token);

    assert.strictEqual(decoded.userId, 1);
    assert.strictEqual(decoded.username, 'testuser');
  });

  test('should decode a token with complete option', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateToken(payload);

    const decoded = jwtHelper.decodeToken(token, { complete: true });

    assert.ok(decoded.header, 'Should have header');
    assert.ok(decoded.payload, 'Should have payload');
    assert.ok(decoded.signature, 'Should have signature');
    assert.strictEqual(decoded.header.alg, 'HS256');
    assert.strictEqual(decoded.payload.userId, 1);
  });

  test('should decode a token signed with different secret', () => {
    // Generate token with different secret
    jwtHelper.configure({ secret: 'different-secret' });
    const token = jwtHelper.generateToken({ userId: 1 });
    jwtHelper.configure({ secret: TEST_SECRET });

    // Decode should work (no verification)
    const decoded = jwtHelper.decodeToken(token);
    assert.strictEqual(decoded.userId, 1);
  });

  test('should throw error for invalid token format in decode', () => {
    let threw = false;
    try {
      jwtHelper.decodeToken('not-a-valid-token');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Invalid token format'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for empty token in decode', () => {
    let threw = false;
    try {
      jwtHelper.decodeToken('');
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Token must be a non-empty string'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  // ============================================
  // isTokenExpired Tests
  // ============================================
  console.log('\n--- isTokenExpired ---');

  test('should return not expired for valid token', () => {
    const token = jwtHelper.generateToken({ userId: 1 });

    const result = jwtHelper.isTokenExpired(token);

    assert.strictEqual(result.expired, false);
    assert.ok(result.expiresAt instanceof Date);
    assert.strictEqual(result.error, null);
  });

  test('should return expired for expired token', async () => {
    const token = jwtHelper.generateToken({ userId: 1 }, { expiresIn: '1ms' });

    await new Promise(resolve => setTimeout(resolve, 10));

    const result = jwtHelper.isTokenExpired(token);

    assert.strictEqual(result.expired, true);
    assert.ok(result.expiresAt instanceof Date);
    assert.strictEqual(result.error, null);
  });

  test('should return error for invalid token', () => {
    const result = jwtHelper.isTokenExpired('invalid-token');

    assert.strictEqual(result.expired, true);
    assert.strictEqual(result.expiresAt, null);
    assert.ok(result.error);
  });

  test('should return error for null token', () => {
    const result = jwtHelper.isTokenExpired(null);

    assert.strictEqual(result.expired, true);
    assert.strictEqual(result.expiresAt, null);
    assert.strictEqual(result.error, 'Invalid token');
  });

  test('should return error for empty token', () => {
    const result = jwtHelper.isTokenExpired('');

    assert.strictEqual(result.expired, true);
    assert.strictEqual(result.expiresAt, null);
    assert.strictEqual(result.error, 'Invalid token');
  });

  // ============================================
  // generateUserToken Tests
  // ============================================
  console.log('\n--- generateUserToken ---');

  test('should generate a token for a user', () => {
    const user = { id: 1, username: 'testuser', email: 'test@example.com' };
    const token = jwtHelper.generateUserToken(user);

    assert.ok(token, 'Token should be generated');

    const decoded = jwtHelper.verifyToken(token);
    assert.strictEqual(decoded.userId, 1);
    assert.strictEqual(decoded.username, 'testuser');
    assert.strictEqual(decoded.email, 'test@example.com');
    assert.strictEqual(decoded.sub, '1');
  });

  test('should generate a token without email', () => {
    const user = { id: 1, username: 'testuser' };
    const token = jwtHelper.generateUserToken(user);

    const decoded = jwtHelper.verifyToken(token);
    assert.strictEqual(decoded.userId, 1);
    assert.strictEqual(decoded.username, 'testuser');
    assert.strictEqual(decoded.email, undefined);
  });

  test('should include additional claims', () => {
    const user = { id: 1, username: 'testuser' };
    const token = jwtHelper.generateUserToken(user, {
      additionalClaims: { role: 'admin', permissions: ['read', 'write'] }
    });

    const decoded = jwtHelper.verifyToken(token);
    assert.strictEqual(decoded.role, 'admin');
    assert.deepStrictEqual(decoded.permissions, ['read', 'write']);
  });

  test('should throw error for null user', () => {
    let threw = false;
    try {
      jwtHelper.generateUserToken(null);
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('User must be a non-null object'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for user without id', () => {
    let threw = false;
    try {
      jwtHelper.generateUserToken({ username: 'testuser' });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('User must have an id'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  test('should throw error for user without username', () => {
    let threw = false;
    try {
      jwtHelper.generateUserToken({ id: 1 });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('User must have a username'));
    }
    assert.ok(threw, 'Should have thrown an error');
  });

  // ============================================
  // generateRefreshToken Tests
  // ============================================
  console.log('\n--- generateRefreshToken ---');

  test('should generate a refresh token with longer expiration', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateRefreshToken(payload);

    assert.ok(token, 'Token should be generated');

    const decoded = jwtHelper.decodeToken(token);
    // 7 days = 604800 seconds
    // Check that exp - iat is approximately 7 days
    const duration = decoded.exp - decoded.iat;
    assert.ok(duration > 86400 * 6, 'Refresh token should have long expiration');
  });

  test('should allow custom expiration for refresh token', () => {
    const payload = { userId: 1 };
    const token = jwtHelper.generateRefreshToken(payload, { expiresIn: '30d' });

    const decoded = jwtHelper.decodeToken(token);
    const duration = decoded.exp - decoded.iat;
    assert.ok(duration > 86400 * 28, 'Custom expiration should be respected');
  });

  // ============================================
  // extractTokenFromHeader Tests
  // ============================================
  console.log('\n--- extractTokenFromHeader ---');

  test('should extract token from Bearer header', () => {
    const token = jwtHelper.generateToken({ userId: 1 });
    const header = `Bearer ${token}`;

    const extracted = jwtHelper.extractTokenFromHeader(header);

    assert.strictEqual(extracted, token);
  });

  test('should extract raw token', () => {
    const token = jwtHelper.generateToken({ userId: 1 });

    const extracted = jwtHelper.extractTokenFromHeader(token);

    assert.strictEqual(extracted, token);
  });

  test('should return null for invalid header', () => {
    const extracted = jwtHelper.extractTokenFromHeader('InvalidHeader');

    assert.strictEqual(extracted, null);
  });

  test('should return null for null header', () => {
    const extracted = jwtHelper.extractTokenFromHeader(null);

    assert.strictEqual(extracted, null);
  });

  test('should return null for empty header', () => {
    const extracted = jwtHelper.extractTokenFromHeader('');

    assert.strictEqual(extracted, null);
  });

  test('should return null for non-string header', () => {
    const extracted = jwtHelper.extractTokenFromHeader(12345);

    assert.strictEqual(extracted, null);
  });

  // ============================================
  // Module Exports Tests
  // ============================================
  console.log('\n--- Module Exports ---');

  test('should export all expected functions', () => {
    assert.ok(typeof jwtHelper.configure === 'function');
    assert.ok(typeof jwtHelper.reset === 'function');
    assert.ok(typeof jwtHelper.getConfig === 'function');
    assert.ok(typeof jwtHelper.isConfigured === 'function');
    assert.ok(typeof jwtHelper.generateToken === 'function');
    assert.ok(typeof jwtHelper.generateUserToken === 'function');
    assert.ok(typeof jwtHelper.generateRefreshToken === 'function');
    assert.ok(typeof jwtHelper.verifyToken === 'function');
    assert.ok(typeof jwtHelper.decodeToken === 'function');
    assert.ok(typeof jwtHelper.isTokenExpired === 'function');
    assert.ok(typeof jwtHelper.extractTokenFromHeader === 'function');
  });

  test('should export constants', () => {
    assert.ok(typeof jwtHelper.DEFAULT_EXPIRES_IN === 'string');
    assert.ok(typeof jwtHelper.DEFAULT_ALGORITHM === 'string');
  });

  // Reset configuration at the end
  jwtHelper.reset();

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
