/**
 * SSL/HTTPS Certificate Setup Service
 *
 * Handles loading, validating, and checking SSL certificates for HTTPS setup.
 * Uses environment variables: HTTPS_ENABLED, SSL_CERT_PATH, SSL_KEY_PATH, SSL_CA_PATH
 */

const fs = require('fs');
const { X509Certificate } = require('crypto');

const EXPIRY_WARNING_DAYS = 30;
const EXPIRY_CRITICAL_DAYS = 7;

// Common Let's Encrypt certificate paths
const LETSENCRYPT_PATHS = [
  '/etc/letsencrypt/live/',
  '/etc/letsencrypt/archive/'
];

/**
 * Returns true when HTTPS is enabled via environment variable.
 */
function isEnabled() {
  return (process.env.HTTPS_ENABLED || 'false').toLowerCase() === 'true';
}

/**
 * Validates that SSL certificate and key paths are configured and readable.
 * @param {string} certPath
 * @param {string} keyPath
 * @param {string} [caPath]
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validatePaths(certPath, keyPath, caPath) {
  const errors = [];

  if (!certPath) {
    errors.push('SSL_CERT_PATH is not set');
  } else {
    try {
      fs.accessSync(certPath, fs.constants.R_OK);
    } catch (_) {
      errors.push(`Certificate file not readable: ${certPath}`);
    }
  }

  if (!keyPath) {
    errors.push('SSL_KEY_PATH is not set');
  } else {
    try {
      fs.accessSync(keyPath, fs.constants.R_OK);
    } catch (_) {
      errors.push(`Key file not readable: ${keyPath}`);
    }
  }

  if (caPath) {
    try {
      fs.accessSync(caPath, fs.constants.R_OK);
    } catch (_) {
      errors.push(`CA bundle file not readable: ${caPath}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Loads certificate and key files and returns an options object
 * suitable for passing to https.createServer().
 * @param {string} certPath
 * @param {string} keyPath
 * @param {string} [caPath]
 * @returns {{ cert: Buffer, key: Buffer, ca?: Buffer }}
 */
function loadCertificateOptions(certPath, keyPath, caPath) {
  const options = {
    cert: fs.readFileSync(certPath),
    key: fs.readFileSync(keyPath)
  };

  if (caPath) {
    options.ca = fs.readFileSync(caPath);
  }

  return options;
}

/**
 * Parses certificate expiry information from a PEM/DER buffer.
 * Requires Node.js 15+ (X509Certificate).
 * @param {Buffer|string} certBuffer
 * @returns {{ expiryDate: Date, daysRemaining: number, expired: boolean }}
 */
function checkCertificateExpiry(certBuffer) {
  const cert = new X509Certificate(certBuffer);
  const expiryDate = new Date(cert.validTo);
  const now = new Date();
  const daysRemaining = Math.floor((expiryDate - now) / (1000 * 60 * 60 * 24));

  return {
    expiryDate,
    daysRemaining,
    expired: daysRemaining < 0
  };
}

/**
 * Returns expiry warning messages for a certificate buffer.
 * @param {Buffer|string} certBuffer
 * @returns {string[]} Array of warning messages (empty if all good)
 */
function getExpiryWarnings(certBuffer) {
  const { expiryDate, daysRemaining, expired } = checkCertificateExpiry(certBuffer);
  const warnings = [];

  if (expired) {
    warnings.push(`SSL certificate has expired (expired ${Math.abs(daysRemaining)} days ago on ${expiryDate.toISOString().split('T')[0]})`);
  } else if (daysRemaining <= EXPIRY_CRITICAL_DAYS) {
    warnings.push(`SSL certificate expires CRITICALLY SOON in ${daysRemaining} days (${expiryDate.toISOString().split('T')[0]}) — renew immediately`);
  } else if (daysRemaining <= EXPIRY_WARNING_DAYS) {
    warnings.push(`SSL certificate expires in ${daysRemaining} days (${expiryDate.toISOString().split('T')[0]}) — consider renewing soon`);
  }

  return warnings;
}

/**
 * Detects whether the given cert path appears to be a Let's Encrypt certificate.
 * @param {string} certPath
 * @returns {boolean}
 */
function isLetsEncryptCert(certPath) {
  if (!certPath) return false;
  return LETSENCRYPT_PATHS.some(p => certPath.startsWith(p));
}

/**
 * High-level function: reads paths from environment, validates, loads certificate
 * options, and returns everything needed to create an HTTPS server.
 *
 * @returns {{ enabled: boolean, options?: object, errors?: string[], warnings?: string[] }}
 */
function getSslOptions() {
  if (!isEnabled()) {
    return { enabled: false };
  }

  const certPath = process.env.SSL_CERT_PATH || '';
  const keyPath = process.env.SSL_KEY_PATH || '';
  const caPath = process.env.SSL_CA_PATH || '';

  const { valid, errors } = validatePaths(certPath, keyPath, caPath || undefined);

  if (!valid) {
    return { enabled: true, errors };
  }

  let options;
  try {
    options = loadCertificateOptions(certPath, keyPath, caPath || undefined);
  } catch (err) {
    return { enabled: true, errors: [`Failed to load SSL files: ${err.message}`] };
  }

  const warnings = getExpiryWarnings(options.cert);
  const letsEncrypt = isLetsEncryptCert(certPath);

  return {
    enabled: true,
    options,
    warnings,
    letsEncrypt
  };
}

module.exports = {
  isEnabled,
  validatePaths,
  loadCertificateOptions,
  checkCertificateExpiry,
  getExpiryWarnings,
  isLetsEncryptCert,
  getSslOptions,
  EXPIRY_WARNING_DAYS,
  EXPIRY_CRITICAL_DAYS
};
