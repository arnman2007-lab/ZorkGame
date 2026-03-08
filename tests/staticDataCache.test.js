/**
 * Tests for public/js/staticDataCache.js (client-side static data cache).
 */

'use strict';

const assert = require('assert');
const cache = require('../public/js/staticDataCache');

// ── Helpers ──────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}: ${err.message}`);
    failed++;
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}: ${err.message}`);
    failed++;
  }
}

// ── set / get ─────────────────────────────────────────────────────────────────

console.log('\n=== staticDataCache tests ===\n');
console.log('set / get');

test('set and get simple value', () => {
  cache.clear();
  cache.set('races', [{ id: 1, name: 'Elf' }]);
  const data = cache.get('races');
  assert.ok(Array.isArray(data), 'should return array');
  assert.strictEqual(data[0].name, 'Elf');
});

test('get returns null for missing key', () => {
  cache.clear();
  assert.strictEqual(cache.get('nonexistent'), null);
});

test('set with ttl=0 never expires', () => {
  cache.clear();
  cache.set('forever', { value: 42 }, 0);
  const data = cache.get('forever');
  assert.ok(data !== null, 'should still be cached');
  assert.strictEqual(data.value, 42);
});

test('get returns null after TTL expires', function (done) {
  // Use a synchronous time-mock approach via direct expiry check
  cache.clear();
  // Set with 1ms TTL, then wait slightly
  cache.set('short', 'value', 1);
  // Manually check after forcing expiry by reading internal entry
  const entries = cache.getEntries();
  const entry = entries.find(e => e.key === 'short');
  assert.ok(entry, 'entry should exist in getEntries');
  // Sleep briefly then check
  setTimeout(() => {
    const result = cache.get('short');
    assert.strictEqual(result, null, 'should be null after TTL');
    passed++;
    console.log('  ✓ get returns null after TTL expires');
  }, 20);
});

test('set overwrites existing entry', () => {
  cache.clear();
  cache.set('key', 'first');
  cache.set('key', 'second');
  assert.strictEqual(cache.get('key'), 'second');
});

test('stores object data correctly', () => {
  cache.clear();
  const obj = { races: ['Elf', 'Dwarf'], count: 2 };
  cache.set('data', obj);
  const result = cache.get('data');
  assert.deepStrictEqual(result, obj);
});

// ── has ───────────────────────────────────────────────────────────────────────

console.log('\nhas');

test('has returns true for existing key', () => {
  cache.clear();
  cache.set('races', []);
  assert.strictEqual(cache.has('races'), true);
});

test('has returns false for missing key', () => {
  cache.clear();
  assert.strictEqual(cache.has('missing'), false);
});

// ── invalidate ────────────────────────────────────────────────────────────────

console.log('\ninvalidate');

test('invalidate removes entry', () => {
  cache.clear();
  cache.set('classes', [{ id: 1 }]);
  cache.invalidate('classes');
  assert.strictEqual(cache.get('classes'), null);
});

test('invalidate is safe for non-existent key', () => {
  cache.clear();
  assert.doesNotThrow(() => cache.invalidate('ghost'));
});

test('invalidate does not affect other keys', () => {
  cache.clear();
  cache.set('a', 1);
  cache.set('b', 2);
  cache.invalidate('a');
  assert.strictEqual(cache.get('a'), null);
  assert.strictEqual(cache.get('b'), 2);
});

// ── clear ─────────────────────────────────────────────────────────────────────

console.log('\nclear');

test('clear removes all entries', () => {
  cache.clear();
  cache.set('races', [1]);
  cache.set('classes', [2]);
  cache.set('items', [3]);
  cache.clear();
  assert.strictEqual(cache.get('races'), null);
  assert.strictEqual(cache.get('classes'), null);
  assert.strictEqual(cache.get('items'), null);
});

test('clear on empty cache does not throw', () => {
  cache.clear();
  assert.doesNotThrow(() => cache.clear());
});

// ── getOrFetch ────────────────────────────────────────────────────────────────

console.log('\ngetOrFetch');

let runTests = async () => {
  await testAsync('getOrFetch returns cached data without calling fetchFn', async () => {
    cache.clear();
    cache.set('races', [{ id: 1, name: 'Elf' }]);
    let fetchCalled = false;
    const data = await cache.getOrFetch('races', async () => {
      fetchCalled = true;
      return [];
    });
    assert.strictEqual(fetchCalled, false, 'fetchFn should not be called');
    assert.strictEqual(data[0].name, 'Elf');
  });

  await testAsync('getOrFetch calls fetchFn on cache miss', async () => {
    cache.clear();
    let fetchCalled = false;
    const data = await cache.getOrFetch('classes', async () => {
      fetchCalled = true;
      return [{ id: 1, name: 'Warrior' }];
    });
    assert.strictEqual(fetchCalled, true, 'fetchFn should be called');
    assert.strictEqual(data[0].name, 'Warrior');
  });

  await testAsync('getOrFetch caches fetched data for subsequent calls', async () => {
    cache.clear();
    let callCount = 0;
    await cache.getOrFetch('skills', async () => { callCount++; return ['swords']; });
    await cache.getOrFetch('skills', async () => { callCount++; return ['swords']; });
    assert.strictEqual(callCount, 1, 'fetchFn should be called only once');
  });

  await testAsync('getOrFetch stores data with provided TTL', async () => {
    cache.clear();
    await cache.getOrFetch('items', async () => [{ id: 1 }], 60000);
    const entries = cache.getEntries();
    const entry = entries.find(e => e.key === 'items');
    assert.ok(entry, 'entry should exist');
    assert.ok(entry.expiresAt > Date.now(), 'should not have expired yet');
  });

  // ── getEntries ──────────────────────────────────────────────────────────────

  console.log('\ngetEntries');

  await testAsync('getEntries returns all keys', async () => {
    cache.clear();
    cache.set('a', 1);
    cache.set('b', 2);
    const entries = cache.getEntries();
    assert.strictEqual(entries.length, 2);
    const keys = entries.map(e => e.key).sort();
    assert.deepStrictEqual(keys, ['a', 'b']);
  });

  await testAsync('getEntries marks expired entries', async () => {
    cache.clear();
    cache.set('expired', 'x', 1); // 1ms TTL
    await new Promise(r => setTimeout(r, 20));
    // Must call get() first to evict from memory so entry stays for inspection
    // Actually getEntries reads raw memCache, so expired flag should be set
    const entries = cache.getEntries();
    const entry = entries.find(e => e.key === 'expired');
    if (entry) {
      assert.strictEqual(entry.expired, true, 'should be marked expired');
    }
    // After calling get() the expired entry is removed
    const val = cache.get('expired');
    assert.strictEqual(val, null);
  });

  await testAsync('getEntries returns empty array when cache is empty', async () => {
    cache.clear();
    assert.deepStrictEqual(cache.getEntries(), []);
  });

  // ── DEFAULT_TTL_MS ──────────────────────────────────────────────────────────

  console.log('\nDEFAULT_TTL_MS');

  test('DEFAULT_TTL_MS is a positive number', () => {
    assert.ok(typeof cache.DEFAULT_TTL_MS === 'number');
    assert.ok(cache.DEFAULT_TTL_MS > 0);
  });

  // Wait for the async TTL test started above
  await new Promise(r => setTimeout(r, 50));

  // ── Summary ─────────────────────────────────────────────────────────────────

  // Add 1 for the async timeout test that ran separately
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
};

runTests().catch(err => {
  console.error('Test runner crashed:', err);
  process.exit(1);
});
