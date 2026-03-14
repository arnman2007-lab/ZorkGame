/**
 * Tests for SQL Injection Prevention Utility
 */

const {
  detectInjection,
  isSafe,
  validateParameterizedQuery,
  sanitizeIdentifier,
  sanitizeSortDirection,
  allowlistColumn,
  scanInputs,
  sqlInjectionMiddleware
} = require('../server/utils/sqlInjectionPrevention');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  ✓ ${description}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${description}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertThrows(fn, message) {
  try {
    fn();
    throw new Error(message || 'Expected function to throw but it did not');
  } catch (err) {
    if (err.message === (message || 'Expected function to throw but it did not')) throw err;
    // Expected throw
  }
}

// ─── detectInjection ────────────────────────────────────────────────────────

console.log('\ndetectInjection');

test('returns safe=true for normal text', () => {
  const result = detectInjection('hello world');
  assert(result.safe === true);
  assert(result.pattern === null);
});

test('returns safe=true for null', () => {
  const result = detectInjection(null);
  assert(result.safe === true);
});

test('returns safe=true for undefined', () => {
  const result = detectInjection(undefined);
  assert(result.safe === true);
});

test('returns safe=true for normal username', () => {
  const result = detectInjection('PlayerOne123');
  assert(result.safe === true);
});

test('detects double-dash comment', () => {
  const result = detectInjection("' --");
  assert(result.safe === false);
  assert(result.pattern !== null);
});

test('detects block comment start', () => {
  const result = detectInjection('/* comment */');
  assert(result.safe === false);
});

test('detects UNION SELECT pattern', () => {
  const result = detectInjection("1 UNION SELECT * FROM users");
  assert(result.safe === false);
});

test('detects union select case-insensitive', () => {
  const result = detectInjection("1 union select password from users");
  assert(result.safe === false);
});

test('detects DROP TABLE pattern', () => {
  const result = detectInjection("'; DROP TABLE users; --");
  assert(result.safe === false);
});

test('detects SELECT keyword', () => {
  const result = detectInjection("SELECT * FROM items");
  assert(result.safe === false);
});

test('detects INSERT keyword', () => {
  const result = detectInjection("INSERT INTO users VALUES(1,'hack')");
  assert(result.safe === false);
});

test('detects URL-encoded single quote', () => {
  const result = detectInjection("%27 OR 1=1");
  assert(result.safe === false);
});

test('detects SLEEP timing attack', () => {
  const result = detectInjection("1; SLEEP(5)");
  assert(result.safe === false);
});

test('detects BENCHMARK timing attack', () => {
  const result = detectInjection("BENCHMARK(1000000,MD5('x'))");
  assert(result.safe === false);
});

test('detects information_schema probing', () => {
  const result = detectInjection("SELECT * FROM information_schema.tables");
  assert(result.safe === false);
});

test('detects hex encoding bypass', () => {
  const result = detectInjection("0x68656c6c6f");
  assert(result.safe === false);
});

test('detects LOAD_FILE attack', () => {
  const result = detectInjection("LOAD_FILE('/etc/passwd')");
  assert(result.safe === false);
});

test('returns safe=true for numeric input', () => {
  const result = detectInjection(42);
  assert(result.safe === true);
});

// ─── isSafe ─────────────────────────────────────────────────────────────────

console.log('\nisSafe');

test('returns true for clean input', () => {
  assert(isSafe('normal text') === true);
});

test('returns false for injection attempt', () => {
  assert(isSafe("' OR 1=1 --") === false);
});

test('returns true for empty string', () => {
  assert(isSafe('') === true);
});

// ─── validateParameterizedQuery ─────────────────────────────────────────────

console.log('\nvalidateParameterizedQuery');

test('valid: matching placeholders and params', () => {
  const result = validateParameterizedQuery('SELECT * FROM users WHERE id = ?', [1]);
  assert(result.valid === true);
  assert(result.reason === null);
});

test('valid: multiple placeholders', () => {
  const result = validateParameterizedQuery('INSERT INTO users (name, email) VALUES (?, ?)', ['Alice', 'a@b.com']);
  assert(result.valid === true);
});

test('valid: no placeholders, no params', () => {
  const result = validateParameterizedQuery('SELECT * FROM users', []);
  assert(result.valid === true);
});

test('invalid: more placeholders than params', () => {
  const result = validateParameterizedQuery('SELECT * FROM users WHERE id = ? AND name = ?', [1]);
  assert(result.valid === false);
  assert(result.reason !== null);
});

test('invalid: more params than placeholders', () => {
  const result = validateParameterizedQuery('SELECT * FROM users WHERE id = ?', [1, 2]);
  assert(result.valid === false);
});

test('invalid: sql is not a string', () => {
  const result = validateParameterizedQuery(42, []);
  assert(result.valid === false);
});

test('invalid: params is not an array', () => {
  const result = validateParameterizedQuery('SELECT ?', 'not-array');
  assert(result.valid === false);
});

// ─── sanitizeIdentifier ──────────────────────────────────────────────────────

console.log('\nsanitizeIdentifier');

test('returns backtick-wrapped identifier for valid name', () => {
  const result = sanitizeIdentifier('user_id');
  assertEqual(result, '`user_id`');
});

test('wraps simple column name', () => {
  const result = sanitizeIdentifier('name');
  assertEqual(result, '`name`');
});

test('allows underscore prefix', () => {
  const result = sanitizeIdentifier('_private');
  assertEqual(result, '`_private`');
});

test('allows mixed case', () => {
  const result = sanitizeIdentifier('createdAt');
  assertEqual(result, '`createdAt`');
});

test('throws for identifier with space', () => {
  assertThrows(() => sanitizeIdentifier('user name'));
});

test('throws for identifier with SQL keywords injected', () => {
  assertThrows(() => sanitizeIdentifier('id; DROP TABLE users'));
});

test('throws for identifier with dash', () => {
  assertThrows(() => sanitizeIdentifier('column-name'));
});

test('throws for empty string', () => {
  assertThrows(() => sanitizeIdentifier(''));
});

test('throws for null', () => {
  assertThrows(() => sanitizeIdentifier(null));
});

test('throws for identifier starting with digit', () => {
  assertThrows(() => sanitizeIdentifier('1column'));
});

// ─── sanitizeSortDirection ───────────────────────────────────────────────────

console.log('\nsanitizeSortDirection');

test('returns ASC for "ASC"', () => {
  assertEqual(sanitizeSortDirection('ASC'), 'ASC');
});

test('returns DESC for "DESC"', () => {
  assertEqual(sanitizeSortDirection('DESC'), 'DESC');
});

test('normalizes lowercase asc to ASC', () => {
  assertEqual(sanitizeSortDirection('asc'), 'ASC');
});

test('normalizes lowercase desc to DESC', () => {
  assertEqual(sanitizeSortDirection('desc'), 'DESC');
});

test('returns ASC for null/undefined', () => {
  assertEqual(sanitizeSortDirection(null), 'ASC');
  assertEqual(sanitizeSortDirection(undefined), 'ASC');
});

test('throws for invalid direction', () => {
  assertThrows(() => sanitizeSortDirection('RANDOM'));
});

test('throws for injection in direction', () => {
  assertThrows(() => sanitizeSortDirection('ASC; DROP TABLE users'));
});

// ─── allowlistColumn ─────────────────────────────────────────────────────────

console.log('\nallowlistColumn');

test('returns sanitized column for allowed name', () => {
  const result = allowlistColumn('name', ['id', 'name', 'level']);
  assertEqual(result, '`name`');
});

test('returns sanitized column when only one allowed', () => {
  const result = allowlistColumn('id', ['id']);
  assertEqual(result, '`id`');
});

test('throws for column not in allowlist', () => {
  assertThrows(() => allowlistColumn('password', ['id', 'name', 'level']));
});

test('throws for empty allowlist', () => {
  assertThrows(() => allowlistColumn('name', []));
});

test('throws for non-array allowlist', () => {
  assertThrows(() => allowlistColumn('name', 'name'));
});

test('throws for SQL injection attempt even if column name matches', () => {
  // Even if injection string happens to match, sanitizeIdentifier will catch it
  assertThrows(() => allowlistColumn('id; DROP TABLE users', ['id; DROP TABLE users']));
});

// ─── scanInputs ──────────────────────────────────────────────────────────────

console.log('\nscanInputs');

test('returns clean=true for safe inputs', () => {
  const result = scanInputs({ username: 'Alice', message: 'Hello world' });
  assert(result.clean === true);
  assert(result.violations.length === 0);
});

test('detects injection in a field', () => {
  const result = scanInputs({ username: "' OR 1=1 --", password: 'secret' });
  assert(result.clean === false);
  assert(result.violations.length === 1);
  assertEqual(result.violations[0].field, 'username');
});

test('detects multiple violations', () => {
  const result = scanInputs({
    field1: "'; DROP TABLE users; --",
    field2: 'UNION SELECT * FROM users',
    field3: 'safe value'
  });
  assert(result.clean === false);
  assert(result.violations.length === 2);
});

test('skips non-string values', () => {
  const result = scanInputs({ id: 123, active: true, name: 'Alice' });
  assert(result.clean === true);
});

test('returns clean=true for null/undefined inputs', () => {
  const result = scanInputs(null);
  assert(result.clean === true);
  assert(result.violations.length === 0);
});

test('returns clean=true for empty object', () => {
  const result = scanInputs({});
  assert(result.clean === true);
});

// ─── sqlInjectionMiddleware ──────────────────────────────────────────────────

console.log('\nsqlInjectionMiddleware');

function makeReq(body = {}, query = {}, params = {}) {
  return { body, query, params };
}

function makeRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
  return res;
}

test('calls next() for clean request', () => {
  let nextCalled = false;
  const req = makeReq({ username: 'Alice' }, {}, {});
  const res = makeRes();
  sqlInjectionMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === true);
  assert(res.statusCode === null);
});

test('blocks request with injection in body', () => {
  let nextCalled = false;
  const req = makeReq({ username: "' OR 1=1 --" });
  const res = makeRes();
  sqlInjectionMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
  assert(res.body.success === false);
});

test('blocks request with injection in query params', () => {
  let nextCalled = false;
  const req = makeReq({}, { search: 'UNION SELECT * FROM users' });
  const res = makeRes();
  sqlInjectionMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
});

test('blocks request with injection in URL params', () => {
  let nextCalled = false;
  const req = makeReq({}, {}, { id: "1; DROP TABLE users" });
  const res = makeRes();
  sqlInjectionMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
});

test('calls next() for empty request body', () => {
  let nextCalled = false;
  const req = makeReq({}, {}, {});
  const res = makeRes();
  sqlInjectionMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === true);
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);

if (failed > 0) {
  process.exit(1);
}
