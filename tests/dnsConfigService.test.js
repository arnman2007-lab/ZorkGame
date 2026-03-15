'use strict';

const assert = require('assert');
const dnsConfig = require('../server/services/dnsConfigService');

const {
  buildRequiredRecords,
  isValidIpv4,
  checkARecord,
  checkCnameRecord,
  verifyDnsConfig,
  generateZoneFileTemplate,
  generateDnsConfigReport,
  getDnsConfigFromEnv,
  DEFAULT_TTL,
  RECORD_TYPES
} = dnsConfig;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// --- buildRequiredRecords ---
console.log('\nbuildRequiredRecords');

test('returns 4 records', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4');
  assert.strictEqual(recs.length, 4);
});

test('apex A record points to serverIp', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4');
  const apex = recs.find(r => r.name === 'mygame.com' && r.type === 'A');
  assert.ok(apex, 'apex A record exists');
  assert.strictEqual(apex.value, '1.2.3.4');
  assert.strictEqual(apex.required, true);
});

test('www A record points to serverIp', () => {
  const recs = buildRequiredRecords('mygame.com', '5.6.7.8');
  const www = recs.find(r => r.name === 'www.mygame.com');
  assert.ok(www);
  assert.strictEqual(www.value, '5.6.7.8');
});

test('staging A record uses stagingIp when provided', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4', '9.10.11.12');
  const staging = recs.find(r => r.name === 'staging.mygame.com');
  assert.strictEqual(staging.value, '9.10.11.12');
});

test('staging defaults to serverIp when stagingIp omitted', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4');
  const staging = recs.find(r => r.name === 'staging.mygame.com');
  assert.strictEqual(staging.value, '1.2.3.4');
});

test('api CNAME record is optional', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4');
  const api = recs.find(r => r.name === 'api.mygame.com');
  assert.ok(api);
  assert.strictEqual(api.type, 'CNAME');
  assert.strictEqual(api.required, false);
  assert.strictEqual(api.value, 'mygame.com');
});

test('throws when apex is missing', () => {
  assert.throws(() => buildRequiredRecords('', '1.2.3.4'), /apex domain is required/);
});

test('throws when serverIp is missing', () => {
  assert.throws(() => buildRequiredRecords('mygame.com', ''), /serverIp is required/);
});

test('all records have default TTL', () => {
  const recs = buildRequiredRecords('mygame.com', '1.2.3.4');
  assert.ok(recs.every(r => r.ttl === DEFAULT_TTL));
});

// --- isValidIpv4 ---
console.log('\nisValidIpv4');

test('valid IP 1.2.3.4', () => assert.strictEqual(isValidIpv4('1.2.3.4'), true));
test('valid IP 0.0.0.0', () => assert.strictEqual(isValidIpv4('0.0.0.0'), true));
test('valid IP 255.255.255.255', () => assert.strictEqual(isValidIpv4('255.255.255.255'), true));
test('invalid: too few octets', () => assert.strictEqual(isValidIpv4('1.2.3'), false));
test('invalid: out of range', () => assert.strictEqual(isValidIpv4('1.2.3.256'), false));
test('invalid: non-numeric', () => assert.strictEqual(isValidIpv4('a.b.c.d'), false));
test('invalid: empty string', () => assert.strictEqual(isValidIpv4(''), false));

// --- checkARecord (async) ---
console.log('\ncheckARecord');

async function runAsyncTests() {
  await asyncTest('matches when IP is in resolved addresses', async () => {
    const opts = { resolve4: async () => ['1.2.3.4', '5.6.7.8'] };
    const result = await checkARecord('mygame.com', '1.2.3.4', opts);
    assert.strictEqual(result.matches, true);
    assert.strictEqual(result.type, 'A');
    assert.strictEqual(result.error, null);
  });

  await asyncTest('no match when IP not in resolved addresses', async () => {
    const opts = { resolve4: async () => ['9.9.9.9'] };
    const result = await checkARecord('mygame.com', '1.2.3.4', opts);
    assert.strictEqual(result.matches, false);
  });

  await asyncTest('handles DNS error gracefully', async () => {
    const opts = {
      resolve4: async () => { const e = new Error('ENOTFOUND'); e.code = 'ENOTFOUND'; throw e; }
    };
    const result = await checkARecord('notexist.com', '1.2.3.4', opts);
    assert.strictEqual(result.matches, false);
    assert.strictEqual(result.error, 'ENOTFOUND');
    assert.deepStrictEqual(result.resolvedAddresses, []);
  });

  // --- checkCnameRecord (async) ---
  console.log('\ncheckCnameRecord');

  await asyncTest('matches when target is in resolved CNAMEs', async () => {
    const opts = { resolveCname: async () => ['mygame.com'] };
    const result = await checkCnameRecord('api.mygame.com', 'mygame.com', opts);
    assert.strictEqual(result.matches, true);
    assert.strictEqual(result.type, 'CNAME');
    assert.strictEqual(result.error, null);
  });

  await asyncTest('strips trailing dot from resolved CNAME', async () => {
    const opts = { resolveCname: async () => ['mygame.com.'] };
    const result = await checkCnameRecord('api.mygame.com', 'mygame.com', opts);
    assert.strictEqual(result.matches, true);
  });

  await asyncTest('no match when wrong CNAME target', async () => {
    const opts = { resolveCname: async () => ['other.com'] };
    const result = await checkCnameRecord('api.mygame.com', 'mygame.com', opts);
    assert.strictEqual(result.matches, false);
  });

  await asyncTest('handles CNAME DNS error', async () => {
    const opts = {
      resolveCname: async () => { const e = new Error('ENODATA'); e.code = 'ENODATA'; throw e; }
    };
    const result = await checkCnameRecord('api.mygame.com', 'mygame.com', opts);
    assert.strictEqual(result.matches, false);
    assert.strictEqual(result.error, 'ENODATA');
  });

  // --- verifyDnsConfig (async) ---
  console.log('\nverifyDnsConfig');

  await asyncTest('all records match returns allRequired:true', async () => {
    const opts = {
      resolve4: async (h) => {
        if (h === 'mygame.com' || h === 'www.mygame.com' || h === 'staging.mygame.com') return ['1.2.3.4'];
        return [];
      },
      resolveCname: async () => ['mygame.com']
    };
    const r = await verifyDnsConfig('mygame.com', '1.2.3.4', null, opts);
    assert.strictEqual(r.allRequired, true);
    assert.ok(r.summary.includes('3/3 required'));
  });

  await asyncTest('missing required A record returns allRequired:false', async () => {
    const opts = {
      resolve4: async () => { const e = new Error('ENOTFOUND'); e.code = 'ENOTFOUND'; throw e; },
      resolveCname: async () => ['mygame.com']
    };
    const r = await verifyDnsConfig('mygame.com', '1.2.3.4', null, opts);
    assert.strictEqual(r.allRequired, false);
  });

  await asyncTest('results array has 4 entries', async () => {
    const opts = {
      resolve4: async () => ['1.2.3.4'],
      resolveCname: async () => ['mygame.com']
    };
    const r = await verifyDnsConfig('mygame.com', '1.2.3.4', null, opts);
    assert.strictEqual(r.results.length, 4);
  });

  await asyncTest('results include required flag and description', async () => {
    const opts = {
      resolve4: async () => ['1.2.3.4'],
      resolveCname: async () => ['mygame.com']
    };
    const r = await verifyDnsConfig('mygame.com', '1.2.3.4', null, opts);
    const apexResult = r.results.find(res => res.hostname === 'mygame.com');
    assert.strictEqual(apexResult.required, true);
    assert.ok(typeof apexResult.description === 'string');
  });

  // --- generateZoneFileTemplate ---
  console.log('\ngenerateZoneFileTemplate');

  test('contains $ORIGIN', () => {
    const zone = generateZoneFileTemplate('mygame.com', '1.2.3.4');
    assert.ok(zone.includes('$ORIGIN mygame.com.'));
  });

  test('contains apex A record', () => {
    const zone = generateZoneFileTemplate('mygame.com', '1.2.3.4');
    assert.ok(zone.includes('1.2.3.4'));
  });

  test('contains staging A record with stagingIp', () => {
    const zone = generateZoneFileTemplate('mygame.com', '1.2.3.4', '9.9.9.9');
    assert.ok(zone.includes('9.9.9.9'));
  });

  test('contains CNAME for api', () => {
    const zone = generateZoneFileTemplate('mygame.com', '1.2.3.4');
    assert.ok(zone.includes('CNAME'));
  });

  test('contains $TTL', () => {
    const zone = generateZoneFileTemplate('mygame.com', '1.2.3.4', null, 7200);
    assert.ok(zone.includes('$TTL 7200'));
  });

  // --- generateDnsConfigReport ---
  console.log('\ngenerateDnsConfigReport');

  test('returns 4 entries', () => {
    const report = generateDnsConfigReport('mygame.com', '1.2.3.4');
    assert.strictEqual(report.length, 4);
  });

  test('each entry has digCommand', () => {
    const report = generateDnsConfigReport('mygame.com', '1.2.3.4');
    assert.ok(report.every(r => typeof r.digCommand === 'string' && r.digCommand.startsWith('dig')));
  });

  test('A record entries have dig A command', () => {
    const report = generateDnsConfigReport('mygame.com', '1.2.3.4');
    const aRecs = report.filter(r => r.type === 'A');
    assert.ok(aRecs.every(r => r.digCommand.includes('dig A')));
  });

  test('CNAME entry has dig CNAME command', () => {
    const report = generateDnsConfigReport('mygame.com', '1.2.3.4');
    const cname = report.find(r => r.type === 'CNAME');
    assert.ok(cname.digCommand.includes('dig CNAME'));
  });

  // --- getDnsConfigFromEnv ---
  console.log('\ngetDnsConfigFromEnv');

  test('reads from injected env', () => {
    const env = { GAME_DOMAIN: 'mygame.com', SERVER_IP: '1.2.3.4', STAGING_IP: '9.9.9.9' };
    const cfg = getDnsConfigFromEnv(env);
    assert.strictEqual(cfg.apex, 'mygame.com');
    assert.strictEqual(cfg.serverIp, '1.2.3.4');
    assert.strictEqual(cfg.stagingIp, '9.9.9.9');
  });

  test('returns nulls for missing env vars', () => {
    const cfg = getDnsConfigFromEnv({});
    assert.strictEqual(cfg.apex, null);
    assert.strictEqual(cfg.serverIp, null);
    assert.strictEqual(cfg.stagingIp, null);
  });

  test('DEFAULT_TTL is 3600', () => {
    assert.strictEqual(DEFAULT_TTL, 3600);
  });

  test('RECORD_TYPES includes A and CNAME', () => {
    assert.ok(RECORD_TYPES.includes('A'));
    assert.ok(RECORD_TYPES.includes('CNAME'));
  });

  // Summary
  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

runAsyncTests().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
