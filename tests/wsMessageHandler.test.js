'use strict';

const WsMessageHandler = require('../public/js/wsMessageHandler');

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

// ── init ──────────────────────────────────────────────────────────────────────

console.log('\ninit()');

(function () {
  WsMessageHandler._reset();
  assertEqual(WsMessageHandler.getRegisteredTypes().length, 0, 'no registered types after reset');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('chat', function (m) { calls.push(m); });
  WsMessageHandler._reset();
  assertEqual(WsMessageHandler.getRegisteredTypes().length, 0, 'init clears all registered handlers');
})();

// ── register ──────────────────────────────────────────────────────────────────

console.log('\nregister()');

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.register('chat', function () {});
  assert(ok, 'register returns true on success');
  assert(WsMessageHandler.getRegisteredTypes().indexOf('chat') !== -1, 'type appears in registered types');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.register('', function () {});
  assert(!ok, 'register returns false for empty type');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.register('chat', 'not-a-function');
  assert(!ok, 'register returns false for non-function handler');
})();

(function () {
  WsMessageHandler._reset();
  var h = function () {};
  WsMessageHandler.register('move', h);
  var ok = WsMessageHandler.register('move', h);
  assert(!ok, 'register returns false for duplicate handler');
})();

(function () {
  WsMessageHandler._reset();
  var h1 = function () {};
  var h2 = function () {};
  WsMessageHandler.register('move', h1);
  WsMessageHandler.register('move', h2);
  var types = WsMessageHandler.getRegisteredTypes();
  assertEqual(types.length, 1, 'two handlers on same type = one registered type');
})();

(function () {
  WsMessageHandler._reset();
  WsMessageHandler.register('chat', function () {});
  WsMessageHandler.register('move', function () {});
  var types = WsMessageHandler.getRegisteredTypes();
  assertEqual(types.length, 2, 'two distinct types registered');
})();

// ── unregister ────────────────────────────────────────────────────────────────

console.log('\nunregister()');

(function () {
  WsMessageHandler._reset();
  var h = function () {};
  WsMessageHandler.register('chat', h);
  var ok = WsMessageHandler.unregister('chat', h);
  assert(ok, 'unregister returns true on success');
  assertEqual(WsMessageHandler.getRegisteredTypes().indexOf('chat'), -1, 'type removed when no handlers remain');
})();

(function () {
  WsMessageHandler._reset();
  var h = function () {};
  var ok = WsMessageHandler.unregister('chat', h);
  assert(!ok, 'unregister returns false for unknown type');
})();

(function () {
  WsMessageHandler._reset();
  var h1 = function () {};
  var h2 = function () {};
  WsMessageHandler.register('move', h1);
  WsMessageHandler.register('move', h2);
  WsMessageHandler.unregister('move', h1);
  var calls = [];
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  // h2 should still be registered - test via handle
  WsMessageHandler.handle({ type: 'move', data: {} });
  assertEqual(calls.length, 1, 'remaining handler still fires after partial unregister');
})();

// ── registerBatch ─────────────────────────────────────────────────────────────

console.log('\nregisterBatch()');

(function () {
  WsMessageHandler._reset();
  var calls = [];
  var h = function (m) { calls.push(m.type); };
  var ok = WsMessageHandler.registerBatch(['chat', 'move', 'combat'], h);
  assert(ok, 'registerBatch returns true');
  var types = WsMessageHandler.getRegisteredTypes().sort();
  assertDeepEqual(types, ['chat', 'combat', 'move'], 'all types registered via registerBatch');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  var h = function (m) { calls.push(m.type); };
  WsMessageHandler.registerBatch(['chat', 'move'], h);
  WsMessageHandler.handle({ type: 'chat', data: 'hello' });
  WsMessageHandler.handle({ type: 'move', data: { dir: 'n' } });
  assertEqual(calls.length, 2, 'batch-registered handler fires for all registered types');
  assertEqual(calls[0], 'chat', 'first dispatch is chat');
  assertEqual(calls[1], 'move', 'second dispatch is move');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.registerBatch('not-an-array', function () {});
  assert(!ok, 'registerBatch returns false for non-array types');
})();

// ── handle - basic dispatch ───────────────────────────────────────────────────

console.log('\nhandle() - basic dispatch');

(function () {
  WsMessageHandler._reset();
  var received = null;
  WsMessageHandler.register('chat', function (m) { received = m; });
  var msg = { type: 'chat', data: 'hello' };
  var ok = WsMessageHandler.handle(msg);
  assert(ok, 'handle returns true on dispatch');
  assertEqual(received, msg, 'handler receives the message object');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.handle(null);
  assert(!ok, 'handle returns false for null message');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.handle({});
  assert(!ok, 'handle returns false for message with no type');
})();

(function () {
  WsMessageHandler._reset();
  var ok = WsMessageHandler.handle({ type: 'unknown', data: null });
  assert(ok, 'handle returns true even when no handler registered (drops message)');
  assertEqual(WsMessageHandler.getStats().dropped, 1, 'unhandled message counted as dropped');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  var h1 = function (m) { calls.push('h1'); };
  var h2 = function (m) { calls.push('h2'); };
  WsMessageHandler.register('move', h1);
  WsMessageHandler.register('move', h2);
  WsMessageHandler.handle({ type: 'move', data: {} });
  assertEqual(calls.length, 2, 'multiple handlers all fired for same type');
  assertEqual(calls[0], 'h1', 'first handler fires first');
  assertEqual(calls[1], 'h2', 'second handler fires second');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('chat', function () { calls.push('chat'); });
  WsMessageHandler.register('move', function () { calls.push('move'); });
  WsMessageHandler.handle({ type: 'chat', data: null });
  assertEqual(calls.length, 1, 'only chat handler fires for chat message');
  assertEqual(calls[0], 'chat', 'correct handler fires');
})();

// ── handle - handler errors are swallowed ─────────────────────────────────────

console.log('\nhandle() - error isolation');

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('move', function () { throw new Error('boom'); });
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  WsMessageHandler.handle({ type: 'move', data: {} });
  assertEqual(calls.length, 1, 'second handler still fires after first throws');
})();

// ── handle - deduplication ────────────────────────────────────────────────────

console.log('\nhandle() - deduplication via seqId');

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  WsMessageHandler.handle({ type: 'move', data: { dir: 'n' }, seqId: 1 });
  WsMessageHandler.handle({ type: 'move', data: { dir: 's' }, seqId: 1 }); // duplicate
  assertEqual(calls.length, 1, 'duplicate seqId message is dropped');
  assertEqual(WsMessageHandler.getStats().deduplicated, 1, 'deduplicated stat incremented');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  WsMessageHandler.handle({ type: 'move', data: { dir: 'n' }, seqId: 1 });
  WsMessageHandler.handle({ type: 'move', data: { dir: 's' }, seqId: 2 }); // newer
  assertEqual(calls.length, 2, 'higher seqId message is dispatched');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  // out-of-order: seqId 3 arrives, then seqId 2 (stale)
  WsMessageHandler.handle({ type: 'move', data: { dir: 'n' }, seqId: 3 });
  WsMessageHandler.handle({ type: 'move', data: { dir: 's' }, seqId: 2 }); // stale
  assertEqual(calls.length, 1, 'stale seqId message is dropped');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('chat', function (m) { calls.push(m); });
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  WsMessageHandler.handle({ type: 'chat', data: 'hi', seqId: 1 });
  WsMessageHandler.handle({ type: 'move', data: {}, seqId: 1 });
  assertEqual(calls.length, 2, 'seqId dedup is per-type (same seqId on diff types both dispatch)');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('move', function (m) { calls.push(m); });
  // no seqId = always dispatched
  WsMessageHandler.handle({ type: 'move', data: { dir: 'n' } });
  WsMessageHandler.handle({ type: 'move', data: { dir: 's' } });
  assertEqual(calls.length, 2, 'messages without seqId are never deduplicated');
})();

// ── setBatched / flushBatches ─────────────────────────────────────────────────

console.log('\nsetBatched() / flushBatches()');

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('position', function (m) { calls.push(m); });
  WsMessageHandler.setBatched('position');
  WsMessageHandler.handle({ type: 'position', data: { x: 1 } });
  WsMessageHandler.handle({ type: 'position', data: { x: 2 } });
  WsMessageHandler.handle({ type: 'position', data: { x: 3 } });
  // Not yet flushed
  assertEqual(calls.length, 0, 'batched messages not dispatched immediately');
  WsMessageHandler.flushBatches();
  assertEqual(calls.length, 1, 'only one message dispatched after flush');
  assertDeepEqual(calls[0].data, { x: 3 }, 'last message in batch is the one dispatched');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('position', function (m) { calls.push(m); });
  WsMessageHandler.setBatched('position');
  WsMessageHandler.handle({ type: 'position', data: { x: 1 } });
  WsMessageHandler.flushBatches();
  WsMessageHandler.handle({ type: 'position', data: { x: 2 } });
  WsMessageHandler.flushBatches();
  assertEqual(calls.length, 2, 'two separate batches produce two dispatches');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('position', function (m) { calls.push(m); });
  WsMessageHandler.setBatched('position');
  WsMessageHandler.flushBatches(); // flush with empty batch
  assertEqual(calls.length, 0, 'flush with empty batch dispatches nothing');
})();

(function () {
  WsMessageHandler._reset();
  var chatCalls = [];
  var posCalls = [];
  WsMessageHandler.register('chat', function (m) { chatCalls.push(m); });
  WsMessageHandler.register('position', function (m) { posCalls.push(m); });
  WsMessageHandler.setBatched('position');
  WsMessageHandler.handle({ type: 'chat', data: 'hello' });       // immediate
  WsMessageHandler.handle({ type: 'position', data: { x: 1 } });  // batched
  assertEqual(chatCalls.length, 1, 'non-batched type dispatched immediately');
  assertEqual(posCalls.length, 0, 'batched type not dispatched yet');
  WsMessageHandler.flushBatches();
  assertEqual(posCalls.length, 1, 'batched type dispatched after flush');
})();

(function () {
  WsMessageHandler._reset();
  var calls = [];
  WsMessageHandler.register('position', function (m) { calls.push(m); });
  WsMessageHandler.setBatched('position');
  WsMessageHandler.handle({ type: 'position', data: { x: 1 } });
  WsMessageHandler.setBatched('position', false);
  // now it should be immediate
  WsMessageHandler.handle({ type: 'position', data: { x: 2 } });
  assertEqual(calls.length, 1, 'after setBatched(false), messages are immediate');
})();

// ── getStats ──────────────────────────────────────────────────────────────────

console.log('\ngetStats()');

(function () {
  WsMessageHandler._reset();
  var h = function () {};
  WsMessageHandler.register('chat', h);
  WsMessageHandler.handle({ type: 'chat', data: null });
  WsMessageHandler.handle({ type: 'chat', data: null });
  WsMessageHandler.handle({ type: 'unknown', data: null });
  var stats = WsMessageHandler.getStats();
  assertEqual(stats.dispatched, 2, 'dispatched stat counts successful dispatches');
  assertEqual(stats.dropped, 1, 'dropped stat counts unhandled messages');
})();

(function () {
  WsMessageHandler._reset();
  var h = function () {};
  WsMessageHandler.register('pos', h);
  WsMessageHandler.setBatched('pos');
  WsMessageHandler.handle({ type: 'pos', data: {} });
  WsMessageHandler.handle({ type: 'pos', data: {} });
  var stats = WsMessageHandler.getStats();
  assertEqual(stats.batched, 2, 'batched stat counts queued messages');
  assertEqual(stats.dispatched, 0, 'dispatched stat not incremented for batched messages before flush');
  WsMessageHandler.flushBatches();
  stats = WsMessageHandler.getStats();
  assertEqual(stats.dispatched, 1, 'dispatched incremented after batch flush');
})();

// ── results ───────────────────────────────────────────────────────────────────

console.log('\n─────────────────────────────');
console.log('Results:', passed, 'passed,', failed, 'failed');
if (failed > 0) process.exit(1);
