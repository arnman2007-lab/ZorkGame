'use strict';

/**
 * Tests for vpsSetupService
 */

const {
  calculateResourceRequirements,
  getProviderOptions,
  generateProvisioningChecklist,
  validateSshConfig,
  checkDeploymentEnv,
  getVpsConfigFromEnv,
  generateVerificationChecklist,
  PROVIDERS,
  MIN_NODE_MAJOR,
  BASE_RESOURCES
} = require('../server/services/vpsSetupService');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  assert(actual === expected, `${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
}

function assertThrows(fn, message) {
  try {
    fn();
    console.error(`  FAIL: ${message} (expected throw, but did not throw)`);
    failed++;
  } catch (_) {
    console.log(`  PASS: ${message}`);
    passed++;
  }
}

// ─── Constants ───────────────────────────────────────────────────────────────
console.log('\n=== Constants ===');
assert(Array.isArray(PROVIDERS), 'PROVIDERS is an array');
assert(PROVIDERS.includes('digitalocean'), 'PROVIDERS includes digitalocean');
assert(PROVIDERS.includes('godaddy'), 'PROVIDERS includes godaddy');
assert(typeof MIN_NODE_MAJOR === 'number' && MIN_NODE_MAJOR >= 18, 'MIN_NODE_MAJOR >= 18');
assert(typeof BASE_RESOURCES === 'object', 'BASE_RESOURCES is an object');
assert(BASE_RESOURCES.ramMb > 0, 'BASE_RESOURCES.ramMb positive');

// ─── calculateResourceRequirements ───────────────────────────────────────────
console.log('\n=== calculateResourceRequirements ===');

assertThrows(() => calculateResourceRequirements(0), 'throws for maxPlayers=0');
assertThrows(() => calculateResourceRequirements(-5), 'throws for negative maxPlayers');
assertThrows(() => calculateResourceRequirements('ten'), 'throws for non-number maxPlayers');

const req10 = calculateResourceRequirements(10);
assertEqual(req10.maxPlayers, 10, 'req10.maxPlayers === 10');
assertEqual(req10.ramMb, BASE_RESOURCES.ramMb, 'req10.ramMb equals base (no scaling for <=10)');
assertEqual(req10.cpuCores, BASE_RESOURCES.cpuCores, 'req10.cpuCores equals base');
assert(Array.isArray(req10.notes) && req10.notes.length > 0, 'req10.notes is non-empty array');

const req50 = calculateResourceRequirements(50);
assert(req50.ramMb > req10.ramMb, 'req50.ramMb > req10.ramMb (scales up)');
assert(req50.diskGb > req10.diskGb, 'req50.diskGb > req10.diskGb');
assert(req50.notes.some(n => n.includes('Redis')), 'req50 notes mention Redis for 50+ players');

const req200 = calculateResourceRequirements(200);
assert(req200.ramMb > req50.ramMb, 'req200 > req50 RAM');
assert(req200.notes.some(n => n.includes('replica')), 'req200 notes mention DB replicas for 100+');

const req1 = calculateResourceRequirements(1);
assertEqual(req1.ramMb, BASE_RESOURCES.ramMb, 'req1 uses base resources (< 10 players)');

// ─── getProviderOptions ───────────────────────────────────────────────────────
console.log('\n=== getProviderOptions ===');

const all = getProviderOptions();
assert(Array.isArray(all) && all.length >= 4, 'getProviderOptions() returns >= 4 providers');
assert(all.every(p => p.name && p.monthlyUsdApprox > 0), 'all providers have name and price');

const godaddy = getProviderOptions('godaddy');
assertEqual(godaddy.length, 1, 'getProviderOptions("godaddy") returns exactly 1');
assertEqual(godaddy[0].name, 'godaddy', 'returned provider is godaddy');
assert(godaddy[0].minRamMb > 0, 'godaddy has minRamMb');

const do_ = getProviderOptions('digitalocean');
assertEqual(do_[0].name, 'digitalocean', 'digitalocean provider returned');

assertThrows(() => getProviderOptions('unknownprovider'), 'throws for unknown provider');

// Case insensitive
const upper = getProviderOptions('DigitalOcean');
assertEqual(upper[0].name, 'digitalocean', 'provider lookup is case-insensitive');

// ─── generateProvisioningChecklist ───────────────────────────────────────────
console.log('\n=== generateProvisioningChecklist ===');

assertThrows(() => generateProvisioningChecklist('', 'mygame.com'), 'throws for empty provider');
assertThrows(() => generateProvisioningChecklist('digitalocean', ''), 'throws for empty domain');

const checklist = generateProvisioningChecklist('digitalocean', 'mygame.com');
assert(Array.isArray(checklist) && checklist.length >= 10, 'checklist has >= 10 steps');
assert(checklist.every(s => s.step > 0 && s.title && s.description), 'all steps have step/title/description');
assert(checklist.every(s => typeof s.required === 'boolean'), 'all steps have required flag');
assert(checklist.every(s => s.required === true), 'all checklist steps are required');

const sslStep = checklist.find(s => s.title.toLowerCase().includes('ssl'));
assert(sslStep !== undefined, 'checklist includes SSL step');
assert(sslStep.description.includes('mygame.com'), 'SSL step includes the domain name');

const dnsStep = checklist.find(s => s.title.toLowerCase().includes('dns'));
assert(dnsStep !== undefined, 'checklist includes DNS step');

// Steps are in order
for (let i = 0; i < checklist.length - 1; i++) {
  assert(checklist[i].step < checklist[i + 1].step, `steps are sequential at index ${i}`);
}

// ─── validateSshConfig ────────────────────────────────────────────────────────
console.log('\n=== validateSshConfig ===');

const badNull = validateSshConfig(null);
assert(badNull.valid === false, 'null config returns valid=false');

const missingHost = validateSshConfig({ port: 22, user: 'deploy', keyPath: '/home/user/.ssh/id_rsa' });
assert(missingHost.valid === false, 'missing host returns valid=false');
assert(missingHost.errors.some(e => e.includes('host')), 'error mentions host');

const rootWarning = validateSshConfig({ host: '1.2.3.4', port: 2222, user: 'root', keyPath: '/home/user/.ssh/id_rsa' });
assert(rootWarning.valid === true, 'root user returns valid=true (warning not error)');
assert(rootWarning.warnings.some(w => w.includes('root')), 'warning about root user');

const defaultPort = validateSshConfig({ host: '1.2.3.4', port: 22, user: 'deploy', keyPath: '/home/user/.ssh/id_rsa' });
assert(defaultPort.valid === true, 'valid config on port 22 is valid');
assert(defaultPort.warnings.some(w => w.includes('22')), 'warning about default SSH port 22');

const valid = validateSshConfig({ host: '1.2.3.4', port: 2222, user: 'deploy', keyPath: '/home/user/.ssh/id_rsa' });
assert(valid.valid === true, 'valid SSH config returns valid=true');
assertEqual(valid.errors.length, 0, 'valid config has no errors');

const badPort = validateSshConfig({ host: '1.2.3.4', port: 99999, user: 'deploy', keyPath: '/home/user/.ssh/id_rsa' });
assert(badPort.valid === false, 'port 99999 is invalid');

const missingKey = validateSshConfig({ host: '1.2.3.4', port: 22, user: 'deploy' });
assert(missingKey.valid === false, 'missing keyPath is invalid');

// ─── checkDeploymentEnv ───────────────────────────────────────────────────────
console.log('\n=== checkDeploymentEnv ===');

const emptyEnv = checkDeploymentEnv({});
assert(emptyEnv.ready === false, 'empty env returns ready=false');
assert(emptyEnv.missing.includes('GAME_DOMAIN'), 'GAME_DOMAIN in missing');
assert(emptyEnv.missing.includes('JWT_SECRET'), 'JWT_SECRET in missing');

const fullEnv = {
  GAME_DOMAIN: 'mygame.com',
  SERVER_IP: '1.2.3.4',
  DB_HOST: 'localhost',
  DB_USER: 'zork',
  DB_PASSWORD: 'secret',
  DB_NAME: 'zork_db',
  JWT_SECRET: 'averylongsecretthatisat32pluscharacters'
};
const fullResult = checkDeploymentEnv(fullEnv);
assert(fullResult.ready === true, 'full env returns ready=true');
assertEqual(fullResult.missing.length, 0, 'full env has no missing vars');
assert(fullResult.present.includes('GAME_DOMAIN'), 'GAME_DOMAIN in present');

const shortSecret = { ...fullEnv, JWT_SECRET: 'short' };
const shortResult = checkDeploymentEnv(shortSecret);
assert(shortResult.warnings.some(w => w.includes('JWT_SECRET')), 'warns about short JWT_SECRET');

const localhostDb = checkDeploymentEnv(fullEnv);
assert(localhostDb.warnings.some(w => w.includes('localhost')), 'warns about localhost DB_HOST');

// ─── getVpsConfigFromEnv ──────────────────────────────────────────────────────
console.log('\n=== getVpsConfigFromEnv ===');

const empty = getVpsConfigFromEnv({});
assertEqual(empty.provider, null, 'empty env: provider is null');
assertEqual(empty.ip, null, 'empty env: ip is null');
assertEqual(empty.region, null, 'empty env: region is null');

const withVars = getVpsConfigFromEnv({ VPS_PROVIDER: 'digitalocean', VPS_IP: '1.2.3.4', VPS_REGION: 'nyc1' });
assertEqual(withVars.provider, 'digitalocean', 'provider from env');
assertEqual(withVars.ip, '1.2.3.4', 'ip from env');
assertEqual(withVars.region, 'nyc1', 'region from env');

// ─── generateVerificationChecklist ────────────────────────────────────────────
console.log('\n=== generateVerificationChecklist ===');

assertThrows(() => generateVerificationChecklist('', '1.2.3.4'), 'throws for empty domain');
assertThrows(() => generateVerificationChecklist('mygame.com', ''), 'throws for empty serverIp');

const verify = generateVerificationChecklist('mygame.com', '1.2.3.4');
assert(Array.isArray(verify) && verify.length >= 8, 'verification checklist has >= 8 checks');
assert(verify.every(v => v.check && v.command && v.expected), 'all checks have check/command/expected');

const dnsCheck = verify.find(v => v.check.toLowerCase().includes('dns'));
assert(dnsCheck !== undefined, 'includes DNS check');
assert(dnsCheck.command.includes('mygame.com'), 'DNS check command includes domain');
assertEqual(dnsCheck.expected, '1.2.3.4', 'DNS check expects correct IP');

const httpsCheck = verify.find(v => v.check.toLowerCase().includes('https'));
assert(httpsCheck !== undefined, 'includes HTTPS check');
assert(httpsCheck.command.includes('mygame.com'), 'HTTPS check command includes domain');

const pm2Check = verify.find(v => v.check.toLowerCase().includes('pm2'));
assert(pm2Check !== undefined, 'includes PM2 check');

// ─── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  process.exit(1);
}
