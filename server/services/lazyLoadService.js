/**
 * Lazy Load Service
 *
 * Provides on-demand, chunked loading for large datasets such as chat
 * history, inventory lists, quest logs, and location data.  Rather than
 * fetching an entire table at once, callers request one page at a time and
 * only advance when the data is actually needed.
 *
 * Two pagination strategies are supported:
 *
 *  1. Offset/Limit – classic page-number pagination.  Simple but can drift
 *     if rows are inserted between page fetches.
 *
 *  2. Cursor – keyset pagination using the last seen value of an ordered
 *     column (e.g. id or timestamp).  Stable across concurrent writes and
 *     scales to very large tables without COUNT(*) overhead.
 *
 * Usage (offset):
 *   const svc = require('./lazyLoadService');
 *   const pager = svc.createOffsetPaginator(async (offset, limit) => {
 *     return db.query('SELECT * FROM chat_log ORDER BY id LIMIT ? OFFSET ?', [limit, offset]);
 *   }, { pageSize: 50 });
 *   const page1 = await pager.nextPage();   // rows 0-49
 *   const page2 = await pager.nextPage();   // rows 50-99
 *   pager.reset();                          // back to beginning
 *
 * Usage (cursor):
 *   const pager = svc.createCursorPaginator(async (cursor, limit) => {
 *     const sql = cursor
 *       ? 'SELECT * FROM chat_log WHERE id > ? ORDER BY id LIMIT ?'
 *       : 'SELECT * FROM chat_log ORDER BY id LIMIT ?';
 *     const params = cursor ? [cursor, limit] : [limit];
 *     return db.query(sql, params);
 *   }, { pageSize: 50, cursorField: 'id' });
 */

'use strict';

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Clamp a requested page size between 1 and MAX_PAGE_SIZE.
 * @param {number} size
 * @returns {number}
 */
function clampPageSize(size) {
  const n = Number(size);
  if (!n || n < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(n, MAX_PAGE_SIZE);
}

// ── Offset Paginator ──────────────────────────────────────────────────────────

/**
 * Create an offset-based paginator.
 *
 * @param {Function} loader  async (offset: number, limit: number) => rows[]
 * @param {object}  [options]
 * @param {number}  [options.pageSize=50]  rows per page (max 500)
 * @returns {OffsetPaginator}
 */
function createOffsetPaginator(loader, options = {}) {
  if (typeof loader !== 'function') {
    throw new TypeError('loader must be a function');
  }

  const pageSize = clampPageSize(options.pageSize || DEFAULT_PAGE_SIZE);

  let offset = 0;
  let done = false;
  let totalFetched = 0;

  return {
    /**
     * Fetch the next page.
     * @returns {Promise<{ rows: any[], done: boolean, page: number, offset: number }>}
     */
    async nextPage() {
      if (done) {
        return { rows: [], done: true, page: Math.floor(offset / pageSize), offset };
      }

      const rows = await loader(offset, pageSize);
      const normalised = Array.isArray(rows) ? rows : [];

      totalFetched += normalised.length;
      const currentOffset = offset;
      offset += pageSize;

      if (normalised.length < pageSize) {
        done = true;
      }

      return {
        rows: normalised,
        done,
        page: Math.floor(currentOffset / pageSize),
        offset: currentOffset
      };
    },

    /** Load a specific page by number (0-indexed). */
    async getPage(pageNumber) {
      const targetOffset = Math.max(0, pageNumber) * pageSize;
      const rows = await loader(targetOffset, pageSize);
      const normalised = Array.isArray(rows) ? rows : [];
      return {
        rows: normalised,
        done: normalised.length < pageSize,
        page: pageNumber,
        offset: targetOffset
      };
    },

    /** Reset the paginator back to the beginning. */
    reset() {
      offset = 0;
      done = false;
      totalFetched = 0;
    },

    /** True when the last fetched page was a partial page (end of data). */
    get isDone() { return done; },

    /** Total number of rows fetched so far across all nextPage() calls. */
    get totalFetched() { return totalFetched; },

    /** Current offset (next page starts here). */
    get currentOffset() { return offset; },

    /** Configured page size. */
    get pageSize() { return pageSize; }
  };
}

// ── Cursor Paginator ──────────────────────────────────────────────────────────

/**
 * Create a cursor-based (keyset) paginator.
 *
 * The loader receives the current cursor value (null for the first page) and
 * the page size limit.  It is responsible for building the WHERE clause.
 *
 * @param {Function} loader  async (cursor: any, limit: number) => rows[]
 * @param {object}  [options]
 * @param {number}  [options.pageSize=50]     rows per page (max 500)
 * @param {string}  [options.cursorField='id'] field on each row to use as next cursor
 * @returns {CursorPaginator}
 */
function createCursorPaginator(loader, options = {}) {
  if (typeof loader !== 'function') {
    throw new TypeError('loader must be a function');
  }

  const pageSize = clampPageSize(options.pageSize || DEFAULT_PAGE_SIZE);
  const cursorField = options.cursorField || 'id';

  let cursor = null;
  let done = false;
  let pageIndex = 0;
  let totalFetched = 0;

  return {
    /**
     * Fetch the next page.
     * @returns {Promise<{ rows: any[], done: boolean, cursor: any, page: number }>}
     */
    async nextPage() {
      if (done) {
        return { rows: [], done: true, cursor, page: pageIndex };
      }

      const rows = await loader(cursor, pageSize);
      const normalised = Array.isArray(rows) ? rows : [];

      totalFetched += normalised.length;

      if (normalised.length < pageSize) {
        done = true;
      }

      if (normalised.length > 0) {
        const lastRow = normalised[normalised.length - 1];
        cursor = lastRow[cursorField] !== undefined ? lastRow[cursorField] : cursor;
      }

      const currentPage = pageIndex;
      pageIndex++;

      return {
        rows: normalised,
        done,
        cursor,
        page: currentPage
      };
    },

    /** Reset the paginator back to the first page. */
    reset() {
      cursor = null;
      done = false;
      pageIndex = 0;
      totalFetched = 0;
    },

    /** True when the last page returned fewer rows than pageSize. */
    get isDone() { return done; },

    /** The cursor value that will be used for the NEXT page fetch. */
    get currentCursor() { return cursor; },

    /** Number of pages fetched so far. */
    get currentPage() { return pageIndex; },

    /** Total rows fetched across all nextPage() calls. */
    get totalFetched() { return totalFetched; },

    /** Configured page size. */
    get pageSize() { return pageSize; }
  };
}

// ── Batch Loader ──────────────────────────────────────────────────────────────

/**
 * Load all rows from a large dataset in batches, calling an optional
 * callback for each batch.  Returns a flattened array of all rows.
 *
 * Useful for background jobs that must process every row (e.g. archiving old
 * chat logs) without pulling the full table into memory at once.
 *
 * @param {Function} loader    async (offset, limit) => rows[]
 * @param {object}  [options]
 * @param {number}  [options.batchSize=100]       rows per batch
 * @param {Function} [options.onBatch]            async (rows, batchIndex) => void
 * @param {number}  [options.maxRows=Infinity]    abort after this many rows total
 * @returns {Promise<{ total: number, batches: number }>}
 */
async function loadAllInBatches(loader, options = {}) {
  if (typeof loader !== 'function') {
    throw new TypeError('loader must be a function');
  }

  const batchSize = clampPageSize(options.batchSize || 100);
  const maxRows = options.maxRows != null ? Number(options.maxRows) : Infinity;
  const onBatch = typeof options.onBatch === 'function' ? options.onBatch : null;

  let offset = 0;
  let total = 0;
  let batchIndex = 0;

  while (true) {
    const remaining = maxRows - total;
    if (remaining <= 0) break;

    const fetchSize = Math.min(batchSize, remaining);
    const rows = await loader(offset, fetchSize);
    const normalised = Array.isArray(rows) ? rows : [];

    if (normalised.length === 0) break;

    total += normalised.length;
    offset += fetchSize;

    if (onBatch) {
      await onBatch(normalised, batchIndex);
    }

    batchIndex++;

    if (normalised.length < fetchSize) break;
  }

  return { total, batches: batchIndex };
}

// ── Exports ───────────────────────────────────────────────────────────────────

module.exports = {
  createOffsetPaginator,
  createCursorPaginator,
  loadAllInBatches,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  clampPageSize
};
