/**
 * Respawn Command
 * Parses and executes the "respawn" command for dead characters
 */

const respawnService = require('../services/respawnService');
const deathHandlerService = require('../services/deathHandlerService');

// Respawn command aliases
const RESPAWN_ALIASES = [
  'respawn',
  'revive',
  'res',
  'rez',
  'return',
  'come back',
  'return to life'
];

/**
 * Check if input is a respawn command
 * @param {string} input - Player input string
 * @returns {boolean} True if input is a respawn command
 */
function isRespawnCommand(input) {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const normalized = input.toLowerCase().trim();
  return RESPAWN_ALIASES.includes(normalized);
}

/**
 * Parse a respawn command
 * @param {string} input - Player input string
 * @returns {Object} Parse result
 */
function parseRespawnCommand(input) {
  if (!input || typeof input !== 'string') {
    return {
      isRespawn: false,
      error: 'Invalid input'
    };
  }

  const normalized = input.toLowerCase().trim();

  if (normalized.length === 0) {
    return {
      isRespawn: false,
      error: 'Empty input'
    };
  }

  // Check for respawn aliases
  if (RESPAWN_ALIASES.includes(normalized)) {
    return {
      isRespawn: true,
      originalInput: input
    };
  }

  return {
    isRespawn: false,
    originalInput: input
  };
}

/**
 * Execute a respawn command for a character
 * @param {number} characterId - ID of the character respawning
 * @param {number} userId - User ID for authorization
 * @param {Object} [options] - Options for respawn
 * @param {number} [options.healthPercent] - Percentage of health to restore
 * @param {number} [options.manaPercent] - Percentage of mana to restore
 * @returns {Promise<Object>} Result of the respawn attempt
 */
async function executeRespawn(characterId, userId, options = {}) {
  if (!characterId || typeof characterId !== 'number' || characterId <= 0) {
    return {
      success: false,
      error: 'Invalid character ID',
      errorCode: 'INVALID_CHARACTER'
    };
  }

  // Check if the character is dead first (for better error message)
  if (!deathHandlerService.isCharacterDead(characterId)) {
    return {
      success: false,
      error: 'You are not dead. There is no need to respawn.',
      errorCode: 'NOT_DEAD',
      displayText: 'You are very much alive. There is no need to respawn.'
    };
  }

  // Get death status for context
  const deathStatus = deathHandlerService.formatDeathStatus(characterId);

  // Attempt to respawn
  const result = await respawnService.respawnCharacter(characterId, userId, options);

  if (!result.success) {
    return {
      success: false,
      error: result.error,
      errorCode: result.errorCode,
      deathStatus,
      displayText: `Respawn failed: ${result.error}`
    };
  }

  // Format success response
  return {
    success: true,
    characterId: result.characterId,
    characterName: result.characterName,
    level: result.level,
    location: result.location,
    respawnType: result.respawnType,
    health: result.health,
    maxHealth: result.maxHealth,
    mana: result.mana,
    maxMana: result.maxMana,
    deathData: result.deathData,
    displayText: formatRespawnSuccess(result)
  };
}

/**
 * Execute a respawn command from player input
 * @param {number} characterId - ID of the character
 * @param {number} userId - User ID for authorization
 * @param {string} input - Player input to parse
 * @param {Object} [options] - Options for respawn
 * @returns {Promise<Object>} Result of the command
 */
async function executeRespawnCommand(characterId, userId, input, options = {}) {
  const parsed = parseRespawnCommand(input);

  if (!parsed.isRespawn) {
    return {
      success: false,
      isRespawnCommand: false,
      error: 'Not a respawn command',
      errorCode: 'NOT_RESPAWN_COMMAND'
    };
  }

  const result = await executeRespawn(characterId, userId, options);
  return {
    ...result,
    isRespawnCommand: true
  };
}

/**
 * Get respawn preview for a character
 * @param {number} characterId - ID of the character
 * @returns {Promise<Object>} Preview of respawn result
 */
async function getRespawnPreview(characterId) {
  // Check if dead first
  if (!deathHandlerService.isCharacterDead(characterId)) {
    return {
      success: false,
      error: 'Character is not dead',
      errorCode: 'NOT_DEAD',
      displayText: 'You are alive. No respawn needed.'
    };
  }

  const preview = await respawnService.getRespawnPreview(characterId);

  if (!preview.success) {
    return {
      success: false,
      error: preview.error,
      errorCode: preview.errorCode,
      displayText: `Cannot preview respawn: ${preview.error}`
    };
  }

  return {
    success: true,
    preview: true,
    location: preview.location,
    respawnType: preview.respawnType,
    health: preview.health,
    maxHealth: preview.maxHealth,
    mana: preview.mana,
    maxMana: preview.maxMana,
    deathData: preview.deathData,
    displayText: formatRespawnPreview(preview)
  };
}

/**
 * Format respawn success message for display
 * @param {Object} result - Respawn result
 * @returns {string} Formatted success message
 */
function formatRespawnSuccess(result) {
  const lines = [];

  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║            YOU HAVE RESPAWNED          ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Location: ${result.location.title.substring(0, 26).padEnd(26)} ║`);

  if (result.respawnType === 'assigned_inn') {
    lines.push(`║  (Your assigned inn)                   ║`);
  } else if (result.respawnType === 'nearest_safe_zone') {
    lines.push(`║  (Nearest safe zone)                   ║`);
  } else if (result.respawnType === 'default_spawn') {
    lines.push(`║  (Starting location)                   ║`);
  }

  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Health: ${String(result.health).padEnd(6)} / ${String(result.maxHealth).padEnd(17)} ║`);
  lines.push(`║  Mana:   ${String(result.mana).padEnd(6)} / ${String(result.maxMana).padEnd(17)} ║`);
  lines.push(`╠════════════════════════════════════════╣`);

  if (result.deathData) {
    const timeDeadSec = Math.floor((result.deathData.timeDeadMs || 0) / 1000);
    const minutes = Math.floor(timeDeadSec / 60);
    const seconds = timeDeadSec % 60;
    lines.push(`║  You were dead for ${minutes}m ${seconds}s`.padEnd(41) + `║`);
  }

  lines.push(`║  You feel weakened but alive.          ║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Format respawn preview message for display
 * @param {Object} preview - Respawn preview
 * @returns {string} Formatted preview message
 */
function formatRespawnPreview(preview) {
  const lines = [];

  lines.push(`╔════════════════════════════════════════╗`);
  lines.push(`║           RESPAWN PREVIEW              ║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  You will respawn at:                  ║`);
  lines.push(`║  ${preview.location.title.substring(0, 36).padEnd(36)} ║`);

  if (preview.respawnType === 'assigned_inn') {
    lines.push(`║  Type: Your assigned inn               ║`);
  } else if (preview.respawnType === 'nearest_safe_zone') {
    lines.push(`║  Type: Nearest safe zone               ║`);
  } else if (preview.respawnType === 'default_spawn') {
    lines.push(`║  Type: Starting location               ║`);
  }

  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Health restored: ${preview.health} / ${preview.maxHealth}`.padEnd(41) + `║`);
  lines.push(`║  Mana restored: ${preview.mana} / ${preview.maxMana}`.padEnd(41) + `║`);
  lines.push(`╠════════════════════════════════════════╣`);
  lines.push(`║  Type "respawn" to return to life.     ║`);
  lines.push(`╚════════════════════════════════════════╝`);

  return lines.join('\n');
}

/**
 * Get help text for respawn command
 * @returns {string} Help text
 */
function getHelpText() {
  return [
    'RESPAWN COMMAND',
    '===============',
    'When you die, use the respawn command to return to life.',
    '',
    'Aliases: ' + RESPAWN_ALIASES.join(', '),
    '',
    'You will respawn at:',
    '  1. Your assigned inn (if you have one)',
    '  2. The nearest safe zone to where you died',
    '  3. The starting area (if no safe zones found)',
    '',
    'On respawn:',
    '  - Health is restored to 50% of maximum',
    '  - Mana is restored to 25% of maximum',
    '  - You keep all your items and equipment',
    '',
    'Note: You can only respawn if you are dead.'
  ].join('\n');
}

/**
 * Get all respawn command aliases
 * @returns {Array<string>} Array of respawn command aliases
 */
function getRespawnAliases() {
  return [...RESPAWN_ALIASES];
}

module.exports = {
  // Parsing functions
  isRespawnCommand,
  parseRespawnCommand,

  // Execution functions
  executeRespawn,
  executeRespawnCommand,
  getRespawnPreview,

  // Formatting
  formatRespawnSuccess,
  formatRespawnPreview,

  // Help
  getHelpText,

  // Alias management
  getRespawnAliases,

  // Constants (for reference)
  RESPAWN_ALIASES
};
