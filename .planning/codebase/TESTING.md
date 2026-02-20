# Testing Patterns

**Analysis Date:** 2026-02-20

## Test Framework

**Runner:**
- Node.js native `assert` module only
- No test framework (Jest, Mocha, Vitest, etc.)
- Tests run via `node tests/[name].test.js` directly
- Config: No test config file; tests are self-contained JavaScript files

**Assertion Library:**
- Built-in Node.js `assert` module (CommonJS `const assert = require('assert')`)
- Methods used: `assert.ok()`, `assert.strictEqual()`, `assert.deepStrictEqual()`, `assert.throws()`

**Run Commands:**
```bash
npm test                              # Run all 100+ tests sequentially
npm run test:[serviceName]            # Run specific test (e.g., npm run test:passwordHasher)
node tests/[specific].test.js         # Run single test file directly
```

## Test File Organization

**Location:**
- Separate directory: `/tests/` (not co-located with source)
- `/home/bouray/projects/ZorkStyleGame/tests/` contains all test files
- Source files in `/server/` (services, commands, utils, routes)

**Naming:**
- Pattern: `[sourceFileName].test.js`
- Examples:
  - `server/services/passwordHasher.js` → `tests/passwordHasher.test.js`
  - `server/commands/takeCommand.js` → `tests/takeCommand.test.js`
  - `server/services/raceService.js` → `tests/raceService.test.js`

**Structure:**
```
tests/
├── passwordHasher.test.js
├── auth.test.js
├── raceService.test.js
├── inventoryService.test.js
├── combatInitiationService.test.js
├── takeCommand.test.js
└── [...100+ more test files]
```

## Test Structure

**Suite Organization:**

All tests follow the same pattern with a custom test runner (no framework):

```javascript
/**
 * Tests for [Component Name]
 */

const assert = require('assert');
const [moduleName] = require('../server/path/to/module');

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

// Test suite definition
const tests = [
  test('description', () => {
    // assertions
  }),

  asyncTest('async description', async () => {
    // async assertions
  })
];

// Run all tests
async function runTests() {
  console.log('Testing [Component Name]\n');

  for (const testFn of tests) {
    await testFn;
  }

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
```

**Patterns:**
- Setup: No explicit setup/teardown (done inline in tests)
- Section headers: `console.log('--- [Section Name] ---')`
- Teardown: Reset state if needed (e.g., `passwordHasher.reset()`)
- Test grouping: Logical sections with console header comments

## Mocking

**Framework:** Manual mocks - no mocking library (sinon, jest.mock, etc.)

**Patterns:**

Manual mock object creation:
```javascript
const characterToClient = new Map();

function registerCharacter(characterId, clientId) {
  characterToClient.set(characterId, clientId);
}
```

HTTP request mocking (for integration tests):
```javascript
function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path,
      method,
      headers: { 'Content-Type': 'application/json', ...headers }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}
```

**What to Mock:**
- HTTP requests: Use manual Promise-based wrapper
- Database: Use test database or manual mock Map/Object
- External dependencies: Create minimal test replacements
- Configuration: Store in module-level variable, reset in tests

**What NOT to Mock:**
- Core validation logic: Test actual implementation
- Utility functions like passwordHasher: Test actual crypto behavior
- Response formatting: Test real output structure
- Error handling: Must catch actual errors

## Fixtures and Factories

**Test Data:**

Custom test factories created inline or as helper functions:

```javascript
function createTestCharacter(overrides = {}) {
  return {
    id: 1,
    name: 'TestCharacter',
    raceId: 1,
    classId: 1,
    experience: 0,
    level: 1,
    ...overrides
  };
}

// Usage in tests
const character = createTestCharacter({ level: 5 });
```

Constants for test data:
```javascript
const TEST_PORT = 3996;
const TEST_PASSWORD = 'testPassword123';
const TEST_CHARACTER_ID = 1;
```

**Location:**
- Inline in test files (no separate fixture directory)
- Helper functions defined at top of test file
- Reused across multiple tests in same file

## Coverage

**Requirements:** Not enforced - no coverage tool configured

**View Coverage:**
- No coverage command available
- Manual test analysis recommended
- Estimated coverage: High for critical paths (auth, database, validation), medium for commands/services

## Test Types

**Unit Tests:**
- Scope: Individual function or service method
- Approach: Direct function calls with assertions
- Examples:
  - `tests/passwordHasher.test.js` - Tests hash, verify, validate functions
  - `tests/raceService.test.js` - Tests getRaceByName, getAllRaces
  - Database query operations
- No external dependencies mocked; real database used for integration-style tests

**Integration Tests:**
- Scope: HTTP endpoints and full request/response cycle
- Approach: Start server on test port, make HTTP requests
- Examples:
  - `tests/auth.test.js` - Tests POST /api/auth/register with actual HTTP
  - `tests/inventoryService.test.js` - Tests GET /api/inventory with auth
- Server started once, tests reuse connection
- Full request/response validation including status codes and body structure

**E2E Tests:**
- Framework: Not used - integration tests serve this purpose
- No separate E2E test suite detected

## Common Patterns

**Async Testing:**

Two function variants:

```javascript
// Synchronous test
function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    failed++;
  }
}

// Asynchronous test
async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    failed++;
  }
}

// Usage
asyncTest('should hash password', async () => {
  const hash = await passwordHasher.hashPassword('test123');
  assert.ok(hash.startsWith('$2'));
});
```

Array of test functions executed in sequence:
```javascript
const tests = [
  test('synchronous test', () => { ... }),
  asyncTest('async test', async () => { ... })
];

for (const testFn of tests) {
  await testFn;
}
```

**Error Testing:**

Expected error assertion pattern:
```javascript
asyncTest('should throw error for empty password', async () => {
  let threw = false;
  try {
    await passwordHasher.hashPassword('');
  } catch (err) {
    threw = true;
    assert.ok(err.message.includes('Password must be a non-empty string'));
  }
  assert.ok(threw, 'Should have thrown an error');
});
```

Return false pattern (for operations that don't throw):
```javascript
asyncTest('should return false for invalid hash format', async () => {
  const isValid = await passwordHasher.verifyPassword('test123', 'invalid-hash');
  assert.strictEqual(isValid, false);
});
```

**HTTP Response Testing:**

Assert response structure:
```javascript
test('POST /api/auth/register - returns 400 for empty body', async () => {
  const res = await request('POST', '/api/auth/register', {});
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.body.status, 'fail');
  assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.details.username);
});
```

**Database Query Testing:**

Direct database assertions:
```javascript
asyncTest('should insert character into database', async () => {
  const result = await db.query(
    'INSERT INTO characters (name, user_id) VALUES (?, ?)',
    ['TestChar', 1]
  );
  assert.ok(result.insertId);
  assert.strictEqual(result.affectedRows, 1);
});
```

## Test Summary Pattern

All tests end with summary output:

```javascript
console.log('\n' + '='.repeat(50));
console.log(`Tests completed: ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log('='.repeat(50));

if (failed > 0) {
  process.exit(1);
}
```

Exit code 1 on any failure, 0 on all passing.

---

*Testing analysis: 2026-02-20*
