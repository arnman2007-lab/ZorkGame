'use strict';

const WsErrorHandler = require('../public/js/wsErrorHandler');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', JSON.stringify(expected), '| got:', JSON.stringify(actual));
    failed++;
  }
}

// ── ERROR_TYPES constant ───────────────────────────────────────────────────────

console.log('\nERROR_TYPES');

(function () {
  assert(WsErrorHandler.ERROR_TYPES.NETWORK === 'network', 'ERROR_TYPES.NETWORK is "network"');
  assert(WsErrorHandler.ERROR_TYPES.AUTH_FAILED === 'auth_failed', 'ERROR_TYPES.AUTH_FAILED is "auth_failed"');
  assert(WsErrorHandler.ERROR_TYPES.SERVER_CLOSED === 'server_closed', 'ERROR_TYPES.SERVER_CLOSED is "server_closed"');
  assert(WsErrorHandler.ERROR_TYPES.SERVER_ERROR === 'server_error', 'ERROR_TYPES.SERVER_ERROR is "server_error"');
  assert(WsErrorHandler.ERROR_TYPES.RATE_LIMITED === 'rate_limited', 'ERROR_TYPES.RATE_LIMITED is "rate_limited"');
  assert(WsErrorHandler.ERROR_TYPES.UNKNOWN === 'unknown', 'ERROR_TYPES.UNKNOWN is "unknown"');
})();

// ── CLOSE_CODES constant ───────────────────────────────────────────────────────

console.log('\nCLOSE_CODES');

(function () {
  assertEqual(WsErrorHandler.CLOSE_CODES.NORMAL, 1000, 'CLOSE_CODES.NORMAL is 1000');
  assertEqual(WsErrorHandler.CLOSE_CODES.ABNORMAL, 1006, 'CLOSE_CODES.ABNORMAL is 1006');
  assertEqual(WsErrorHandler.CLOSE_CODES.SERVER_ERROR, 1011, 'CLOSE_CODES.SERVER_ERROR is 1011');
  assertEqual(WsErrorHandler.CLOSE_CODES.AUTH_FAILED, 4001, 'CLOSE_CODES.AUTH_FAILED is 4001');
  assertEqual(WsErrorHandler.CLOSE_CODES.RATE_LIMITED, 4029, 'CLOSE_CODES.RATE_LIMITED is 4029');
})();

// ── classifyCloseCode ──────────────────────────────────────────────────────────

console.log('\nclassifyCloseCode()');

(function () {
  assertEqual(WsErrorHandler.classifyCloseCode(1000), 'server_closed', 'code 1000 (normal) -> server_closed');
  assertEqual(WsErrorHandler.classifyCloseCode(1001), 'server_closed', 'code 1001 (going away) -> server_closed');
  assertEqual(WsErrorHandler.classifyCloseCode(1006), 'network', 'code 1006 (abnormal) -> network');
  assertEqual(WsErrorHandler.classifyCloseCode(1011), 'server_error', 'code 1011 (server error) -> server_error');
  assertEqual(WsErrorHandler.classifyCloseCode(1015), 'network', 'code 1015 (TLS) -> network');
  assertEqual(WsErrorHandler.classifyCloseCode(4001), 'auth_failed', 'code 4001 (auth failed) -> auth_failed');
  assertEqual(WsErrorHandler.classifyCloseCode(4003), 'auth_failed', 'code 4003 (forbidden) -> auth_failed');
  assertEqual(WsErrorHandler.classifyCloseCode(4029), 'rate_limited', 'code 4029 (rate limited) -> rate_limited');
  assertEqual(WsErrorHandler.classifyCloseCode(4999), 'auth_failed', 'unknown 4xxx code -> auth_failed');
  assertEqual(WsErrorHandler.classifyCloseCode(1002), 'network', 'code 1002 (protocol error) -> network');
  assertEqual(WsErrorHandler.classifyCloseCode(0), 'unknown', 'code 0 -> unknown');
})();

// ── isRetryable ────────────────────────────────────────────────────────────────

console.log('\nisRetryable()');

(function () {
  assert(WsErrorHandler.isRetryable('network'), 'network errors are retryable');
  assert(WsErrorHandler.isRetryable('server_closed'), 'server_closed is retryable');
  assert(WsErrorHandler.isRetryable('server_error'), 'server_error is retryable');
  assert(WsErrorHandler.isRetryable('unknown'), 'unknown errors are retryable');
  assert(!WsErrorHandler.isRetryable('auth_failed'), 'auth_failed is NOT retryable');
  assert(!WsErrorHandler.isRetryable('rate_limited'), 'rate_limited is NOT retryable');
})();

// ── init ──────────────────────────────────────────────────────────────────────

console.log('\ninit()');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  assertEqual(WsErrorHandler.getErrorCount(), 0, 'error count is 0 after init');
  assertEqual(WsErrorHandler.getLastError(), null, 'lastError is null after init');
})();

(function () {
  WsErrorHandler._reset();
  var called = false;
  WsErrorHandler.init({ onRetryable: function () { called = true; } });
  WsErrorHandler.handleClose({ code: 1006 }, { now: 1000 });
  assert(called, 'onRetryable callback is invoked on init with callback');
})();

// ── handleError ───────────────────────────────────────────────────────────────

console.log('\nhandleError()');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  var result = WsErrorHandler.handleError({}, { now: 1000 });
  assertEqual(result.type, 'network', 'handleError returns type=network');
  assertEqual(result.retryable, true, 'handleError returns retryable=true');
  assertEqual(result.errorCount, 1, 'handleError returns errorCount=1');
})();

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  WsErrorHandler.handleError({}, { now: 1000 });
  var last = WsErrorHandler.getLastError();
  assert(last !== null, 'getLastError returns entry after handleError');
  assertEqual(last.type, 'network', 'lastError type is network');
  assertEqual(last.timestamp, 1000, 'lastError timestamp is recorded');
})();

(function () {
  WsErrorHandler._reset();
  var retryableArgs = null;
  WsErrorHandler.init({ onRetryable: function (type, event) { retryableArgs = { type: type, event: event }; } });
  var fakeEvent = { message: 'connection refused' };
  WsErrorHandler.handleError(fakeEvent, { now: 1000 });
  assert(retryableArgs !== null, 'onRetryable callback is called on handleError');
  assertEqual(retryableArgs.type, 'network', 'onRetryable receives correct error type');
  assert(retryableArgs.event === fakeEvent, 'onRetryable receives the original event');
})();

(function () {
  WsErrorHandler._reset();
  var thresholdCount = null;
  WsErrorHandler.init({ maxErrors: 3, onThresholdReached: function (n) { thresholdCount = n; } });
  WsErrorHandler.handleError({}, { now: 1000 });
  WsErrorHandler.handleError({}, { now: 2000 });
  assert(thresholdCount === null, 'threshold not reached after 2 errors (max=3)');
  var result = WsErrorHandler.handleError({}, { now: 3000 });
  assert(thresholdCount !== null, 'onThresholdReached called at 3rd error');
  assertEqual(result.retryable, false, 'handleError returns retryable=false at threshold');
  assert(result.thresholdReached === true, 'handleError reports thresholdReached=true');
})();

// ── handleClose ───────────────────────────────────────────────────────────────

console.log('\nhandleClose()');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  var result = WsErrorHandler.handleClose({ code: 1006 }, { now: 1000 });
  assertEqual(result.type, 'network', 'handleClose code 1006 -> type=network');
  assertEqual(result.retryable, true, 'network close is retryable');
  assertEqual(result.code, 1006, 'handleClose includes close code in result');
})();

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  var result = WsErrorHandler.handleClose({ code: 1000 }, { now: 1000 });
  assertEqual(result.type, 'server_closed', 'code 1000 -> type=server_closed');
  assertEqual(result.retryable, true, 'server_closed is retryable');
})();

(function () {
  WsErrorHandler._reset();
  var nonRetryableArgs = null;
  WsErrorHandler.init({
    onNonRetryable: function (type, code, event) {
      nonRetryableArgs = { type: type, code: code, event: event };
    }
  });
  var fakeEvent = { code: 4001 };
  WsErrorHandler.handleClose(fakeEvent, { now: 1000 });
  assert(nonRetryableArgs !== null, 'onNonRetryable callback called for auth_failed');
  assertEqual(nonRetryableArgs.type, 'auth_failed', 'onNonRetryable receives type=auth_failed');
  assertEqual(nonRetryableArgs.code, 4001, 'onNonRetryable receives close code');
})();

(function () {
  WsErrorHandler._reset();
  var retryableCalled = false;
  WsErrorHandler.init({ onRetryable: function () { retryableCalled = true; } });
  WsErrorHandler.handleClose({ code: 4001 }, { now: 1000 });
  assert(!retryableCalled, 'onRetryable NOT called for auth_failed close');
})();

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  var result = WsErrorHandler.handleClose({ code: 4029 }, { now: 1000 });
  assertEqual(result.type, 'rate_limited', 'code 4029 -> type=rate_limited');
  assertEqual(result.retryable, false, 'rate_limited is NOT retryable');
})();

// ── error window / pruning ────────────────────────────────────────────────────

console.log('\nerror window pruning');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({ errorWindow: 5000, maxErrors: 10 });
  // Add errors at t=0, t=1000, t=2000
  WsErrorHandler.handleError({}, { now: 0 });
  WsErrorHandler.handleError({}, { now: 1000 });
  WsErrorHandler.handleError({}, { now: 2000 });
  assertEqual(WsErrorHandler.getErrorCount(), 3, '3 errors in window');
  // Next call at t=6000 prunes errors from t=0 (6000-5000=1000 cutoff)
  WsErrorHandler.handleError({}, { now: 6000 });
  // t=0 is pruned, t=1000 is at boundary (1000 > 1000 is false so pruned too), t=2000 and t=6000 remain
  assert(WsErrorHandler.getErrorCount() <= 3, 'old errors pruned outside window');
})();

// ── getErrorCount ─────────────────────────────────────────────────────────────

console.log('\ngetErrorCount()');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  assertEqual(WsErrorHandler.getErrorCount(), 0, 'error count starts at 0');
  WsErrorHandler.handleError({}, { now: 1000 });
  assertEqual(WsErrorHandler.getErrorCount(), 1, 'error count is 1 after one error');
  WsErrorHandler.handleClose({ code: 1006 }, { now: 2000 });
  assertEqual(WsErrorHandler.getErrorCount(), 2, 'error count is 2 after error + close');
})();

// ── reset ─────────────────────────────────────────────────────────────────────

console.log('\nreset()');

(function () {
  WsErrorHandler._reset();
  WsErrorHandler.init({});
  WsErrorHandler.handleError({}, { now: 1000 });
  WsErrorHandler.handleClose({ code: 1006 }, { now: 2000 });
  WsErrorHandler.reset();
  assertEqual(WsErrorHandler.getErrorCount(), 0, 'reset clears error count');
  assertEqual(WsErrorHandler.getLastError(), null, 'reset clears lastError');
})();

// ── _reset ────────────────────────────────────────────────────────────────────

console.log('\n_reset()');

(function () {
  WsErrorHandler.init({ maxErrors: 2 });
  WsErrorHandler.handleError({}, { now: 1000 });
  WsErrorHandler._reset();
  assertEqual(WsErrorHandler.getErrorCount(), 0, '_reset clears error count');
  assertEqual(WsErrorHandler.getLastError(), null, '_reset clears lastError');
  // After _reset, default maxErrors (10) restored - should handle more errors
  for (var i = 0; i < 5; i++) {
    WsErrorHandler.handleError({}, { now: 1000 + i });
  }
  assertEqual(WsErrorHandler.getErrorCount(), 5, '_reset restores default maxErrors');
})();

// ── results ───────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
