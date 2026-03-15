/**
 * Nginx Configuration Service
 *
 * Validates and generates Nginx reverse proxy configuration for the Zork MMORPG server.
 * Supports HTTP->HTTPS redirect, WebSocket proxying, rate limiting, and security headers.
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_APP_PORT = 3000;
const DEFAULT_UPSTREAM_HOST = '127.0.0.1';
const NGINX_CONF_PATH = path.resolve(__dirname, '../../nginx/nginx.conf');

const REQUIRED_DIRECTIVES = [
  'upstream zork_app',
  'proxy_pass',
  'ssl_certificate',
  'ssl_certificate_key',
  'ssl_protocols',
  'Strict-Transport-Security',
  'proxy_set_header Upgrade',
  'proxy_set_header Connection',
];

/**
 * Reads the bundled nginx.conf file and returns its content.
 * @returns {string} Raw nginx.conf content
 */
function readNginxConf() {
  return fs.readFileSync(NGINX_CONF_PATH, 'utf8');
}

/**
 * Validates that an nginx.conf string contains required directives.
 * @param {string} confContent - nginx.conf content string
 * @returns {{ valid: boolean, missing: string[] }}
 */
function validateNginxConf(confContent) {
  if (typeof confContent !== 'string' || confContent.trim().length === 0) {
    return { valid: false, missing: REQUIRED_DIRECTIVES.slice() };
  }

  const missing = REQUIRED_DIRECTIVES.filter(directive => !confContent.includes(directive));
  return { valid: missing.length === 0, missing };
}

/**
 * Returns whether the config has an HTTP->HTTPS redirect block.
 * @param {string} confContent
 * @returns {boolean}
 */
function hasHttpsRedirect(confContent) {
  return (
    typeof confContent === 'string' &&
    confContent.includes('return 301 https://') &&
    confContent.includes('listen 80')
  );
}

/**
 * Returns whether the config proxies WebSocket connections.
 * @param {string} confContent
 * @returns {boolean}
 */
function hasWebSocketProxy(confContent) {
  return (
    typeof confContent === 'string' &&
    confContent.includes('proxy_set_header Upgrade') &&
    confContent.includes('"upgrade"')
  );
}

/**
 * Returns whether the config includes all required security headers.
 * @param {string} confContent
 * @returns {boolean}
 */
function hasSecurityHeaders(confContent) {
  const headers = [
    'Strict-Transport-Security',
    'X-Frame-Options',
    'X-Content-Type-Options',
    'X-XSS-Protection',
  ];
  return (
    typeof confContent === 'string' &&
    headers.every(h => confContent.includes(h))
  );
}

/**
 * Returns whether the config defines rate limiting zones.
 * @param {string} confContent
 * @returns {boolean}
 */
function hasRateLimiting(confContent) {
  return typeof confContent === 'string' && confContent.includes('limit_req_zone');
}

/**
 * Returns whether the config enables gzip compression.
 * @param {string} confContent
 * @returns {boolean}
 */
function hasGzipCompression(confContent) {
  return typeof confContent === 'string' && /gzip\s+on/.test(confContent);
}

/**
 * Generates a minimal nginx.conf string for the given options.
 * Useful for programmatic config generation in tests or scripts.
 *
 * @param {object} opts
 * @param {string} [opts.domain='DOMAIN'] - Server domain name
 * @param {number} [opts.appPort=3000]    - Upstream Node.js port
 * @param {string} [opts.appHost='127.0.0.1'] - Upstream Node.js host
 * @returns {string} nginx.conf content
 */
function generateNginxConf(opts = {}) {
  const domain = opts.domain || 'DOMAIN';
  const appPort = opts.appPort || DEFAULT_APP_PORT;
  const appHost = opts.appHost || DEFAULT_UPSTREAM_HOST;

  return `# Generated Nginx configuration for Zork MMORPG
limit_req_zone $binary_remote_addr zone=zork_api:10m rate=30r/m;
limit_req_zone $binary_remote_addr zone=zork_auth:10m rate=10r/m;

upstream zork_app {
    server ${appHost}:${appPort};
    keepalive 32;
}

server {
    listen 80;
    listen [::]:80;
    server_name ${domain};

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${domain};

    ssl_certificate     /etc/letsencrypt/live/${domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_session_tickets off;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;
    ssl_stapling        on;
    ssl_stapling_verify on;

    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Frame-Options            DENY                                            always;
    add_header X-Content-Type-Options     nosniff                                         always;
    add_header X-XSS-Protection           "1; mode=block"                                 always;

    gzip on;
    gzip_vary on;
    gzip_types text/plain text/css application/javascript application/json;

    client_max_body_size 1m;
    proxy_connect_timeout 10s;
    proxy_send_timeout    60s;
    proxy_read_timeout    60s;

    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    location /ws {
        proxy_pass http://zork_app;
        proxy_http_version 1.1;
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    location /api/auth/ {
        limit_req zone=zork_auth burst=5 nodelay;
        proxy_pass http://zork_app;
        proxy_http_version 1.1;
    }

    location /api/ {
        limit_req zone=zork_api burst=20 nodelay;
        proxy_pass http://zork_app;
        proxy_http_version 1.1;
    }

    location / {
        proxy_pass http://zork_app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
    }

    location /health {
        proxy_pass http://zork_app;
        proxy_http_version 1.1;
        access_log off;
    }
}
`;
}

module.exports = {
  readNginxConf,
  validateNginxConf,
  hasHttpsRedirect,
  hasWebSocketProxy,
  hasSecurityHeaders,
  hasRateLimiting,
  hasGzipCompression,
  generateNginxConf,
  REQUIRED_DIRECTIVES,
  DEFAULT_APP_PORT,
  DEFAULT_UPSTREAM_HOST,
  NGINX_CONF_PATH,
};
