/**
 * Tests for Token Blacklist Utility
 * Tests token invalidation and blacklist management
 */

const assert = require('assert');

// Test counter
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.error(`  Error: ${err.message}`);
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
    console.error(`  Error: ${err.message}`);
    failed++;
  }
}

console.log('Running token blacklist tests...\n');

// ============================================
// Module Structure Tests
// ============================================

test('tokenBlacklist module exports all required functions', () => {
  const tokenBlacklist = require('../server/utils/tokenBlacklist');

  assert.strictEqual(typeof tokenBlacklist.addToBlacklist, 'function');
  assert.strictEqual(typeof tokenBlacklist.isBlacklisted, 'function');
  assert.strictEqual(typeof tokenBlacklist.removeFromBlacklist, 'function');
  assert.strictEqual(typeof tokenBlacklist.clearBlacklist, 'function');
  assert.strictEqual(typeof tokenBlacklist.getBlacklistSize, 'function');
  assert.strictEqual(typeof tokenBlacklist.cleanupExpiredTokens, 'function');
  assert.strictEqual(typeof tokenBlacklist.startCleanupInterval, 'function');
  assert.strictEqual(typeof tokenBlacklist.stopCleanupInterval, 'function');
  assert.strictEqual(typeof tokenBlacklist.reset, 'function');
  assert.strictEqual(typeof tokenBlacklist.getBlacklistedTokens, 'function');
});

// ============================================
// Add to Blacklist Tests
// ============================================

test('addToBlacklist adds token to blacklist', () => {
  const { addToBlacklist, isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const token = 'test-token-1';
  const futureExp = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

  addToBlacklist(token, futureExp);

  assert.strictEqual(isBlacklisted(token), true);
  reset();
});

test('addToBlacklist throws for invalid token ID', () => {
  const { addToBlacklist, reset } = require('../server/utils/tokenBlacklist');
  reset();

  assert.throws(() => addToBlacklist(null), /non-empty string/);
  assert.throws(() => addToBlacklist(''), /non-empty string/);
  assert.throws(() => addToBlacklist(123), /non-empty string/);
  reset();
});

test('addToBlacklist uses default expiration if not provided', () => {
  const { addToBlacklist, isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const token = 'test-token-default-exp';
  addToBlacklist(token); // No expiration provided

  assert.strictEqual(isBlacklisted(token), true);
  reset();
});

// ============================================
// Is Blacklisted Tests
// ============================================

test('isBlacklisted returns false for non-blacklisted token', () => {
  const { isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  assert.strictEqual(isBlacklisted('non-existent-token'), false);
  reset();
});

test('isBlacklisted returns false for invalid input', () => {
  const { isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  assert.strictEqual(isBlacklisted(null), false);
  assert.strictEqual(isBlacklisted(''), false);
  assert.strictEqual(isBlacklisted(123), false);
  reset();
});

test('isBlacklisted removes expired tokens and returns false', () => {
  const { addToBlacklist, isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const token = 'expired-token';
  const pastExp = Math.floor(Date.now() / 1000) - 10; // 10 seconds ago

  addToBlacklist(token, pastExp);

  // Token is expired, should return false and be removed
  assert.strictEqual(isBlacklisted(token), false);
  reset();
});

// ============================================
// Remove from Blacklist Tests
// ============================================

test('removeFromBlacklist removes token and returns true', () => {
  const { addToBlacklist, removeFromBlacklist, isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const token = 'token-to-remove';
  const futureExp = Math.floor(Date.now() / 1000) + 3600;

  addToBlacklist(token, futureExp);
  assert.strictEqual(isBlacklisted(token), true);

  const removed = removeFromBlacklist(token);
  assert.strictEqual(removed, true);
  assert.strictEqual(isBlacklisted(token), false);
  reset();
});

test('removeFromBlacklist returns false for non-existent token', () => {
  const { removeFromBlacklist, reset } = require('../server/utils/tokenBlacklist');
  reset();

  assert.strictEqual(removeFromBlacklist('non-existent'), false);
  reset();
});

// ============================================
// Clear Blacklist Tests
// ============================================

test('clearBlacklist removes all tokens', () => {
  const { addToBlacklist, clearBlacklist, getBlacklistSize, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  addToBlacklist('token1', futureExp);
  addToBlacklist('token2', futureExp);
  addToBlacklist('token3', futureExp);

  assert.strictEqual(getBlacklistSize(), 3);

  clearBlacklist();

  assert.strictEqual(getBlacklistSize(), 0);
  reset();
});

// ============================================
// Get Blacklist Size Tests
// ============================================

test('getBlacklistSize returns correct count', () => {
  const { addToBlacklist, getBlacklistSize, reset } = require('../server/utils/tokenBlacklist');
  reset();

  assert.strictEqual(getBlacklistSize(), 0);

  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  addToBlacklist('token1', futureExp);
  assert.strictEqual(getBlacklistSize(), 1);

  addToBlacklist('token2', futureExp);
  assert.strictEqual(getBlacklistSize(), 2);

  reset();
});

// ============================================
// Cleanup Expired Tokens Tests
// ============================================

test('cleanupExpiredTokens removes only expired tokens', () => {
  const { addToBlacklist, cleanupExpiredTokens, getBlacklistSize, isBlacklisted, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const pastExp = Math.floor(Date.now() / 1000) - 10;
  const futureExp = Math.floor(Date.now() / 1000) + 3600;

  addToBlacklist('expired1', pastExp);
  addToBlacklist('expired2', pastExp);
  addToBlacklist('valid1', futureExp);
  addToBlacklist('valid2', futureExp);

  assert.strictEqual(getBlacklistSize(), 4);

  const removed = cleanupExpiredTokens();
  assert.strictEqual(removed, 2);
  assert.strictEqual(getBlacklistSize(), 2);

  assert.strictEqual(isBlacklisted('valid1'), true);
  assert.strictEqual(isBlacklisted('valid2'), true);
  reset();
});

// ============================================
// Get Blacklisted Tokens Tests
// ============================================

test('getBlacklistedTokens returns all tokens with expiration', () => {
  const { addToBlacklist, getBlacklistedTokens, reset } = require('../server/utils/tokenBlacklist');
  reset();

  const exp1 = Math.floor(Date.now() / 1000) + 3600;
  const exp2 = Math.floor(Date.now() / 1000) + 7200;

  addToBlacklist('token1', exp1);
  addToBlacklist('token2', exp2);

  const tokens = getBlacklistedTokens();

  assert.strictEqual(tokens.length, 2);
  assert.ok(tokens.some(t => t.tokenId === 'token1' && t.expiresAt === exp1));
  assert.ok(tokens.some(t => t.tokenId === 'token2' && t.expiresAt === exp2));
  reset();
});

// ============================================
// Reset Tests
// ============================================

test('reset clears blacklist and stops cleanup interval', () => {
  const { addToBlacklist, getBlacklistSize, startCleanupInterval, reset } = require('../server/utils/tokenBlacklist');

  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  addToBlacklist('token1', futureExp);
  startCleanupInterval(60000);

  reset();

  assert.strictEqual(getBlacklistSize(), 0);
});

// ============================================
// Cleanup Interval Tests
// ============================================

test('startCleanupInterval and stopCleanupInterval work correctly', () => {
  const { startCleanupInterval, stopCleanupInterval, reset } = require('../server/utils/tokenBlacklist');
  reset();

  // Just ensure they don't throw
  startCleanupInterval(60000);
  stopCleanupInterval();

  reset();
});

// ============================================
// Summary
// ============================================

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
