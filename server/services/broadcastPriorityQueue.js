/**
 * Broadcast Priority Queue
 * Ensures important messages (server shutdown, system alerts) are
 * processed before lower priority messages (chat, game events).
 *
 * Priority levels (higher number = higher priority):
 *   LOW      (0) – general chat, normal game events
 *   NORMAL   (1) – player actions, NPC spawns
 *   HIGH     (2) – combat events, quest completions
 *   CRITICAL (3) – server shutdown, maintenance notices
 *
 * Within the same priority level, messages are processed FIFO.
 */

/**
 * Priority constants
 */
const PRIORITY = {
  LOW: 0,
  NORMAL: 1,
  HIGH: 2,
  CRITICAL: 3
};

/** Number of distinct priority buckets (must match PRIORITY values above) */
const BUCKET_COUNT = 4;

/**
 * Internal queue state.
 * Each bucket is an array of message objects (FIFO within a bucket).
 * @type {Array<Array<Object>>}
 */
let buckets = Array.from({ length: BUCKET_COUNT }, () => []);

/** Total number of messages across all buckets */
let totalSize = 0;

/** Statistics */
let stats = {
  enqueued: 0,
  dequeued: 0,
  dropped: 0,
  flushed: 0
};

/** Configuration */
let config = {
  maxSize: 1000,   // maximum total messages before dropping new ones
  logActivity: false
};

// ─── Configuration ─────────────────────────────────────────────────────────────

/**
 * Configure the priority queue.
 * @param {Object} options
 * @param {number} [options.maxSize] - Max total messages before drops occur
 * @param {boolean} [options.logActivity] - Log enqueue/dequeue to console
 */
function configure(options = {}) {
  config = { ...config, ...options };
}

/**
 * Get current configuration (copy).
 * @returns {Object}
 */
function getConfig() {
  return { ...config };
}

/**
 * Reset queue state, stats, and configuration to defaults.
 */
function reset() {
  buckets = Array.from({ length: BUCKET_COUNT }, () => []);
  totalSize = 0;
  stats = { enqueued: 0, dequeued: 0, dropped: 0, flushed: 0 };
  config = { maxSize: 1000, logActivity: false };
}

// ─── Core Operations ───────────────────────────────────────────────────────────

/**
 * Add a message to the queue at the specified priority.
 * @param {Object} message - The message object to enqueue
 * @param {number} [priority=PRIORITY.NORMAL] - Priority level (use PRIORITY constants)
 * @returns {{ enqueued: boolean, reason?: string, queueSize: number }}
 */
function enqueue(message, priority = PRIORITY.NORMAL) {
  if (!message || typeof message !== 'object') {
    return { enqueued: false, reason: 'Invalid message', queueSize: totalSize };
  }

  const level = Number.isInteger(priority) && priority >= 0 && priority < BUCKET_COUNT
    ? priority
    : PRIORITY.NORMAL;

  if (totalSize >= config.maxSize) {
    stats.dropped++;
    if (config.logActivity) {
      console.log(`[BroadcastPriorityQueue] DROPPED priority=${level} size=${totalSize}/${config.maxSize}`);
    }
    return { enqueued: false, reason: 'Queue full', queueSize: totalSize };
  }

  buckets[level].push({ message, priority: level, enqueuedAt: Date.now() });
  totalSize++;
  stats.enqueued++;

  if (config.logActivity) {
    console.log(`[BroadcastPriorityQueue] ENQUEUED priority=${level} size=${totalSize}`);
  }

  return { enqueued: true, queueSize: totalSize };
}

/**
 * Remove and return the highest-priority message.
 * Within the same priority tier, messages are returned FIFO.
 * @returns {{ message: Object, priority: number, enqueuedAt: number } | null}
 *   Returns null if the queue is empty.
 */
function dequeue() {
  for (let level = BUCKET_COUNT - 1; level >= 0; level--) {
    if (buckets[level].length > 0) {
      const entry = buckets[level].shift();
      totalSize--;
      stats.dequeued++;

      if (config.logActivity) {
        console.log(`[BroadcastPriorityQueue] DEQUEUED priority=${level} size=${totalSize}`);
      }

      return entry;
    }
  }
  return null;
}

/**
 * Peek at the highest-priority message without removing it.
 * @returns {{ message: Object, priority: number, enqueuedAt: number } | null}
 */
function peek() {
  for (let level = BUCKET_COUNT - 1; level >= 0; level--) {
    if (buckets[level].length > 0) {
      return { ...buckets[level][0] };
    }
  }
  return null;
}

/**
 * Whether the queue is empty.
 * @returns {boolean}
 */
function isEmpty() {
  return totalSize === 0;
}

/**
 * Total number of messages in the queue across all priority levels.
 * @returns {number}
 */
function size() {
  return totalSize;
}

/**
 * Number of messages at a specific priority level.
 * @param {number} priority - Priority level
 * @returns {number}
 */
function sizeAtPriority(priority) {
  if (!Number.isInteger(priority) || priority < 0 || priority >= BUCKET_COUNT) {
    return 0;
  }
  return buckets[priority].length;
}

/**
 * Remove all messages from the queue.
 */
function clear() {
  buckets = Array.from({ length: BUCKET_COUNT }, () => []);
  totalSize = 0;
}

// ─── Batch Operations ──────────────────────────────────────────────────────────

/**
 * Drain all messages from the queue in priority order (highest first, FIFO within tier).
 * The queue is empty after this call.
 * @returns {Array<{ message: Object, priority: number, enqueuedAt: number }>}
 */
function drainAll() {
  const result = [];
  let entry;
  while ((entry = dequeue()) !== null) {
    result.push(entry);
  }
  return result;
}

/**
 * Drain up to `count` messages from the queue in priority order.
 * @param {number} count - Maximum messages to return
 * @returns {Array<{ message: Object, priority: number, enqueuedAt: number }>}
 */
function drainUpTo(count) {
  if (!Number.isInteger(count) || count <= 0) {
    return [];
  }
  const result = [];
  let entry;
  while (result.length < count && (entry = dequeue()) !== null) {
    result.push(entry);
  }
  return result;
}

/**
 * Process all queued messages by passing each to a handler function.
 * Messages are processed in priority order (highest first).
 * The queue is empty after this call.
 * @param {Function} handler - Called with each { message, priority, enqueuedAt } entry
 * @returns {{ processed: number, errors: number }}
 */
function flush(handler) {
  if (typeof handler !== 'function') {
    return { processed: 0, errors: 0 };
  }

  let processed = 0;
  let errors = 0;
  let entry;

  while ((entry = dequeue()) !== null) {
    try {
      handler(entry);
      processed++;
    } catch (err) {
      errors++;
      if (config.logActivity) {
        console.error(`[BroadcastPriorityQueue] Handler error: ${err.message}`);
      }
    }
  }

  stats.flushed += processed;
  return { processed, errors };
}

// ─── Statistics & Introspection ────────────────────────────────────────────────

/**
 * Get a snapshot of queue statistics.
 * @returns {{ enqueued: number, dequeued: number, dropped: number, flushed: number, currentSize: number }}
 */
function getStats() {
  return { ...stats, currentSize: totalSize };
}

/**
 * Get the count of messages at each priority level.
 * @returns {{ LOW: number, NORMAL: number, HIGH: number, CRITICAL: number }}
 */
function getPriorityBreakdown() {
  return {
    LOW: buckets[PRIORITY.LOW].length,
    NORMAL: buckets[PRIORITY.NORMAL].length,
    HIGH: buckets[PRIORITY.HIGH].length,
    CRITICAL: buckets[PRIORITY.CRITICAL].length
  };
}

module.exports = {
  // Constants
  PRIORITY,

  // Configuration
  configure,
  getConfig,
  reset,

  // Core operations
  enqueue,
  dequeue,
  peek,
  isEmpty,
  size,
  sizeAtPriority,
  clear,

  // Batch operations
  drainAll,
  drainUpTo,
  flush,

  // Stats & introspection
  getStats,
  getPriorityBreakdown
};
