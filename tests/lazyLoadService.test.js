/**
 * Tests for lazyLoadService
 */

'use strict';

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

function assertTrue(value, message) {
  if (!value) throw new Error(`${message}: expected truthy, got ${value}`);
}

function assertFalse(value, message) {
  if (value) throw new Error(`${message}: expected falsy, got ${value}`);
}

function assertType(value, type, message) {
  if (typeof value !== type) {
    throw new Error(`${message}: expected type ${type}, got ${typeof value}`);
  }
}

// ── Build a fake dataset ──────────────────────────────────────────────────────

function makeRows(count) {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, value: `row-${i + 1}` }));
}

/**
 * Fake DB loader that slices from a fixed dataset.
 * Mirrors the signature expected by createOffsetPaginator.
 */
function makeOffsetLoader(dataset) {
  return async (offset, limit) => dataset.slice(offset, offset + limit);
}

/**
 * Fake DB loader for cursor pagination (filters by id > cursor).
 */
function makeCursorLoader(dataset) {
  return async (cursor, limit) => {
    const filtered = cursor != null
      ? dataset.filter(r => r.id > cursor)
      : dataset;
    return filtered.slice(0, limit);
  };
}

const {
  createOffsetPaginator,
  createCursorPaginator,
  loadAllInBatches,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  clampPageSize
} = require('../server/services/lazyLoadService');

console.log('\n=== LazyLoadService Tests ===\n');

// ── Exports ───────────────────────────────────────────────────────────────────

console.log('Module Structure Tests:');

test('exports createOffsetPaginator', () => {
  assertType(createOffsetPaginator, 'function', 'createOffsetPaginator');
});

test('exports createCursorPaginator', () => {
  assertType(createCursorPaginator, 'function', 'createCursorPaginator');
});

test('exports loadAllInBatches', () => {
  assertType(loadAllInBatches, 'function', 'loadAllInBatches');
});

test('exports DEFAULT_PAGE_SIZE as a positive number', () => {
  assertTrue(DEFAULT_PAGE_SIZE > 0, 'DEFAULT_PAGE_SIZE > 0');
});

test('exports MAX_PAGE_SIZE >= DEFAULT_PAGE_SIZE', () => {
  assertTrue(MAX_PAGE_SIZE >= DEFAULT_PAGE_SIZE, 'MAX_PAGE_SIZE >= DEFAULT_PAGE_SIZE');
});

// ── clampPageSize ─────────────────────────────────────────────────────────────

console.log('\nclampPageSize Tests:');

test('clampPageSize returns DEFAULT_PAGE_SIZE for 0', () => {
  assertEqual(clampPageSize(0), DEFAULT_PAGE_SIZE, 'zero → default');
});

test('clampPageSize returns DEFAULT_PAGE_SIZE for NaN', () => {
  assertEqual(clampPageSize('abc'), DEFAULT_PAGE_SIZE, 'NaN → default');
});

test('clampPageSize returns 1 for 1', () => {
  assertEqual(clampPageSize(1), 1, 'size 1');
});

test('clampPageSize caps at MAX_PAGE_SIZE', () => {
  assertEqual(clampPageSize(MAX_PAGE_SIZE + 9999), MAX_PAGE_SIZE, 'capped at max');
});

test('clampPageSize accepts valid size', () => {
  assertEqual(clampPageSize(25), 25, 'size 25');
});

// ── createOffsetPaginator throws ──────────────────────────────────────────────

console.log('\nOffsetPaginator Creation Tests:');

test('createOffsetPaginator throws if loader is not a function', () => {
  let threw = false;
  try { createOffsetPaginator(null); } catch (e) { threw = true; }
  assertTrue(threw, 'should throw for null loader');
});

test('createOffsetPaginator returns an object with nextPage', () => {
  const pager = createOffsetPaginator(async () => []);
  assertType(pager.nextPage, 'function', 'nextPage');
});

test('createOffsetPaginator returns an object with getPage', () => {
  const pager = createOffsetPaginator(async () => []);
  assertType(pager.getPage, 'function', 'getPage');
});

test('createOffsetPaginator returns an object with reset', () => {
  const pager = createOffsetPaginator(async () => []);
  assertType(pager.reset, 'function', 'reset');
});

// ── Offset paginator – basic navigation ──────────────────────────────────────

console.log('\nOffsetPaginator Navigation Tests:');

(async () => {
  const DATASET = makeRows(120);

  await asyncTest('nextPage() returns first page rows', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    const result = await pager.nextPage();
    assertEqual(result.rows.length, 50, '50 rows on first page');
    assertEqual(result.page, 0, 'page index 0');
    assertEqual(result.offset, 0, 'offset 0');
    assertFalse(result.done, 'not done after first page of 120-row dataset');
  });

  await asyncTest('nextPage() advances to second page', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    await pager.nextPage();
    const result = await pager.nextPage();
    assertEqual(result.rows.length, 50, '50 rows on second page');
    assertEqual(result.rows[0].id, 51, 'second page starts at row 51');
  });

  await asyncTest('nextPage() signals done on partial last page', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    await pager.nextPage(); // page 0 (50 rows)
    await pager.nextPage(); // page 1 (50 rows)
    const last = await pager.nextPage(); // page 2 (20 rows)
    assertEqual(last.rows.length, 20, '20 rows on last page');
    assertTrue(last.done, 'done after partial page');
    assertTrue(pager.isDone, 'pager.isDone is true');
  });

  await asyncTest('nextPage() returns empty rows when already done', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(makeRows(10)), { pageSize: 50 });
    await pager.nextPage(); // fetches all 10, done=true
    const extra = await pager.nextPage(); // should not call loader again
    assertEqual(extra.rows.length, 0, 'no rows after done');
    assertTrue(extra.done, 'extra call returns done=true');
  });

  await asyncTest('reset() allows re-fetching from the start', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    await pager.nextPage();
    await pager.nextPage();
    pager.reset();
    const result = await pager.nextPage();
    assertEqual(result.page, 0, 'page index 0 after reset');
    assertEqual(result.rows[0].id, 1, 'first row is id=1 after reset');
  });

  await asyncTest('getPage() fetches arbitrary page by index', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    const result = await pager.getPage(2); // rows 100-119
    assertEqual(result.rows.length, 20, '20 rows on page 2');
    assertEqual(result.rows[0].id, 101, 'page 2 starts at id=101');
    assertEqual(result.page, 2, 'page index 2');
  });

  await asyncTest('totalFetched tracks cumulative row count', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader(DATASET), { pageSize: 50 });
    await pager.nextPage();
    assertEqual(pager.totalFetched, 50, '50 after first page');
    await pager.nextPage();
    assertEqual(pager.totalFetched, 100, '100 after second page');
  });

  await asyncTest('empty dataset returns done immediately', async () => {
    const pager = createOffsetPaginator(makeOffsetLoader([]), { pageSize: 50 });
    const result = await pager.nextPage();
    assertEqual(result.rows.length, 0, 'no rows');
    assertTrue(result.done, 'done on empty dataset');
  });

  // ── Cursor paginator ──────────────────────────────────────────────────────

  console.log('\nCursorPaginator Tests:');

  await asyncTest('createCursorPaginator throws if loader is not a function', async () => {
    let threw = false;
    try { createCursorPaginator('nope'); } catch (e) { threw = true; }
    assertTrue(threw, 'should throw');
  });

  const CDATA = makeRows(120);

  await asyncTest('cursor nextPage() fetches first page with null cursor', async () => {
    const pager = createCursorPaginator(makeCursorLoader(CDATA), { pageSize: 50, cursorField: 'id' });
    const result = await pager.nextPage();
    assertEqual(result.rows.length, 50, '50 rows');
    assertEqual(result.page, 0, 'page 0');
    assertFalse(result.done, 'not done');
  });

  await asyncTest('cursor nextPage() advances using cursor value', async () => {
    const pager = createCursorPaginator(makeCursorLoader(CDATA), { pageSize: 50, cursorField: 'id' });
    const p1 = await pager.nextPage();
    assertEqual(p1.cursor, 50, 'cursor is last id from first page');
    const p2 = await pager.nextPage();
    assertEqual(p2.rows[0].id, 51, 'second page starts at 51');
  });

  await asyncTest('cursor nextPage() signals done on partial page', async () => {
    const pager = createCursorPaginator(makeCursorLoader(CDATA), { pageSize: 50, cursorField: 'id' });
    await pager.nextPage();
    await pager.nextPage();
    const p3 = await pager.nextPage(); // 20 rows
    assertEqual(p3.rows.length, 20, '20 rows');
    assertTrue(p3.done, 'done');
  });

  await asyncTest('cursor reset() restarts from null cursor', async () => {
    const pager = createCursorPaginator(makeCursorLoader(CDATA), { pageSize: 50, cursorField: 'id' });
    await pager.nextPage();
    pager.reset();
    assertEqual(pager.currentCursor, null, 'cursor is null after reset');
    const result = await pager.nextPage();
    assertEqual(result.rows[0].id, 1, 'first row is id=1 after reset');
  });

  await asyncTest('cursor nextPage() returns empty rows when already done', async () => {
    const pager = createCursorPaginator(makeCursorLoader(makeRows(5)), { pageSize: 50, cursorField: 'id' });
    await pager.nextPage();
    const extra = await pager.nextPage();
    assertEqual(extra.rows.length, 0, 'no rows after done');
    assertTrue(extra.done, 'done=true');
  });

  // ── loadAllInBatches ──────────────────────────────────────────────────────

  console.log('\nloadAllInBatches Tests:');

  await asyncTest('loadAllInBatches throws for non-function loader', async () => {
    let threw = false;
    try { await loadAllInBatches(42); } catch (e) { threw = true; }
    assertTrue(threw, 'should throw');
  });

  await asyncTest('loadAllInBatches returns total and batches counts', async () => {
    const DATA = makeRows(75);
    const result = await loadAllInBatches(makeOffsetLoader(DATA), { batchSize: 50 });
    assertEqual(result.total, 75, 'total 75');
    assertEqual(result.batches, 2, '2 batches');
  });

  await asyncTest('loadAllInBatches calls onBatch for each batch', async () => {
    const DATA = makeRows(75);
    const batchSizes = [];
    await loadAllInBatches(makeOffsetLoader(DATA), {
      batchSize: 30,
      onBatch: async (rows, idx) => { batchSizes.push(rows.length); }
    });
    assertEqual(batchSizes.length, 3, '3 onBatch calls');
    assertEqual(batchSizes[0], 30, 'batch 0: 30 rows');
    assertEqual(batchSizes[1], 30, 'batch 1: 30 rows');
    assertEqual(batchSizes[2], 15, 'batch 2: 15 rows');
  });

  await asyncTest('loadAllInBatches respects maxRows limit', async () => {
    const DATA = makeRows(200);
    let seen = 0;
    const result = await loadAllInBatches(makeOffsetLoader(DATA), {
      batchSize: 50,
      maxRows: 80,
      onBatch: async (rows) => { seen += rows.length; }
    });
    assertEqual(result.total, 80, 'total capped at 80');
    assertEqual(seen, 80, 'onBatch received 80 rows total');
  });

  await asyncTest('loadAllInBatches handles empty dataset', async () => {
    const result = await loadAllInBatches(makeOffsetLoader([]), { batchSize: 50 });
    assertEqual(result.total, 0, 'total 0 for empty dataset');
    assertEqual(result.batches, 0, '0 batches');
  });

  // ── Summary ───────────────────────────────────────────────────────────────

  console.log(`\n=== Test Results ===`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${passed + failed}`);

  if (failed > 0) {
    process.exit(1);
  }
})();
