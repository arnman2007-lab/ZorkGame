/**
 * VPS Setup Service
 *
 * Provides utilities for setting up and validating a VPS/hosting environment:
 * - VPS resource requirements calculator (RAM, CPU, disk based on player count)
 * - Provider comparison and recommendation
 * - Pre-flight environment readiness checker
 * - Server provisioning checklist generator
 * - SSH configuration validator
 * - Initial setup script generator
 *
 * Reads VPS_PROVIDER, VPS_IP, VPS_REGION from environment variables.
 */

'use strict';

// Minimum supported Node.js version
const MIN_NODE_MAJOR = 18;

// Supported VPS providers
const PROVIDERS = ['digitalocean', 'vultr', 'linode', 'godaddy', 'aws', 'hetzner'];

// Base resource requirements (for 10 concurrent players)
const BASE_RESOURCES = {
  ramMb: 1024,
  cpuCores: 1,
  diskGb: 20,
  bandwidthGb: 1000
};

// Scaling factor per additional 10 players beyond the base 10
const SCALE_PER_10_PLAYERS = {
  ramMb: 512,
  cpuCores: 0.5,
  diskGb: 5,
  bandwidthGb: 200
};

/**
 * Calculates minimum VPS resource requirements for a given player count.
 * @param {number} maxPlayers - expected concurrent player count
 * @returns {{ maxPlayers: number, ramMb: number, cpuCores: number, diskGb: number, bandwidthGb: number, notes: string[] }}
 */
function calculateResourceRequirements(maxPlayers) {
  if (typeof maxPlayers !== 'number' || maxPlayers < 1) {
    throw new Error('maxPlayers must be a positive number');
  }

  const tiers = Math.max(0, Math.ceil((maxPlayers - 10) / 10));

  const ramMb = BASE_RESOURCES.ramMb + tiers * SCALE_PER_10_PLAYERS.ramMb;
  const cpuCores = Math.ceil(BASE_RESOURCES.cpuCores + tiers * SCALE_PER_10_PLAYERS.cpuCores);
  const diskGb = BASE_RESOURCES.diskGb + tiers * SCALE_PER_10_PLAYERS.diskGb;
  const bandwidthGb = BASE_RESOURCES.bandwidthGb + tiers * SCALE_PER_10_PLAYERS.bandwidthGb;

  const notes = [];
  if (maxPlayers > 100) {
    notes.push('Consider database read replicas for player counts above 100');
  }
  if (maxPlayers >= 50) {
    notes.push('Enable Redis caching to reduce database load');
  }
  notes.push('Add 20% headroom to all resources for peak traffic spikes');
  notes.push(`Minimum recommended: ${ramMb}MB RAM, ${cpuCores} vCPU, ${diskGb}GB disk`);

  return { maxPlayers, ramMb, cpuCores, diskGb, bandwidthGb, notes };
}

/**
 * Returns provider information for comparison.
 * @param {string} [provider] - specific provider or omit for all
 * @returns {Array<{ name: string, tier: string, minRamMb: number, minCpuCores: number, minDiskGb: number, monthlyUsdApprox: number, notes: string }>}
 */
function getProviderOptions(provider) {
  const all = [
    {
      name: 'digitalocean',
      tier: 'starter',
      minRamMb: 1024,
      minCpuCores: 1,
      minDiskGb: 25,
      monthlyUsdApprox: 6,
      notes: 'Good for small-medium games; managed databases available'
    },
    {
      name: 'vultr',
      tier: 'starter',
      minRamMb: 1024,
      minCpuCores: 1,
      minDiskGb: 25,
      monthlyUsdApprox: 5,
      notes: 'Competitive pricing; global regions'
    },
    {
      name: 'linode',
      tier: 'nanode',
      minRamMb: 1024,
      minCpuCores: 1,
      minDiskGb: 25,
      monthlyUsdApprox: 5,
      notes: 'Akamai-backed; strong SLA and support'
    },
    {
      name: 'godaddy',
      tier: 'vps-starter',
      minRamMb: 1024,
      minCpuCores: 1,
      minDiskGb: 30,
      monthlyUsdApprox: 9,
      notes: 'Convenient if domain is registered with GoDaddy; managed options available'
    },
    {
      name: 'aws',
      tier: 't3.micro',
      minRamMb: 1024,
      minCpuCores: 2,
      minDiskGb: 8,
      monthlyUsdApprox: 10,
      notes: 'Free tier available (750 hrs/mo t2.micro); strong ecosystem'
    },
    {
      name: 'hetzner',
      tier: 'cx22',
      minRamMb: 4096,
      minCpuCores: 2,
      minDiskGb: 40,
      monthlyUsdApprox: 5,
      notes: 'Best price/performance ratio; EU-based data centers'
    }
  ];

  if (provider) {
    const p = provider.toLowerCase();
    if (!PROVIDERS.includes(p)) {
      throw new Error(`Unknown provider: ${provider}. Supported: ${PROVIDERS.join(', ')}`);
    }
    return all.filter(o => o.name === p);
  }

  return all;
}

/**
 * Generates a VPS provisioning checklist.
 * @param {string} provider - hosting provider name
 * @param {string} domain - apex domain
 * @returns {Array<{ step: number, title: string, description: string, required: boolean }>}
 */
function generateProvisioningChecklist(provider, domain) {
  if (!provider || typeof provider !== 'string') {
    throw new Error('provider is required');
  }
  if (!domain || typeof domain !== 'string') {
    throw new Error('domain is required');
  }

  return [
    {
      step: 1,
      title: 'Create VPS instance',
      description: `Sign in to ${provider} and create a new VPS/droplet. Choose Ubuntu 22.04 LTS, select a plan matching resource requirements.`,
      required: true
    },
    {
      step: 2,
      title: 'Configure SSH key authentication',
      description: 'Upload your SSH public key during instance creation (or add to ~/.ssh/authorized_keys). Disable password authentication in /etc/ssh/sshd_config.',
      required: true
    },
    {
      step: 3,
      title: 'Point DNS A record to server IP',
      description: `Update the A record for ${domain} and www.${domain} to the VPS public IP. Allow up to 24h for propagation.`,
      required: true
    },
    {
      step: 4,
      title: 'Update system packages',
      description: 'SSH into the server and run: apt update && apt upgrade -y',
      required: true
    },
    {
      step: 5,
      title: 'Install Node.js (v18+)',
      description: 'Install via NodeSource: curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt install -y nodejs',
      required: true
    },
    {
      step: 6,
      title: 'Install MySQL 8.0',
      description: 'apt install -y mysql-server. Run mysql_secure_installation to set root password and remove test databases.',
      required: true
    },
    {
      step: 7,
      title: 'Install Redis',
      description: 'apt install -y redis-server. Configure maxmemory and eviction policy in /etc/redis/redis.conf.',
      required: true
    },
    {
      step: 8,
      title: 'Install Nginx',
      description: 'apt install -y nginx. Copy nginx.conf and enable the site. Reload nginx.',
      required: true
    },
    {
      step: 9,
      title: 'Install PM2',
      description: 'npm install -g pm2. Start the app: pm2 start ecosystem.config.js. Enable on boot: pm2 startup && pm2 save.',
      required: true
    },
    {
      step: 10,
      title: 'Install SSL certificate',
      description: `apt install -y certbot python3-certbot-nginx. Run: certbot --nginx -d ${domain} -d www.${domain}`,
      required: true
    },
    {
      step: 11,
      title: 'Configure UFW firewall',
      description: 'ufw allow OpenSSH && ufw allow "Nginx Full" && ufw enable. Block all other inbound ports.',
      required: true
    },
    {
      step: 12,
      title: 'Deploy application code',
      description: 'Clone repo, run npm install --production, copy .env.production to .env, run database migrations.',
      required: true
    }
  ];
}

/**
 * Validates SSH configuration options.
 * @param {Object} config
 * @param {string} config.host - server hostname or IP
 * @param {number} [config.port] - SSH port (default 22)
 * @param {string} [config.user] - SSH user
 * @param {string} [config.keyPath] - path to SSH private key
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
function validateSshConfig(config) {
  const errors = [];
  const warnings = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['config object is required'], warnings: [] };
  }

  if (!config.host || typeof config.host !== 'string') {
    errors.push('host is required');
  }

  const port = config.port === undefined ? 22 : config.port;
  if (typeof port !== 'number' || port < 1 || port > 65535) {
    errors.push('port must be a number between 1 and 65535');
  } else if (port === 22) {
    warnings.push('Consider changing SSH port from default 22 to reduce automated scanning');
  }

  if (!config.user || typeof config.user !== 'string') {
    errors.push('user is required');
  } else if (config.user === 'root') {
    warnings.push('Avoid using root for SSH; create a dedicated deploy user instead');
  }

  if (!config.keyPath || typeof config.keyPath !== 'string') {
    errors.push('keyPath is required (path to SSH private key)');
  } else if (!config.keyPath.startsWith('/') && !config.keyPath.startsWith('~')) {
    warnings.push('keyPath should be an absolute path or start with ~');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Checks environment variables needed for VPS deployment.
 * @param {Object} [env] - injectable environment (defaults to process.env)
 * @returns {{ ready: boolean, missing: string[], present: string[], warnings: string[] }}
 */
function checkDeploymentEnv(env) {
  const e = env || process.env;

  const required = ['GAME_DOMAIN', 'SERVER_IP', 'DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET'];
  const optional = ['REDIS_URL', 'STAGING_IP', 'VPS_PROVIDER', 'VPS_REGION'];

  const missing = [];
  const present = [];
  const warnings = [];

  for (const key of required) {
    if (e[key]) {
      present.push(key);
    } else {
      missing.push(key);
    }
  }

  for (const key of optional) {
    if (!e[key]) {
      warnings.push(`Optional env var not set: ${key}`);
    }
  }

  if (e.JWT_SECRET && e.JWT_SECRET.length < 32) {
    warnings.push('JWT_SECRET should be at least 32 characters for production use');
  }

  if (e.DB_HOST === 'localhost' || e.DB_HOST === '127.0.0.1') {
    warnings.push('DB_HOST is localhost — ensure MySQL is running on the same VPS instance');
  }

  return { ready: missing.length === 0, missing, present, warnings };
}

/**
 * Reads VPS configuration from environment variables.
 * @param {Object} [env] - injectable environment
 * @returns {{ provider: string|null, ip: string|null, region: string|null }}
 */
function getVpsConfigFromEnv(env) {
  const e = env || process.env;
  return {
    provider: e.VPS_PROVIDER || null,
    ip: e.VPS_IP || null,
    region: e.VPS_REGION || null
  };
}

/**
 * Generates a post-provisioning verification checklist.
 * @param {string} domain
 * @param {string} serverIp
 * @returns {Array<{ check: string, command: string, expected: string }>}
 */
function generateVerificationChecklist(domain, serverIp) {
  if (!domain || typeof domain !== 'string') {
    throw new Error('domain is required');
  }
  if (!serverIp || typeof serverIp !== 'string') {
    throw new Error('serverIp is required');
  }

  return [
    {
      check: 'DNS resolves to server',
      command: `dig A ${domain} +short`,
      expected: serverIp
    },
    {
      check: 'HTTP responds',
      command: `curl -s -o /dev/null -w "%{http_code}" http://${domain}/health`,
      expected: '200'
    },
    {
      check: 'HTTPS responds',
      command: `curl -s -o /dev/null -w "%{http_code}" https://${domain}/health`,
      expected: '200'
    },
    {
      check: 'Node.js version',
      command: 'node --version',
      expected: `v${MIN_NODE_MAJOR}.x or higher`
    },
    {
      check: 'PM2 process running',
      command: 'pm2 status',
      expected: 'zork-mmorpg online'
    },
    {
      check: 'MySQL running',
      command: 'systemctl is-active mysql',
      expected: 'active'
    },
    {
      check: 'Redis running',
      command: 'systemctl is-active redis',
      expected: 'active'
    },
    {
      check: 'Nginx running',
      command: 'systemctl is-active nginx',
      expected: 'active'
    },
    {
      check: 'UFW active',
      command: 'ufw status',
      expected: 'Status: active'
    },
    {
      check: 'SSL certificate valid',
      command: `curl -vI https://${domain} 2>&1 | grep "SSL certificate verify"`,
      expected: 'SSL certificate verify ok'
    }
  ];
}

module.exports = {
  calculateResourceRequirements,
  getProviderOptions,
  generateProvisioningChecklist,
  validateSshConfig,
  checkDeploymentEnv,
  getVpsConfigFromEnv,
  generateVerificationChecklist,
  PROVIDERS,
  MIN_NODE_MAJOR,
  BASE_RESOURCES
};
