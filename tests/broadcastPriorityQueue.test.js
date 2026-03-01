/**
 * Broadcast Priority Queue Tests
 */

const queue = require('../server/services/broadcastPriorityQueue');

// ─── Simple test framework ─────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(actual, message = '') {
  if (!actual) {
    throw new Error(`${message} Expected truthy, got ${actual}`);
  }
}

function assertFalse(actual, message = '') {
  if (actual) {
    throw new Error(`${message} Expected falsy, got ${actual}`);
  }
}

function assertNull(actual, message = '') {
  if (actual !== null) {
    throw new Error(`${message} Expected null, got ${JSON.stringify(actual)}`);
  }
}

function assertDeepEqual(actual, expected, message = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${message} Expected ${e}, got ${a}`);
  }
}

function setup() {
  queue.reset();
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

console.log('\nBroadcast Priority Queue Tests\n');

// ─── Module Structure ──────────────────────────────────────────────────────────
console.log('Module Structure:');

test('exports all required functions and constants', () => {
  const fns = [
    'enqueue', 'dequeue', 'peek', 'isEmpty', 'size', 'sizeAtPriority',
    'clear', 'drainAll', 'drainUpTo', 'flush',
    'configure', 'getConfig', 'reset',
    'getStats', 'getPriorityBreakdown'
  ];
  for (const fn of fns) {
    assertEqual(typeof queue[fn], 'function', `${fn} should be a function`);
  }
  assertEqual(typeof queue.PRIORITY, 'object', 'PRIORITY should be an object');
});

test('PRIORITY constants have correct values', () => {
  assertEqual(queue.PRIORITY.LOW, 0);
  assertEqual(queue.PRIORITY.NORMAL, 1);
  assertEqual(queue.PRIORITY.HIGH, 2);
  assertEqual(queue.PRIORITY.CRITICAL, 3);
});

// ─── enqueue ──────────────────────────────────────────────────────────────────
console.log('\nenqueue:');

test('returns enqueued=true for a valid message', () => {
  setup();
  const result = queue.enqueue({ type: 'chat', text: 'hello' });
  assertTrue(result.enqueued);
});

test('returns queueSize=1 after first enqueue', () => {
  setup();
  const result = queue.enqueue({ type: 'chat' });
  assertEqual(result.queueSize, 1);
});

test('returns enqueued=false for null message', () => {
  setup();
  const result = queue.enqueue(null);
  assertFalse(result.enqueued);
  assertEqual(result.reason, 'Invalid message');
});

test('returns enqueued=false for non-object message', () => {
  setup();
  const result = queue.enqueue('hello');
  assertFalse(result.enqueued);
});

test('accepts PRIORITY.LOW', () => {
  setup();
  const result = queue.enqueue({ type: 'chat' }, queue.PRIORITY.LOW);
  assertTrue(result.enqueued);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.LOW), 1);
});

test('accepts PRIORITY.CRITICAL', () => {
  setup();
  const result = queue.enqueue({ type: 'shutdown' }, queue.PRIORITY.CRITICAL);
  assertTrue(result.enqueued);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.CRITICAL), 1);
});

test('defaults to PRIORITY.NORMAL when no priority given', () => {
  setup();
  queue.enqueue({ type: 'action' });
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.NORMAL), 1);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.LOW), 0);
});

test('invalid priority falls back to PRIORITY.NORMAL', () => {
  setup();
  queue.enqueue({ type: 'test' }, 99);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.NORMAL), 1);
});

test('returns enqueued=false and reason="Queue full" when maxSize reached', () => {
  setup();
  queue.configure({ maxSize: 2 });
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  const result = queue.enqueue({ type: 'c' });
  assertFalse(result.enqueued);
  assertEqual(result.reason, 'Queue full');
});

test('increments stats.dropped when queue is full', () => {
  setup();
  queue.configure({ maxSize: 1 });
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  assertEqual(queue.getStats().dropped, 1);
});

// ─── dequeue ──────────────────────────────────────────────────────────────────
console.log('\ndequeue:');

test('returns null from empty queue', () => {
  setup();
  assertNull(queue.dequeue());
});

test('returns the enqueued message', () => {
  setup();
  const msg = { type: 'chat', text: 'hi' };
  queue.enqueue(msg);
  const entry = queue.dequeue();
  assertTrue(entry !== null);
  assertEqual(entry.message.type, 'chat');
  assertEqual(entry.message.text, 'hi');
});

test('reduces queue size by 1', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  queue.dequeue();
  assertEqual(queue.size(), 1);
});

test('returns entry with priority field', () => {
  setup();
  queue.enqueue({ type: 'test' }, queue.PRIORITY.HIGH);
  const entry = queue.dequeue();
  assertEqual(entry.priority, queue.PRIORITY.HIGH);
});

test('returns entry with enqueuedAt timestamp', () => {
  setup();
  const before = Date.now();
  queue.enqueue({ type: 'test' });
  const entry = queue.dequeue();
  assertTrue(entry.enqueuedAt >= before);
  assertTrue(entry.enqueuedAt <= Date.now());
});

test('CRITICAL messages dequeued before HIGH', () => {
  setup();
  queue.enqueue({ type: 'high_msg' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'critical_msg' }, queue.PRIORITY.CRITICAL);
  const first = queue.dequeue();
  assertEqual(first.message.type, 'critical_msg');
});

test('HIGH messages dequeued before NORMAL', () => {
  setup();
  queue.enqueue({ type: 'normal_msg' }, queue.PRIORITY.NORMAL);
  queue.enqueue({ type: 'high_msg' }, queue.PRIORITY.HIGH);
  const first = queue.dequeue();
  assertEqual(first.message.type, 'high_msg');
});

test('NORMAL messages dequeued before LOW', () => {
  setup();
  queue.enqueue({ type: 'low_msg' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'normal_msg' }, queue.PRIORITY.NORMAL);
  const first = queue.dequeue();
  assertEqual(first.message.type, 'normal_msg');
});

test('CRITICAL > HIGH > NORMAL > LOW ordering', () => {
  setup();
  queue.enqueue({ type: 'low' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'normal' }, queue.PRIORITY.NORMAL);
  queue.enqueue({ type: 'high' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'critical' }, queue.PRIORITY.CRITICAL);

  const order = [];
  let entry;
  while ((entry = queue.dequeue()) !== null) {
    order.push(entry.message.type);
  }
  assertDeepEqual(order, ['critical', 'high', 'normal', 'low']);
});

test('FIFO within same priority tier', () => {
  setup();
  queue.enqueue({ type: 'first' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'second' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'third' }, queue.PRIORITY.HIGH);

  const order = [];
  let entry;
  while ((entry = queue.dequeue()) !== null) {
    order.push(entry.message.type);
  }
  assertDeepEqual(order, ['first', 'second', 'third']);
});

test('increments stats.dequeued', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  queue.dequeue();
  queue.dequeue();
  assertEqual(queue.getStats().dequeued, 2);
});

// ─── peek ─────────────────────────────────────────────────────────────────────
console.log('\npeek:');

test('returns null from empty queue', () => {
  setup();
  assertNull(queue.peek());
});

test('returns highest-priority message without removing it', () => {
  setup();
  queue.enqueue({ type: 'low' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'critical' }, queue.PRIORITY.CRITICAL);
  const entry = queue.peek();
  assertEqual(entry.message.type, 'critical');
  assertEqual(queue.size(), 2);
});

test('repeated peeks return the same entry', () => {
  setup();
  queue.enqueue({ type: 'msg' }, queue.PRIORITY.HIGH);
  const first = queue.peek();
  const second = queue.peek();
  assertEqual(first.message.type, second.message.type);
});

// ─── isEmpty / size / sizeAtPriority ──────────────────────────────────────────
console.log('\nisEmpty / size / sizeAtPriority:');

test('isEmpty returns true for empty queue', () => {
  setup();
  assertTrue(queue.isEmpty());
});

test('isEmpty returns false after enqueue', () => {
  setup();
  queue.enqueue({ type: 'msg' });
  assertFalse(queue.isEmpty());
});

test('isEmpty returns true after draining all messages', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.dequeue();
  assertTrue(queue.isEmpty());
});

test('size returns 0 for empty queue', () => {
  setup();
  assertEqual(queue.size(), 0);
});

test('size tracks total across all priorities', () => {
  setup();
  queue.enqueue({ type: 'a' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'b' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'c' }, queue.PRIORITY.CRITICAL);
  assertEqual(queue.size(), 3);
});

test('sizeAtPriority returns 0 for invalid priority', () => {
  setup();
  assertEqual(queue.sizeAtPriority(-1), 0);
  assertEqual(queue.sizeAtPriority(99), 0);
});

test('sizeAtPriority counts only messages at the given level', () => {
  setup();
  queue.enqueue({ type: 'a' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'b' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'c' }, queue.PRIORITY.LOW);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.HIGH), 2);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.LOW), 1);
  assertEqual(queue.sizeAtPriority(queue.PRIORITY.NORMAL), 0);
});

// ─── clear ────────────────────────────────────────────────────────────────────
console.log('\nclear:');

test('empties the queue', () => {
  setup();
  queue.enqueue({ type: 'a' }, queue.PRIORITY.CRITICAL);
  queue.enqueue({ type: 'b' }, queue.PRIORITY.LOW);
  queue.clear();
  assertEqual(queue.size(), 0);
  assertTrue(queue.isEmpty());
});

test('dequeue returns null after clear', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.clear();
  assertNull(queue.dequeue());
});

// ─── drainAll ─────────────────────────────────────────────────────────────────
console.log('\ndrainAll:');

test('returns empty array from empty queue', () => {
  setup();
  const result = queue.drainAll();
  assertEqual(result.length, 0);
});

test('returns all messages in priority order', () => {
  setup();
  queue.enqueue({ type: 'low' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'critical' }, queue.PRIORITY.CRITICAL);
  queue.enqueue({ type: 'normal' }, queue.PRIORITY.NORMAL);
  const messages = queue.drainAll().map(e => e.message.type);
  assertDeepEqual(messages, ['critical', 'normal', 'low']);
});

test('queue is empty after drainAll', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.drainAll();
  assertTrue(queue.isEmpty());
});

// ─── drainUpTo ────────────────────────────────────────────────────────────────
console.log('\ndrainUpTo:');

test('returns empty array for count <= 0', () => {
  setup();
  queue.enqueue({ type: 'a' });
  assertEqual(queue.drainUpTo(0).length, 0);
  assertEqual(queue.drainUpTo(-1).length, 0);
});

test('returns up to count messages', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  queue.enqueue({ type: 'c' });
  const result = queue.drainUpTo(2);
  assertEqual(result.length, 2);
  assertEqual(queue.size(), 1);
});

test('returns fewer than count if queue is smaller', () => {
  setup();
  queue.enqueue({ type: 'a' });
  const result = queue.drainUpTo(10);
  assertEqual(result.length, 1);
});

test('drainUpTo respects priority ordering', () => {
  setup();
  queue.enqueue({ type: 'low' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'critical' }, queue.PRIORITY.CRITICAL);
  const result = queue.drainUpTo(1);
  assertEqual(result[0].message.type, 'critical');
});

// ─── flush ────────────────────────────────────────────────────────────────────
console.log('\nflush:');

test('calls handler for each message in priority order', () => {
  setup();
  queue.enqueue({ type: 'low' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'high' }, queue.PRIORITY.HIGH);
  queue.enqueue({ type: 'normal' }, queue.PRIORITY.NORMAL);
  const order = [];
  queue.flush(entry => order.push(entry.message.type));
  assertDeepEqual(order, ['high', 'normal', 'low']);
});

test('queue is empty after flush', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.flush(() => {});
  assertTrue(queue.isEmpty());
});

test('returns processed count', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  const result = queue.flush(() => {});
  assertEqual(result.processed, 2);
});

test('returns errors count when handler throws', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  let called = 0;
  const result = queue.flush(() => {
    called++;
    if (called === 1) throw new Error('test error');
  });
  assertEqual(result.errors, 1);
  assertEqual(result.processed, 1);
});

test('returns { processed: 0, errors: 0 } for non-function handler', () => {
  setup();
  queue.enqueue({ type: 'a' });
  const result = queue.flush(null);
  assertEqual(result.processed, 0);
  assertEqual(result.errors, 0);
  // message should still be in the queue
  assertEqual(queue.size(), 1);
});

test('increments stats.flushed', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  queue.flush(() => {});
  assertEqual(queue.getStats().flushed, 2);
});

// ─── configure / getConfig / reset ────────────────────────────────────────────
console.log('\nconfigure / getConfig / reset:');

test('getConfig returns default configuration', () => {
  setup();
  const cfg = queue.getConfig();
  assertEqual(cfg.maxSize, 1000);
  assertFalse(cfg.logActivity);
});

test('configure updates maxSize', () => {
  setup();
  queue.configure({ maxSize: 50 });
  assertEqual(queue.getConfig().maxSize, 50);
});

test('configure partial update preserves other settings', () => {
  setup();
  queue.configure({ logActivity: true });
  assertEqual(queue.getConfig().maxSize, 1000);
  assertTrue(queue.getConfig().logActivity);
});

test('reset clears messages and restores defaults', () => {
  setup();
  queue.configure({ maxSize: 5 });
  queue.enqueue({ type: 'a' });
  queue.reset();
  assertEqual(queue.size(), 0);
  assertEqual(queue.getConfig().maxSize, 1000);
  assertEqual(queue.getStats().enqueued, 0);
});

// ─── getStats / getPriorityBreakdown ──────────────────────────────────────────
console.log('\ngetStats / getPriorityBreakdown:');

test('getStats returns zeroed stats initially', () => {
  setup();
  const s = queue.getStats();
  assertEqual(s.enqueued, 0);
  assertEqual(s.dequeued, 0);
  assertEqual(s.dropped, 0);
  assertEqual(s.flushed, 0);
  assertEqual(s.currentSize, 0);
});

test('getStats.enqueued increments on each enqueue', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  assertEqual(queue.getStats().enqueued, 2);
});

test('getStats.currentSize reflects live queue size', () => {
  setup();
  queue.enqueue({ type: 'a' });
  queue.enqueue({ type: 'b' });
  queue.dequeue();
  assertEqual(queue.getStats().currentSize, 1);
});

test('getPriorityBreakdown returns per-bucket counts', () => {
  setup();
  queue.enqueue({ type: 'a' }, queue.PRIORITY.LOW);
  queue.enqueue({ type: 'b' }, queue.PRIORITY.NORMAL);
  queue.enqueue({ type: 'c' }, queue.PRIORITY.NORMAL);
  queue.enqueue({ type: 'd' }, queue.PRIORITY.CRITICAL);
  const breakdown = queue.getPriorityBreakdown();
  assertEqual(breakdown.LOW, 1);
  assertEqual(breakdown.NORMAL, 2);
  assertEqual(breakdown.HIGH, 0);
  assertEqual(breakdown.CRITICAL, 1);
});

// ─── Summary ──────────────────────────────────────────────────────────────────
console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
