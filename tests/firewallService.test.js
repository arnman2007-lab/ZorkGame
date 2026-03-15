'use strict';

const {
  validatePort,
  validateRule,
  getDefaultRules,
  generateUfwCommands,
  generateIptablesCommands,
  generateFirewallChecklist,
  getFirewallConfigFromEnv,
  generateVerificationChecklist,
  isSensitivePort,
  generateFirewallReport,
  DEFAULT_RULES,
  VALID_PROTOCOLS,
  VALID_ACTIONS,
  VALID_DIRECTIONS
} = require('../server/services/firewallService');

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`  PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${description}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(msg || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(val, msg) {
  if (!val) throw new Error(msg || `Expected truthy, got ${JSON.stringify(val)}`);
}

function assertFalse(val, msg) {
  if (val) throw new Error(msg || `Expected falsy, got ${JSON.stringify(val)}`);
}

function assertIncludes(arr, val, msg) {
  if (!arr.includes(val)) {
    throw new Error(msg || `Expected array to include ${JSON.stringify(val)}`);
  }
}

// ---- validatePort ----
console.log('\nvalidatePort');

test('valid port 22', () => {
  const r = validatePort(22);
  assertTrue(r.valid);
});

test('valid port 443', () => {
  const r = validatePort(443);
  assertTrue(r.valid);
});

test('valid port 1', () => {
  assertTrue(validatePort(1).valid);
});

test('valid port 65535', () => {
  assertTrue(validatePort(65535).valid);
});

test('invalid port 0', () => {
  assertFalse(validatePort(0).valid);
});

test('invalid port 65536', () => {
  assertFalse(validatePort(65536).valid);
});

test('invalid port -1', () => {
  assertFalse(validatePort(-1).valid);
});

test('invalid port null', () => {
  assertFalse(validatePort(null).valid);
});

test('invalid port undefined', () => {
  assertFalse(validatePort(undefined).valid);
});

test('invalid port float', () => {
  assertFalse(validatePort(22.5).valid);
});

test('invalid port string "abc"', () => {
  assertFalse(validatePort('abc').valid);
});

// ---- validateRule ----
console.log('\nvalidateRule');

const goodRule = { port: 443, protocol: 'tcp', action: 'allow', direction: 'in', source: 'any' };

test('valid rule passes', () => {
  const r = validateRule(goodRule);
  assertTrue(r.valid);
  assertEqual(r.errors.length, 0);
});

test('invalid rule - missing protocol', () => {
  const r = validateRule({ port: 80, protocol: 'icmp', action: 'allow', direction: 'in' });
  assertFalse(r.valid);
  assertTrue(r.errors.some(e => e.includes('protocol')));
});

test('invalid rule - bad action', () => {
  const r = validateRule({ port: 80, protocol: 'tcp', action: 'drop', direction: 'in' });
  assertFalse(r.valid);
  assertTrue(r.errors.some(e => e.includes('action')));
});

test('invalid rule - bad direction', () => {
  const r = validateRule({ port: 80, protocol: 'tcp', action: 'allow', direction: 'forward' });
  assertFalse(r.valid);
  assertTrue(r.errors.some(e => e.includes('direction')));
});

test('invalid rule - bad port', () => {
  const r = validateRule({ port: 0, protocol: 'tcp', action: 'allow', direction: 'in' });
  assertFalse(r.valid);
  assertTrue(r.errors.some(e => e.includes('port')));
});

test('invalid rule - not an object', () => {
  const r = validateRule('string');
  assertFalse(r.valid);
});

test('valid rule with udp protocol', () => {
  const r = validateRule({ port: 53, protocol: 'udp', action: 'allow', direction: 'in' });
  assertTrue(r.valid);
});

test('valid rule with "any" protocol', () => {
  const r = validateRule({ port: 8080, protocol: 'any', action: 'deny', direction: 'any' });
  assertTrue(r.valid);
});

test('valid rule with "limit" action', () => {
  const r = validateRule({ port: 22, protocol: 'tcp', action: 'limit', direction: 'in' });
  assertTrue(r.valid);
});

test('valid rule with "reject" action', () => {
  const r = validateRule({ port: 3306, protocol: 'tcp', action: 'reject', direction: 'in' });
  assertTrue(r.valid);
});

// ---- getDefaultRules ----
console.log('\ngetDefaultRules');

test('returns array', () => {
  const rules = getDefaultRules();
  assertTrue(Array.isArray(rules));
});

test('includes SSH rule (port 22)', () => {
  const rules = getDefaultRules();
  const ssh = rules.find(r => r.port === 22);
  assertTrue(ssh !== undefined, 'should have SSH rule');
});

test('SSH rule has limit action', () => {
  const rules = getDefaultRules();
  const ssh = rules.find(r => r.port === 22);
  assertEqual(ssh.action, 'limit');
});

test('includes HTTP rule (port 80)', () => {
  const rules = getDefaultRules();
  assertTrue(rules.some(r => r.port === 80));
});

test('includes HTTPS rule (port 443)', () => {
  const rules = getDefaultRules();
  assertTrue(rules.some(r => r.port === 443));
});

test('MySQL port is denied', () => {
  const rules = getDefaultRules();
  const mysql = rules.find(r => r.port === 3306);
  assertTrue(mysql !== undefined, 'should have MySQL rule');
  assertEqual(mysql.action, 'deny');
});

test('Redis port is denied', () => {
  const rules = getDefaultRules();
  const redis = rules.find(r => r.port === 6379);
  assertEqual(redis.action, 'deny');
});

test('custom SSH port replaces default 22', () => {
  const rules = getDefaultRules({ sshPort: 2222 });
  assertFalse(rules.some(r => r.port === 22), 'old SSH port should not exist');
  assertTrue(rules.some(r => r.port === 2222), 'new SSH port should exist');
});

test('custom gamePort adds extra rule', () => {
  const rules = getDefaultRules({ gamePort: 8080 });
  assertTrue(rules.some(r => r.port === 8080));
});

test('does not mutate DEFAULT_RULES', () => {
  const before = DEFAULT_RULES.map(r => r.port);
  getDefaultRules({ sshPort: 2222 });
  const after = DEFAULT_RULES.map(r => r.port);
  assertEqual(before.join(','), after.join(','));
});

// ---- generateUfwCommands ----
console.log('\ngenerateUfwCommands');

test('returns array', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(Array.isArray(cmds));
});

test('first command resets ufw', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds[0].includes('reset'));
});

test('contains default deny incoming', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('default deny incoming')));
});

test('contains ufw enable', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('--force enable')));
});

test('contains allow for port 443', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('allow') && c.includes('443')));
});

test('contains limit for port 22', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('limit') && c.includes('22')));
});

test('returns empty-ish array for empty rules', () => {
  const cmds = generateUfwCommands([]);
  // Should still include reset/default/enable
  assertTrue(cmds.length >= 3);
});

test('returns empty array for non-array input', () => {
  const cmds = generateUfwCommands(null);
  assertEqual(cmds.length, 0);
});

test('last command is status verbose', () => {
  const cmds = generateUfwCommands(getDefaultRules());
  assertTrue(cmds[cmds.length - 1].includes('status verbose'));
});

// ---- generateIptablesCommands ----
console.log('\ngenerateIptablesCommands');

test('returns array', () => {
  assertTrue(Array.isArray(generateIptablesCommands(getDefaultRules())));
});

test('includes flush rules comment', () => {
  const cmds = generateIptablesCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('Flush')));
});

test('includes INPUT DROP policy', () => {
  const cmds = generateIptablesCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('-P INPUT DROP')));
});

test('includes loopback allow', () => {
  const cmds = generateIptablesCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('-i lo -j ACCEPT')));
});

test('includes port 443 ACCEPT', () => {
  const cmds = generateIptablesCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('443') && c.includes('ACCEPT')));
});

test('includes netfilter-persistent save', () => {
  const cmds = generateIptablesCommands(getDefaultRules());
  assertTrue(cmds.some(c => c.includes('netfilter-persistent save')));
});

test('returns empty array for non-array', () => {
  assertEqual(generateIptablesCommands(null).length, 0);
});

// ---- generateFirewallChecklist ----
console.log('\ngenerateFirewallChecklist');

test('returns array of strings', () => {
  const list = generateFirewallChecklist();
  assertTrue(Array.isArray(list));
  assertTrue(list.every(item => typeof item === 'string'));
});

test('mentions SSH port 22 by default', () => {
  const list = generateFirewallChecklist();
  assertTrue(list.some(i => i.includes('22')));
});

test('mentions custom SSH port', () => {
  const list = generateFirewallChecklist({ sshPort: 2222 });
  assertTrue(list.some(i => i.includes('2222')));
});

test('mentions ufw by default', () => {
  const list = generateFirewallChecklist();
  assertTrue(list.some(i => i.toLowerCase().includes('ufw')));
});

test('mentions iptables when tool=iptables', () => {
  const list = generateFirewallChecklist({ tool: 'iptables' });
  assertTrue(list.some(i => i.toLowerCase().includes('iptables')));
});

test('Redis step included when hasRedis is true', () => {
  const list = generateFirewallChecklist({ hasRedis: true });
  assertTrue(list.some(i => i.includes('6379')));
});

test('Redis step not included when hasRedis is false', () => {
  const list = generateFirewallChecklist({ hasRedis: false });
  assertFalse(list.some(i => i.includes('6379')));
});

test('mentions fail2ban', () => {
  const list = generateFirewallChecklist();
  assertTrue(list.some(i => i.toLowerCase().includes('fail2ban')));
});

// ---- getFirewallConfigFromEnv ----
console.log('\ngetFirewallConfigFromEnv');

test('returns defaults when no env vars', () => {
  const cfg = getFirewallConfigFromEnv({});
  assertEqual(cfg.tool, 'ufw');
  assertEqual(cfg.sshPort, 22);
  assertEqual(cfg.gamePort, 443);
  assertTrue(cfg.enableFail2ban);
});

test('reads FIREWALL_TOOL', () => {
  const cfg = getFirewallConfigFromEnv({ FIREWALL_TOOL: 'iptables' });
  assertEqual(cfg.tool, 'iptables');
});

test('reads SSH_PORT', () => {
  const cfg = getFirewallConfigFromEnv({ SSH_PORT: '2222' });
  assertEqual(cfg.sshPort, 2222);
});

test('reads GAME_WS_PORT', () => {
  const cfg = getFirewallConfigFromEnv({ GAME_WS_PORT: '8080' });
  assertEqual(cfg.gamePort, 8080);
});

test('reads ENABLE_FAIL2BAN false', () => {
  const cfg = getFirewallConfigFromEnv({ ENABLE_FAIL2BAN: 'false' });
  assertFalse(cfg.enableFail2ban);
});

test('reads ENABLE_FAIL2BAN true', () => {
  const cfg = getFirewallConfigFromEnv({ ENABLE_FAIL2BAN: 'true' });
  assertTrue(cfg.enableFail2ban);
});

test('handles invalid SSH_PORT gracefully', () => {
  const cfg = getFirewallConfigFromEnv({ SSH_PORT: 'abc' });
  assertEqual(cfg.sshPort, 22);
});

test('handles invalid GAME_WS_PORT gracefully', () => {
  const cfg = getFirewallConfigFromEnv({ GAME_WS_PORT: 'xyz' });
  assertEqual(cfg.gamePort, 443);
});

// ---- generateVerificationChecklist ----
console.log('\ngenerateVerificationChecklist');

test('returns array', () => {
  assertTrue(Array.isArray(generateVerificationChecklist()));
});

test('mentions port 22 by default', () => {
  const list = generateVerificationChecklist();
  assertTrue(list.some(i => i.includes('22')));
});

test('mentions custom SSH port', () => {
  const list = generateVerificationChecklist(2222);
  assertTrue(list.some(i => i.includes('2222')));
});

test('mentions port scan', () => {
  const list = generateVerificationChecklist();
  assertTrue(list.some(i => i.toLowerCase().includes('nmap')));
});

test('mentions MySQL port check', () => {
  const list = generateVerificationChecklist();
  assertTrue(list.some(i => i.includes('3306')));
});

test('mentions Redis port check', () => {
  const list = generateVerificationChecklist();
  assertTrue(list.some(i => i.includes('6379')));
});

test('mentions fail2ban check', () => {
  const list = generateVerificationChecklist();
  assertTrue(list.some(i => i.toLowerCase().includes('fail2ban')));
});

// ---- isSensitivePort ----
console.log('\nisSensitivePort');

test('MySQL 3306 is sensitive', () => {
  assertTrue(isSensitivePort(3306));
});

test('Redis 6379 is sensitive', () => {
  assertTrue(isSensitivePort(6379));
});

test('PostgreSQL 5432 is sensitive', () => {
  assertTrue(isSensitivePort(5432));
});

test('MongoDB 27017 is sensitive', () => {
  assertTrue(isSensitivePort(27017));
});

test('HTTP 80 is not sensitive', () => {
  assertFalse(isSensitivePort(80));
});

test('HTTPS 443 is not sensitive', () => {
  assertFalse(isSensitivePort(443));
});

test('SSH 22 is not sensitive', () => {
  assertFalse(isSensitivePort(22));
});

// ---- generateFirewallReport ----
console.log('\ngenerateFirewallReport');

test('returns string', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(typeof report === 'string');
});

test('includes title', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(report.includes('Firewall'));
});

test('includes allowed ports section', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(report.includes('Allowed'));
});

test('includes denied ports section', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(report.includes('Denied'));
});

test('mentions port 443', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(report.includes('443'));
});

test('mentions port 3306', () => {
  const report = generateFirewallReport(getDefaultRules());
  assertTrue(report.includes('3306'));
});

test('handles empty rules array', () => {
  const report = generateFirewallReport([]);
  assertTrue(report.includes('No rules'));
});

test('handles non-array input', () => {
  const report = generateFirewallReport(null);
  assertTrue(typeof report === 'string');
});

// ---- Constants ----
console.log('\nConstants');

test('DEFAULT_RULES is an array', () => {
  assertTrue(Array.isArray(DEFAULT_RULES));
});

test('VALID_PROTOCOLS includes tcp', () => {
  assertIncludes(VALID_PROTOCOLS, 'tcp');
});

test('VALID_PROTOCOLS includes udp', () => {
  assertIncludes(VALID_PROTOCOLS, 'udp');
});

test('VALID_ACTIONS includes allow', () => {
  assertIncludes(VALID_ACTIONS, 'allow');
});

test('VALID_ACTIONS includes deny', () => {
  assertIncludes(VALID_ACTIONS, 'deny');
});

test('VALID_ACTIONS includes limit', () => {
  assertIncludes(VALID_ACTIONS, 'limit');
});

test('VALID_DIRECTIONS includes in', () => {
  assertIncludes(VALID_DIRECTIONS, 'in');
});

test('VALID_DIRECTIONS includes out', () => {
  assertIncludes(VALID_DIRECTIONS, 'out');
});

// ---- Summary ----
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
