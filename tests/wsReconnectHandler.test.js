'use strict';

const WsReconnectHandler = require('../public/js/wsReconnectHandler');
const WsReconnect = require('../public/js/wsReconnect');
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

// Helpers
function makeFakeSetTimeout() {
  var calls = [];
  var fn = function (callback, delay) {
    var id = calls.length;
    calls.push({ callback: callback, delay: delay, id: id, fired: false, cancelled: false });
    return id;
  };
  fn.calls = calls;
  fn.fire = function (id) {
    var call = calls[id];
    if (call && !call.fired && !call.cancelled) {
      call.fired = true;
      call.callback();
    }
  };
  fn.fireAll = function () {
    calls.forEach(function (call) {
      if (!call.fired && !call.cancelled) { call.fired = true; call.callback(); }
    });
  };
  return fn;
}

function makeFakeClearTimeout(fakeSetTimeout) {
  return function (id) {
    if (fakeSetTimeout && fakeSetTimeout.calls[id]) {
      fakeSetTimeout.calls[id].cancelled = true;
    }
  };
}

function makeFakeReconnect() {
  // Minimal stub matching WsReconnect public API
  var state = {
    initOpts: null,
    active: false,
    attempts: 0,
    closeCalled: 0,
    successCalled: 0,
    stopCalled: 0,
    _connectFn: null
  };
  return {
    _state: state,
    init: function (opts) {
      state.initOpts = opts;
      state.active = true;
      state.attempts = 0;
      state._connectFn = opts && opts.connect;
    },
    onConnectionClose: function () { state.closeCalled++; },
    onConnectionSuccess: function () { state.successCalled++; state.attempts = 0; },
    stop: function () { state.stopCalled++; state.active = false; },
    isActive: function () { return state.active; },
    getAttempts: function () { return state.attempts; },
    // simulate a reconnect attempt firing
    fireAttempt: function (attempt) {
      if (state.initOpts && state.initOpts.onReconnect) state.initOpts.onReconnect(attempt, 1000);
      if (state._connectFn) state._connectFn(state.initOpts && state.initOpts.url);
    },
    // simulate exhausting max attempts
    fireGaveUp: function (attempts) {
      if (state.initOpts && state.initOpts.onFailed) state.initOpts.onFailed(attempts);
    }
  };
}

function makeFakeErrorHandler() {
  var state = { initCalled: false, handleCloseCalled: 0, handleErrorCalled: 0, closeResult: null, errorResult: null };
  return {
    _state: state,
    init: function () { state.initCalled = true; },
    handleClose: function (event) {
      state.handleCloseCalled++;
      return state.closeResult || { retryable: true, type: 'network', code: 1006 };
    },
    handleError: function (event) {
      state.handleErrorCalled++;
      return state.errorResult || { retryable: true, type: 'network' };
    }
  };
}

function reset() {
  WsReconnectHandler._reset();
  WsReconnect._reset();
  WsErrorHandler._reset();
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof WsReconnectHandler.init === 'function', 'init is a function');
assert(typeof WsReconnectHandler.onClose === 'function', 'onClose is a function');
assert(typeof WsReconnectHandler.onError === 'function', 'onError is a function');
assert(typeof WsReconnectHandler.onOpen === 'function', 'onOpen is a function');
assert(typeof WsReconnectHandler.stop === 'function', 'stop is a function');
assert(typeof WsReconnectHandler.isReconnecting === 'function', 'isReconnecting is a function');
assert(typeof WsReconnectHandler._reset === 'function', '_reset is a function');

// --- init ---

console.log('\n[init]');

reset();
var fakeRC = makeFakeReconnect();
var fakeEH = makeFakeErrorHandler();
var connectCalls = [];
WsReconnectHandler.init({
  url: 'ws://localhost:3000',
  connect: function (url) { connectCalls.push(url); },
  wsReconnect: fakeRC,
  wsErrorHandler: fakeEH
});
assert(fakeRC._state.initOpts !== null, 'init() calls wsReconnect.init()');
assertEqual(fakeRC._state.initOpts.url, 'ws://localhost:3000', 'wsReconnect.init() receives correct url');
assert(fakeEH._state.initCalled, 'init() calls wsErrorHandler.init()');

reset();
var fakeRC2 = makeFakeReconnect();
WsReconnectHandler.init({
  url: 'ws://localhost', maxAttempts: 5, baseDelay: 500, maxDelay: 10000, factor: 3,
  connect: function () {},
  wsReconnect: fakeRC2, wsErrorHandler: makeFakeErrorHandler()
});
assertEqual(fakeRC2._state.initOpts.maxAttempts, 5, 'maxAttempts passed to WsReconnect');
assertEqual(fakeRC2._state.initOpts.baseDelay, 500, 'baseDelay passed to WsReconnect');
assertEqual(fakeRC2._state.initOpts.maxDelay, 10000, 'maxDelay passed to WsReconnect');
assertEqual(fakeRC2._state.initOpts.factor, 3, 'factor passed to WsReconnect');

// --- isReconnecting ---

console.log('\n[isReconnecting]');

reset();
assert(!WsReconnectHandler.isReconnecting(), 'isReconnecting() is false before init');

reset();
var fakeRC3 = makeFakeReconnect();
WsReconnectHandler.init({ url: 'ws://localhost', connect: function () {}, wsReconnect: fakeRC3, wsErrorHandler: makeFakeErrorHandler() });
assert(WsReconnectHandler.isReconnecting(), 'isReconnecting() is true after init');

// --- onClose (retryable) ---

console.log('\n[onClose - retryable]');

reset();
var fakeRC4 = makeFakeReconnect();
var fakeEH4 = makeFakeErrorHandler();
fakeEH4._state.closeResult = { retryable: true, type: 'network', code: 1006 };
WsReconnectHandler.init({ url: 'ws://localhost', connect: function () {}, wsReconnect: fakeRC4, wsErrorHandler: fakeEH4 });
WsReconnectHandler.onClose({ code: 1006 });
assertEqual(fakeEH4._state.handleCloseCalled, 1, 'onClose calls errorHandler.handleClose');
assertEqual(fakeRC4._state.closeCalled, 1, 'onClose calls wsReconnect.onConnectionClose() for retryable error');

// --- onClose (non-retryable) ---

console.log('\n[onClose - non-retryable]');

reset();
var fakeRC5 = makeFakeReconnect();
var fakeEH5 = makeFakeErrorHandler();
fakeEH5._state.closeResult = { retryable: false, type: 'auth_failed', code: 4001 };
var nonRetryType = null;
WsReconnectHandler.init({
  url: 'ws://localhost', connect: function () {},
  wsReconnect: fakeRC5, wsErrorHandler: fakeEH5,
  onNonRetryable: function (type) { nonRetryType = type; }
});
WsReconnectHandler.onClose({ code: 4001 });
assertEqual(fakeRC5._state.closeCalled, 0, 'onClose does NOT call wsReconnect.onConnectionClose() for non-retryable error');
assertEqual(nonRetryType, 'auth_failed', 'onClose fires onNonRetryable callback with error type');

// --- onError (retryable) ---

console.log('\n[onError - retryable]');

reset();
var fakeRC6 = makeFakeReconnect();
var fakeEH6 = makeFakeErrorHandler();
fakeEH6._state.errorResult = { retryable: true, type: 'network' };
WsReconnectHandler.init({ url: 'ws://localhost', connect: function () {}, wsReconnect: fakeRC6, wsErrorHandler: fakeEH6 });
WsReconnectHandler.onError({});
assertEqual(fakeEH6._state.handleErrorCalled, 1, 'onError calls errorHandler.handleError');
assertEqual(fakeRC6._state.closeCalled, 1, 'onError calls wsReconnect.onConnectionClose() for retryable error');

// --- onError (non-retryable threshold) ---

console.log('\n[onError - non-retryable]');

reset();
var fakeRC7 = makeFakeReconnect();
var fakeEH7 = makeFakeErrorHandler();
fakeEH7._state.errorResult = { retryable: false, type: 'network' };
var errorNonRetryType = null;
WsReconnectHandler.init({
  url: 'ws://localhost', connect: function () {},
  wsReconnect: fakeRC7, wsErrorHandler: fakeEH7,
  onNonRetryable: function (type) { errorNonRetryType = type; }
});
WsReconnectHandler.onError({});
assertEqual(fakeRC7._state.closeCalled, 0, 'onError does NOT reconnect when error handler says non-retryable');
assertEqual(errorNonRetryType, 'network', 'onError fires onNonRetryable for threshold-exceeded error');

// --- onOpen ---

console.log('\n[onOpen]');

reset();
var fakeRC8 = makeFakeReconnect();
var reconnectedCalled = 0;
WsReconnectHandler.init({
  url: 'ws://localhost', connect: function () {},
  wsReconnect: fakeRC8, wsErrorHandler: makeFakeErrorHandler(),
  onReconnected: function () { reconnectedCalled++; }
});
WsReconnectHandler.onOpen();
assertEqual(fakeRC8._state.successCalled, 1, 'onOpen calls wsReconnect.onConnectionSuccess()');
assertEqual(reconnectedCalled, 1, 'onOpen fires onReconnected callback');

// --- stop ---

console.log('\n[stop]');

reset();
var fakeRC9 = makeFakeReconnect();
WsReconnectHandler.init({ url: 'ws://localhost', connect: function () {}, wsReconnect: fakeRC9, wsErrorHandler: makeFakeErrorHandler() });
assert(WsReconnectHandler.isReconnecting(), 'isReconnecting() true before stop');
WsReconnectHandler.stop();
assert(!WsReconnectHandler.isReconnecting(), 'isReconnecting() false after stop');
assertEqual(fakeRC9._state.stopCalled, 1, 'stop() calls wsReconnect.stop()');

// --- no-op when not armed ---

console.log('\n[no-op when not armed]');

reset();
var fakeRCA = makeFakeReconnect();
var fakeEHA = makeFakeErrorHandler();
// Don't call init
WsReconnectHandler.onClose({ code: 1006 }, { wsReconnect: fakeRCA, wsErrorHandler: fakeEHA });
assertEqual(fakeEHA._state.handleCloseCalled, 0, 'onClose is no-op before init');
WsReconnectHandler.onError({}, { wsReconnect: fakeRCA, wsErrorHandler: fakeEHA });
assertEqual(fakeEHA._state.handleErrorCalled, 0, 'onError is no-op before init');
WsReconnectHandler.onOpen({ wsReconnect: fakeRCA });
assertEqual(fakeRCA._state.successCalled, 0, 'onOpen is no-op before init');

// --- onReconnecting callback + onGaveUp callback ---

console.log('\n[onReconnecting + onGaveUp]');

reset();
var fakeRCB = makeFakeReconnect();
var reconnectingCalls = [];
var gaveUpAttempts = null;
WsReconnectHandler.init({
  url: 'ws://localhost', connect: function () {},
  wsReconnect: fakeRCB, wsErrorHandler: makeFakeErrorHandler(),
  onReconnecting: function (attempt, delay) { reconnectingCalls.push({ attempt: attempt, delay: delay }); },
  onGaveUp: function (attempts) { gaveUpAttempts = attempts; }
});
// Simulate WsReconnect calling back onReconnect
fakeRCB.fireAttempt(1);
assertEqual(reconnectingCalls.length, 1, 'onReconnecting called when WsReconnect fires attempt');
assertEqual(reconnectingCalls[0].attempt, 1, 'onReconnecting receives attempt number');

// Simulate WsReconnect calling onFailed
fakeRCB.fireGaveUp(10);
assertEqual(gaveUpAttempts, 10, 'onGaveUp called with attempt count when WsReconnect gives up');

// --- connect function wired ---

console.log('\n[connect function]');

reset();
var fakeRCC = makeFakeReconnect();
var connectUrls = [];
WsReconnectHandler.init({
  url: 'ws://game.example.com',
  connect: function (url) { connectUrls.push(url); },
  wsReconnect: fakeRCC, wsErrorHandler: makeFakeErrorHandler()
});
// Simulate WsReconnect calling the connect function
fakeRCC.fireAttempt(1);
assertEqual(connectUrls.length, 1, 'connect function called on reconnect attempt');
assertEqual(connectUrls[0], 'ws://game.example.com', 'connect function called with correct URL');

// --- _reset ---

console.log('\n[_reset]');

reset();
var fakeRCD = makeFakeReconnect();
WsReconnectHandler.init({ url: 'ws://localhost', connect: function () {}, wsReconnect: fakeRCD, wsErrorHandler: makeFakeErrorHandler() });
assert(WsReconnectHandler.isReconnecting(), 'isReconnecting() true after init');
WsReconnectHandler._reset();
assert(!WsReconnectHandler.isReconnecting(), 'isReconnecting() false after _reset');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
