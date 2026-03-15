/**
 * CDN Service
 *
 * Provides utilities for integrating a CDN for static asset delivery:
 * - CDN provider options/comparison
 * - Static asset URL builder (CDN prefix)
 * - Cache-control header recommendations per asset type
 * - CDN configuration generator
 * - Environment-based CDN toggle (CDN_ENABLED, CDN_URL)
 */

'use strict';

// Supported CDN providers
const CDN_PROVIDERS = [
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    freetier: true,
    ddosProtection: true,
    minCostUsd: 0,
    notes: 'Free plan covers most small games. Proxy DNS to enable CDN.'
  },
  {
    id: 'cloudfront',
    name: 'AWS CloudFront',
    freetier: true,
    ddosProtection: true,
    minCostUsd: 0,
    notes: 'Free tier: 1TB/month for 12 months. Pairs well with S3 for assets.'
  },
  {
    id: 'bunnycdn',
    name: 'BunnyCDN',
    freetier: false,
    ddosProtection: false,
    minCostUsd: 1,
    notes: 'Very affordable ($0.01/GB). Simple setup, good global coverage.'
  },
  {
    id: 'fastly',
    name: 'Fastly',
    freetier: false,
    ddosProtection: true,
    minCostUsd: 50,
    notes: 'Enterprise-grade. Instant purge API. Better for high-traffic games.'
  },
  {
    id: 'keycdn',
    name: 'KeyCDN',
    freetier: false,
    ddosProtection: false,
    minCostUsd: 4,
    notes: 'Pay-as-you-go. HTTP/2 push support. Good for smaller deployments.'
  }
];

// Cache-control max-age in seconds per asset category
const CACHE_SETTINGS = {
  images:      { maxAge: 31536000, immutable: true,  staleWhileRevalidate: false }, // 1 year
  fonts:       { maxAge: 31536000, immutable: true,  staleWhileRevalidate: false }, // 1 year
  css:         { maxAge: 86400,    immutable: false, staleWhileRevalidate: true  }, // 1 day
  js:          { maxAge: 86400,    immutable: false, staleWhileRevalidate: true  }, // 1 day
  audio:       { maxAge: 604800,   immutable: false, staleWhileRevalidate: false }, // 1 week
  json:        { maxAge: 3600,     immutable: false, staleWhileRevalidate: true  }, // 1 hour
  html:        { maxAge: 0,        immutable: false, staleWhileRevalidate: false }, // no cache
  unknown:     { maxAge: 3600,     immutable: false, staleWhileRevalidate: false }  // 1 hour default
};

// File extension → asset category mapping
const EXTENSION_MAP = {
  '.png': 'images', '.jpg': 'images', '.jpeg': 'images',
  '.gif': 'images', '.svg': 'images', '.webp': 'images', '.ico': 'images',
  '.woff': 'fonts', '.woff2': 'fonts', '.ttf': 'fonts', '.eot': 'fonts',
  '.css': 'css',
  '.js': 'js', '.mjs': 'js',
  '.mp3': 'audio', '.ogg': 'audio', '.wav': 'audio',
  '.json': 'json',
  '.html': 'html', '.htm': 'html'
};

// Static asset directories relative to project root
const STATIC_DIRS = ['public', 'public/css', 'public/js', 'public/images',
  'public/fonts', 'public/audio', 'client/dist'];

/**
 * Get all CDN provider options, optionally filtered.
 * @param {object} [opts]
 * @param {boolean} [opts.freeOnly] - return only free-tier providers
 * @returns {Array<object>}
 */
function getProviderOptions(opts = {}) {
  if (opts.freeOnly) {
    return CDN_PROVIDERS.filter(p => p.freetier);
  }
  return CDN_PROVIDERS.slice();
}

/**
 * Determine asset category from a file path or extension.
 * @param {string} filePath
 * @returns {string} category key
 */
function getAssetCategory(filePath) {
  if (!filePath || typeof filePath !== 'string') return 'unknown';
  const lastDot = filePath.lastIndexOf('.');
  if (lastDot === -1) return 'unknown';
  const ext = filePath.slice(lastDot).toLowerCase();
  return EXTENSION_MAP[ext] || 'unknown';
}

/**
 * Build the Cache-Control header value for a given asset path.
 * @param {string} filePath
 * @returns {string}
 */
function buildCacheControlHeader(filePath) {
  const category = getAssetCategory(filePath);
  const settings = CACHE_SETTINGS[category];

  if (settings.maxAge === 0) return 'no-store, no-cache';

  const parts = [`public`, `max-age=${settings.maxAge}`];
  if (settings.immutable) parts.push('immutable');
  if (settings.staleWhileRevalidate) parts.push('stale-while-revalidate=3600');

  return parts.join(', ');
}

/**
 * Build a full CDN URL for a static asset path.
 * Returns the original path if CDN is not configured.
 * @param {string} assetPath - e.g. '/css/game.css' or 'images/logo.png'
 * @param {object} [opts]
 * @param {string} [opts.cdnUrl] - override CDN base URL
 * @param {object} [opts.env]    - environment object (defaults to process.env)
 * @returns {string}
 */
function buildAssetUrl(assetPath, opts = {}) {
  const env = opts.env || process.env;
  const cdnEnabled = (env.CDN_ENABLED || '').toLowerCase() === 'true';
  const cdnUrl = opts.cdnUrl || env.CDN_URL || '';

  if (!cdnEnabled || !cdnUrl) return assetPath;

  const base = cdnUrl.replace(/\/$/, '');
  const path = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${base}${path}`;
}

/**
 * Validate a CDN URL string.
 * @param {string} url
 * @returns {{ valid: boolean, error?: string }}
 */
function validateCdnUrl(url) {
  if (!url || typeof url !== 'string') {
    return { valid: false, error: 'CDN URL must be a non-empty string' };
  }
  if (!/^https?:\/\/.+/.test(url)) {
    return { valid: false, error: 'CDN URL must start with http:// or https://' };
  }
  if (url.includes(' ')) {
    return { valid: false, error: 'CDN URL must not contain spaces' };
  }
  return { valid: true };
}

/**
 * Read CDN configuration from environment variables.
 * @param {object} [env] - defaults to process.env
 * @returns {{ enabled: boolean, url: string, provider: string }}
 */
function getCdnConfigFromEnv(env) {
  const e = env || process.env;
  return {
    enabled: (e.CDN_ENABLED || '').toLowerCase() === 'true',
    url: e.CDN_URL || '',
    provider: e.CDN_PROVIDER || ''
  };
}

/**
 * Generate a CDN setup checklist for a given provider and domain.
 * @param {string} provider - CDN provider id
 * @param {string} domain   - game domain (e.g. mygame.com)
 * @returns {Array<string>}
 */
function generateSetupChecklist(provider, domain) {
  const apex = domain || 'yourdomain.com';
  const common = [
    `Sign up / log in to your ${provider || 'CDN provider'} account`,
    `Add ${apex} as a new CDN site/distribution`,
    `Set origin server to https://${apex} (or your VPS IP)`,
    'Configure static asset path rules: /css/*, /js/*, /images/*, /fonts/*, /audio/*',
    'Set Cache-Control: public, max-age=31536000, immutable for images and fonts',
    'Set Cache-Control: public, max-age=86400 for CSS and JS files',
    'Enable Gzip/Brotli compression on the CDN',
    'Enable HTTP/2 (or HTTP/3) on the CDN',
    `Create a CDN subdomain: cdn.${apex} pointing to the CDN edge URL`,
    'Set CDN_ENABLED=true and CDN_URL=https://cdn.' + apex + ' in .env',
    'Redeploy the server and verify static assets load from CDN URL',
    'Test cache purge workflow (after deploying new JS/CSS)'
  ];

  if (provider === 'cloudflare') {
    common.splice(1, 0, `Change ${apex} nameservers to Cloudflare nameservers`);
  }
  if (provider === 'cloudfront') {
    common.splice(3, 0, 'Create an S3 bucket for static assets (optional, can use origin pull)');
  }

  return common;
}

/**
 * Generate a CDN configuration summary for documentation/README.
 * @param {string} cdnUrl   - e.g. https://cdn.mygame.com
 * @param {string} provider
 * @returns {string}
 */
function generateCdnConfigSummary(cdnUrl, provider) {
  const providerInfo = CDN_PROVIDERS.find(p => p.id === (provider || '').toLowerCase());
  const lines = [
    '# CDN Configuration',
    '',
    `CDN URL: ${cdnUrl || '(not set)'}`,
    `Provider: ${providerInfo ? providerInfo.name : provider || '(not set)'}`,
    '',
    '## Environment Variables',
    'CDN_ENABLED=true',
    `CDN_URL=${cdnUrl || 'https://cdn.yourdomain.com'}`,
    `CDN_PROVIDER=${provider || 'cloudflare'}`,
    '',
    '## Cached Asset Types',
    ...Object.entries(CACHE_SETTINGS).map(([cat, cfg]) =>
      `  ${cat.padEnd(10)} max-age=${cfg.maxAge}s${cfg.immutable ? ' (immutable)' : ''}`
    ),
    '',
    '## Static Directories',
    ...STATIC_DIRS.map(d => `  ${d}`)
  ];
  return lines.join('\n');
}

module.exports = {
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
};
