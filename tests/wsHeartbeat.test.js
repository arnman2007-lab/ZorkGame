'use strict';

const WsHeartbeat = require('../public/js/wsHeartbeat');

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

function makeFakeSetInterval() {
  var calls = [];
  var fn = function (callback, delay) {
    var id = calls.length;
    calls.push({ callback: callback, delay: delay, id: id, fired: 0, cleared: false });
    return id;
  };
  fn.calls = calls;
  fn.fire = function (id) {
    var call = calls[id];
    if (call && !call.cleared) {
      call.fired++;
      call.callback();
    }
  };
  return fn;
}

function makeFakeClearInterval(fakeSetInterval) {
  return function (id) {
    if (fakeSetInterval && fakeSetInterval.calls[id]) {
      fakeSetInterval.calls[id].cleared = true;
    }
  };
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
  WsHeartbeat._reset();
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof WsHeartbeat.start === 'function', 'start is a function');
assert(typeof WsHeartbeat.stop === 'function', 'stop is a function');
assert(typeof WsHeartbeat.onPong === 'function', 'onPong is a function');
assert(typeof WsHeartbeat.sendPing === 'function', 'sendPing is a function');
assert(typeof WsHeartbeat.getLastPong === 'function', 'getLastPong is a function');
assert(typeof WsHeartbeat.isActive === 'function', 'isActive is a function');
assert(typeof WsHeartbeat._reset === 'function', '_reset is a function');

// --- start ---

console.log('\n[start]');

reset();
assertEqual(WsHeartbeat.isActive(), false, 'isActive() is false before start');
assertEqual(WsHeartbeat.getLastPong(), null, 'getLastPong() is null before start');

reset();
var fakeInterval1 = makeFakeSetInterval();
WsHeartbeat.start({ interval: 5000, setInterval: fakeInterval1 });
assert(WsHeartbeat.isActive(), 'isActive() is true after start');
assertEqual(fakeInterval1.calls.length, 1, 'start calls setInterval once');
assertEqual(fakeInterval1.calls[0].delay, 5000, 'setInterval called with correct interval');

// --- sendPing ---

console.log('\n[sendPing]');

reset();
var pingsSent = [];
var fakeInterval2 = makeFakeSetInterval();
WsHeartbeat.start({
  interval: 1000,
  setInterval: fakeInterval2,
  send: function (type, data) { pingsSent.push({ type: type, data: data }); }
});
fakeInterval2.fire(0);
assertEqual(pingsSent.length, 1, 'sendPing is called when interval fires');
assertEqual(pingsSent[0].type, 'ping', 'sendPing sends type "ping"');
assert(pingsSent[0].data && typeof pingsSent[0].data.timestamp === 'number', 'sendPing includes timestamp in data');

reset();
var pingsWhenInactive = [];
WsHeartbeat.start({
  interval: 1000,
  setInterval: makeFakeSetInterval(),
  send: function (type) { pingsWhenInactive.push(type); }
});
WsHeartbeat.stop();
WsHeartbeat.sendPing();
assertEqual(pingsWhenInactive.length, 0, 'sendPing does nothing when inactive');

// --- pong timeout ---

console.log('\n[pong timeout]');

reset();
var timeoutFired = false;
var fakeInterval3 = makeFakeSetInterval();
var fakeTimeout3 = makeFakeSetTimeout();
WsHeartbeat.start({
  interval: 1000,
  timeout: 500,
  setInterval: fakeInterval3,
  setTimeout: fakeTimeout3,
  send: function () {},
  onTimeout: function () { timeoutFired = true; }
});
fakeInterval3.fire(0);
assertEqual(fakeTimeout3.calls.length, 1, 'timeout started after sending ping');
assertEqual(fakeTimeout3.calls[0].delay, 500, 'timeout uses correct delay');
fakeTimeout3.fire(0);
assert(timeoutFired, 'onTimeout callback called when pong timeout fires');

reset();
var timeoutAfterPong = false;
var fakeInterval4 = makeFakeSetInterval();
var fakeTimeout4 = makeFakeSetTimeout();
var fakeClearTimeout4 = makeFakeClearTimeout(fakeTimeout4);
WsHeartbeat.start({
  interval: 1000,
  timeout: 500,
  setInterval: fakeInterval4,
  setTimeout: fakeTimeout4,
  clearTimeout: fakeClearTimeout4,
  send: function () {},
  onTimeout: function () { timeoutAfterPong = true; }
});
fakeInterval4.fire(0);
WsHeartbeat.onPong();
assert(fakeTimeout4.calls[0].cancelled, 'timeout cancelled when pong received');
assert(!timeoutAfterPong, 'onTimeout not called when pong received in time');

// --- onPong ---

console.log('\n[onPong]');

reset();
assertEqual(WsHeartbeat.getLastPong(), null, 'getLastPong() is null before any pong');
WsHeartbeat.start({ interval: 1000, setInterval: makeFakeSetInterval() });
var before = Date.now();
WsHeartbeat.onPong();
var after = Date.now();
var lastPong = WsHeartbeat.getLastPong();
assert(lastPong !== null, 'getLastPong() not null after onPong');
assert(lastPong >= before && lastPong <= after, 'getLastPong() returns a recent timestamp');

// --- stop ---

console.log('\n[stop]');

reset();
var fakeInterval5 = makeFakeSetInterval();
var fakeClearInterval5 = makeFakeClearInterval(fakeInterval5);
WsHeartbeat.start({ interval: 1000, setInterval: fakeInterval5, clearInterval: fakeClearInterval5 });
assert(WsHeartbeat.isActive(), 'isActive() true before stop');
WsHeartbeat.stop();
assert(!WsHeartbeat.isActive(), 'isActive() false after stop');
assert(fakeInterval5.calls[0].cleared, 'interval cleared on stop');

reset();
var fakeInterval6 = makeFakeSetInterval();
var fakeClearInterval6 = makeFakeClearInterval(fakeInterval6);
var fakeTimeout6 = makeFakeSetTimeout();
var fakeClearTimeout6 = makeFakeClearTimeout(fakeTimeout6);
WsHeartbeat.start({
  interval: 1000,
  timeout: 500,
  setInterval: fakeInterval6,
  clearInterval: fakeClearInterval6,
  setTimeout: fakeTimeout6,
  clearTimeout: fakeClearTimeout6,
  send: function () {}
});
fakeInterval6.fire(0);
assertEqual(fakeTimeout6.calls.length, 1, 'pong timeout started after ping');
WsHeartbeat.stop();
assert(fakeTimeout6.calls[0].cancelled, 'pong timeout cancelled on stop');

// --- zero interval ---

console.log('\n[zero interval]');

reset();
var fakeInterval7 = makeFakeSetInterval();
WsHeartbeat.start({ interval: 0, setInterval: fakeInterval7 });
assertEqual(fakeInterval7.calls.length, 0, 'setInterval not called when interval is 0');

// --- _reset ---

console.log('\n[_reset]');

reset();
var fakeInterval8 = makeFakeSetInterval();
WsHeartbeat.start({ interval: 2000, setInterval: fakeInterval8 });
WsHeartbeat.onPong();
assert(WsHeartbeat.isActive(), 'active before reset');
assert(WsHeartbeat.getLastPong() !== null, 'lastPong set before reset');
WsHeartbeat._reset();
assert(!WsHeartbeat.isActive(), 'isActive() false after _reset');
assertEqual(WsHeartbeat.getLastPong(), null, 'getLastPong() null after _reset');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
