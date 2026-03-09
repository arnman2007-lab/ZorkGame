/**
 * Command Alias Service
 * Provides a centralized registry of command aliases (shortcuts).
 * e.g. "i" → "inventory", "l" → "look", "eq" → "equip"
 */

// Alias map: shortcut → canonical command prefix
// For argument-bearing aliases (e.g. "w player") the resolver appends remaining args.
const ALIAS_MAP = {
  // Inventory
  'i': 'inventory',
  'inv': 'inventory',
  'bag': 'inventory',

  // Look / examine
  'l': 'look',

  // Stats
  'st': 'stats',

  // Skills
  'sk': 'skills',

  // Money / currency
  'm': 'money',
  'gold': 'money',

  // Equip
  'eq': 'equip',

  // Recipes
  'r': 'recipes',

  // Craft
  'cr': 'craft',

  // Attack
  'a': 'attack',
  'att': 'attack',
  'k': 'attack',
  'kill': 'attack',

  // Flee
  'f': 'flee',
  'run': 'flee',

  // Defend
  'def': 'defend',
  'block': 'defend',

  // Take / pick up
  'get': 'take',
  'pick': 'take',

  // Drop
  'd': 'drop',

  // Use
  'u': 'use',

  // Examine
  'ex': 'examine',
  'x': 'examine',

  // Say
  '"': 'say',
  "'": 'say',

  // Whisper
  'w': 'whisper',
  'tell': 'whisper',
  'pm': 'whisper',

  // Shout
  'yell': 'shout',

  // Party
  'p': 'party',

  // Buy / sell / list shop
  'b': 'buy',
  's': 'sell',

  // Help (aliases command)
  'h': 'aliases',
  '?': 'aliases',
  'help': 'aliases',

  // Combat log
  'cl': 'combatlog',
  'log': 'combatlog',

  // Respawn
  'resp': 'respawn',

  // Bank
  'bank': 'bank',

  // Reputation
  'rep': 'reputation',
};

/**
 * Resolve an alias in the input string.
 * If the first token matches an alias, it is replaced with the canonical command.
 * Arguments after the alias token are preserved.
 *
 * @param {string} input - Raw command string (without leading /)
 * @returns {string} - Resolved command string
 */
function resolveAlias(input) {
  if (typeof input !== 'string') return input;
  const trimmed = input.trim();
  if (!trimmed) return trimmed;

  // Split on first whitespace to get the command token and optional args
  const spaceIdx = trimmed.indexOf(' ');
  const token = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
  const args = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx); // includes leading space

  const canonical = ALIAS_MAP[token.toLowerCase()];
  if (canonical) {
    return canonical + args;
  }
  return trimmed;
}

/**
 * Check if the input is a request to list aliases (the "aliases" / "help" meta-command).
 *
 * @param {string} input - Raw command string
 * @returns {boolean}
 */
function isAliasesCommand(input) {
  if (typeof input !== 'string') return false;
  const normalized = input.trim().toLowerCase();
  return normalized === 'aliases' || normalized === 'alias' ||
         normalized === 'help' || normalized === 'h' || normalized === '?';
}

/**
 * Return a human-readable list of all defined aliases grouped by target command.
 *
 * @returns {string} - Formatted alias list
 */
function formatAliasesList() {
  // Group aliases by canonical target
  const grouped = {};
  for (const [alias, canonical] of Object.entries(ALIAS_MAP)) {
    if (!grouped[canonical]) grouped[canonical] = [];
    grouped[canonical].push(alias);
  }

  const lines = ['Command Aliases (shortcuts):'];
  const sorted = Object.keys(grouped).sort();
  for (const canonical of sorted) {
    const shortcuts = grouped[canonical].map(a => `/${a}`).join(', ');
    lines.push(`  ${shortcuts}  →  ${canonical}`);
  }
  return lines.join('\n');
}

/**
 * Return a copy of the full alias map.
 *
 * @returns {Object} - Alias → canonical command map
 */
function getAliasMap() {
  return Object.assign({}, ALIAS_MAP);
}

module.exports = {
  resolveAlias,
  isAliasesCommand,
  formatAliasesList,
  getAliasMap,
};
