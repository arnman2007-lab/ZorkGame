/**
 * Tests for database query caching layer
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

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertType(value, type, message) {
  if (typeof value !== type) {
    throw new Error(`${message}: expected type ${type}, got ${typeof value}`);
  }
}

function assertDefined(value, message) {
  if (value === undefined || value === null) {
    throw new Error(`${message}: value is ${value}`);
  }
}

const { QueryCache, defaultCache, cachedQuery } = require('../server/utils/queryCache');

console.log('\n=== QueryCache Tests ===\n');

// ── Module exports ──────────────────────────────────────────────────────────

console.log('Module Structure Tests:');

test('exports QueryCache class', () => {
  assertType(QueryCache, 'function', 'QueryCache');
});

test('exports defaultCache instance', () => {
  assertDefined(defaultCache, 'defaultCache');
  assertType(defaultCache.get, 'function', 'defaultCache.get');
});

test('exports cachedQuery function', () => {
  assertType(cachedQuery, 'function', 'cachedQuery');
});

// ── QueryCache class ────────────────────────────────────────────────────────

console.log('\nQueryCache Instance Tests:');

test('new QueryCache() has default TTL and maxSize', () => {
  const cache = new QueryCache();
  assertType(cache.ttl, 'number', 'ttl');
  assertType(cache.maxSize, 'number', 'maxSize');
});

test('new QueryCache() accepts custom options', () => {
  const cache = new QueryCache({ ttl: 5000, maxSize: 10 });
  assertEqual(cache.ttl, 5000, 'custom ttl');
  assertEqual(cache.maxSize, 10, 'custom maxSize');
});

test('get() returns undefined on cache miss', () => {
  const cache = new QueryCache();
  const result = cache.get('SELECT 1', []);
  assertEqual(result, undefined, 'miss returns undefined');
});

test('set() then get() returns cached value', () => {
  const cache = new QueryCache();
  cache.set('SELECT 1', [], [{ id: 1 }]);
  const result = cache.get('SELECT 1', []);
  assertDefined(result, 'cached value');
  assertEqual(result[0].id, 1, 'cached row id');
});

test('cache key differentiates params', () => {
  const cache = new QueryCache();
  cache.set('SELECT * FROM users WHERE id=?', [1], [{ id: 1, name: 'Alice' }]);
  cache.set('SELECT * FROM users WHERE id=?', [2], [{ id: 2, name: 'Bob' }]);
  const r1 = cache.get('SELECT * FROM users WHERE id=?', [1]);
  const r2 = cache.get('SELECT * FROM users WHERE id=?', [2]);
  assertEqual(r1[0].name, 'Alice', 'row for id=1');
  assertEqual(r2[0].name, 'Bob', 'row for id=2');
});

test('expired entries return undefined', () => {
  const cache = new QueryCache({ ttl: 1 }); // 1ms TTL
  cache.set('SELECT 1', [], [{ val: 1 }]);
  // Wait long enough for entry to expire (spin)
  const start = Date.now();
  while (Date.now() - start < 5) { /* spin */ }
  const result = cache.get('SELECT 1', []);
  assertEqual(result, undefined, 'expired entry returns undefined');
});

test('per-entry TTL override works', () => {
  const cache = new QueryCache({ ttl: 60000 });
  cache.set('SELECT 1', [], [{ val: 1 }], 1); // 1ms override
  const start = Date.now();
  while (Date.now() - start < 5) { /* spin */ }
  const result = cache.get('SELECT 1', []);
  assertEqual(result, undefined, 'per-entry TTL expired');
});

test('invalidate() removes a specific entry', () => {
  const cache = new QueryCache();
  cache.set('SELECT 1', [], [{ val: 1 }]);
  cache.invalidate('SELECT 1', []);
  assertEqual(cache.get('SELECT 1', []), undefined, 'entry removed');
});

test('invalidateByPattern() removes matching entries', () => {
  const cache = new QueryCache();
  cache.set('SELECT * FROM users', [], []);
  cache.set('SELECT * FROM characters WHERE user_id=?', [5], []);
  cache.set('SELECT * FROM items', [], []);
  const removed = cache.invalidateByPattern('users');
  assertEqual(removed, 1, 'one users entry removed');
  assertEqual(cache.get('SELECT * FROM items', []) !== undefined, true, 'items entry untouched');
});

test('flush() clears all entries and returns count', () => {
  const cache = new QueryCache();
  cache.set('SELECT 1', [], []);
  cache.set('SELECT 2', [], []);
  const cleared = cache.flush();
  assertEqual(cleared, 2, 'flushed 2 entries');
  assertEqual(cache.getStats().size, 0, 'cache is empty');
});

test('prune() removes only expired entries', () => {
  const cache = new QueryCache({ ttl: 60000 });
  cache.set('SELECT long', [], [], 60000);  // not expired
  cache.set('SELECT short', [], [], 1);     // will expire fast
  const start = Date.now();
  while (Date.now() - start < 5) { /* spin */ }
  const pruned = cache.prune();
  assertEqual(pruned, 1, 'one expired entry pruned');
  assertDefined(cache.get('SELECT long', []), 'long-lived entry still present');
});

// ── Stats ───────────────────────────────────────────────────────────────────

console.log('\nStats Tests:');

test('getStats() returns correct structure', () => {
  const cache = new QueryCache();
  const stats = cache.getStats();
  assertType(stats.size, 'number', 'size');
  assertType(stats.hits, 'number', 'hits');
  assertType(stats.misses, 'number', 'misses');
  assertType(stats.evictions, 'number', 'evictions');
  assertType(stats.hitRate, 'number', 'hitRate');
});

test('stats track hits and misses', () => {
  const cache = new QueryCache();
  cache.get('SELECT 1', []);  // miss
  cache.set('SELECT 1', [], [{ v: 1 }]);
  cache.get('SELECT 1', []);  // hit
  const stats = cache.getStats();
  assertEqual(stats.hits, 1, 'one hit');
  assertEqual(stats.misses, 1, 'one miss');
});

test('hitRate is 0 with no queries', () => {
  const cache = new QueryCache();
  assertEqual(cache.getStats().hitRate, 0, 'hitRate 0 when no queries');
});

test('resetStats() zeroes counters', () => {
  const cache = new QueryCache();
  cache.get('SELECT 1', []);
  cache.resetStats();
  const stats = cache.getStats();
  assertEqual(stats.hits, 0, 'hits reset');
  assertEqual(stats.misses, 0, 'misses reset');
});

// ── LRU eviction ────────────────────────────────────────────────────────────

console.log('\nEviction Tests:');

test('evicts oldest entry when maxSize reached', () => {
  const cache = new QueryCache({ maxSize: 3, ttl: 60000 });
  cache.set('Q1', [], ['r1']);
  cache.set('Q2', [], ['r2']);
  cache.set('Q3', [], ['r3']);
  cache.set('Q4', [], ['r4']); // should evict Q1
  assertEqual(cache.getStats().size, 3, 'size capped at 3');
  assertEqual(cache.getStats().evictions, 1, '1 eviction');
  assertEqual(cache.get('Q1', []), undefined, 'Q1 was evicted');
  assertDefined(cache.get('Q4', []), 'Q4 present');
});

// ── cachedQuery helper ───────────────────────────────────────────────────────

console.log('\ncachedQuery Tests:');

(async () => {
  await asyncTest('cachedQuery calls queryFn on miss', async () => {
    const cache = new QueryCache();
    let callCount = 0;
    const fakeQuery = async (sql, params) => {
      callCount++;
      return [{ result: 42 }];
    };
    await cachedQuery(fakeQuery, 'SELECT 42', [], { cache });
    assertEqual(callCount, 1, 'queryFn called once');
  });

  await asyncTest('cachedQuery returns cached value on second call', async () => {
    const cache = new QueryCache();
    let callCount = 0;
    const fakeQuery = async () => {
      callCount++;
      return [{ result: 99 }];
    };
    const r1 = await cachedQuery(fakeQuery, 'SELECT 99', [], { cache });
    const r2 = await cachedQuery(fakeQuery, 'SELECT 99', [], { cache });
    assertEqual(callCount, 1, 'queryFn called only once');
    assertEqual(r1[0].result, r2[0].result, 'both calls return same result');
  });

  await asyncTest('cachedQuery uses defaultCache when no cache option given', async () => {
    defaultCache.flush();
    let callCount = 0;
    const fakeQuery = async () => {
      callCount++;
      return [{ x: 1 }];
    };
    await cachedQuery(fakeQuery, 'SELECT x', []);
    await cachedQuery(fakeQuery, 'SELECT x', []);
    assertEqual(callCount, 1, 'defaultCache deduplicates calls');
    defaultCache.flush();
  });

  await asyncTest('cachedQuery propagates queryFn errors', async () => {
    const cache = new QueryCache();
    const fakeQuery = async () => { throw new Error('db error'); };
    let threw = false;
    try {
      await cachedQuery(fakeQuery, 'BAD SQL', [], { cache });
    } catch (e) {
      threw = true;
      assertEqual(e.message, 'db error', 'error propagated');
    }
    assertEqual(threw, true, 'error was thrown');
  });

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log(`\n=== Test Results ===`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
})();
