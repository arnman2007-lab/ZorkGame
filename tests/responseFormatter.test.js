/**
 * Tests for API Response Formatter Utility
 */

const assert = require('assert');

// Import the response formatter
const {
  ResponseStatus,
  ErrorCodes,
  success,
  error,
  validationError,
  paginated,
  responseFormatterMiddleware
} = require('../server/utils/responseFormatter');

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

function assertDeepEqual(actual, expected, message) {
  assert.deepStrictEqual(actual, expected, message);
}

console.log('Testing API Response Formatter Utility\n');

// ============================================
// ResponseStatus Tests
// ============================================
console.log('--- ResponseStatus Constants ---');

test('ResponseStatus has SUCCESS value', () => {
  assert.strictEqual(ResponseStatus.SUCCESS, 'success');
});

test('ResponseStatus has ERROR value', () => {
  assert.strictEqual(ResponseStatus.ERROR, 'error');
});

test('ResponseStatus has FAIL value', () => {
  assert.strictEqual(ResponseStatus.FAIL, 'fail');
});

// ============================================
// ErrorCodes Tests
// ============================================
console.log('\n--- ErrorCodes Constants ---');

test('ErrorCodes has authentication error codes', () => {
  assert.strictEqual(ErrorCodes.UNAUTHORIZED, 'UNAUTHORIZED');
  assert.strictEqual(ErrorCodes.FORBIDDEN, 'FORBIDDEN');
  assert.strictEqual(ErrorCodes.INVALID_TOKEN, 'INVALID_TOKEN');
  assert.strictEqual(ErrorCodes.TOKEN_EXPIRED, 'TOKEN_EXPIRED');
});

test('ErrorCodes has validation error codes', () => {
  assert.strictEqual(ErrorCodes.VALIDATION_ERROR, 'VALIDATION_ERROR');
  assert.strictEqual(ErrorCodes.INVALID_INPUT, 'INVALID_INPUT');
  assert.strictEqual(ErrorCodes.MISSING_FIELD, 'MISSING_FIELD');
});

test('ErrorCodes has resource error codes', () => {
  assert.strictEqual(ErrorCodes.NOT_FOUND, 'NOT_FOUND');
  assert.strictEqual(ErrorCodes.ALREADY_EXISTS, 'ALREADY_EXISTS');
  assert.strictEqual(ErrorCodes.CONFLICT, 'CONFLICT');
});

test('ErrorCodes has server error codes', () => {
  assert.strictEqual(ErrorCodes.INTERNAL_ERROR, 'INTERNAL_ERROR');
  assert.strictEqual(ErrorCodes.DATABASE_ERROR, 'DATABASE_ERROR');
  assert.strictEqual(ErrorCodes.SERVICE_UNAVAILABLE, 'SERVICE_UNAVAILABLE');
});

test('ErrorCodes has game-specific error codes', () => {
  assert.strictEqual(ErrorCodes.INSUFFICIENT_FUNDS, 'INSUFFICIENT_FUNDS');
  assert.strictEqual(ErrorCodes.INVENTORY_FULL, 'INVENTORY_FULL');
  assert.strictEqual(ErrorCodes.INVALID_ACTION, 'INVALID_ACTION');
  assert.strictEqual(ErrorCodes.CHARACTER_NOT_FOUND, 'CHARACTER_NOT_FOUND');
  assert.strictEqual(ErrorCodes.LOCATION_NOT_FOUND, 'LOCATION_NOT_FOUND');
});

// ============================================
// success() Tests
// ============================================
console.log('\n--- success() Function ---');

test('success() returns formatted response with data', () => {
  const result = success({ id: 1, name: 'Test' });
  assertDeepEqual(result, {
    status: 'success',
    data: { id: 1, name: 'Test' }
  });
});

test('success() handles null data', () => {
  const result = success(null);
  assertDeepEqual(result, {
    status: 'success',
    data: null
  });
});

test('success() handles array data', () => {
  const result = success([1, 2, 3]);
  assertDeepEqual(result, {
    status: 'success',
    data: [1, 2, 3]
  });
});

test('success() includes message when provided', () => {
  const result = success({ id: 1 }, { message: 'Created successfully' });
  assertDeepEqual(result, {
    status: 'success',
    data: { id: 1 },
    message: 'Created successfully'
  });
});

test('success() includes meta when provided', () => {
  const result = success([1, 2], { meta: { count: 2 } });
  assertDeepEqual(result, {
    status: 'success',
    data: [1, 2],
    meta: { count: 2 }
  });
});

test('success() includes both message and meta when provided', () => {
  const result = success({ id: 1 }, { message: 'Done', meta: { timestamp: '2024-01-01' } });
  assertDeepEqual(result, {
    status: 'success',
    data: { id: 1 },
    message: 'Done',
    meta: { timestamp: '2024-01-01' }
  });
});

// ============================================
// error() Tests
// ============================================
console.log('\n--- error() Function ---');

test('error() returns formatted error response with message', () => {
  const result = error('Something went wrong');
  assertDeepEqual(result, {
    status: 'error',
    error: {
      message: 'Something went wrong',
      code: 'ERROR'
    }
  });
});

test('error() uses custom error code', () => {
  const result = error('Not found', { code: ErrorCodes.NOT_FOUND });
  assertDeepEqual(result, {
    status: 'error',
    error: {
      message: 'Not found',
      code: 'NOT_FOUND'
    }
  });
});

test('error() uses status "fail" for 4xx errors', () => {
  const result = error('Bad request', { statusCode: 400 });
  assert.strictEqual(result.status, 'fail');
});

test('error() uses status "error" for 5xx errors', () => {
  const result = error('Server error', { statusCode: 500 });
  assert.strictEqual(result.status, 'error');
});

test('error() uses status "error" for 503 errors', () => {
  const result = error('Service unavailable', { statusCode: 503 });
  assert.strictEqual(result.status, 'error');
});

test('error() uses status "fail" for 404 errors', () => {
  const result = error('Not found', { statusCode: 404 });
  assert.strictEqual(result.status, 'fail');
});

test('error() includes details when provided', () => {
  const result = error('Validation failed', {
    code: ErrorCodes.VALIDATION_ERROR,
    details: { email: 'Invalid format' }
  });
  assertDeepEqual(result, {
    status: 'error',
    error: {
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: { email: 'Invalid format' }
    }
  });
});

test('error() includes requestId when provided', () => {
  const result = error('Error', { requestId: 'req_123' });
  assert.strictEqual(result.error.requestId, 'req_123');
});

// ============================================
// validationError() Tests
// ============================================
console.log('\n--- validationError() Function ---');

test('validationError() returns formatted validation error', () => {
  const result = validationError({ email: 'Invalid email format' });
  assertDeepEqual(result, {
    status: 'fail',
    error: {
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: { email: 'Invalid email format' }
    }
  });
});

test('validationError() uses custom message', () => {
  const result = validationError({ name: 'Required' }, 'Form validation error');
  assert.strictEqual(result.error.message, 'Form validation error');
});

test('validationError() handles multiple field errors', () => {
  const result = validationError({
    email: 'Invalid format',
    password: 'Too short',
    username: 'Already taken'
  });
  assertDeepEqual(result.error.details, {
    email: 'Invalid format',
    password: 'Too short',
    username: 'Already taken'
  });
});

// ============================================
// paginated() Tests
// ============================================
console.log('\n--- paginated() Function ---');

test('paginated() returns formatted paginated response', () => {
  const result = paginated([{ id: 1 }, { id: 2 }], { page: 1, limit: 10, total: 50 });
  assertDeepEqual(result, {
    status: 'success',
    data: [{ id: 1 }, { id: 2 }],
    meta: {
      pagination: {
        page: 1,
        limit: 10,
        total: 50,
        totalPages: 5,
        hasNext: true,
        hasPrev: false
      }
    }
  });
});

test('paginated() calculates totalPages correctly', () => {
  const result = paginated([], { page: 1, limit: 10, total: 25 });
  assert.strictEqual(result.meta.pagination.totalPages, 3);
});

test('paginated() hasNext is false on last page', () => {
  const result = paginated([], { page: 5, limit: 10, total: 50 });
  assert.strictEqual(result.meta.pagination.hasNext, false);
  assert.strictEqual(result.meta.pagination.hasPrev, true);
});

test('paginated() hasPrev is true after first page', () => {
  const result = paginated([], { page: 2, limit: 10, total: 50 });
  assert.strictEqual(result.meta.pagination.hasPrev, true);
});

test('paginated() handles single page', () => {
  const result = paginated([1, 2, 3], { page: 1, limit: 10, total: 3 });
  assert.strictEqual(result.meta.pagination.totalPages, 1);
  assert.strictEqual(result.meta.pagination.hasNext, false);
  assert.strictEqual(result.meta.pagination.hasPrev, false);
});

test('paginated() handles empty results', () => {
  const result = paginated([], { page: 1, limit: 10, total: 0 });
  assert.strictEqual(result.meta.pagination.totalPages, 0);
  assert.strictEqual(result.meta.pagination.hasNext, false);
  assert.strictEqual(result.meta.pagination.hasPrev, false);
});

// ============================================
// responseFormatterMiddleware Tests
// ============================================
console.log('\n--- responseFormatterMiddleware ---');

test('responseFormatterMiddleware attaches success method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.success, 'function');
});

test('responseFormatterMiddleware attaches created method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.created, 'function');
});

test('responseFormatterMiddleware attaches error method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.error, 'function');
});

test('responseFormatterMiddleware attaches validationError method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.validationError, 'function');
});

test('responseFormatterMiddleware attaches notFound method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.notFound, 'function');
});

test('responseFormatterMiddleware attaches unauthorized method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.unauthorized, 'function');
});

test('responseFormatterMiddleware attaches forbidden method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.forbidden, 'function');
});

test('responseFormatterMiddleware attaches paginated method to res', () => {
  const req = {};
  const res = {};
  const next = () => {};
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(typeof res.paginated, 'function');
});

test('responseFormatterMiddleware calls next', () => {
  const req = {};
  const res = {};
  let nextCalled = false;
  const next = () => { nextCalled = true; };
  responseFormatterMiddleware(req, res, next);
  assert.strictEqual(nextCalled, true);
});

// ============================================
// Middleware Integration Tests
// ============================================
console.log('\n--- Middleware Integration Tests ---');

test('res.success sends correct status and JSON', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.success({ id: 1 });

  assert.strictEqual(sentStatus, 200);
  assertDeepEqual(sentJson, {
    status: 'success',
    data: { id: 1 }
  });
});

test('res.created sends 201 status', () => {
  const req = {};
  let sentStatus = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function () {
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.created({ id: 1 });

  assert.strictEqual(sentStatus, 201);
});

test('res.error sends correct status and error JSON', () => {
  const req = { requestId: 'req_test_123' };
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.error('Server error', { code: 'TEST_ERROR' }, 500);

  assert.strictEqual(sentStatus, 500);
  assert.strictEqual(sentJson.status, 'error');
  assert.strictEqual(sentJson.error.message, 'Server error');
  assert.strictEqual(sentJson.error.code, 'TEST_ERROR');
  assert.strictEqual(sentJson.error.requestId, 'req_test_123');
});

test('res.validationError sends 400 status', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.validationError({ email: 'Invalid' });

  assert.strictEqual(sentStatus, 400);
  assert.strictEqual(sentJson.error.code, 'VALIDATION_ERROR');
});

test('res.notFound sends 404 status', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.notFound('User not found');

  assert.strictEqual(sentStatus, 404);
  assert.strictEqual(sentJson.error.code, 'NOT_FOUND');
  assert.strictEqual(sentJson.error.message, 'User not found');
});

test('res.unauthorized sends 401 status', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.unauthorized();

  assert.strictEqual(sentStatus, 401);
  assert.strictEqual(sentJson.error.code, 'UNAUTHORIZED');
});

test('res.forbidden sends 403 status', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.forbidden();

  assert.strictEqual(sentStatus, 403);
  assert.strictEqual(sentJson.error.code, 'FORBIDDEN');
});

test('res.paginated sends paginated response', () => {
  const req = {};
  let sentStatus = null;
  let sentJson = null;
  const res = {
    status: function (code) {
      sentStatus = code;
      return this;
    },
    json: function (data) {
      sentJson = data;
      return this;
    }
  };
  const next = () => {};

  responseFormatterMiddleware(req, res, next);
  res.paginated([1, 2, 3], { page: 1, limit: 10, total: 3 });

  assert.strictEqual(sentStatus, 200);
  assert.strictEqual(sentJson.status, 'success');
  assert.deepStrictEqual(sentJson.data, [1, 2, 3]);
  assert.strictEqual(sentJson.meta.pagination.page, 1);
  assert.strictEqual(sentJson.meta.pagination.total, 3);
});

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
