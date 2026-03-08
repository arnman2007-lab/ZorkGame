/**
 * WebSocket Connection Pool Tests
 */

const WebSocket = require('ws');
const { createConnectionPool } = require('../server/services/websocketConnectionPool');

// Minimal stub that mimics a WebSocket's readyState
function makeWsStub(readyState = WebSocket.OPEN) {
  return {
    readyState,
    terminated: false,
    terminate() { this.terminated = true; this.readyState = WebSocket.CLOSED; }
  };
}

async function testAcquireAndRelease() {
  console.log('Testing acquire and release...');

  const pool = createConnectionPool({ maxConnections: 5, maxConnectionsPerIp: 3 });

  const ws = makeWsStub();
  const result = pool.acquire('c1', ws, '1.2.3.4');

  if (!result.accepted) throw new Error('Expected connection to be accepted');
  console.log('  - acquire accepts valid connection: PASSED');

  if (!pool.has('c1')) throw new Error('Expected pool to contain c1');
  console.log('  - has() returns true after acquire: PASSED');

  if (pool.getStats().total !== 1) throw new Error('Expected total=1');
  console.log('  - stats.total is 1 after one acquire: PASSED');

  pool.release('c1');

  if (pool.has('c1')) throw new Error('Expected pool NOT to contain c1');
  console.log('  - has() returns false after release: PASSED');

  if (pool.getStats().total !== 0) throw new Error('Expected total=0 after release');
  console.log('  - stats.total is 0 after release: PASSED');
}

async function testMaxConnections() {
  console.log('Testing max global connections...');

  const pool = createConnectionPool({ maxConnections: 2, maxConnectionsPerIp: 10 });

  pool.acquire('c1', makeWsStub(), '1.1.1.1');
  pool.acquire('c2', makeWsStub(), '2.2.2.2');

  const result = pool.acquire('c3', makeWsStub(), '3.3.3.3');
  if (result.accepted) throw new Error('Expected connection to be rejected (pool full)');
  if (!result.reason) throw new Error('Expected rejection reason');
  console.log('  - rejects connection when pool is full: PASSED');
  console.log(`  - rejection reason: "${result.reason}": PASSED`);
}

async function testMaxConnectionsPerIp() {
  console.log('Testing max connections per IP...');

  const pool = createConnectionPool({ maxConnections: 100, maxConnectionsPerIp: 2 });

  pool.acquire('c1', makeWsStub(), '10.0.0.1');
  pool.acquire('c2', makeWsStub(), '10.0.0.1');

  const result = pool.acquire('c3', makeWsStub(), '10.0.0.1');
  if (result.accepted) throw new Error('Expected per-IP rejection');
  console.log('  - rejects when per-IP limit reached: PASSED');

  // Different IP should still be allowed
  const result2 = pool.acquire('c4', makeWsStub(), '10.0.0.2');
  if (!result2.accepted) throw new Error('Expected different IP to be accepted');
  console.log('  - accepts connection from different IP: PASSED');
}

async function testIpIndexCleanup() {
  console.log('Testing IP index cleanup on release...');

  const pool = createConnectionPool({ maxConnections: 10, maxConnectionsPerIp: 5 });

  pool.acquire('c1', makeWsStub(), '5.5.5.5');
  pool.release('c1');

  // After releasing the only connection from this IP, the IP should be gone from stats
  const stats = pool.getStats();
  if (stats.byIp['5.5.5.5'] !== undefined) throw new Error('Expected IP to be removed from index');
  console.log('  - IP removed from index when last connection released: PASSED');
}

async function testTouch() {
  console.log('Testing touch (activity update)...');

  const pool = createConnectionPool({ maxConnections: 10, maxConnectionsPerIp: 5, connectionTimeoutMs: 100 });
  const ws = makeWsStub();
  pool.acquire('c1', ws, '1.2.3.4');

  // touch should not throw
  pool.touch('c1');
  pool.touch('nonexistent'); // should be a no-op
  console.log('  - touch works without errors: PASSED');
}

async function testEvictIdle() {
  console.log('Testing idle eviction...');

  const pool = createConnectionPool({ maxConnections: 10, maxConnectionsPerIp: 5, connectionTimeoutMs: 50 });

  const ws = makeWsStub();
  pool.acquire('c1', ws, '1.2.3.4');

  // Should not evict before timeout
  const evicted0 = pool.evictIdle();
  if (evicted0 !== 0) throw new Error('Should not evict immediately');
  console.log('  - no eviction before timeout: PASSED');

  // Wait for timeout
  await new Promise(r => setTimeout(r, 60));

  const evicted1 = pool.evictIdle();
  if (evicted1 !== 1) throw new Error(`Expected 1 eviction, got ${evicted1}`);
  if (!ws.terminated) throw new Error('Expected ws.terminate() to be called');
  if (pool.has('c1')) throw new Error('Expected c1 to be removed from pool');
  console.log('  - idle connection evicted after timeout: PASSED');
}

async function testEvictIdleDisabled() {
  console.log('Testing eviction disabled when connectionTimeoutMs=0...');

  const pool = createConnectionPool({ maxConnections: 10, maxConnectionsPerIp: 5, connectionTimeoutMs: 0 });
  pool.acquire('c1', makeWsStub(), '1.2.3.4');

  await new Promise(r => setTimeout(r, 20));
  const evicted = pool.evictIdle();
  if (evicted !== 0) throw new Error('Expected 0 evictions when timeout disabled');
  console.log('  - no eviction when timeout disabled: PASSED');
}

async function testGetClientIds() {
  console.log('Testing getClientIds...');

  const pool = createConnectionPool({ maxConnections: 10, maxConnectionsPerIp: 5 });
  pool.acquire('c1', makeWsStub(), '1.1.1.1');
  pool.acquire('c2', makeWsStub(), '2.2.2.2');

  const ids = pool.getClientIds();
  if (!ids.includes('c1') || !ids.includes('c2') || ids.length !== 2) {
    throw new Error('getClientIds did not return expected ids');
  }
  console.log('  - getClientIds returns all client IDs: PASSED');
}

async function testStats() {
  console.log('Testing getStats...');

  const pool = createConnectionPool({ maxConnections: 50, maxConnectionsPerIp: 5 });
  pool.acquire('c1', makeWsStub(), '1.1.1.1');
  pool.acquire('c2', makeWsStub(), '1.1.1.1');
  pool.acquire('c3', makeWsStub(), '2.2.2.2');

  const stats = pool.getStats();
  if (stats.total !== 3) throw new Error(`Expected total=3, got ${stats.total}`);
  if (stats.byIp['1.1.1.1'] !== 2) throw new Error(`Expected 2 for 1.1.1.1, got ${stats.byIp['1.1.1.1']}`);
  if (stats.byIp['2.2.2.2'] !== 1) throw new Error(`Expected 1 for 2.2.2.2, got ${stats.byIp['2.2.2.2']}`);
  if (stats.maxConnections !== 50) throw new Error('maxConnections mismatch');
  if (stats.maxConnectionsPerIp !== 5) throw new Error('maxConnectionsPerIp mismatch');
  console.log('  - getStats returns correct totals and per-IP counts: PASSED');
}

async function runTests() {
  console.log('=== WebSocket Connection Pool Tests ===\n');

  try {
    await testAcquireAndRelease();
    await testMaxConnections();
    await testMaxConnectionsPerIp();
    await testIpIndexCleanup();
    await testTouch();
    await testEvictIdle();
    await testEvictIdleDisabled();
    await testGetClientIds();
    await testStats();

    console.log('\n=== All WebSocket Connection Pool tests passed ===');
    process.exit(0);
  } catch (err) {
    console.error('\nTEST FAILED:', err.message);
    process.exit(1);
  }
}

runTests();
