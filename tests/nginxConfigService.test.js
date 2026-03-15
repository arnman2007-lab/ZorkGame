/**
 * Tests for nginxConfigService
 */

const assert = require('assert');
const path = require('path');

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

function requireService() {
  delete require.cache[require.resolve('../server/services/nginxConfigService')];
  return require('../server/services/nginxConfigService');
}

// --- readNginxConf ---
console.log('\nreadNginxConf()');

test('returns a non-empty string', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(typeof content, 'string');
  assert.ok(content.length > 0, 'nginx.conf should not be empty');
});

test('nginx.conf file exists at expected path', () => {
  const fs = require('fs');
  const svc = requireService();
  assert.ok(fs.existsSync(svc.NGINX_CONF_PATH), `nginx.conf not found at ${svc.NGINX_CONF_PATH}`);
});

// --- validateNginxConf ---
console.log('\nvalidateNginxConf()');

test('returns valid=true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  const result = svc.validateNginxConf(content);
  assert.strictEqual(result.valid, true, `Missing directives: ${result.missing.join(', ')}`);
});

test('returns valid=false for empty string', () => {
  const svc = requireService();
  const result = svc.validateNginxConf('');
  assert.strictEqual(result.valid, false);
  assert.ok(result.missing.length > 0);
});

test('returns valid=false for non-string input', () => {
  const svc = requireService();
  const result = svc.validateNginxConf(null);
  assert.strictEqual(result.valid, false);
});

test('missing array contains the missing directive name', () => {
  const svc = requireService();
  const result = svc.validateNginxConf('upstream zork_app { }');
  assert.ok(Array.isArray(result.missing));
  assert.ok(result.missing.includes('proxy_pass'));
});

test('REQUIRED_DIRECTIVES is a non-empty array', () => {
  const svc = requireService();
  assert.ok(Array.isArray(svc.REQUIRED_DIRECTIVES));
  assert.ok(svc.REQUIRED_DIRECTIVES.length > 0);
});

// --- hasHttpsRedirect ---
console.log('\nhasHttpsRedirect()');

test('returns true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(svc.hasHttpsRedirect(content), true);
});

test('returns true when redirect and listen 80 present', () => {
  const svc = requireService();
  const conf = 'listen 80;\nreturn 301 https://$host$request_uri;\n';
  assert.strictEqual(svc.hasHttpsRedirect(conf), true);
});

test('returns false when no listen 80', () => {
  const svc = requireService();
  const conf = 'return 301 https://$host$request_uri;\n';
  assert.strictEqual(svc.hasHttpsRedirect(conf), false);
});

test('returns false for empty string', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasHttpsRedirect(''), false);
});

// --- hasWebSocketProxy ---
console.log('\nhasWebSocketProxy()');

test('returns true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(svc.hasWebSocketProxy(content), true);
});

test('returns true when Upgrade and upgrade headers present', () => {
  const svc = requireService();
  const conf = 'proxy_set_header Upgrade $http_upgrade;\nproxy_set_header Connection "upgrade";\n';
  assert.strictEqual(svc.hasWebSocketProxy(conf), true);
});

test('returns false when only Upgrade header present without upgrade value', () => {
  const svc = requireService();
  const conf = 'proxy_set_header Upgrade $http_upgrade;\n';
  assert.strictEqual(svc.hasWebSocketProxy(conf), false);
});

test('returns false for empty string', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasWebSocketProxy(''), false);
});

// --- hasSecurityHeaders ---
console.log('\nhasSecurityHeaders()');

test('returns true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(svc.hasSecurityHeaders(content), true);
});

test('returns false when missing X-Frame-Options', () => {
  const svc = requireService();
  const conf = 'add_header Strict-Transport-Security "max-age=63072000";\nadd_header X-Content-Type-Options nosniff;\nadd_header X-XSS-Protection "1; mode=block";\n';
  assert.strictEqual(svc.hasSecurityHeaders(conf), false);
});

test('returns false for empty string', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasSecurityHeaders(''), false);
});

// --- hasRateLimiting ---
console.log('\nhasRateLimiting()');

test('returns true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(svc.hasRateLimiting(content), true);
});

test('returns true when limit_req_zone present', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasRateLimiting('limit_req_zone $binary_remote_addr zone=api:10m rate=30r/m;'), true);
});

test('returns false when not present', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasRateLimiting('proxy_pass http://app;'), false);
});

// --- hasGzipCompression ---
console.log('\nhasGzipCompression()');

test('returns true for bundled nginx.conf', () => {
  const svc = requireService();
  const content = svc.readNginxConf();
  assert.strictEqual(svc.hasGzipCompression(content), true);
});

test('returns true when gzip on present', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasGzipCompression('gzip on;\n'), true);
});

test('returns false when gzip not present', () => {
  const svc = requireService();
  assert.strictEqual(svc.hasGzipCompression('proxy_pass http://app;'), false);
});

// --- generateNginxConf ---
console.log('\ngenerateNginxConf()');

test('returns a non-empty string', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(typeof result, 'string');
  assert.ok(result.length > 0);
});

test('uses provided domain name', () => {
  const svc = requireService();
  const result = svc.generateNginxConf({ domain: 'mygame.example.com' });
  assert.ok(result.includes('mygame.example.com'));
});

test('uses provided app port', () => {
  const svc = requireService();
  const result = svc.generateNginxConf({ appPort: 4000 });
  assert.ok(result.includes('4000'));
});

test('uses provided app host', () => {
  const svc = requireService();
  const result = svc.generateNginxConf({ appHost: '10.0.0.1' });
  assert.ok(result.includes('10.0.0.1'));
});

test('generated config passes validateNginxConf', () => {
  const svc = requireService();
  const result = svc.generateNginxConf({ domain: 'example.com' });
  const validation = svc.validateNginxConf(result);
  assert.strictEqual(validation.valid, true, `Missing: ${validation.missing.join(', ')}`);
});

test('generated config has HTTPS redirect', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(svc.hasHttpsRedirect(result), true);
});

test('generated config has WebSocket proxy', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(svc.hasWebSocketProxy(result), true);
});

test('generated config has security headers', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(svc.hasSecurityHeaders(result), true);
});

test('generated config has rate limiting', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(svc.hasRateLimiting(result), true);
});

test('generated config has gzip compression', () => {
  const svc = requireService();
  const result = svc.generateNginxConf();
  assert.strictEqual(svc.hasGzipCompression(result), true);
});

test('uses default port 3000 when not specified', () => {
  const svc = requireService();
  assert.strictEqual(svc.DEFAULT_APP_PORT, 3000);
  const result = svc.generateNginxConf();
  assert.ok(result.includes('3000'));
});

test('uses default upstream host 127.0.0.1 when not specified', () => {
  const svc = requireService();
  assert.strictEqual(svc.DEFAULT_UPSTREAM_HOST, '127.0.0.1');
  const result = svc.generateNginxConf();
  assert.ok(result.includes('127.0.0.1'));
});

// --- Summary ---
console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
