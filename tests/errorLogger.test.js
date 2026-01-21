/**
 * Error Logger Middleware Tests
 * Validates error logging and handling middleware
 */

const http = require('http');
const express = require('express');
const {
  LogLevel,
  configure,
  reset,
  getLogger,
  requestLogger,
  notFoundHandler,
  errorHandler,
  createError,
  asyncHandler
} = require('../server/middleware/errorLogger');

let app;
let server;
const PORT = 3997; // Use unique port for testing

function startServer(customApp) {
  return new Promise((resolve) => {
    server = customApp.listen(PORT, () => {
      resolve();
    });
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (server) {
      server.close(() => {
        server = null;
        // Small delay to ensure port is released
        setTimeout(resolve, 100);
      });
    } else {
      resolve();
    }
  });
}

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path: path,
        method: options.method || 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          ...options.headers
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve({ status: res.statusCode, body: json });
          } catch (e) {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (options.body) {
      req.write(JSON.stringify(options.body));
    }
    req.end();
  });
}

function createTestApp() {
  const testApp = express();
  testApp.use(express.json());
  testApp.use(requestLogger);
  return testApp;
}

// ============================================
// Unit Tests (no server needed)
// ============================================

async function testLogLevelExists() {
  console.log('Testing LogLevel constant...');

  if (LogLevel.ERROR !== 'ERROR') {
    throw new Error('LogLevel.ERROR should be "ERROR"');
  }
  console.log('  - LogLevel.ERROR: PASSED');

  if (LogLevel.WARN !== 'WARN') {
    throw new Error('LogLevel.WARN should be "WARN"');
  }
  console.log('  - LogLevel.WARN: PASSED');

  if (LogLevel.INFO !== 'INFO') {
    throw new Error('LogLevel.INFO should be "INFO"');
  }
  console.log('  - LogLevel.INFO: PASSED');
}

async function testCreateError() {
  console.log('Testing createError helper...');

  const error1 = createError('Test error');
  if (!(error1 instanceof Error)) {
    throw new Error('createError should return Error instance');
  }
  console.log('  - Returns Error instance: PASSED');

  if (error1.message !== 'Test error') {
    throw new Error('Error message should match');
  }
  console.log('  - Error message matches: PASSED');

  if (error1.statusCode !== 500) {
    throw new Error('Default statusCode should be 500');
  }
  console.log('  - Default statusCode is 500: PASSED');

  if (error1.code !== 'ERROR') {
    throw new Error('Default code should be "ERROR"');
  }
  console.log('  - Default code is "ERROR": PASSED');

  const error2 = createError('Not found', 404, 'NOT_FOUND');
  if (error2.statusCode !== 404) {
    throw new Error('Custom statusCode should be 404');
  }
  console.log('  - Custom statusCode is 404: PASSED');

  if (error2.code !== 'NOT_FOUND') {
    throw new Error('Custom code should be "NOT_FOUND"');
  }
  console.log('  - Custom code is "NOT_FOUND": PASSED');
}

async function testConfigureAndReset() {
  console.log('Testing configure and reset...');

  // Reset to default first
  reset();

  const logs = [];
  const customLogger = {
    error: (msg, meta) => logs.push({ level: 'error', msg, meta }),
    warn: (msg, meta) => logs.push({ level: 'warn', msg, meta }),
    info: (msg, meta) => logs.push({ level: 'info', msg, meta })
  };

  configure({ logger: customLogger });

  const logger = getLogger();
  logger.info('Test message', { test: true });

  if (logs.length !== 1) {
    throw new Error('Custom logger should have been called');
  }
  console.log('  - Custom logger is used after configure: PASSED');

  if (logs[0].level !== 'info') {
    throw new Error('Log level should be info');
  }
  console.log('  - Log level is correct: PASSED');

  if (logs[0].msg !== 'Test message') {
    throw new Error('Log message should match');
  }
  console.log('  - Log message matches: PASSED');

  // Reset back to default
  reset();
  console.log('  - Reset to default: PASSED');
}

async function testAsyncHandler() {
  console.log('Testing asyncHandler wrapper...');

  // Test successful async function
  const successFn = async (req, res) => {
    return 'success';
  };

  const wrappedSuccess = asyncHandler(successFn);
  if (typeof wrappedSuccess !== 'function') {
    throw new Error('asyncHandler should return a function');
  }
  console.log('  - Returns a function: PASSED');

  // Test that it catches errors
  const errorFn = async () => {
    throw new Error('Async error');
  };

  const wrappedError = asyncHandler(errorFn);
  let caughtError = null;
  const nextFn = (err) => { caughtError = err; };

  await wrappedError({}, {}, nextFn);

  if (!caughtError) {
    throw new Error('asyncHandler should catch and forward errors');
  }
  console.log('  - Catches async errors: PASSED');

  if (caughtError.message !== 'Async error') {
    throw new Error('Error message should be preserved');
  }
  console.log('  - Error message is preserved: PASSED');
}

// ============================================
// Integration Tests (with server)
// ============================================

async function testNotFoundHandler() {
  console.log('Testing 404 Not Found handling...');

  app = createTestApp();
  app.get('/exists', (req, res) => res.json({ ok: true }));
  app.use(notFoundHandler);
  app.use(errorHandler);

  await startServer(app);

  // Test existing route works
  const goodResponse = await makeRequest('/exists');
  if (goodResponse.status !== 200) {
    throw new Error('Existing route should return 200');
  }
  console.log('  - Existing route returns 200: PASSED');

  // Test non-existent route returns 404
  const badResponse = await makeRequest('/does-not-exist');
  if (badResponse.status !== 404) {
    throw new Error(`Expected status 404, got ${badResponse.status}`);
  }
  console.log('  - Non-existent route returns 404: PASSED');

  if (!badResponse.body.error) {
    throw new Error('Response should have error object');
  }
  console.log('  - Response has error object: PASSED');

  if (badResponse.body.error.code !== 'NOT_FOUND') {
    throw new Error('Error code should be NOT_FOUND');
  }
  console.log('  - Error code is NOT_FOUND: PASSED');

  await stopServer();
}

async function testErrorHandler() {
  console.log('Testing error handler middleware...');

  app = createTestApp();

  // Route that throws an error
  app.get('/throw-error', (req, res, next) => {
    const error = new Error('Test error message');
    error.statusCode = 400;
    error.code = 'TEST_ERROR';
    next(error);
  });

  // Route that throws 500 error
  app.get('/internal-error', (req, res, next) => {
    next(new Error('Internal server error'));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  await startServer(app);

  // Test custom error
  const errorResponse = await makeRequest('/throw-error');
  if (errorResponse.status !== 400) {
    throw new Error(`Expected status 400, got ${errorResponse.status}`);
  }
  console.log('  - Custom error returns correct status: PASSED');

  if (errorResponse.body.error.message !== 'Test error message') {
    throw new Error('Error message should match');
  }
  console.log('  - Error message matches: PASSED');

  if (errorResponse.body.error.code !== 'TEST_ERROR') {
    throw new Error('Error code should match');
  }
  console.log('  - Error code matches: PASSED');

  // Test internal error defaults to 500
  const internalResponse = await makeRequest('/internal-error');
  if (internalResponse.status !== 500) {
    throw new Error(`Expected status 500, got ${internalResponse.status}`);
  }
  console.log('  - Internal error returns 500: PASSED');

  if (internalResponse.body.error.code !== 'INTERNAL_ERROR') {
    throw new Error('Internal error should have INTERNAL_ERROR code');
  }
  console.log('  - Internal error has INTERNAL_ERROR code: PASSED');

  await stopServer();
}

async function testAsyncErrorHandling() {
  console.log('Testing async error handling with asyncHandler...');

  app = createTestApp();

  // Async route that throws
  app.get('/async-error', asyncHandler(async (req, res) => {
    throw new Error('Async route error');
  }));

  // Async route that works
  app.get('/async-success', asyncHandler(async (req, res) => {
    res.json({ success: true });
  }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  await startServer(app);

  // Test async success
  const successResponse = await makeRequest('/async-success');
  if (successResponse.status !== 200) {
    throw new Error(`Expected status 200, got ${successResponse.status}`);
  }
  console.log('  - Async success route works: PASSED');

  // Test async error is caught
  const errorResponse = await makeRequest('/async-error');
  if (errorResponse.status !== 500) {
    throw new Error(`Expected status 500, got ${errorResponse.status}`);
  }
  console.log('  - Async error is caught: PASSED');

  if (errorResponse.body.error.message !== 'Async route error') {
    throw new Error('Error message should be preserved');
  }
  console.log('  - Async error message preserved: PASSED');

  await stopServer();
}

async function testRequestIdCorrelation() {
  console.log('Testing request ID correlation...');

  app = createTestApp();

  app.get('/check-request-id', (req, res) => {
    res.json({ requestId: req.requestId });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  await startServer(app);

  const response = await makeRequest('/check-request-id');
  if (response.status !== 200) {
    throw new Error(`Expected status 200, got ${response.status}`);
  }
  console.log('  - Route returns 200: PASSED');

  if (!response.body.requestId) {
    throw new Error('Request should have requestId');
  }
  console.log('  - Request has requestId: PASSED');

  if (!response.body.requestId.startsWith('req_')) {
    throw new Error('RequestId should start with req_');
  }
  console.log('  - RequestId has correct format: PASSED');

  // Verify request ID is included in error responses
  const errorResponse = await makeRequest('/trigger-404');
  if (!errorResponse.body.error.requestId) {
    throw new Error('Error response should include requestId');
  }
  console.log('  - Error response includes requestId: PASSED');

  await stopServer();
}

async function testCustomLogger() {
  console.log('Testing custom logger integration...');

  const logs = [];
  const customLogger = {
    error: (msg, meta) => logs.push({ level: 'error', msg, meta }),
    warn: (msg, meta) => logs.push({ level: 'warn', msg, meta }),
    info: (msg, meta) => logs.push({ level: 'info', msg, meta })
  };

  configure({ logger: customLogger });

  app = createTestApp();
  app.get('/test-logging', (req, res) => res.json({ ok: true }));
  app.use(notFoundHandler);
  app.use(errorHandler);

  await startServer(app);

  // Make a successful request
  await makeRequest('/test-logging');

  // Wait a moment for the 'finish' event to fire
  await new Promise(resolve => setTimeout(resolve, 50));

  const infoLogs = logs.filter(l => l.level === 'info');
  if (infoLogs.length === 0) {
    throw new Error('Should have logged info for 200 response');
  }
  console.log('  - 200 response logged as info: PASSED');

  // Make a 404 request
  logs.length = 0; // Clear logs
  await makeRequest('/not-found-test');
  await new Promise(resolve => setTimeout(resolve, 50));

  const warnLogs = logs.filter(l => l.level === 'warn');
  if (warnLogs.length === 0) {
    throw new Error('Should have logged warn for 404 response');
  }
  console.log('  - 404 response logged as warn: PASSED');

  await stopServer();
  reset(); // Reset logger to default
}

async function runTests() {
  console.log('=== Error Logger Middleware Tests ===\n');

  try {
    // Unit tests (no server needed)
    await testLogLevelExists();
    await testCreateError();
    await testConfigureAndReset();
    await testAsyncHandler();

    // Integration tests (with server)
    await testNotFoundHandler();
    await testErrorHandler();
    await testAsyncErrorHandling();
    await testRequestIdCorrelation();
    await testCustomLogger();

    // Clean up
    reset();

    console.log('\n=== All error logger tests passed ===');
    process.exit(0);
  } catch (err) {
    await stopServer();
    reset();
    console.error('\nTEST FAILED:', err.message);
    process.exit(1);
  }
}

runTests();
