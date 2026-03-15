'use strict';

const assert = require('assert');
const svc = require('../server/services/domainRegistrationService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function main() {
  // ── validateDomainFormat ───────────────────────────────────────────────────
  console.log('\nvalidateDomainFormat');

  test('accepts a standard .com domain', () => {
    const r = svc.validateDomainFormat('example.com');
    assert.strictEqual(r.valid, true);
    assert.strictEqual(r.reason, null);
  });

  test('accepts a subdomain', () => {
    const r = svc.validateDomainFormat('game.example.com');
    assert.strictEqual(r.valid, true);
  });

  test('accepts a multi-label TLD (co.uk)', () => {
    const r = svc.validateDomainFormat('mygame.co.uk');
    assert.strictEqual(r.valid, true);
  });

  test('accepts uppercase (normalised internally)', () => {
    const r = svc.validateDomainFormat('MyGame.COM');
    assert.strictEqual(r.valid, true);
  });

  test('rejects empty string', () => {
    const r = svc.validateDomainFormat('');
    assert.strictEqual(r.valid, false);
    assert.ok(r.reason);
  });

  test('rejects non-string input', () => {
    const r = svc.validateDomainFormat(null);
    assert.strictEqual(r.valid, false);
  });

  test('rejects domain with no TLD', () => {
    const r = svc.validateDomainFormat('nodot');
    assert.strictEqual(r.valid, false);
  });

  test('rejects domain with label starting with hyphen', () => {
    const r = svc.validateDomainFormat('-bad.com');
    assert.strictEqual(r.valid, false);
  });

  test('rejects domain with label ending with hyphen', () => {
    const r = svc.validateDomainFormat('bad-.com');
    assert.strictEqual(r.valid, false);
  });

  test('rejects domain exceeding 253 characters', () => {
    const long = 'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(63) + '.com';
    const r = svc.validateDomainFormat(long);
    assert.strictEqual(r.valid, false);
    assert.ok(r.reason.includes('253'));
  });

  test('rejects domain with empty label (double dot)', () => {
    const r = svc.validateDomainFormat('a..com');
    assert.strictEqual(r.valid, false);
  });

  // ── getDomain / setDomain ──────────────────────────────────────────────────
  console.log('\ngetDomain / setDomain');

  test('getDomain returns null when GAME_DOMAIN not set', () => {
    const env = {};
    assert.strictEqual(svc.getDomain(env), null);
  });

  test('getDomain returns value from env object', () => {
    const env = { GAME_DOMAIN: 'mygame.com' };
    assert.strictEqual(svc.getDomain(env), 'mygame.com');
  });

  test('setDomain stores a valid domain', () => {
    const env = {};
    const r = svc.setDomain('mygame.com', env);
    assert.strictEqual(r.success, true);
    assert.strictEqual(env.GAME_DOMAIN, 'mygame.com');
  });

  test('setDomain normalises to lowercase', () => {
    const env = {};
    svc.setDomain('MyGame.COM', env);
    assert.strictEqual(env.GAME_DOMAIN, 'mygame.com');
  });

  test('setDomain rejects invalid domain', () => {
    const env = {};
    const r = svc.setDomain('not-a-domain', env);
    assert.strictEqual(r.success, false);
    assert.ok(r.reason);
    assert.strictEqual(env.GAME_DOMAIN, undefined);
  });

  test('setDomain rejects empty string', () => {
    const env = {};
    const r = svc.setDomain('', env);
    assert.strictEqual(r.success, false);
  });

  // ── parseDomain ────────────────────────────────────────────────────────────
  console.log('\nparseDomain');

  test('parses apex domain correctly', () => {
    const r = svc.parseDomain('example.com');
    assert.strictEqual(r.valid, true);
    assert.strictEqual(r.tld, 'com');
    assert.strictEqual(r.sld, 'example');
    assert.strictEqual(r.subdomain, null);
    assert.strictEqual(r.apex, 'example.com');
  });

  test('parses subdomain correctly', () => {
    const r = svc.parseDomain('game.example.com');
    assert.strictEqual(r.subdomain, 'game');
    assert.strictEqual(r.apex, 'example.com');
  });

  test('parses deep subdomain correctly', () => {
    const r = svc.parseDomain('api.staging.example.com');
    assert.strictEqual(r.subdomain, 'api.staging');
    assert.strictEqual(r.apex, 'example.com');
  });

  test('parses .co.uk style domain', () => {
    const r = svc.parseDomain('mygame.co.uk');
    assert.strictEqual(r.tld, 'uk');
    assert.strictEqual(r.sld, 'co');
    assert.strictEqual(r.apex, 'co.uk');
  });

  test('returns valid:false for invalid domain', () => {
    const r = svc.parseDomain('notadomain');
    assert.strictEqual(r.valid, false);
    assert.strictEqual(r.tld, null);
  });

  // ── isDomainRegistered ─────────────────────────────────────────────────────
  console.log('\nisDomainRegistered');

  await testAsync('returns registered:true when resolve4 resolves', async () => {
    const fakeResolve4 = async () => ['1.2.3.4'];
    const r = await svc.isDomainRegistered('example.com', { resolve4: fakeResolve4 });
    assert.strictEqual(r.registered, true);
    assert.deepStrictEqual(r.addresses, ['1.2.3.4']);
  });

  await testAsync('returns registered:false on ENOTFOUND', async () => {
    const fakeResolve4 = async () => {
      const err = new Error('ENOTFOUND');
      err.code = 'ENOTFOUND';
      throw err;
    };
    const r = await svc.isDomainRegistered('unregistered.example.invalid', { resolve4: fakeResolve4 });
    assert.strictEqual(r.registered, false);
    assert.deepStrictEqual(r.addresses, []);
  });

  await testAsync('returns registered:false on ENODATA', async () => {
    const fakeResolve4 = async () => {
      const err = new Error('ENODATA');
      err.code = 'ENODATA';
      throw err;
    };
    const r = await svc.isDomainRegistered('example.com', { resolve4: fakeResolve4 });
    assert.strictEqual(r.registered, false);
  });

  await testAsync('propagates unexpected errors', async () => {
    const fakeResolve4 = async () => {
      const err = new Error('Network failure');
      err.code = 'ENETDOWN';
      throw err;
    };
    await assert.rejects(
      () => svc.isDomainRegistered('example.com', { resolve4: fakeResolve4 }),
      /Network failure/
    );
  });

  // ── checkDnsRecord ─────────────────────────────────────────────────────────
  console.log('\ncheckDnsRecord');

  await testAsync('returns found:true when records exist', async () => {
    const fakeResolve = async (domain, type) => {
      if (type === 'MX') return [{ priority: 10, exchange: 'mail.example.com' }];
      return [];
    };
    const r = await svc.checkDnsRecord('example.com', 'MX', { resolve: fakeResolve });
    assert.strictEqual(r.found, true);
    assert.strictEqual(r.records.length, 1);
  });

  await testAsync('returns found:false on ENODATA', async () => {
    const fakeResolve = async () => {
      const err = new Error('ENODATA');
      err.code = 'ENODATA';
      throw err;
    };
    const r = await svc.checkDnsRecord('example.com', 'TXT', { resolve: fakeResolve });
    assert.strictEqual(r.found, false);
    assert.deepStrictEqual(r.records, []);
  });

  await testAsync('returns found:false on ESERVFAIL', async () => {
    const fakeResolve = async () => {
      const err = new Error('ESERVFAIL');
      err.code = 'ESERVFAIL';
      throw err;
    };
    const r = await svc.checkDnsRecord('example.com', 'NS', { resolve: fakeResolve });
    assert.strictEqual(r.found, false);
  });

  // ── generateRegistrationChecklist ──────────────────────────────────────────
  console.log('\ngenerateRegistrationChecklist');

  test('returns an array of 10 steps', () => {
    const list = svc.generateRegistrationChecklist('mygame.com');
    assert.strictEqual(Array.isArray(list), true);
    assert.strictEqual(list.length, 10);
  });

  test('steps have incrementing step numbers starting at 1', () => {
    const list = svc.generateRegistrationChecklist('mygame.com');
    list.forEach((item, i) => {
      assert.strictEqual(item.step, i + 1);
    });
  });

  test('each step has action and detail fields', () => {
    const list = svc.generateRegistrationChecklist('mygame.com');
    for (const item of list) {
      assert.ok(typeof item.action === 'string' && item.action.length > 0, `step ${item.step} missing action`);
      assert.ok(typeof item.detail === 'string' && item.detail.length > 0, `step ${item.step} missing detail`);
    }
  });

  test('checklist references the apex domain', () => {
    const list = svc.generateRegistrationChecklist('game.example.com');
    const combined = list.map(i => i.action + i.detail + (i.command || '')).join(' ');
    assert.ok(combined.includes('example.com'), 'checklist should mention apex domain');
  });

  test('step 9 references GAME_DOMAIN env var', () => {
    const list = svc.generateRegistrationChecklist('mygame.com');
    const step9 = list.find(i => i.step === 9);
    assert.ok(step9.detail.includes('GAME_DOMAIN'));
  });

  test('step 10 includes command to find DOMAIN placeholders in nginx', () => {
    const list = svc.generateRegistrationChecklist('mygame.com');
    const step10 = list.find(i => i.step === 10);
    assert.ok(step10.command.includes('nginx/'));
  });

  // ── verifyConfiguredDomain ─────────────────────────────────────────────────
  console.log('\nverifyConfiguredDomain');

  await testAsync('returns error when GAME_DOMAIN not set', async () => {
    const origDomain = process.env.GAME_DOMAIN;
    delete process.env.GAME_DOMAIN;
    try {
      const r = await svc.verifyConfiguredDomain();
      assert.strictEqual(r.domain, null);
      assert.strictEqual(r.formatValid, false);
      assert.strictEqual(r.errors.length, 1);
      assert.ok(r.errors[0].includes('GAME_DOMAIN'));
    } finally {
      if (origDomain !== undefined) process.env.GAME_DOMAIN = origDomain;
    }
  });

  await testAsync('returns dnsRegistered:true when domain resolves', async () => {
    const origDomain = process.env.GAME_DOMAIN;
    process.env.GAME_DOMAIN = 'mygame.com';
    try {
      const fakeResolve4 = async () => ['1.2.3.4'];
      const r = await svc.verifyConfiguredDomain({ resolve4: fakeResolve4 });
      assert.strictEqual(r.domain, 'mygame.com');
      assert.strictEqual(r.formatValid, true);
      assert.strictEqual(r.dnsRegistered, true);
      assert.deepStrictEqual(r.addresses, ['1.2.3.4']);
      assert.strictEqual(r.errors.length, 0);
    } finally {
      if (origDomain !== undefined) process.env.GAME_DOMAIN = origDomain;
      else delete process.env.GAME_DOMAIN;
    }
  });

  await testAsync('returns dnsRegistered:false when domain does not resolve', async () => {
    const origDomain = process.env.GAME_DOMAIN;
    process.env.GAME_DOMAIN = 'unregistered.invalid';
    try {
      const fakeResolve4 = async () => {
        const err = new Error('ENOTFOUND');
        err.code = 'ENOTFOUND';
        throw err;
      };
      const r = await svc.verifyConfiguredDomain({ resolve4: fakeResolve4 });
      assert.strictEqual(r.dnsRegistered, false);
      assert.ok(r.errors.length > 0);
    } finally {
      if (origDomain !== undefined) process.env.GAME_DOMAIN = origDomain;
      else delete process.env.GAME_DOMAIN;
    }
  });

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
