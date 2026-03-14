/**
 * Tests for XSS Protection Utility
 */

const {
  escapeHtml,
  detectXss,
  isXssSafe,
  sanitizeInput,
  sanitizeObject,
  scanInputs,
  xssMiddleware,
  HTML_ESCAPE_MAP,
} = require('../server/utils/xssProtection');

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

function assertDeepEqual(actual, expected, message) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(message || `Expected ${e}, got ${a}`);
  }
}

// ─── escapeHtml ──────────────────────────────────────────────────────────────

console.log('\nescapeHtml');

test('leaves safe text unchanged', () => {
  assertEqual(escapeHtml('Hello world'), 'Hello world');
});

test('encodes < character', () => {
  assertEqual(escapeHtml('<'), '&lt;');
});

test('encodes > character', () => {
  assertEqual(escapeHtml('>'), '&gt;');
});

test('encodes & character', () => {
  assertEqual(escapeHtml('&'), '&amp;');
});

test('encodes " character', () => {
  assertEqual(escapeHtml('"'), '&quot;');
});

test("encodes ' character", () => {
  assertEqual(escapeHtml("'"), '&#x27;');
});

test('encodes / character', () => {
  assertEqual(escapeHtml('/'), '&#x2F;');
});

test('encodes ` character', () => {
  assertEqual(escapeHtml('`'), '&#x60;');
});

test('encodes = character', () => {
  assertEqual(escapeHtml('='), '&#x3D;');
});

test('escapes full script tag', () => {
  const result = escapeHtml('<script>alert("xss")</script>');
  assert(!result.includes('<script>'), 'Should not contain unescaped <script>');
  assert(result.includes('&lt;script&gt;'), 'Should contain encoded tag');
});

test('escapes event handler payload', () => {
  const result = escapeHtml('<img onerror="alert(1)">');
  assert(!result.includes('<img'), 'Should not contain unescaped <img');
});

test('returns empty string for null', () => {
  assertEqual(escapeHtml(null), '');
});

test('returns empty string for undefined', () => {
  assertEqual(escapeHtml(undefined), '');
});

test('converts non-string to string and escapes', () => {
  // Number with no special chars — just converts to string
  assertEqual(escapeHtml(42), '42');
});

test('handles empty string', () => {
  assertEqual(escapeHtml(''), '');
});

test('escapes mixed dangerous content', () => {
  const input = '<a href="javascript:alert(\'xss\')">click</a>';
  const result = escapeHtml(input);
  assert(!result.includes('<a '), 'Should encode < in tag');
  assert(result.includes('&lt;'), 'Should have &lt;');
});

// ─── detectXss ───────────────────────────────────────────────────────────────

console.log('\ndetectXss');

test('returns safe=true for normal text', () => {
  const result = detectXss('Hello, adventurer!');
  assert(result.safe === true);
  assert(result.pattern === null);
});

test('returns safe=true for null', () => {
  const result = detectXss(null);
  assert(result.safe === true);
});

test('returns safe=true for undefined', () => {
  const result = detectXss(undefined);
  assert(result.safe === true);
});

test('returns safe=true for empty string', () => {
  const result = detectXss('');
  assert(result.safe === true);
});

test('detects <script> tag', () => {
  const result = detectXss('<script>alert(1)</script>');
  assert(result.safe === false);
  assert(result.pattern !== null);
});

test('detects </script> closing tag', () => {
  const result = detectXss('</script>');
  assert(result.safe === false);
});

test('detects script tag case-insensitive', () => {
  const result = detectXss('<SCRIPT>alert(1)</SCRIPT>');
  assert(result.safe === false);
});

test('detects script tag with space', () => {
  const result = detectXss('< script >');
  assert(result.safe === false);
});

test('detects javascript: URI', () => {
  const result = detectXss('javascript:alert(1)');
  assert(result.safe === false);
});

test('detects javascript: URI with spaces', () => {
  const result = detectXss('javascript  :alert(1)');
  assert(result.safe === false);
});

test('detects vbscript: URI', () => {
  const result = detectXss('vbscript:msgbox(1)');
  assert(result.safe === false);
});

test('detects data: base64 URI', () => {
  const result = detectXss('data:text/html;base64,PHNjcmlwdD4=');
  assert(result.safe === false);
});

test('detects onerror event handler', () => {
  const result = detectXss('<img src="x" onerror="alert(1)">');
  assert(result.safe === false);
});

test('detects onclick event handler', () => {
  const result = detectXss('<div onclick="stealCookies()">');
  assert(result.safe === false);
});

test('detects onload event handler', () => {
  const result = detectXss('<body onload="alert(1)">');
  assert(result.safe === false);
});

test('detects <iframe> tag', () => {
  const result = detectXss('<iframe src="http://evil.com">');
  assert(result.safe === false);
});

test('detects <object> tag', () => {
  const result = detectXss('<object data="evil.swf">');
  assert(result.safe === false);
});

test('detects <embed> tag', () => {
  const result = detectXss('<embed src="evil.swf">');
  assert(result.safe === false);
});

test('detects CSS expression()', () => {
  const result = detectXss('width: expression(alert(1))');
  assert(result.safe === false);
});

test('detects HTML entity sequence', () => {
  const result = detectXss('&#x3C;script&#x3E;');
  assert(result.safe === false);
});

test('detects document.cookie access', () => {
  const result = detectXss('document.cookie');
  assert(result.safe === false);
});

test('detects document.write access', () => {
  const result = detectXss('document.write("<script>")');
  assert(result.safe === false);
});

test('detects window.location manipulation', () => {
  const result = detectXss('window.location = "http://evil.com"');
  assert(result.safe === false);
});

test('detects eval() call', () => {
  const result = detectXss('eval("alert(1)")');
  assert(result.safe === false);
});

test('detects setTimeout with string', () => {
  const result = detectXss('setTimeout("alert(1)", 0)');
  assert(result.safe === false);
});

test('detects <svg> tag', () => {
  const result = detectXss('<svg onload="alert(1)">');
  assert(result.safe === false);
});

test('detects URL-encoded < (XSS in URL param)', () => {
  const result = detectXss('%3Cscript%3E');
  assert(result.safe === false);
});

test('returns safe=true for a player chat message', () => {
  const result = detectXss('I slayed the dragon at the northern tower!');
  assert(result.safe === true);
});

test('returns safe=true for numeric value', () => {
  const result = detectXss(42);
  assert(result.safe === true);
});

test('returns safe=true for boolean', () => {
  const result = detectXss(true);
  assert(result.safe === true);
});

// ─── isXssSafe ───────────────────────────────────────────────────────────────

console.log('\nisXssSafe');

test('returns true for safe input', () => {
  assert(isXssSafe('Hello world') === true);
});

test('returns false for XSS input', () => {
  assert(isXssSafe('<script>alert(1)</script>') === false);
});

test('returns true for empty string', () => {
  assert(isXssSafe('') === true);
});

// ─── sanitizeInput ───────────────────────────────────────────────────────────

console.log('\nsanitizeInput');

test('encodes HTML in string', () => {
  const result = sanitizeInput('<b>bold</b>');
  assertEqual(result, '&lt;b&gt;bold&lt;&#x2F;b&gt;');
});

test('returns number unchanged', () => {
  assertEqual(sanitizeInput(42), 42);
});

test('returns boolean unchanged', () => {
  assertEqual(sanitizeInput(true), true);
});

test('returns null unchanged', () => {
  assertEqual(sanitizeInput(null), null);
});

test('returns undefined unchanged', () => {
  assertEqual(sanitizeInput(undefined), undefined);
});

test('returns clean string unchanged (no special chars)', () => {
  assertEqual(sanitizeInput('Hello world'), 'Hello world');
});

// ─── sanitizeObject ──────────────────────────────────────────────────────────

console.log('\nsanitizeObject');

test('sanitizes string properties in an object', () => {
  const input = { name: '<script>x</script>', level: 5 };
  const result = sanitizeObject(input);
  assert(!result.name.includes('<script>'), 'name should be encoded');
  assertEqual(result.level, 5);
});

test('does not mutate the original object', () => {
  const input = { name: '<b>test</b>' };
  const result = sanitizeObject(input);
  assertEqual(input.name, '<b>test</b>'); // original unchanged
  assert(result.name !== input.name); // result is different
});

test('sanitizes nested objects', () => {
  const input = { user: { bio: '<script>steal()</script>' } };
  const result = sanitizeObject(input);
  assert(!result.user.bio.includes('<script>'));
});

test('sanitizes arrays of strings', () => {
  const input = ['<b>one</b>', 'two', '<i>three</i>'];
  const result = sanitizeObject(input);
  assert(!result[0].includes('<b>'));
  assertEqual(result[1], 'two');
  assert(!result[2].includes('<i>'));
});

test('sanitizes arrays inside objects', () => {
  const input = { tags: ['<script>x</script>', 'safe'] };
  const result = sanitizeObject(input);
  assert(!result.tags[0].includes('<script>'));
  assertEqual(result.tags[1], 'safe');
});

test('returns null unchanged', () => {
  assertEqual(sanitizeObject(null), null);
});

test('returns primitive unchanged', () => {
  assertEqual(sanitizeObject(42), 42);
});

test('sanitizes a raw string passed directly', () => {
  const result = sanitizeObject('<script>');
  assertEqual(result, '&lt;script&gt;');
});

// ─── scanInputs ──────────────────────────────────────────────────────────────

console.log('\nscanInputs');

test('returns clean=true for safe object', () => {
  const result = scanInputs({ username: 'Alice', message: 'Hello!' });
  assert(result.clean === true);
  assert(result.violations.length === 0);
});

test('detects XSS in a field', () => {
  const result = scanInputs({ message: '<script>alert(1)</script>' });
  assert(result.clean === false);
  assert(result.violations.length === 1);
  assertEqual(result.violations[0].field, 'message');
});

test('detects multiple XSS violations', () => {
  const result = scanInputs({
    field1: '<script>alert(1)</script>',
    field2: 'javascript:void(0)',
    field3: 'safe text',
  });
  assert(result.clean === false);
  assert(result.violations.length === 2);
});

test('skips non-string values', () => {
  const result = scanInputs({ id: 123, active: true, name: 'Alice' });
  assert(result.clean === true);
});

test('returns clean=true for null input', () => {
  const result = scanInputs(null);
  assert(result.clean === true);
  assert(result.violations.length === 0);
});

test('returns clean=true for empty object', () => {
  const result = scanInputs({});
  assert(result.clean === true);
});

test('violation includes field name and pattern', () => {
  const result = scanInputs({ bio: '<script>steal()</script>' });
  assert(result.clean === false);
  assertEqual(result.violations[0].field, 'bio');
  assert(typeof result.violations[0].pattern === 'string');
});

// ─── xssMiddleware ────────────────────────────────────────────────────────────

console.log('\nxssMiddleware');

function makeReq(body = {}, query = {}, params = {}) {
  return { body, query, params };
}

function makeRes() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
}

test('calls next() for clean request', () => {
  let nextCalled = false;
  const req = makeReq({ username: 'Alice' });
  const res = makeRes();
  xssMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === true);
  assert(res.statusCode === null);
});

test('blocks request with XSS in body', () => {
  let nextCalled = false;
  const req = makeReq({ message: '<script>alert(1)</script>' });
  const res = makeRes();
  xssMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
  assert(res.body.success === false);
  assert(typeof res.body.error === 'string');
});

test('blocks request with XSS in query params', () => {
  let nextCalled = false;
  const req = makeReq({}, { search: 'javascript:void(0)' });
  const res = makeRes();
  xssMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
});

test('blocks request with XSS in URL params', () => {
  let nextCalled = false;
  const req = makeReq({}, {}, { id: '<img onerror="x">' });
  const res = makeRes();
  xssMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === false);
  assertEqual(res.statusCode, 400);
});

test('calls next() for empty request body', () => {
  let nextCalled = false;
  const req = makeReq({}, {}, {});
  const res = makeRes();
  xssMiddleware(req, res, () => { nextCalled = true; });
  assert(nextCalled === true);
});

test('error message includes offending field name', () => {
  const req = makeReq({ comment: '<script>steal()</script>' });
  const res = makeRes();
  xssMiddleware(req, res, () => {});
  assert(res.body.error.includes('comment'), 'Error message should mention field name');
});

// ─── HTML_ESCAPE_MAP export ───────────────────────────────────────────────────

console.log('\nHTML_ESCAPE_MAP');

test('exports HTML_ESCAPE_MAP object', () => {
  assert(typeof HTML_ESCAPE_MAP === 'object');
  assertEqual(HTML_ESCAPE_MAP['<'], '&lt;');
  assertEqual(HTML_ESCAPE_MAP['>'], '&gt;');
  assertEqual(HTML_ESCAPE_MAP['&'], '&amp;');
  assertEqual(HTML_ESCAPE_MAP['"'], '&quot;');
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);

if (failed > 0) {
  process.exit(1);
}
