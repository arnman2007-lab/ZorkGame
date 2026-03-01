'use strict';

const WsMessageQueue = require('../public/js/wsMessageQueue');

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

function assertDeepEqual(actual, expected, message) {
  var a = JSON.stringify(actual);
  var e = JSON.stringify(expected);
  if (a === e) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', e, '| got:', a);
    failed++;
  }
}

function makeSendFn(successUntil) {
  var calls = [];
  var fn = function (type, data) {
    calls.push({ type: type, data: data });
    if (successUntil === undefined) return true;
    return calls.length <= successUntil;
  };
  fn.calls = calls;
  return fn;
}

function makeSendFnAlwaysFail() {
  var calls = [];
  var fn = function (type, data) {
    calls.push({ type: type, data: data });
    return false;
  };
  fn.calls = calls;
  return fn;
}

// ── init ──────────────────────────────────────────────────────────────────────

console.log('\ninit()');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  assertEqual(WsMessageQueue.getLength(), 0, 'queue is empty after init');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({ maxSize: 5 });
  var results = [];
  for (var i = 0; i < 6; i++) {
    results.push(WsMessageQueue.enqueue('move', { dir: i }));
  }
  assertEqual(results[4], true, 'enqueue returns true for 5th item (at limit)');
  assertEqual(results[5], false, 'enqueue returns false when over maxSize');
  assertEqual(WsMessageQueue.getLength(), 5, 'queue capped at maxSize');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({ maxSize: 0 });
  var ok = WsMessageQueue.enqueue('chat', 'hello');
  assert(ok, 'enqueue returns true when maxSize is 0 (unlimited)');
  assertEqual(WsMessageQueue.getLength(), 1, 'queue grows when maxSize is 0');
})();

// ── enqueue ───────────────────────────────────────────────────────────────────

console.log('\nenqueue()');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  var ok = WsMessageQueue.enqueue('move', { dir: 'n' });
  assert(ok, 'enqueue returns true on success');
  assertEqual(WsMessageQueue.getLength(), 1, 'length is 1 after one enqueue');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('chat', 'hello');
  WsMessageQueue.enqueue('move', { dir: 's' });
  assertEqual(WsMessageQueue.getLength(), 2, 'length is 2 after two enqueues');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('action', undefined);
  var q = WsMessageQueue.getQueue();
  assertEqual(q[0].data, null, 'undefined data is stored as null');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('chat', { text: 'hi' });
  var q = WsMessageQueue.getQueue();
  assertEqual(q[0].type, 'chat', 'enqueued type is stored correctly');
  assertDeepEqual(q[0].data, { text: 'hi' }, 'enqueued data is stored correctly');
})();

// ── getQueue ──────────────────────────────────────────────────────────────────

console.log('\ngetQueue()');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'e' });
  var q = WsMessageQueue.getQueue();
  assertEqual(Array.isArray(q), true, 'getQueue returns an array');
  assertEqual(q.length, 1, 'getQueue returns correct length');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'w' });
  var q = WsMessageQueue.getQueue();
  q.push({ type: 'fake', data: null });
  assertEqual(WsMessageQueue.getLength(), 1, 'getQueue returns a copy, not a reference');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  var q = WsMessageQueue.getQueue();
  assertEqual(q.length, 0, 'getQueue returns empty array when queue is empty');
})();

// ── getLength ─────────────────────────────────────────────────────────────────

console.log('\ngetLength()');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  assertEqual(WsMessageQueue.getLength(), 0, 'getLength returns 0 initially');
  WsMessageQueue.enqueue('a', 1);
  assertEqual(WsMessageQueue.getLength(), 1, 'getLength returns 1 after one enqueue');
  WsMessageQueue.enqueue('b', 2);
  assertEqual(WsMessageQueue.getLength(), 2, 'getLength returns 2 after two enqueues');
})();

// ── flush ─────────────────────────────────────────────────────────────────────

console.log('\nflush() - all succeed');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  var sendFn = makeSendFn();
  var result = WsMessageQueue.flush({ send: sendFn });
  assertEqual(result.sent, 2, 'flush reports 2 sent');
  assertEqual(result.failed, 0, 'flush reports 0 failed');
  assertEqual(WsMessageQueue.getLength(), 0, 'queue is empty after successful flush');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  var sendFn = makeSendFn();
  WsMessageQueue.flush({ send: sendFn });
  assertEqual(sendFn.calls[0].type, 'move', 'flush sends messages in order (first)');
  assertEqual(sendFn.calls[1].type, 'chat', 'flush sends messages in order (second)');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  var sendFn = makeSendFn();
  WsMessageQueue.flush({ send: sendFn });
  assertDeepEqual(sendFn.calls[0].data, { dir: 'n' }, 'flush passes correct data to send');
})();

console.log('\nflush() - all fail');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  var sendFn = makeSendFnAlwaysFail();
  var result = WsMessageQueue.flush({ send: sendFn });
  assertEqual(result.sent, 0, 'flush reports 0 sent when all fail');
  assertEqual(result.failed, 2, 'flush reports 2 failed when all fail');
  assertEqual(WsMessageQueue.getLength(), 2, 'queue retains failed messages');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  var sendFn = makeSendFnAlwaysFail();
  WsMessageQueue.flush({ send: sendFn });
  var q = WsMessageQueue.getQueue();
  assertEqual(q[0].type, 'move', 'failed messages remain in correct order (first)');
  assertEqual(q[1].type, 'chat', 'failed messages remain in correct order (second)');
})();

console.log('\nflush() - partial success');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  WsMessageQueue.enqueue('action', 'attack');
  // First 2 succeed, 3rd fails
  var sendFn = makeSendFn(2);
  var result = WsMessageQueue.flush({ send: sendFn });
  assertEqual(result.sent, 2, 'partial flush reports 2 sent');
  assertEqual(result.failed, 1, 'partial flush reports 1 failed');
  assertEqual(WsMessageQueue.getLength(), 1, 'only failed message remains in queue');
  assertEqual(WsMessageQueue.getQueue()[0].type, 'action', 'remaining message is the failed one');
})();

console.log('\nflush() - empty queue');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  var sendFn = makeSendFn();
  var result = WsMessageQueue.flush({ send: sendFn });
  assertEqual(result.sent, 0, 'flushing empty queue returns sent=0');
  assertEqual(result.failed, 0, 'flushing empty queue returns failed=0');
  assertEqual(sendFn.calls.length, 0, 'send is not called for empty queue');
})();

console.log('\nflush() - no send function');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  var result = WsMessageQueue.flush({});
  assertEqual(result.sent, 0, 'flush without send returns sent=0');
  assertEqual(result.failed, 0, 'flush without send returns failed=0');
  assertEqual(WsMessageQueue.getLength(), 1, 'queue unchanged when no send function');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  var result = WsMessageQueue.flush();
  assertEqual(result.sent, 0, 'flush with no options returns sent=0');
  assertEqual(WsMessageQueue.getLength(), 1, 'queue unchanged when flush called with no args');
})();

console.log('\nflush() - onFlush callback');

(function () {
  WsMessageQueue._reset();
  var flushArgs = null;
  WsMessageQueue.init({ onFlush: function (s, f) { flushArgs = { sent: s, failed: f }; } });
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  var sendFn = makeSendFn();
  WsMessageQueue.flush({ send: sendFn });
  assert(flushArgs !== null, 'onFlush callback is called');
  assertEqual(flushArgs.sent, 2, 'onFlush receives correct sent count');
  assertEqual(flushArgs.failed, 0, 'onFlush receives correct failed count');
})();

(function () {
  WsMessageQueue._reset();
  var flushArgs = null;
  WsMessageQueue.init({ onFlush: function (s, f) { flushArgs = { sent: s, failed: f }; } });
  WsMessageQueue.enqueue('move', { dir: 'n' });
  var sendFn = makeSendFnAlwaysFail();
  WsMessageQueue.flush({ send: sendFn });
  assert(flushArgs !== null, 'onFlush callback is called even when all fail');
  assertEqual(flushArgs.sent, 0, 'onFlush receives 0 sent on all-fail');
  assertEqual(flushArgs.failed, 1, 'onFlush receives correct failed count on all-fail');
})();

(function () {
  WsMessageQueue._reset();
  var called = false;
  WsMessageQueue.init({ onFlush: function () { called = true; } });
  WsMessageQueue.flush({ send: makeSendFn() });
  assert(!called, 'onFlush is not called when queue is empty and no send needed');
})();

// ── clear ─────────────────────────────────────────────────────────────────────

console.log('\nclear()');

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.enqueue('move', { dir: 'n' });
  WsMessageQueue.enqueue('chat', 'hi');
  WsMessageQueue.clear();
  assertEqual(WsMessageQueue.getLength(), 0, 'clear removes all messages');
})();

(function () {
  WsMessageQueue._reset();
  WsMessageQueue.init({});
  WsMessageQueue.clear();
  assertEqual(WsMessageQueue.getLength(), 0, 'clear on empty queue is safe');
})();

// ── _reset ────────────────────────────────────────────────────────────────────

console.log('\n_reset()');

(function () {
  WsMessageQueue.init({ maxSize: 3 });
  WsMessageQueue.enqueue('move', {});
  WsMessageQueue._reset();
  assertEqual(WsMessageQueue.getLength(), 0, '_reset clears the queue');
  // After reset, maxSize should be back to default (100)
  for (var i = 0; i < 5; i++) {
    WsMessageQueue.enqueue('x', i);
  }
  assertEqual(WsMessageQueue.getLength(), 5, '_reset restores default maxSize (no premature cap)');
})();

// ── results ───────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
