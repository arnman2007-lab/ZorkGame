/**
 * Domain Registration Service
 *
 * Manages the configured game domain: validates format, checks DNS resolution,
 * parses domain components, and generates a step-by-step registration checklist.
 *
 * Domain is stored in the GAME_DOMAIN environment variable.
 */

'use strict';

const dns = require('dns');
const { promisify } = require('util');

// RFC-1123 hostname pattern: labels 1-63 chars, separated by dots, TLD >= 2 chars
const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;

const MAX_DOMAIN_LENGTH = 253;

/**
 * Validates that a domain name is syntactically correct.
 * @param {string} domain
 * @returns {{ valid: boolean, reason: string|null }}
 */
function validateDomainFormat(domain) {
  if (typeof domain !== 'string' || domain.trim() === '') {
    return { valid: false, reason: 'Domain must be a non-empty string' };
  }
  const d = domain.trim().toLowerCase();
  if (d.length > MAX_DOMAIN_LENGTH) {
    return { valid: false, reason: `Domain exceeds maximum length of ${MAX_DOMAIN_LENGTH} characters` };
  }
  // Individual labels must not exceed 63 characters
  const labels = d.split('.');
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return { valid: false, reason: `Label "${label}" is invalid (must be 1–63 characters)` };
    }
    if (label.startsWith('-') || label.endsWith('-')) {
      return { valid: false, reason: `Label "${label}" must not start or end with a hyphen` };
    }
  }
  if (!DOMAIN_REGEX.test(d)) {
    return { valid: false, reason: 'Domain does not match required format (e.g. example.com)' };
  }
  return { valid: true, reason: null };
}

/**
 * Returns the currently configured game domain from the environment.
 * @param {Object} [env] - injectable environment (defaults to process.env)
 * @returns {string|null}
 */
function getDomain(env) {
  const e = env || process.env;
  return e.GAME_DOMAIN || null;
}

/**
 * Sets the game domain in the provided environment object (or process.env).
 * Validates the domain before setting.
 * @param {string} domain
 * @param {Object} [env] - injectable environment (defaults to process.env)
 * @returns {{ success: boolean, reason: string|null }}
 */
function setDomain(domain, env) {
  const result = validateDomainFormat(domain);
  if (!result.valid) {
    return { success: false, reason: result.reason };
  }
  const e = env || process.env;
  e.GAME_DOMAIN = domain.trim().toLowerCase();
  return { success: true, reason: null };
}

/**
 * Parses a domain into its component parts.
 * @param {string} domain
 * @returns {{ valid: boolean, tld: string, sld: string, subdomain: string|null, apex: string }}
 */
function parseDomain(domain) {
  const result = validateDomainFormat(domain);
  if (!result.valid) {
    return { valid: false, tld: null, sld: null, subdomain: null, apex: null };
  }
  const d = domain.trim().toLowerCase();
  const parts = d.split('.');
  const tld = parts[parts.length - 1];
  const sld = parts[parts.length - 2];
  const subdomain = parts.length > 2 ? parts.slice(0, parts.length - 2).join('.') : null;
  const apex = `${sld}.${tld}`;
  return { valid: true, tld, sld, subdomain, apex };
}

/**
 * Checks whether a domain has DNS A-records (i.e. is registered and resolving).
 * @param {string} domain
 * @param {Object} [opts]
 * @param {Function} [opts.resolve4] - injectable dns.resolve4 (returns Promise<string[]>)
 * @returns {Promise<{ registered: boolean, addresses: string[] }>}
 */
async function isDomainRegistered(domain, opts) {
  const o = opts || {};
  const resolve4 = o.resolve4 || promisify(dns.resolve4);
  try {
    const addresses = await resolve4(domain);
    return { registered: true, addresses: addresses || [] };
  } catch (err) {
    if (
      err.code === 'ENOTFOUND' ||
      err.code === 'ENODATA' ||
      err.code === 'ESERVFAIL' ||
      err.code === 'ECONNREFUSED'
    ) {
      return { registered: false, addresses: [] };
    }
    throw err;
  }
}

/**
 * Checks for a specific DNS record type on a domain.
 * @param {string} domain
 * @param {string} type - DNS record type: 'A', 'CNAME', 'MX', 'TXT', 'NS'
 * @param {Object} [opts]
 * @param {Function} [opts.resolve] - injectable dns.resolve (returns Promise<any[]>)
 * @returns {Promise<{ found: boolean, records: any[] }>}
 */
async function checkDnsRecord(domain, type, opts) {
  const o = opts || {};
  const resolve = o.resolve || promisify(dns.resolve);
  try {
    const records = await resolve(domain, type);
    return { found: true, records: records || [] };
  } catch (err) {
    if (
      err.code === 'ENOTFOUND' ||
      err.code === 'ENODATA' ||
      err.code === 'ESERVFAIL' ||
      err.code === 'ECONNREFUSED'
    ) {
      return { found: false, records: [] };
    }
    throw err;
  }
}

/**
 * Generates a step-by-step domain registration and DNS configuration checklist.
 * @param {string} domain - the apex domain (e.g. "mygame.com") or full domain
 * @returns {Array<{ step: number, action: string, detail: string, command: string|null }>}
 */
function generateRegistrationChecklist(domain) {
  const parsed = parseDomain(domain);
  const apex = parsed.valid ? parsed.apex : domain;

  return [
    {
      step: 1,
      action: 'Choose a domain registrar',
      detail: 'Recommended: Namecheap, Cloudflare Registrar, or Google Domains',
      command: null
    },
    {
      step: 2,
      action: `Register apex domain: ${apex}`,
      detail: 'Purchase the domain at your chosen registrar (typically $10-15/year for .com)',
      command: null
    },
    {
      step: 3,
      action: 'Point nameservers to DNS provider',
      detail: 'Use Cloudflare (recommended for free DDoS protection) or registrar default DNS',
      command: null
    },
    {
      step: 4,
      action: `Create A record: ${apex} → <server-ip>`,
      detail: 'Apex domain should resolve to your production server IP address',
      command: `dig A ${apex}`
    },
    {
      step: 5,
      action: `Create A record: www.${apex} → <server-ip>`,
      detail: 'www subdomain redirects to main game server',
      command: `dig A www.${apex}`
    },
    {
      step: 6,
      action: `Create A record: staging.${apex} → <staging-server-ip>`,
      detail: 'Staging subdomain for pre-launch testing (see nginx/nginx.staging.conf)',
      command: `dig A staging.${apex}`
    },
    {
      step: 7,
      action: 'Verify DNS propagation (up to 48 hours)',
      detail: 'Check that A records resolve correctly from multiple locations',
      command: `dig A ${apex} +short`
    },
    {
      step: 8,
      action: `Issue SSL certificate for ${apex}`,
      detail: 'Use Let\'s Encrypt via Certbot for free HTTPS',
      command: `certbot --nginx -d ${apex} -d www.${apex}`
    },
    {
      step: 9,
      action: 'Update GAME_DOMAIN in .env',
      detail: `Set GAME_DOMAIN=${apex} in production .env file`,
      command: null
    },
    {
      step: 10,
      action: 'Update Nginx server_name directives',
      detail: `Replace 'DOMAIN' placeholder in nginx config files with ${apex}`,
      command: `grep -r 'DOMAIN' nginx/`
    }
  ];
}

/**
 * Verifies the configured GAME_DOMAIN has valid format and resolves in DNS.
 * @param {Object} [opts] - injectable dns functions for testing
 * @returns {Promise<{ domain: string|null, formatValid: boolean, dnsRegistered: boolean, addresses: string[], errors: string[] }>}
 */
async function verifyConfiguredDomain(opts) {
  const domain = getDomain();
  const errors = [];

  if (!domain) {
    return {
      domain: null,
      formatValid: false,
      dnsRegistered: false,
      addresses: [],
      errors: ['GAME_DOMAIN environment variable is not set']
    };
  }

  const formatResult = validateDomainFormat(domain);
  if (!formatResult.valid) {
    errors.push(`Invalid domain format: ${formatResult.reason}`);
    return { domain, formatValid: false, dnsRegistered: false, addresses: [], errors };
  }

  const dnsResult = await isDomainRegistered(domain, opts);
  if (!dnsResult.registered) {
    errors.push(`Domain ${domain} does not resolve in DNS — check registration and DNS records`);
  }

  return {
    domain,
    formatValid: true,
    dnsRegistered: dnsResult.registered,
    addresses: dnsResult.addresses,
    errors
  };
}

module.exports = {
  validateDomainFormat,
  getDomain,
  setDomain,
  parseDomain,
  isDomainRegistered,
  checkDnsRecord,
  generateRegistrationChecklist,
  verifyConfiguredDomain,
  DOMAIN_REGEX,
  MAX_DOMAIN_LENGTH
};
