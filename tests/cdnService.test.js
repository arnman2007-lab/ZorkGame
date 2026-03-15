'use strict';

const {
  getProviderOptions,
  getAssetCategory,
  buildCacheControlHeader,
  buildAssetUrl,
  validateCdnUrl,
  getCdnConfigFromEnv,
  generateSetupChecklist,
  generateCdnConfigSummary,
  CDN_PROVIDERS,
  CACHE_SETTINGS,
  STATIC_DIRS
} = require('../server/services/cdnService');

const assert = require('assert');

// ── getProviderOptions ──────────────────────────────────────────────────────

{
  const all = getProviderOptions();
  assert.ok(Array.isArray(all), 'returns array');
  assert.ok(all.length >= 1, 'at least one provider');
  all.forEach(p => {
    assert.ok(typeof p.id === 'string', 'provider has id');
    assert.ok(typeof p.name === 'string', 'provider has name');
    assert.ok(typeof p.freetier === 'boolean', 'provider has freetier');
    assert.ok(typeof p.minCostUsd === 'number', 'provider has minCostUsd');
  });
}

{
  const free = getProviderOptions({ freeOnly: true });
  assert.ok(Array.isArray(free), 'freeOnly returns array');
  free.forEach(p => assert.strictEqual(p.freetier, true, 'all freeOnly providers have freetier=true'));
}

{
  const all = getProviderOptions();
  const free = getProviderOptions({ freeOnly: true });
  assert.ok(free.length <= all.length, 'freeOnly subset is <= full list');
}

// ── getAssetCategory ────────────────────────────────────────────────────────

{
  const cases = [
    ['/public/images/logo.png', 'images'],
    ['/public/images/icon.svg', 'images'],
    ['/public/fonts/game.woff2', 'fonts'],
    ['/public/css/style.css', 'css'],
    ['/public/js/app.js', 'js'],
    ['/public/js/module.mjs', 'js'],
    ['/public/audio/click.mp3', 'audio'],
    ['/public/audio/music.ogg', 'audio'],
    ['/data/config.json', 'json'],
    ['/index.html', 'html'],
    ['/index.htm', 'html'],
    ['/some/unknown.xyz', 'unknown'],
    ['noextension', 'unknown'],
    ['', 'unknown'],
    [null, 'unknown']
  ];
  cases.forEach(([input, expected]) => {
    const result = getAssetCategory(input);
    assert.strictEqual(result, expected, `getAssetCategory(${JSON.stringify(input)}) should be ${expected}, got ${result}`);
  });
}

// ── buildCacheControlHeader ─────────────────────────────────────────────────

{
  const imgHeader = buildCacheControlHeader('/images/logo.png');
  assert.ok(imgHeader.includes('public'), 'image: public');
  assert.ok(imgHeader.includes('max-age=31536000'), 'image: 1-year max-age');
  assert.ok(imgHeader.includes('immutable'), 'image: immutable');
}

{
  const cssHeader = buildCacheControlHeader('/css/style.css');
  assert.ok(cssHeader.includes('max-age=86400'), 'css: 1-day max-age');
  assert.ok(!cssHeader.includes('immutable'), 'css: not immutable');
}

{
  const htmlHeader = buildCacheControlHeader('/index.html');
  assert.ok(htmlHeader.includes('no-store') || htmlHeader.includes('no-cache'), 'html: no-cache');
  assert.ok(!htmlHeader.includes('max-age='), 'html: no positive max-age');
}

{
  const fontHeader = buildCacheControlHeader('fonts/game.woff2');
  assert.ok(fontHeader.includes('immutable'), 'font: immutable');
}

{
  const unknownHeader = buildCacheControlHeader('/file.unknown');
  assert.ok(typeof unknownHeader === 'string' && unknownHeader.length > 0, 'unknown: returns string');
}

// ── buildAssetUrl ───────────────────────────────────────────────────────────

{
  // CDN disabled: returns path unchanged
  const url = buildAssetUrl('/css/app.css', { env: { CDN_ENABLED: 'false', CDN_URL: 'https://cdn.example.com' } });
  assert.strictEqual(url, '/css/app.css', 'CDN disabled: returns original path');
}

{
  // CDN enabled, no URL: returns path unchanged
  const url = buildAssetUrl('/css/app.css', { env: { CDN_ENABLED: 'true', CDN_URL: '' } });
  assert.strictEqual(url, '/css/app.css', 'CDN enabled but no URL: returns original path');
}

{
  // CDN enabled with URL: prepends CDN base
  const url = buildAssetUrl('/css/app.css', { env: { CDN_ENABLED: 'true', CDN_URL: 'https://cdn.example.com' } });
  assert.strictEqual(url, 'https://cdn.example.com/css/app.css', 'CDN enabled: prepends CDN URL');
}

{
  // Trailing slash on CDN URL is normalised
  const url = buildAssetUrl('/js/game.js', { env: { CDN_ENABLED: 'true', CDN_URL: 'https://cdn.example.com/' } });
  assert.strictEqual(url, 'https://cdn.example.com/js/game.js', 'trailing slash on CDN URL normalised');
}

{
  // Path without leading slash gets one added
  const url = buildAssetUrl('images/logo.png', { env: { CDN_ENABLED: 'true', CDN_URL: 'https://cdn.example.com' } });
  assert.strictEqual(url, 'https://cdn.example.com/images/logo.png', 'path without leading slash gets slash added');
}

{
  // opts.cdnUrl overrides env.CDN_URL
  const url = buildAssetUrl('/js/game.js', {
    cdnUrl: 'https://override.cdn.com',
    env: { CDN_ENABLED: 'true', CDN_URL: 'https://other.cdn.com' }
  });
  assert.strictEqual(url, 'https://override.cdn.com/js/game.js', 'opts.cdnUrl overrides env');
}

{
  // Case-insensitive CDN_ENABLED
  const url = buildAssetUrl('/img.png', { env: { CDN_ENABLED: 'TRUE', CDN_URL: 'https://cdn.example.com' } });
  assert.strictEqual(url, 'https://cdn.example.com/img.png', 'CDN_ENABLED case insensitive');
}

// ── validateCdnUrl ──────────────────────────────────────────────────────────

{
  const valid = validateCdnUrl('https://cdn.example.com');
  assert.strictEqual(valid.valid, true, 'https URL is valid');
}

{
  const valid = validateCdnUrl('http://cdn.example.com');
  assert.strictEqual(valid.valid, true, 'http URL is valid');
}

{
  const invalid = validateCdnUrl('ftp://cdn.example.com');
  assert.strictEqual(invalid.valid, false, 'ftp URL is invalid');
  assert.ok(typeof invalid.error === 'string', 'has error message');
}

{
  const invalid = validateCdnUrl('');
  assert.strictEqual(invalid.valid, false, 'empty string is invalid');
}

{
  const invalid = validateCdnUrl(null);
  assert.strictEqual(invalid.valid, false, 'null is invalid');
}

{
  const invalid = validateCdnUrl('https://cdn.example .com');
  assert.strictEqual(invalid.valid, false, 'URL with spaces is invalid');
}

// ── getCdnConfigFromEnv ─────────────────────────────────────────────────────

{
  const cfg = getCdnConfigFromEnv({ CDN_ENABLED: 'true', CDN_URL: 'https://cdn.test.com', CDN_PROVIDER: 'cloudflare' });
  assert.strictEqual(cfg.enabled, true, 'CDN_ENABLED=true → enabled=true');
  assert.strictEqual(cfg.url, 'https://cdn.test.com', 'reads CDN_URL');
  assert.strictEqual(cfg.provider, 'cloudflare', 'reads CDN_PROVIDER');
}

{
  const cfg = getCdnConfigFromEnv({ CDN_ENABLED: 'false' });
  assert.strictEqual(cfg.enabled, false, 'CDN_ENABLED=false → enabled=false');
}

{
  const cfg = getCdnConfigFromEnv({});
  assert.strictEqual(cfg.enabled, false, 'missing CDN_ENABLED → enabled=false');
  assert.strictEqual(cfg.url, '', 'missing CDN_URL → empty string');
  assert.strictEqual(cfg.provider, '', 'missing CDN_PROVIDER → empty string');
}

// ── generateSetupChecklist ──────────────────────────────────────────────────

{
  const list = generateSetupChecklist('cloudflare', 'mygame.com');
  assert.ok(Array.isArray(list), 'returns array');
  assert.ok(list.length >= 5, 'at least 5 steps');
  const joined = list.join('\n');
  assert.ok(joined.includes('mygame.com'), 'includes domain');
  assert.ok(joined.toLowerCase().includes('cloudflare'), 'includes provider');
}

{
  const list = generateSetupChecklist('cloudfront', 'mygame.com');
  const joined = list.join('\n');
  assert.ok(joined.toLowerCase().includes('s3') || joined.toLowerCase().includes('cloudfront'), 'cloudfront mentions S3 or CloudFront');
}

{
  const list = generateSetupChecklist(undefined, undefined);
  assert.ok(Array.isArray(list) && list.length > 0, 'works with no args');
}

{
  const list = generateSetupChecklist('bunnycdn', 'game.io');
  list.forEach(step => assert.ok(typeof step === 'string' && step.length > 0, 'each step is a non-empty string'));
}

// ── generateCdnConfigSummary ────────────────────────────────────────────────

{
  const summary = generateCdnConfigSummary('https://cdn.mygame.com', 'cloudflare');
  assert.ok(typeof summary === 'string', 'returns string');
  assert.ok(summary.includes('https://cdn.mygame.com'), 'includes CDN URL');
  assert.ok(summary.toLowerCase().includes('cloudflare'), 'includes provider name');
  assert.ok(summary.includes('CDN_ENABLED'), 'includes env var');
}

{
  const summary = generateCdnConfigSummary('', '');
  assert.ok(typeof summary === 'string' && summary.length > 0, 'works with empty args');
}

// ── Exported constants ──────────────────────────────────────────────────────

{
  assert.ok(Array.isArray(CDN_PROVIDERS) && CDN_PROVIDERS.length > 0, 'CDN_PROVIDERS exported');
  assert.ok(typeof CACHE_SETTINGS === 'object' && CACHE_SETTINGS.images, 'CACHE_SETTINGS exported with images key');
  assert.ok(Array.isArray(STATIC_DIRS) && STATIC_DIRS.length > 0, 'STATIC_DIRS exported');
}

console.log('All cdnService tests passed.');
