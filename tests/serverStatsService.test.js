/**
 * Tests for serverStatsService.js
 */

const stats = require('../server/services/serverStatsService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message}`); failed++; }
}
function assertEqual(actual, expected, message) {
  if (actual === expected) { console.log(`  ✓ ${message}`); passed++; }
  else { console.error(`  ✗ ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}
function section(name) { console.log(`\n--- ${name} ---`); }

// ─── formatUptime ─────────────────────────────────────────────────────────────

section('formatUptime');

assertEqual(stats.formatUptime(0), '0s', 'zero seconds');
assertEqual(stats.formatUptime(59), '59s', '59 seconds');
assertEqual(stats.formatUptime(60), '1m 0s', 'one minute');
assertEqual(stats.formatUptime(90), '1m 30s', '90 seconds');
assertEqual(stats.formatUptime(3600), '1h 0m 0s', 'one hour');
assertEqual(stats.formatUptime(3661), '1h 1m 1s', '3661 seconds');
assertEqual(stats.formatUptime(86400), '1d 0h 0m 0s', 'one day');
assertEqual(stats.formatUptime(90061), '1d 1h 1m 1s', 'complex uptime');

// ─── getUptimeSeconds ─────────────────────────────────────────────────────────

section('getUptimeSeconds');

stats.reset();
stats.setStartTime(Date.now() - 5000);
const uptime = stats.getUptimeSeconds();
assert(uptime >= 5, 'uptime >= 5s after setting start 5s ago');
assert(uptime <= 7, 'uptime <= 7s (not too much drift)');

// ─── getMemoryUsage ───────────────────────────────────────────────────────────

section('getMemoryUsage');

const mem = stats.getMemoryUsage();
assert(typeof mem.heapUsedMb === 'number', 'heapUsedMb is number');
assert(typeof mem.heapTotalMb === 'number', 'heapTotalMb is number');
assert(typeof mem.rssMb === 'number', 'rssMb is number');
assert(typeof mem.externalMb === 'number', 'externalMb is number');
assert(typeof mem.heapUsedPercent === 'number', 'heapUsedPercent is number');
assert(mem.heapUsedMb > 0, 'heapUsedMb > 0');
assert(mem.heapTotalMb > 0, 'heapTotalMb > 0');
assert(mem.heapUsedPercent >= 0 && mem.heapUsedPercent <= 100, 'heapUsedPercent in 0-100');

// ─── registerProvider ─────────────────────────────────────────────────────────

section('registerProvider');

stats.reset();

stats.registerProvider('players', () => ({ online: 5, total: 100 }));
const s1 = stats.getStats();
assert(s1.players !== undefined, 'players provider in stats');
assertEqual(s1.players.online, 5, 'players.online from provider');
assertEqual(s1.players.total, 100, 'players.total from provider');

stats.registerProvider('websocket', () => ({ clients: 3 }));
const s2 = stats.getStats();
assert(s2.websocket !== undefined, 'websocket provider in stats');
assertEqual(s2.websocket.clients, 3, 'websocket.clients from provider');

// Replace provider
stats.registerProvider('players', () => ({ online: 10, total: 200 }));
const s3 = stats.getStats();
assertEqual(s3.players.online, 10, 'replaced provider returns new value');

// ─── registerProvider - validation ───────────────────────────────────────────

section('registerProvider - validation');

let threw = false;
try { stats.registerProvider('', () => {}); } catch (e) { threw = true; }
assert(threw, 'throws on empty name');

threw = false;
try { stats.registerProvider('x', 'not-a-function'); } catch (e) { threw = true; }
assert(threw, 'throws if fn is not a function');

// ─── removeProvider ───────────────────────────────────────────────────────────

section('removeProvider');

stats.reset();
stats.registerProvider('temp', () => ({ value: 1 }));
assert(stats.getStats().temp !== undefined, 'provider exists before removal');
stats.removeProvider('temp');
assert(stats.getStats().temp === undefined, 'provider removed');

// ─── Provider error handling ──────────────────────────────────────────────────

section('Provider error handling');

stats.reset();
stats.registerProvider('broken', () => { throw new Error('provider crash'); });
const s4 = stats.getStats();
assert(s4.broken !== undefined, 'broken provider still returns entry');
assert(typeof s4.broken.error === 'string', 'broken provider returns error string');
assert(s4.broken.error === 'provider crash', 'error message propagated');

// ─── getStats - core fields ───────────────────────────────────────────────────

section('getStats - core fields');

stats.reset();
const s5 = stats.getStats();

assert(typeof s5.collectedAt === 'string', 'collectedAt is string');
assert(typeof s5.server === 'object', 'server section present');
assert(typeof s5.server.uptime === 'number', 'server.uptime is number');
assert(typeof s5.server.uptimeFormatted === 'string', 'server.uptimeFormatted is string');
assert(typeof s5.server.startedAt === 'string', 'server.startedAt is string');
assert(typeof s5.server.nodeVersion === 'string', 'server.nodeVersion is string');
assert(typeof s5.server.platform === 'string', 'server.platform is string');
assert(typeof s5.server.pid === 'number', 'server.pid is number');
assert(typeof s5.memory === 'object', 'memory section present');

// ─── setStartTime / getStartTime ──────────────────────────────────────────────

section('setStartTime / getStartTime');

const now = Date.now();
stats.setStartTime(now - 10000);
assertEqual(stats.getStartTime(), now - 10000, 'getStartTime returns set value');
const ut = stats.getUptimeSeconds();
assert(ut >= 10, 'uptime >= 10s after setting start 10s ago');

// ─── reset ────────────────────────────────────────────────────────────────────

section('reset');

stats.registerProvider('willBeGone', () => ({}));
stats.reset();
const s6 = stats.getStats();
assert(s6.willBeGone === undefined, 'providers cleared after reset');
assert(stats.getUptimeSeconds() < 2, 'uptime near 0 after reset');

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log(`\n═══════════════════════════════`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error(`FAILED: ${failed} tests did not pass`);
  process.exit(1);
} else {
  console.log('All tests passed!');
}
