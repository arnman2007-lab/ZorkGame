/**
 * Firewall Service
 *
 * Provides utilities for configuring server firewall rules:
 * - Default rule set for game server (SSH, HTTP, HTTPS, WebSocket, MySQL local)
 * - UFW command generation
 * - Rule validation
 * - Firewall configuration from environment variables
 * - Verification checklist generation
 */

'use strict';

// Valid protocols
const VALID_PROTOCOLS = ['tcp', 'udp', 'any'];

// Valid actions
const VALID_ACTIONS = ['allow', 'deny', 'reject', 'limit'];

// Valid directions
const VALID_DIRECTIONS = ['in', 'out', 'any'];

// Default game server firewall rules
const DEFAULT_RULES = [
  {
    port: 22,
    protocol: 'tcp',
    action: 'limit',
    direction: 'in',
    source: 'any',
    comment: 'SSH - rate-limited to prevent brute force'
  },
  {
    port: 80,
    protocol: 'tcp',
    action: 'allow',
    direction: 'in',
    source: 'any',
    comment: 'HTTP - redirect to HTTPS'
  },
  {
    port: 443,
    protocol: 'tcp',
    action: 'allow',
    direction: 'in',
    source: 'any',
    comment: 'HTTPS - main web traffic and WebSocket (wss://)'
  },
  {
    port: 3000,
    protocol: 'tcp',
    action: 'deny',
    direction: 'in',
    source: 'any',
    comment: 'Node.js dev port - deny direct access (use Nginx proxy)'
  },
  {
    port: 3306,
    protocol: 'tcp',
    action: 'deny',
    direction: 'in',
    source: 'any',
    comment: 'MySQL - deny external access, allow only localhost'
  },
  {
    port: 6379,
    protocol: 'tcp',
    action: 'deny',
    direction: 'in',
    source: 'any',
    comment: 'Redis - deny external access, allow only localhost'
  }
];

/**
 * Validate a port number.
 * @param {*} port
 * @returns {{ valid: boolean, error?: string }}
 */
function validatePort(port) {
  if (port === null || port === undefined) {
    return { valid: false, error: 'Port is required' };
  }
  const num = Number(port);
  if (!Number.isInteger(num)) {
    return { valid: false, error: 'Port must be an integer' };
  }
  if (num < 1 || num > 65535) {
    return { valid: false, error: 'Port must be between 1 and 65535' };
  }
  return { valid: true };
}

/**
 * Validate a single firewall rule object.
 * @param {object} rule
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateRule(rule) {
  const errors = [];

  if (!rule || typeof rule !== 'object') {
    return { valid: false, errors: ['Rule must be an object'] };
  }

  const portResult = validatePort(rule.port);
  if (!portResult.valid) errors.push(`port: ${portResult.error}`);

  if (!rule.protocol || !VALID_PROTOCOLS.includes(rule.protocol)) {
    errors.push(`protocol must be one of: ${VALID_PROTOCOLS.join(', ')}`);
  }

  if (!rule.action || !VALID_ACTIONS.includes(rule.action)) {
    errors.push(`action must be one of: ${VALID_ACTIONS.join(', ')}`);
  }

  if (!rule.direction || !VALID_DIRECTIONS.includes(rule.direction)) {
    errors.push(`direction must be one of: ${VALID_DIRECTIONS.join(', ')}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Get the default set of firewall rules for the game server.
 * @param {object} [opts]
 * @param {number} [opts.gamePort]   - custom game WebSocket port (default: 443 via HTTPS)
 * @param {number} [opts.sshPort]    - custom SSH port (default: 22)
 * @returns {Array<object>}
 */
function getDefaultRules(opts = {}) {
  const rules = DEFAULT_RULES.map(r => Object.assign({}, r));

  if (opts.sshPort && opts.sshPort !== 22) {
    const sshRule = rules.find(r => r.port === 22);
    if (sshRule) sshRule.port = opts.sshPort;
  }

  if (opts.gamePort && opts.gamePort !== 443) {
    rules.push({
      port: opts.gamePort,
      protocol: 'tcp',
      action: 'allow',
      direction: 'in',
      source: 'any',
      comment: `Game WebSocket port ${opts.gamePort}`
    });
  }

  return rules;
}

/**
 * Generate UFW commands from a list of firewall rules.
 * @param {Array<object>} rules
 * @returns {string[]} array of ufw shell commands
 */
function generateUfwCommands(rules) {
  if (!Array.isArray(rules)) return [];

  const commands = [
    'sudo ufw --force reset',
    'sudo ufw default deny incoming',
    'sudo ufw default allow outgoing'
  ];

  for (const rule of rules) {
    const { port, protocol, action, direction, source } = rule;
    let cmd = `sudo ufw ${action}`;

    if (direction && direction !== 'any') cmd += ` ${direction}`;
    if (source && source !== 'any') cmd += ` from ${source}`;
    if (direction && direction !== 'any' && source && source !== 'any') {
      cmd += ` to any`;
    }

    if (protocol && protocol !== 'any') {
      cmd += ` port ${port} proto ${protocol}`;
    } else {
      cmd += ` ${port}`;
    }

    commands.push(cmd);
  }

  commands.push('sudo ufw --force enable');
  commands.push('sudo ufw status verbose');

  return commands;
}

/**
 * Generate an iptables command set from a list of firewall rules.
 * @param {Array<object>} rules
 * @returns {string[]}
 */
function generateIptablesCommands(rules) {
  if (!Array.isArray(rules)) return [];

  const commands = [
    '# Flush existing rules',
    'sudo iptables -F',
    'sudo iptables -X',
    '# Default policies',
    'sudo iptables -P INPUT DROP',
    'sudo iptables -P FORWARD DROP',
    'sudo iptables -P OUTPUT ACCEPT',
    '# Allow loopback',
    'sudo iptables -A INPUT -i lo -j ACCEPT',
    '# Allow established/related connections',
    'sudo iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT'
  ];

  for (const rule of rules) {
    const { port, protocol, action } = rule;
    if (action === 'deny' || action === 'reject') continue; // DROP is default

    const target = action === 'allow' ? 'ACCEPT' : 'DROP';
    const proto = (protocol && protocol !== 'any') ? protocol : 'tcp';
    commands.push(`sudo iptables -A INPUT -p ${proto} --dport ${port} -j ${target}`);
  }

  commands.push('# Save rules');
  commands.push('sudo netfilter-persistent save');

  return commands;
}

/**
 * Generate a firewall setup checklist for documentation.
 * @param {object} [opts]
 * @param {string} [opts.tool]       - 'ufw' (default) or 'iptables'
 * @param {number} [opts.sshPort]    - SSH port
 * @param {boolean} [opts.hasRedis]  - whether Redis is running
 * @returns {string[]}
 */
function generateFirewallChecklist(opts = {}) {
  const tool = opts.tool || 'ufw';
  const sshPort = opts.sshPort || 22;

  const checklist = [
    `Connect to server via SSH (port ${sshPort}) before enabling firewall`,
    `Install ${tool}: ${tool === 'ufw' ? 'sudo apt-get install ufw' : 'sudo apt-get install iptables-persistent'}`,
    'Review default rules: deny all incoming, allow all outgoing',
    `Allow SSH on port ${sshPort} (rate-limited with ${tool === 'ufw' ? 'ufw limit' : 'iptables -m recent'})`,
    'Allow HTTP (port 80) for Let\'s Encrypt certificate renewal',
    'Allow HTTPS (port 443) for web traffic and WebSocket connections',
    'Deny direct access to Node.js port (3000) - use Nginx as reverse proxy',
    'Deny external access to MySQL port (3306) - localhost only',
    opts.hasRedis ? 'Deny external access to Redis port (6379) - localhost only' : null,
    `Enable firewall: ${tool === 'ufw' ? 'sudo ufw --force enable' : 'sudo netfilter-persistent save'}`,
    'Verify open ports: sudo ufw status verbose (or sudo iptables -L -n)',
    'Test SSH reconnection in a new terminal before closing current session',
    'Test HTTP/HTTPS access from a browser',
    'Verify game WebSocket connects successfully',
    'Set up fail2ban for additional SSH brute-force protection'
  ].filter(Boolean);

  return checklist;
}

/**
 * Read firewall configuration from environment variables.
 * @param {object} [env] - defaults to process.env
 * @returns {{ tool: string, sshPort: number, gamePort: number, enableFail2ban: boolean }}
 */
function getFirewallConfigFromEnv(env) {
  const e = env || process.env;
  const sshPort = parseInt(e.SSH_PORT || '22', 10);
  const gamePort = parseInt(e.GAME_WS_PORT || '443', 10);

  return {
    tool: e.FIREWALL_TOOL || 'ufw',
    sshPort: Number.isNaN(sshPort) ? 22 : sshPort,
    gamePort: Number.isNaN(gamePort) ? 443 : gamePort,
    enableFail2ban: (e.ENABLE_FAIL2BAN || 'true').toLowerCase() === 'true'
  };
}

/**
 * Generate a post-setup firewall verification checklist.
 * @param {number} [sshPort]
 * @returns {string[]}
 */
function generateVerificationChecklist(sshPort) {
  const port = sshPort || 22;
  return [
    `Verify SSH still accessible on port ${port}`,
    'Verify HTTP (port 80) accessible: curl -I http://yourdomain.com',
    'Verify HTTPS (port 443) accessible: curl -I https://yourdomain.com',
    'Verify MySQL not accessible externally: nc -zv <server-ip> 3306 (should fail)',
    'Verify Redis not accessible externally: nc -zv <server-ip> 6379 (should fail)',
    'Verify Node.js port not accessible externally: nc -zv <server-ip> 3000 (should fail)',
    'Run port scan: nmap -sT <server-ip> (only 22/80/443 should be open)',
    'Verify WebSocket game connection works in browser',
    'Check ufw logs: sudo tail -f /var/log/ufw.log',
    'Verify fail2ban is running: sudo systemctl status fail2ban'
  ];
}

/**
 * Check if a port is in the list of sensitive/database ports.
 * @param {number} port
 * @returns {boolean}
 */
function isSensitivePort(port) {
  const SENSITIVE_PORTS = [3306, 5432, 6379, 27017, 5984, 9200, 2181];
  return SENSITIVE_PORTS.includes(Number(port));
}

/**
 * Generate a summary report of firewall rules for documentation.
 * @param {Array<object>} rules
 * @returns {string}
 */
function generateFirewallReport(rules) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return '# Firewall Report\n\nNo rules configured.';
  }

  const lines = [
    '# Firewall Configuration Report',
    '',
    `Total rules: ${rules.length}`,
    '',
    '## Rules',
    ''
  ];

  const allowed = rules.filter(r => r.action === 'allow' || r.action === 'limit');
  const denied  = rules.filter(r => r.action === 'deny'  || r.action === 'reject');

  lines.push('### Allowed Ports');
  for (const r of allowed) {
    lines.push(`  - Port ${r.port}/${r.protocol} (${r.action}) - ${r.comment || ''}`);
  }

  lines.push('');
  lines.push('### Denied Ports');
  for (const r of denied) {
    lines.push(`  - Port ${r.port}/${r.protocol} (${r.action}) - ${r.comment || ''}`);
  }

  return lines.join('\n');
}

module.exports = {
  validatePort,
  validateRule,
  getDefaultRules,
  generateUfwCommands,
  generateIptablesCommands,
  generateFirewallChecklist,
  getFirewallConfigFromEnv,
  generateVerificationChecklist,
  isSensitivePort,
  generateFirewallReport,
  DEFAULT_RULES,
  VALID_PROTOCOLS,
  VALID_ACTIONS,
  VALID_DIRECTIONS
};
