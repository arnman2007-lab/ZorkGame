/**
 * DNS Configuration Service
 *
 * Manages DNS record configuration for the game server:
 * - Defines required A records (apex, www, staging, api) and CNAME records
 * - Validates existing DNS records against expected configuration
 * - Generates DNS record templates for registrar configuration
 * - Verifies all required records are properly set
 *
 * Domain is read from GAME_DOMAIN environment variable.
 * Server IP is read from SERVER_IP environment variable.
 */

'use strict';

const dns = require('dns');
const { promisify } = require('util');

// Default TTL for DNS records (seconds)
const DEFAULT_TTL = 3600;

// Record types supported
const RECORD_TYPES = ['A', 'CNAME', 'MX', 'TXT', 'NS'];

/**
 * Builds the set of required DNS records for the game.
 * @param {string} apex - apex domain (e.g. "mygame.com")
 * @param {string} serverIp - production server IP
 * @param {string} [stagingIp] - staging server IP (defaults to serverIp)
 * @returns {Array<{ name: string, type: string, value: string, ttl: number, required: boolean, description: string }>}
 */
function buildRequiredRecords(apex, serverIp, stagingIp) {
  if (!apex || typeof apex !== 'string') {
    throw new Error('apex domain is required');
  }
  if (!serverIp || typeof serverIp !== 'string') {
    throw new Error('serverIp is required');
  }
  const sIp = stagingIp || serverIp;

  return [
    {
      name: apex,
      type: 'A',
      value: serverIp,
      ttl: DEFAULT_TTL,
      required: true,
      description: `Apex domain → production server (${serverIp})`
    },
    {
      name: `www.${apex}`,
      type: 'A',
      value: serverIp,
      ttl: DEFAULT_TTL,
      required: true,
      description: `www subdomain → production server (${serverIp})`
    },
    {
      name: `staging.${apex}`,
      type: 'A',
      value: sIp,
      ttl: DEFAULT_TTL,
      required: true,
      description: `Staging subdomain → staging server (${sIp})`
    },
    {
      name: `api.${apex}`,
      type: 'CNAME',
      value: apex,
      ttl: DEFAULT_TTL,
      required: false,
      description: `API subdomain → apex (CNAME, optional)`
    }
  ];
}

/**
 * Validates an IP address string (IPv4).
 * @param {string} ip
 * @returns {boolean}
 */
function isValidIpv4(ip) {
  if (typeof ip !== 'string') return false;
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  return parts.every(p => {
    const n = parseInt(p, 10);
    return String(n) === p && n >= 0 && n <= 255;
  });
}

/**
 * Checks a single DNS A record resolves to the expected IP.
 * @param {string} hostname
 * @param {string} expectedIp
 * @param {Object} [opts]
 * @param {Function} [opts.resolve4] - injectable dns.resolve4
 * @returns {Promise<{ hostname: string, type: 'A', expectedIp: string, resolvedAddresses: string[], matches: boolean, error: string|null }>}
 */
async function checkARecord(hostname, expectedIp, opts) {
  const o = opts || {};
  const resolve4 = o.resolve4 || promisify(dns.resolve4);
  try {
    const addresses = await resolve4(hostname);
    const matches = addresses.includes(expectedIp);
    return { hostname, type: 'A', expectedIp, resolvedAddresses: addresses, matches, error: null };
  } catch (err) {
    return { hostname, type: 'A', expectedIp, resolvedAddresses: [], matches: false, error: err.code || err.message };
  }
}

/**
 * Checks a single DNS CNAME record resolves to the expected target.
 * @param {string} hostname
 * @param {string} expectedTarget
 * @param {Object} [opts]
 * @param {Function} [opts.resolveCname] - injectable dns.resolveCname
 * @returns {Promise<{ hostname: string, type: 'CNAME', expectedTarget: string, resolvedTargets: string[], matches: boolean, error: string|null }>}
 */
async function checkCnameRecord(hostname, expectedTarget, opts) {
  const o = opts || {};
  const resolveCname = o.resolveCname || promisify(dns.resolveCname);
  try {
    const targets = await resolveCname(hostname);
    // Normalize: strip trailing dot if present
    const normalized = (targets || []).map(t => t.replace(/\.$/, ''));
    const normalizedExpected = expectedTarget.replace(/\.$/, '');
    const matches = normalized.includes(normalizedExpected);
    return { hostname, type: 'CNAME', expectedTarget, resolvedTargets: normalized, matches, error: null };
  } catch (err) {
    return { hostname, type: 'CNAME', expectedTarget, resolvedTargets: [], matches: false, error: err.code || err.message };
  }
}

/**
 * Verifies all required DNS records are correctly configured.
 * @param {string} apex
 * @param {string} serverIp
 * @param {string} [stagingIp]
 * @param {Object} [opts] - injectable dns functions
 * @returns {Promise<{ apex: string, serverIp: string, results: Array, allRequired: boolean, summary: string }>}
 */
async function verifyDnsConfig(apex, serverIp, stagingIp, opts) {
  const records = buildRequiredRecords(apex, serverIp, stagingIp);
  const results = [];

  for (const rec of records) {
    let result;
    if (rec.type === 'A') {
      result = await checkARecord(rec.name, rec.value, opts);
    } else if (rec.type === 'CNAME') {
      result = await checkCnameRecord(rec.name, rec.value, opts);
    } else {
      result = { hostname: rec.name, type: rec.type, matches: false, error: 'Unsupported type' };
    }
    results.push({ ...result, required: rec.required, description: rec.description });
  }

  const requiredResults = results.filter(r => r.required);
  const allRequired = requiredResults.every(r => r.matches);
  const passing = results.filter(r => r.matches).length;
  const summary = `${passing}/${results.length} records verified (${requiredResults.filter(r => r.matches).length}/${requiredResults.length} required)`;

  return { apex, serverIp, results, allRequired, summary };
}

/**
 * Generates a DNS zone file template for the game domain.
 * @param {string} apex
 * @param {string} serverIp
 * @param {string} [stagingIp]
 * @param {number} [ttl]
 * @returns {string} - zone file content
 */
function generateZoneFileTemplate(apex, serverIp, stagingIp, ttl) {
  const t = ttl || DEFAULT_TTL;
  const sIp = stagingIp || serverIp;
  const lines = [
    `; Zone file template for ${apex}`,
    `; Generated by dnsConfigService — replace placeholder values before use`,
    `;`,
    `$ORIGIN ${apex}.`,
    `$TTL ${t}`,
    ``,
    `; SOA Record`,
    `@  IN  SOA  ns1.${apex}. admin.${apex}. (`,
    `              2026031501  ; Serial (YYYYMMDDnn)`,
    `              3600        ; Refresh`,
    `              1800        ; Retry`,
    `              604800      ; Expire`,
    `              300 )       ; Minimum TTL`,
    ``,
    `; Name Servers`,
    `@     ${t}  IN  NS  ns1.${apex}.`,
    `@     ${t}  IN  NS  ns2.${apex}.`,
    ``,
    `; A Records`,
    `@     ${t}  IN  A   ${serverIp}`,
    `www   ${t}  IN  A   ${serverIp}`,
    `staging ${t}  IN  A   ${sIp}`,
    ``,
    `; CNAME Records`,
    `api   ${t}  IN  CNAME  @`
  ];
  return lines.join('\n');
}

/**
 * Generates a human-readable DNS configuration report.
 * @param {string} apex
 * @param {string} serverIp
 * @param {string} [stagingIp]
 * @returns {Array<{ record: string, type: string, value: string, ttl: number, required: boolean, digCommand: string }>}
 */
function generateDnsConfigReport(apex, serverIp, stagingIp) {
  const records = buildRequiredRecords(apex, serverIp, stagingIp);
  return records.map(r => ({
    record: r.name,
    type: r.type,
    value: r.value,
    ttl: r.ttl,
    required: r.required,
    description: r.description,
    digCommand: r.type === 'A'
      ? `dig A ${r.name} +short`
      : `dig CNAME ${r.name} +short`
  }));
}

/**
 * Reads DNS config from environment variables.
 * @param {Object} [env] - injectable environment
 * @returns {{ apex: string|null, serverIp: string|null, stagingIp: string|null }}
 */
function getDnsConfigFromEnv(env) {
  const e = env || process.env;
  return {
    apex: e.GAME_DOMAIN || null,
    serverIp: e.SERVER_IP || null,
    stagingIp: e.STAGING_IP || null
  };
}

module.exports = {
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
};
