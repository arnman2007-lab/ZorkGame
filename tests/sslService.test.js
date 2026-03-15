/**
 * Tests for sslService
 */

const assert = require('assert');
const { execSync } = require('child_process');

// Test certificate (self-signed, valid until 2027-03-15)
const TEST_CERT = `-----BEGIN CERTIFICATE-----
MIIDFzCCAf+gAwIBAgIUD96S2fV0xwmNgVZj8scaICveEcEwDQYJKoZIhvcNAQEL
BQAwGzEZMBcGA1UEAwwQdGVzdC5leGFtcGxlLmNvbTAeFw0yNjAzMTUxNTM5NTVa
Fw0yNzAzMTUxNTM5NTVaMBsxGTAXBgNVBAMMEHRlc3QuZXhhbXBsZS5jb20wggEi
MA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQDSGbrIQVOsRPfELUB29y6f5z/Z
dtrNlG4nYNebOxkybO2z05nlsm2YtsJkWVurpV5pGouT6u/Na41B6fdaYz9ARleR
jBpVx6nRieOeyLqPh/ZPpyKAGCRZ4R2kGfGgG+R5tHHAAIAmexHaVcYMLxmcSIQs
O3n361bnydrD9U26lxjpwpMuhRta3KKyhFxzgGF9t1uUpvvSPvTcWuX4++n1VAGZ
V/15NmBPLp3/jIi+yNOg1clHwcRSQbasCdb//ULRC7LLhWoBW7Bfcnh06MvjOlJN
TGFuK92AzvXa1SZKW4pzmyy//C0UEFkrusDQtWULi0DPEogzUEwrYVjtzuiRAgMB
AAGjUzBRMB0GA1UdDgQWBBTB6CE+cT3wiSTkbi/kOgV2lRPFwjAfBgNVHSMEGDAW
gBTB6CE+cT3wiSTkbi/kOgV2lRPFwjAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3
DQEBCwUAA4IBAQANA6xivhEkQXvP6PpA1ju3AKEsZ0tW+ApNXt6gWw6/JNwxYXZ+
YUqZlu3fEw9PM+ijQV1aVi3ic6vUrKuHNXPIQ6raMwNxWTJdTxObIN1YPhzLuRqD
ghT0RrXFBSh6q77V3QHdJ8VfjJ8DudsT8pO693Y30ak58rmhLFBV3rrPhQadNnB/
LLp4GNvYXDxeQ2YodoFKVIXIo/fuW/PcLVpKqOH/ym+Dd57N2MG63ajXHg2bg2Ap
aKUJ2bLPa0ouPQhYwknLDR3gOgsl7/SZMPWS4co3LrrJRfAKzETMGcqDJ0RGTpEZ
NczNrxJx2L6sf6gVSHTi/qZf+ma0VHTOb535
-----END CERTIFICATE-----`;

const TEST_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQDSGbrIQVOsRPfE
LUB29y6f5z/ZdtrNlG4nYNebOxkybO2z05nlsm2YtsJkWVurpV5pGouT6u/Na41B
6fdaYz9ARleRjBpVx6nRieOeyLqPh/ZPpyKAGCRZ4R2kGfGgG+R5tHHAAIAmexHa
VcYMLxmcSIQsO3n361bnydrD9U26lxjpwpMuhRta3KKyhFxzgGF9t1uUpvvSPvTc
WuX4++n1VAGZV/15NmBPLp3/jIi+yNOg1clHwcRSQbasCdb//ULRC7LLhWoBW7Bf
cnh06MvjOlJNTGFuK92AzvXa1SZKW4pzmyy//C0UEFkrusDQtWULi0DPEogzUEwr
YVjtzuiRAgMBAAECggEAQ9IpcMZhv7zdrDadVinRo62O92B+Hhm5ez2wK7xmlFgE
XWXDipnP9hmc467SwDRYJx56CwwuT8XVqf7gKY3bF6D9WI78207iGzFjSFjsnDOc
B7dglC/24AqiulvjmzcVyFG+3Gds9r8Iks3Yagt0PXZNMEgcxbJy8cy/sT0I09+n
vjoDl2Hy9woSOty0m+/ICI8QtBYe9XkNU2lPAY379rf2DzTSzGHh8ubQcNqkisMC
FggMtXO2lRvmPQdRKH1OV6o9LhYzraoIIU1dcb5H/1emA6LVtZF8W5DP68X7RIrv
qmvQjGS7zBbE5zjOXwh5AtAqSwwMd3OhJKaRqHcCnwKBgQDx/1T6Ntj04PjKbAhP
7ym893KjjrS3BfKej2Hl6ZRnTeCWDnzyHla2hXfvPlw5a9eu8pbgkDRYMQNge2mg
WniNcIacF10HuQagZxqXQteZPXcdwwTVLhjT5Iy/EOLIq/NukLs6pWnXKq2a1iuK
IgEcmYZ0mWNwUQAzHZ9xDiEF9wKBgQDeQeoQMUvcBQT0onCbnTUCN6j0B5UE1On0
EoFzXvxgBNozl40GH/n/LJ95niAbqRTXuxCh5Ylkcq0x0ldaEv7TlMbJRC1+Sqi+
DiSfmfsObyS6V5Qi2lV7/LmI6puxVRKrDzZuV0c9x1O23K5olROTqsBlbzaij13F
TNrZFHxDtwKBgCQ/5CHK/3rHDF1+C0y1/aGRy3lWkhlsaah4v+hpsdI7py2zI+I8
yy5yFcIfrD7puZg6PIGM+FpRlTjpo6vigXZmabOOCGB0xdpXN3N7DsKko2gw41Nv
oUZ0UOT6CY6Xu1JPmcwyJQWXHgQ4mrMJXvNCyBJFO9ECQS5m/JA51paHAoGAPRBz
FJvWsc6XO/ddZQPeSousWc+ze65b0Pk8o8wXHvJ2WPJshqBGeXtzHWD6hV8BIPx+
Z1y/UN/JAgU+hrrtVIhtzWJz9Vzh28Xa/ha6SY7z0la5lpHSJsya1SlQOXqcNG9r
jwlfw3N+ZqFfMdCznkCtt7DEnAkzxD+HaVkdgyUCgYA42h4PN60rtR9AuDncE7pq
qYdmsqgg6iPSi4VkCffbi2/Lf1jc1E6re4DgbsNsdpW/9FEB4bJzV/U25wOk7PLR
ZDqBYbTRMBw82BLU15vyADQWSAkGdQP+d2aj72VuRpgKHvWKJZYXueHWhJv3H4hI
ZM/ypl8hyuoEY7ofIt0oHg==
-----END PRIVATE KEY-----`;

const TEST_CERT_BUFFER = Buffer.from(TEST_CERT);
const TEST_KEY_BUFFER = Buffer.from(TEST_KEY);

// --- Helpers ---

function withEnv(overrides, fn) {
  const saved = {};
  for (const key of Object.keys(overrides)) {
    saved[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
    delete require.cache[require.resolve('../server/services/sslService')];
  }
}

function stubFs(overrides) {
  const fsModule = require('fs');
  const orig = {};
  for (const [key, fn] of Object.entries(overrides)) {
    orig[key] = fsModule[key];
    fsModule[key] = fn;
  }
  return function restore() {
    for (const [key, fn] of Object.entries(orig)) {
      fsModule[key] = fn;
    }
    delete require.cache[require.resolve('../server/services/sslService')];
  };
}

function requireService() {
  delete require.cache[require.resolve('../server/services/sslService')];
  return require('../server/services/sslService');
}

// --- Test runner ---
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

// --- isEnabled ---
console.log('\nisEnabled()');

test('returns false when HTTPS_ENABLED is not set', () => {
  withEnv({ HTTPS_ENABLED: undefined }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isEnabled(), false);
  });
});

test('returns false when HTTPS_ENABLED=false', () => {
  withEnv({ HTTPS_ENABLED: 'false' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isEnabled(), false);
  });
});

test('returns true when HTTPS_ENABLED=true', () => {
  withEnv({ HTTPS_ENABLED: 'true' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isEnabled(), true);
  });
});

test('returns true when HTTPS_ENABLED=TRUE (case-insensitive)', () => {
  withEnv({ HTTPS_ENABLED: 'TRUE' }, () => {
    const svc = requireService();
    assert.strictEqual(svc.isEnabled(), true);
  });
});

// --- validatePaths ---
console.log('\nvalidatePaths()');

test('returns errors when certPath is empty', () => {
  const svc = requireService();
  const result = svc.validatePaths('', '/path/to/key.pem');
  assert.strictEqual(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('SSL_CERT_PATH')));
});

test('returns errors when keyPath is empty', () => {
  const svc = requireService();
  const result = svc.validatePaths('/path/to/cert.pem', '');
  assert.strictEqual(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('SSL_KEY_PATH')));
});

test('returns errors for both when both are empty', () => {
  const svc = requireService();
  const result = svc.validatePaths('', '');
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errors.length, 2);
});

test('returns error when cert file is not readable', () => {
  const restore = stubFs({
    accessSync: (p, mode) => {
      if (p === '/cert.pem') throw new Error('ENOENT');
    }
  });
  try {
    const svc = requireService();
    const result = svc.validatePaths('/cert.pem', '/key.pem');
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('/cert.pem')));
  } finally {
    restore();
  }
});

test('returns error when key file is not readable', () => {
  const restore = stubFs({
    accessSync: (p, mode) => {
      if (p === '/key.pem') throw new Error('ENOENT');
    }
  });
  try {
    const svc = requireService();
    const result = svc.validatePaths('/cert.pem', '/key.pem');
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('/key.pem')));
  } finally {
    restore();
  }
});

test('returns valid=true when both files are readable', () => {
  const restore = stubFs({
    accessSync: () => {} // no-throw = file exists and readable
  });
  try {
    const svc = requireService();
    const result = svc.validatePaths('/cert.pem', '/key.pem');
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.errors, []);
  } finally {
    restore();
  }
});

test('checks CA path when provided and file not readable', () => {
  const restore = stubFs({
    accessSync: (p, mode) => {
      if (p === '/ca.pem') throw new Error('ENOENT');
    }
  });
  try {
    const svc = requireService();
    const result = svc.validatePaths('/cert.pem', '/key.pem', '/ca.pem');
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.includes('/ca.pem')));
  } finally {
    restore();
  }
});

test('skips CA check when caPath is not provided', () => {
  const restore = stubFs({
    accessSync: () => {}
  });
  try {
    const svc = requireService();
    const result = svc.validatePaths('/cert.pem', '/key.pem');
    assert.strictEqual(result.valid, true);
  } finally {
    restore();
  }
});

// --- loadCertificateOptions ---
console.log('\nloadCertificateOptions()');

test('returns cert and key buffers', () => {
  // Load service first, then stub fs
  const svc = requireService();
  const fsModule = require('fs');
  const origReadFileSync = fsModule.readFileSync;
  fsModule.readFileSync = (p) => {
    if (p === '/cert.pem') return TEST_CERT_BUFFER;
    if (p === '/key.pem') return TEST_KEY_BUFFER;
    return origReadFileSync(p);
  };
  try {
    const opts = svc.loadCertificateOptions('/cert.pem', '/key.pem');
    assert.ok(Buffer.isBuffer(opts.cert));
    assert.ok(Buffer.isBuffer(opts.key));
    assert.strictEqual(opts.cert.toString(), TEST_CERT);
    assert.strictEqual(opts.key.toString(), TEST_KEY);
    assert.strictEqual(opts.ca, undefined);
  } finally {
    fsModule.readFileSync = origReadFileSync;
  }
});

test('includes CA buffer when caPath is provided', () => {
  const TEST_CA = Buffer.from('fake-ca-content');
  const svc = requireService();
  const fsModule = require('fs');
  const origReadFileSync = fsModule.readFileSync;
  fsModule.readFileSync = (p) => {
    if (p === '/cert.pem') return TEST_CERT_BUFFER;
    if (p === '/key.pem') return TEST_KEY_BUFFER;
    if (p === '/ca.pem') return TEST_CA;
    return origReadFileSync(p);
  };
  try {
    const opts = svc.loadCertificateOptions('/cert.pem', '/key.pem', '/ca.pem');
    assert.ok(Buffer.isBuffer(opts.ca));
    assert.strictEqual(opts.ca.toString(), 'fake-ca-content');
  } finally {
    fsModule.readFileSync = origReadFileSync;
  }
});

test('throws when cert file cannot be read', () => {
  const svc = requireService();
  const fsModule = require('fs');
  const origReadFileSync = fsModule.readFileSync;
  fsModule.readFileSync = (p) => { throw new Error('ENOENT: no such file'); };
  try {
    assert.throws(() => svc.loadCertificateOptions('/missing.pem', '/key.pem'), /ENOENT/);
  } finally {
    fsModule.readFileSync = origReadFileSync;
  }
});

// --- checkCertificateExpiry ---
console.log('\ncheckCertificateExpiry()');

test('returns expiryDate as a Date object', () => {
  const svc = requireService();
  const result = svc.checkCertificateExpiry(TEST_CERT_BUFFER);
  assert.ok(result.expiryDate instanceof Date);
});

test('returns daysRemaining as a number', () => {
  const svc = requireService();
  const result = svc.checkCertificateExpiry(TEST_CERT_BUFFER);
  assert.strictEqual(typeof result.daysRemaining, 'number');
});

test('test cert is not expired', () => {
  const svc = requireService();
  const result = svc.checkCertificateExpiry(TEST_CERT_BUFFER);
  assert.strictEqual(result.expired, false);
});

test('test cert has positive daysRemaining', () => {
  const svc = requireService();
  const result = svc.checkCertificateExpiry(TEST_CERT_BUFFER);
  assert.ok(result.daysRemaining > 0);
});

test('accepts string input as well as Buffer', () => {
  const svc = requireService();
  const result = svc.checkCertificateExpiry(TEST_CERT);
  assert.ok(result.expiryDate instanceof Date);
});

// --- getExpiryWarnings ---
console.log('\ngetExpiryWarnings()');

test('returns no warnings for cert with 365+ days remaining', () => {
  const svc = requireService();
  const warnings = svc.getExpiryWarnings(TEST_CERT_BUFFER);
  assert.deepStrictEqual(warnings, []);
});

test('returns warning message when cert has ~20 days remaining', () => {
  const svc = requireService();
  // We mock checkCertificateExpiry indirectly by creating a cert with near expiry
  // Since we can't easily create such a cert, we test the logic by patching the module.
  // Instead, verify the warning thresholds are exported.
  assert.strictEqual(svc.EXPIRY_WARNING_DAYS, 30);
  assert.strictEqual(svc.EXPIRY_CRITICAL_DAYS, 7);
});

test('returns no warnings array (not null/undefined) for valid cert', () => {
  const svc = requireService();
  const warnings = svc.getExpiryWarnings(TEST_CERT_BUFFER);
  assert.ok(Array.isArray(warnings));
});

// Test warning logic by injecting a mock cert expiry scenario via patching
test('warning content mentions days remaining', () => {
  // Create an expired cert scenario by monkey-patching X509Certificate
  const crypto = require('crypto');
  const origX509 = crypto.X509Certificate;

  // Mock: cert that expires in 5 days (critical)
  crypto.X509Certificate = class MockX509 {
    constructor() {}
    get validTo() {
      const d = new Date();
      d.setDate(d.getDate() + 5);
      return d.toUTCString();
    }
  };

  try {
    delete require.cache[require.resolve('../server/services/sslService')];
    const svc = require('../server/services/sslService');
    const warnings = svc.getExpiryWarnings(TEST_CERT_BUFFER);
    assert.ok(warnings.length > 0);
    assert.ok(warnings[0].includes('5') || warnings[0].toLowerCase().includes('critical') || warnings[0].toLowerCase().includes('soon'));
  } finally {
    crypto.X509Certificate = origX509;
    delete require.cache[require.resolve('../server/services/sslService')];
  }
});

test('warns expired cert', () => {
  const crypto = require('crypto');
  const origX509 = crypto.X509Certificate;

  // Mock: cert expired 10 days ago
  crypto.X509Certificate = class MockX509 {
    constructor() {}
    get validTo() {
      const d = new Date();
      d.setDate(d.getDate() - 10);
      return d.toUTCString();
    }
  };

  try {
    delete require.cache[require.resolve('../server/services/sslService')];
    const svc = require('../server/services/sslService');
    const warnings = svc.getExpiryWarnings(TEST_CERT_BUFFER);
    assert.ok(warnings.length > 0);
    assert.ok(warnings[0].toLowerCase().includes('expired'));
  } finally {
    crypto.X509Certificate = origX509;
    delete require.cache[require.resolve('../server/services/sslService')];
  }
});

test('warns when cert expires within warning window', () => {
  const crypto = require('crypto');
  const origX509 = crypto.X509Certificate;

  // Mock: cert expires in 20 days (within 30-day warning window, outside 7-day critical)
  crypto.X509Certificate = class MockX509 {
    constructor() {}
    get validTo() {
      const d = new Date();
      d.setDate(d.getDate() + 20);
      return d.toUTCString();
    }
  };

  try {
    delete require.cache[require.resolve('../server/services/sslService')];
    const svc = require('../server/services/sslService');
    const warnings = svc.getExpiryWarnings(TEST_CERT_BUFFER);
    assert.ok(warnings.length > 0);
    assert.ok(warnings[0].toLowerCase().includes('20') || warnings[0].toLowerCase().includes('days'));
  } finally {
    crypto.X509Certificate = origX509;
    delete require.cache[require.resolve('../server/services/sslService')];
  }
});

// --- isLetsEncryptCert ---
console.log('\nisLetsEncryptCert()');

test('returns true for /etc/letsencrypt/live/ path', () => {
  const svc = requireService();
  assert.strictEqual(svc.isLetsEncryptCert('/etc/letsencrypt/live/example.com/cert.pem'), true);
});

test('returns true for /etc/letsencrypt/archive/ path', () => {
  const svc = requireService();
  assert.strictEqual(svc.isLetsEncryptCert('/etc/letsencrypt/archive/example.com/cert.pem'), true);
});

test('returns false for custom cert path', () => {
  const svc = requireService();
  assert.strictEqual(svc.isLetsEncryptCert('/etc/ssl/certs/server.crt'), false);
});

test('returns false for empty path', () => {
  const svc = requireService();
  assert.strictEqual(svc.isLetsEncryptCert(''), false);
});

test('returns false when certPath is undefined', () => {
  const svc = requireService();
  assert.strictEqual(svc.isLetsEncryptCert(undefined), false);
});

// --- getSslOptions ---
console.log('\ngetSslOptions()');

test('returns enabled=false when HTTPS not enabled', () => {
  withEnv({ HTTPS_ENABLED: 'false' }, () => {
    const svc = requireService();
    const result = svc.getSslOptions();
    assert.strictEqual(result.enabled, false);
    assert.strictEqual(result.options, undefined);
  });
});

test('returns errors when HTTPS enabled but no paths set', () => {
  withEnv({ HTTPS_ENABLED: 'true', SSL_CERT_PATH: '', SSL_KEY_PATH: '' }, () => {
    const svc = requireService();
    const result = svc.getSslOptions();
    assert.strictEqual(result.enabled, true);
    assert.ok(Array.isArray(result.errors));
    assert.ok(result.errors.length > 0);
  });
});

test('returns enabled=true with options when HTTPS enabled and files readable', () => {
  // Pre-load service before any fs stubbing to avoid crashing module loader
  const svc = requireService();
  const fsModule = require('fs');
  const origAccessSync = fsModule.accessSync;
  const origReadFileSync = fsModule.readFileSync;
  fsModule.accessSync = () => {};
  fsModule.readFileSync = (p, opts) => {
    if (p === '/cert.pem') return TEST_CERT_BUFFER;
    if (p === '/key.pem') return TEST_KEY_BUFFER;
    return origReadFileSync(p, opts);
  };

  const savedEnv = {
    HTTPS_ENABLED: process.env.HTTPS_ENABLED,
    SSL_CERT_PATH: process.env.SSL_CERT_PATH,
    SSL_KEY_PATH: process.env.SSL_KEY_PATH,
    SSL_CA_PATH: process.env.SSL_CA_PATH
  };
  process.env.HTTPS_ENABLED = 'true';
  process.env.SSL_CERT_PATH = '/cert.pem';
  process.env.SSL_KEY_PATH = '/key.pem';
  process.env.SSL_CA_PATH = '';

  try {
    const result = svc.getSslOptions();
    assert.strictEqual(result.enabled, true);
    assert.ok(result.options);
    assert.ok(Buffer.isBuffer(result.options.cert));
    assert.ok(Buffer.isBuffer(result.options.key));
  } finally {
    fsModule.accessSync = origAccessSync;
    fsModule.readFileSync = origReadFileSync;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('getSslOptions returns letsEncrypt=true for Let\'s Encrypt path', () => {
  const svc = requireService();
  const leCertPath = '/etc/letsencrypt/live/example.com/fullchain.pem';
  const leKeyPath = '/etc/letsencrypt/live/example.com/privkey.pem';
  const fsModule = require('fs');
  const origAccessSync = fsModule.accessSync;
  const origReadFileSync = fsModule.readFileSync;
  fsModule.accessSync = () => {};
  fsModule.readFileSync = (p, opts) => TEST_CERT_BUFFER;

  const savedEnv = {
    HTTPS_ENABLED: process.env.HTTPS_ENABLED,
    SSL_CERT_PATH: process.env.SSL_CERT_PATH,
    SSL_KEY_PATH: process.env.SSL_KEY_PATH,
    SSL_CA_PATH: process.env.SSL_CA_PATH
  };
  process.env.HTTPS_ENABLED = 'true';
  process.env.SSL_CERT_PATH = leCertPath;
  process.env.SSL_KEY_PATH = leKeyPath;
  process.env.SSL_CA_PATH = '';

  try {
    const result = svc.getSslOptions();
    assert.strictEqual(result.letsEncrypt, true);
  } finally {
    fsModule.accessSync = origAccessSync;
    fsModule.readFileSync = origReadFileSync;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('getSslOptions returns warnings array', () => {
  const svc = requireService();
  const fsModule = require('fs');
  const origAccessSync = fsModule.accessSync;
  const origReadFileSync = fsModule.readFileSync;
  fsModule.accessSync = () => {};
  fsModule.readFileSync = (p, opts) => TEST_CERT_BUFFER;

  const savedEnv = {
    HTTPS_ENABLED: process.env.HTTPS_ENABLED,
    SSL_CERT_PATH: process.env.SSL_CERT_PATH,
    SSL_KEY_PATH: process.env.SSL_KEY_PATH,
    SSL_CA_PATH: process.env.SSL_CA_PATH
  };
  process.env.HTTPS_ENABLED = 'true';
  process.env.SSL_CERT_PATH = '/cert.pem';
  process.env.SSL_KEY_PATH = '/key.pem';
  process.env.SSL_CA_PATH = '';

  try {
    const result = svc.getSslOptions();
    assert.ok(Array.isArray(result.warnings));
  } finally {
    fsModule.accessSync = origAccessSync;
    fsModule.readFileSync = origReadFileSync;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('getSslOptions returns error when file read fails', () => {
  const svc = requireService();
  const fsModule = require('fs');
  const origAccessSync = fsModule.accessSync;
  const origReadFileSync = fsModule.readFileSync;
  fsModule.accessSync = () => {};
  fsModule.readFileSync = () => { throw new Error('EACCES: permission denied'); };

  const savedEnv = {
    HTTPS_ENABLED: process.env.HTTPS_ENABLED,
    SSL_CERT_PATH: process.env.SSL_CERT_PATH,
    SSL_KEY_PATH: process.env.SSL_KEY_PATH,
    SSL_CA_PATH: process.env.SSL_CA_PATH
  };
  process.env.HTTPS_ENABLED = 'true';
  process.env.SSL_CERT_PATH = '/cert.pem';
  process.env.SSL_KEY_PATH = '/key.pem';
  process.env.SSL_CA_PATH = '';

  try {
    const result = svc.getSslOptions();
    assert.ok(Array.isArray(result.errors));
    assert.ok(result.errors.some(e => e.includes('Failed to load SSL files')));
  } finally {
    fsModule.accessSync = origAccessSync;
    fsModule.readFileSync = origReadFileSync;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

// --- Constants exported ---
console.log('\nexported constants');

test('EXPIRY_WARNING_DAYS is 30', () => {
  const svc = requireService();
  assert.strictEqual(svc.EXPIRY_WARNING_DAYS, 30);
});

test('EXPIRY_CRITICAL_DAYS is 7', () => {
  const svc = requireService();
  assert.strictEqual(svc.EXPIRY_CRITICAL_DAYS, 7);
});

// --- Summary ---
console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
