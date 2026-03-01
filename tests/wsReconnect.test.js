'use strict';

const WsReconnect = require('../public/js/wsReconnect');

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
      if (!call.fired && !call.cancelled) {
        call.fired = true;
        call.callback();
      }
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

function reset() {
  WsReconnect._reset();
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof WsReconnect.init === 'function', 'init is a function');
assert(typeof WsReconnect.stop === 'function', 'stop is a function');
assert(typeof WsReconnect.cancel === 'function', 'cancel is a function');
assert(typeof WsReconnect.scheduleReconnect === 'function', 'scheduleReconnect is a function');
assert(typeof WsReconnect.onConnectionClose === 'function', 'onConnectionClose is a function');
assert(typeof WsReconnect.onConnectionSuccess === 'function', 'onConnectionSuccess is a function');
assert(typeof WsReconnect.getAttempts === 'function', 'getAttempts is a function');
assert(typeof WsReconnect.isActive === 'function', 'isActive is a function');
assert(typeof WsReconnect.computeDelay === 'function', 'computeDelay is a function');
assert(typeof WsReconnect._reset === 'function', '_reset is a function');

// --- computeDelay ---

console.log('\n[computeDelay]');

reset();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000 });
assertEqual(WsReconnect.computeDelay(0), 1000, 'computeDelay(0) = baseDelay * 2^0 = 1000');
assertEqual(WsReconnect.computeDelay(1), 2000, 'computeDelay(1) = baseDelay * 2^1 = 2000');
assertEqual(WsReconnect.computeDelay(2), 4000, 'computeDelay(2) = baseDelay * 2^2 = 4000');
assertEqual(WsReconnect.computeDelay(3), 8000, 'computeDelay(3) = baseDelay * 2^3 = 8000');
assertEqual(WsReconnect.computeDelay(4), 16000, 'computeDelay(4) = baseDelay * 2^4 = 16000');
assertEqual(WsReconnect.computeDelay(5), 30000, 'computeDelay(5) capped at maxDelay 30000');
assertEqual(WsReconnect.computeDelay(10), 30000, 'computeDelay(10) capped at maxDelay 30000');

reset();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 500, factor: 3, maxDelay: 10000 });
assertEqual(WsReconnect.computeDelay(0), 500, 'computeDelay(0) = 500 with baseDelay 500');
assertEqual(WsReconnect.computeDelay(1), 1500, 'computeDelay(1) = 1500 with factor 3');
assertEqual(WsReconnect.computeDelay(2), 4500, 'computeDelay(2) = 4500 with factor 3');
assertEqual(WsReconnect.computeDelay(3), 10000, 'computeDelay(3) capped at 10000');

// --- init ---

console.log('\n[init]');

reset();
assertEqual(WsReconnect.isActive(), false, 'isActive() is false before init');
assertEqual(WsReconnect.getAttempts(), 0, 'getAttempts() is 0 before init');

reset();
var fakeTimeout1 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost:3000', maxAttempts: 5, baseDelay: 500, factor: 2, maxDelay: 10000, setTimeout: fakeTimeout1 });
assert(WsReconnect.isActive(), 'isActive() is true after init');
assertEqual(WsReconnect.getAttempts(), 0, 'getAttempts() is 0 after init');

// --- scheduleReconnect ---

console.log('\n[scheduleReconnect]');

reset();
// scheduleReconnect does nothing when not active
var fakeTimeout2 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', setTimeout: fakeTimeout2 });
WsReconnect.stop(); // deactivate
WsReconnect.scheduleReconnect();
assertEqual(fakeTimeout2.calls.length, 0, 'scheduleReconnect does not call setTimeout when inactive');

reset();
// scheduleReconnect calls setTimeout with correct initial delay
var fakeTimeout3 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout3 });
WsReconnect.scheduleReconnect();
assertEqual(fakeTimeout3.calls.length, 1, 'scheduleReconnect calls setTimeout once');
assertEqual(fakeTimeout3.calls[0].delay, 1000, 'scheduleReconnect uses initial delay of 1000ms for attempt 0');

reset();
// scheduleReconnect fires connect function when timer fires
var connectCalled = 0;
var connectUrl = null;
var fakeTimeout4 = makeFakeSetTimeout();
WsReconnect.init({
  url: 'ws://example.com',
  baseDelay: 100,
  factor: 2,
  maxDelay: 5000,
  setTimeout: fakeTimeout4,
  connect: function (url) { connectCalled++; connectUrl = url; }
});
WsReconnect.scheduleReconnect();
assertEqual(connectCalled, 0, 'connect not called before timer fires');
fakeTimeout4.fire(0);
assertEqual(connectCalled, 1, 'connect called once when timer fires');
assertEqual(connectUrl, 'ws://example.com', 'connect called with correct URL');

reset();
// attempts increments after timer fires
var fakeTimeout5 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 100, factor: 2, maxDelay: 5000, setTimeout: fakeTimeout5, connect: function () {} });
assertEqual(WsReconnect.getAttempts(), 0, 'attempts is 0 before first reconnect');
WsReconnect.scheduleReconnect();
fakeTimeout5.fire(0);
assertEqual(WsReconnect.getAttempts(), 1, 'attempts is 1 after first timer fires');

reset();
// second schedule uses increased delay
var fakeTimeout6 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout6, connect: function () {} });
WsReconnect.scheduleReconnect();
fakeTimeout6.fire(0); // attempt 0 fires, attempts becomes 1
WsReconnect.scheduleReconnect();
assertEqual(fakeTimeout6.calls.length, 2, 'second scheduleReconnect creates new timer');
assertEqual(fakeTimeout6.calls[1].delay, 2000, 'second reconnect uses delay 2000ms (attempt 1)');

reset();
// onReconnect callback is called with attempt number and delay
var reconnectAttempts = [];
var fakeTimeout7 = makeFakeSetTimeout();
WsReconnect.init({
  url: 'ws://localhost',
  baseDelay: 500,
  factor: 2,
  maxDelay: 10000,
  setTimeout: fakeTimeout7,
  connect: function () {},
  onReconnect: function (attempt, delay) { reconnectAttempts.push({ attempt: attempt, delay: delay }); }
});
WsReconnect.scheduleReconnect();
fakeTimeout7.fire(0);
assertEqual(reconnectAttempts.length, 1, 'onReconnect called once after first timer fires');
assertEqual(reconnectAttempts[0].attempt, 1, 'onReconnect receives attempt number 1');
assertEqual(reconnectAttempts[0].delay, 500, 'onReconnect receives delay 500ms');

// --- stop ---

console.log('\n[stop]');

reset();
// stop deactivates and cancels pending timer
var fakeTimeout8 = makeFakeSetTimeout();
var fakeClear8 = makeFakeClearTimeout(fakeTimeout8);
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout8, clearTimeout: fakeClear8 });
WsReconnect.scheduleReconnect();
assertEqual(fakeTimeout8.calls.length, 1, 'timer scheduled before stop');
WsReconnect.stop();
assert(!WsReconnect.isActive(), 'isActive() is false after stop');
assert(fakeTimeout8.calls[0].cancelled, 'pending timer cancelled after stop');

reset();
// stop prevents timer callback from executing
var connectAfterStop = 0;
var fakeTimeout9 = makeFakeSetTimeout();
var fakeClear9 = makeFakeClearTimeout(fakeTimeout9);
WsReconnect.init({
  url: 'ws://localhost',
  baseDelay: 100,
  factor: 2,
  maxDelay: 5000,
  setTimeout: fakeTimeout9,
  clearTimeout: fakeClear9,
  connect: function () { connectAfterStop++; }
});
WsReconnect.scheduleReconnect();
WsReconnect.stop();
fakeTimeout9.fireAll(); // fires even cancelled callbacks - but _active is false
assertEqual(connectAfterStop, 0, 'connect not called after stop even if timer fires');

// --- maxAttempts ---

console.log('\n[maxAttempts]');

reset();
// onFailed called when maxAttempts reached
var failedCalled = 0;
var failedAttempts = 0;
var fakeTimeout10 = makeFakeSetTimeout();
WsReconnect.init({
  url: 'ws://localhost',
  maxAttempts: 3,
  baseDelay: 100,
  factor: 2,
  maxDelay: 5000,
  setTimeout: fakeTimeout10,
  connect: function () {},
  onFailed: function (attempts) { failedCalled++; failedAttempts = attempts; }
});
// fire 3 attempts
WsReconnect.scheduleReconnect(); fakeTimeout10.fire(0); // attempt 1
WsReconnect.scheduleReconnect(); fakeTimeout10.fire(1); // attempt 2
WsReconnect.scheduleReconnect(); fakeTimeout10.fire(2); // attempt 3
// now attempt 3 >= maxAttempts 3 -> onFailed should fire
WsReconnect.scheduleReconnect();
assertEqual(failedCalled, 1, 'onFailed called when maxAttempts reached');
assertEqual(failedAttempts, 3, 'onFailed receives total attempt count');
assert(!WsReconnect.isActive(), 'isActive() is false after maxAttempts reached');

reset();
// maxAttempts 0 means unlimited
var unlimitedConnects = 0;
var fakeTimeout11 = makeFakeSetTimeout();
WsReconnect.init({
  url: 'ws://localhost',
  maxAttempts: 0,
  baseDelay: 100,
  factor: 2,
  maxDelay: 5000,
  setTimeout: fakeTimeout11,
  connect: function () { unlimitedConnects++; }
});
for (var i = 0; i < 15; i++) {
  WsReconnect.scheduleReconnect();
  fakeTimeout11.fire(i);
}
assert(WsReconnect.isActive(), 'isActive() still true with maxAttempts 0 after many attempts');
assertEqual(unlimitedConnects, 15, 'unlimited retries: connect called 15 times');

// --- onConnectionClose ---

console.log('\n[onConnectionClose]');

reset();
// onConnectionClose triggers scheduleReconnect when active
var fakeTimeout12 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout12 });
WsReconnect.onConnectionClose();
assertEqual(fakeTimeout12.calls.length, 1, 'onConnectionClose schedules reconnect when active');

reset();
// onConnectionClose does nothing when inactive
var fakeTimeout13 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout13 });
WsReconnect.stop();
WsReconnect.onConnectionClose();
assertEqual(fakeTimeout13.calls.length, 0, 'onConnectionClose does nothing when inactive');

// --- onConnectionSuccess ---

console.log('\n[onConnectionSuccess]');

reset();
// onConnectionSuccess resets attempts to 0
var fakeTimeout14 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', baseDelay: 100, factor: 2, maxDelay: 5000, setTimeout: fakeTimeout14, connect: function () {} });
WsReconnect.scheduleReconnect(); fakeTimeout14.fire(0);
WsReconnect.scheduleReconnect(); fakeTimeout14.fire(1);
assertEqual(WsReconnect.getAttempts(), 2, 'attempts is 2 after two reconnects');
WsReconnect.onConnectionSuccess();
assertEqual(WsReconnect.getAttempts(), 0, 'getAttempts() resets to 0 after onConnectionSuccess');

reset();
// onConnectionSuccess calls onSuccess callback
var successCalled = 0;
var fakeTimeout15 = makeFakeSetTimeout();
WsReconnect.init({
  url: 'ws://localhost',
  baseDelay: 100,
  factor: 2,
  maxDelay: 5000,
  setTimeout: fakeTimeout15,
  onSuccess: function () { successCalled++; }
});
WsReconnect.onConnectionSuccess();
assertEqual(successCalled, 1, 'onSuccess callback called by onConnectionSuccess');

// --- cancel ---

console.log('\n[cancel]');

reset();
// cancel clears pending timer without deactivating
var fakeTimeout16 = makeFakeSetTimeout();
var fakeClear16 = makeFakeClearTimeout(fakeTimeout16);
WsReconnect.init({ url: 'ws://localhost', baseDelay: 1000, factor: 2, maxDelay: 30000, setTimeout: fakeTimeout16, clearTimeout: fakeClear16 });
WsReconnect.scheduleReconnect();
WsReconnect.cancel();
assert(fakeTimeout16.calls[0].cancelled, 'cancel clears the pending timer');
assert(WsReconnect.isActive(), 'isActive() stays true after cancel (only stop deactivates)');

// --- _reset ---

console.log('\n[_reset]');

reset();
var fakeTimeout17 = makeFakeSetTimeout();
WsReconnect.init({ url: 'ws://localhost', maxAttempts: 5, baseDelay: 500, setTimeout: fakeTimeout17, connect: function () {} });
WsReconnect.scheduleReconnect();
fakeTimeout17.fire(0);
assertEqual(WsReconnect.getAttempts(), 1, 'attempts is 1 before reset');
WsReconnect._reset();
assertEqual(WsReconnect.getAttempts(), 0, 'getAttempts() is 0 after _reset');
assert(!WsReconnect.isActive(), 'isActive() is false after _reset');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
