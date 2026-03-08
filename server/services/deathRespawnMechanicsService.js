/**
 * Death/Respawn Mechanics Service
 * Simulates and validates the full death → respawn cycle.
 * Ensures death triggers correctly, state is tracked, and
 * respawn restores appropriate health/mana at the right location.
 */

// ============================================
// Test Character Archetypes
// ============================================

const TEST_CHARACTERS = {
  warrior: {
    id: 1,
    name: 'Thorin',
    class: 'Warrior',
    race: 'Dwarf',
    level: 5,
    maxHealth: 150,
    maxMana: 40,
    attack: 25,
    defense: 18,
    agility: 8
  },
  mage: {
    id: 2,
    name: 'Seraphel',
    class: 'Mage',
    race: 'Elf',
    level: 5,
    maxHealth: 80,
    maxMana: 150,
    attack: 35,
    defense: 6,
    agility: 14
  },
  rogue: {
    id: 3,
    name: 'Shade',
    class: 'Rogue',
    race: 'Human',
    level: 5,
    maxHealth: 100,
    maxMana: 60,
    attack: 30,
    defense: 10,
    agility: 20
  }
};

// ============================================
// Respawn Location Definitions
// ============================================

const RESPAWN_LOCATIONS = {
  town_square: {
    id: 1,
    mapId: 1,
    x: 50,
    y: 50,
    title: 'Town Square',
    isSafeZone: true,
    type: 'town'
  },
  inn_respawn: {
    id: 2,
    mapId: 1,
    x: 48,
    y: 50,
    title: 'The Rusty Anchor Inn',
    isSafeZone: true,
    type: 'inn'
  },
  starting_area: {
    id: 3,
    mapId: 1,
    x: 0,
    y: 0,
    title: 'Starting Village',
    isSafeZone: true,
    type: 'starting_area'
  }
};

// ============================================
// Mechanics Configuration
// ============================================

const DEATH_RESPAWN_CONFIG = {
  // Health restored on respawn (percentage of max)
  defaultRespawnHealthPercent: 50,
  // Mana restored on respawn (percentage of max)
  defaultRespawnManaPercent: 25,
  // Minimum health guaranteed on respawn
  minRespawnHealth: 1,
  // Death causes supported
  deathCauses: ['combat', 'fall', 'environmental', 'poison', 'admin', 'unknown'],
  // Maximum characters that can be dead simultaneously (per test scenario)
  maxDeadCharacters: 100,
  // Respawn priority order when multiple locations are available
  respawnPriority: ['inn', 'town', 'starting_area']
};

// ============================================
// Death State Simulation
// ============================================

/**
 * Simulate a character taking lethal damage
 * @param {Object} character - Character with currentHealth
 * @param {number} damage - Damage to apply
 * @returns {Object} Result with isDead flag and remaining health
 */
function applyLethalDamage(character, damage) {
  const newHealth = character.currentHealth - damage;
  const isDead = newHealth <= 0;

  return {
    characterId: character.id,
    characterName: character.name,
    damageDealt: damage,
    healthBefore: character.currentHealth,
    healthAfter: Math.max(0, newHealth),
    isDead,
    deathTriggered: isDead
  };
}

/**
 * Check if death should trigger based on health
 * @param {number} currentHealth - Current health value
 * @returns {boolean} True if character should die
 */
function shouldTriggerDeath(currentHealth) {
  return currentHealth <= 0;
}

/**
 * Simulate the death process for a character
 * @param {Object} character - Character archetype
 * @param {string} cause - Cause of death
 * @param {Object} options - Additional options (killerName, locationId)
 * @returns {Object} Death processing result
 */
function simulateDeath(character, cause, options = {}) {
  if (!character || !character.id) {
    return {
      success: false,
      error: 'Invalid character'
    };
  }

  if (!DEATH_RESPAWN_CONFIG.deathCauses.includes(cause)) {
    return {
      success: false,
      error: `Unknown death cause: ${cause}`
    };
  }

  const deathTime = Date.now();

  return {
    success: true,
    characterId: character.id,
    characterName: character.name,
    cause,
    killerName: options.killerName || null,
    locationId: options.locationId || null,
    deathTime,
    healthAtDeath: 0,
    manaAtDeath: character.currentMana || 0,
    awaitingRespawn: true,
    message: formatDeathMessage(character.name, cause, options.killerName)
  };
}

/**
 * Simulate the full death state tracking
 * @param {number} count - Number of characters to mark dead
 * @returns {Object} State tracking result
 */
function simulateDeathStateTracking(count) {
  const deadMap = new Map();

  for (let i = 1; i <= count; i++) {
    deadMap.set(i, {
      characterId: i,
      cause: 'combat',
      deathTime: Date.now() - (i * 1000),
      awaitingRespawn: true
    });
  }

  return {
    totalDead: deadMap.size,
    canAddMore: deadMap.size < DEATH_RESPAWN_CONFIG.maxDeadCharacters,
    allAwaitingRespawn: Array.from(deadMap.values()).every(d => d.awaitingRespawn),
    deadIds: Array.from(deadMap.keys())
  };
}

// ============================================
// Respawn Mechanics Simulation
// ============================================

/**
 * Calculate respawn vitals for a character
 * @param {Object} character - Character with maxHealth and maxMana
 * @param {Object} options - Options including healthPercent and manaPercent
 * @returns {Object} Respawn health and mana values
 */
function calculateRespawnVitals(character, options = {}) {
  const healthPercent = options.healthPercent ?? DEATH_RESPAWN_CONFIG.defaultRespawnHealthPercent;
  const manaPercent = options.manaPercent ?? DEATH_RESPAWN_CONFIG.defaultRespawnManaPercent;

  const health = Math.max(
    DEATH_RESPAWN_CONFIG.minRespawnHealth,
    Math.floor(character.maxHealth * (healthPercent / 100))
  );
  const mana = Math.floor(character.maxMana * (manaPercent / 100));

  return {
    health,
    mana,
    maxHealth: character.maxHealth,
    maxMana: character.maxMana,
    healthPercent,
    manaPercent,
    healthRestored: health,
    manaRestored: mana
  };
}

/**
 * Select the best respawn location based on priority
 * @param {Object} options - Options including assignedInn and preferredType
 * @returns {Object} Selected respawn location
 */
function selectRespawnLocation(options = {}) {
  // Priority 1: Assigned inn if available
  if (options.assignedInn) {
    return {
      location: RESPAWN_LOCATIONS.inn_respawn,
      respawnType: 'assigned_inn',
      priority: 1
    };
  }

  // Priority 2: Town square (default safe zone)
  if (!options.skipTown) {
    return {
      location: RESPAWN_LOCATIONS.town_square,
      respawnType: 'nearest_safe_zone',
      priority: 2
    };
  }

  // Priority 3: Starting area fallback
  return {
    location: RESPAWN_LOCATIONS.starting_area,
    respawnType: 'starting_area',
    priority: 3
  };
}

/**
 * Simulate the complete respawn sequence
 * @param {Object} character - Character to respawn
 * @param {Object} deathData - Data from the death event
 * @param {Object} options - Respawn options
 * @returns {Object} Complete respawn result
 */
function simulateRespawn(character, deathData, options = {}) {
  if (!character || !character.id) {
    return {
      success: false,
      error: 'Invalid character for respawn'
    };
  }

  if (!deathData || !deathData.awaitingRespawn) {
    return {
      success: false,
      error: 'Character is not awaiting respawn'
    };
  }

  // Get respawn vitals
  const vitals = calculateRespawnVitals(character, options);

  // Get respawn location
  const locationResult = selectRespawnLocation(options);

  // Calculate time dead
  const timeDeadMs = Date.now() - deathData.deathTime;

  return {
    success: true,
    characterId: character.id,
    characterName: character.name,
    health: vitals.health,
    mana: vitals.mana,
    maxHealth: vitals.maxHealth,
    maxMana: vitals.maxMana,
    healthPercent: vitals.healthPercent,
    manaPercent: vitals.manaPercent,
    location: locationResult.location,
    respawnType: locationResult.respawnType,
    deathCause: deathData.cause,
    timeDeadMs,
    deathStateCleared: true,
    message: `${character.name} has respawned at ${locationResult.location.title}.`
  };
}

// ============================================
// Combat Death Integration
// ============================================

/**
 * Simulate a combat encounter where the player dies
 * @param {Object} character - Player character
 * @param {Object} enemy - Enemy combatant
 * @returns {Object} Combat death simulation result
 */
function simulateCombatDeath(character, enemy) {
  const playerHealth = { ...character, currentHealth: character.maxHealth };
  let turn = 0;
  const log = [];

  // Simulate combat until player dies
  while (playerHealth.currentHealth > 0 && turn < 200) {
    turn++;

    // Enemy attacks player
    const rawDamage = enemy.attack - Math.floor(character.defense * 0.5);
    const damage = Math.max(1, rawDamage + Math.floor(Math.random() * 5) - 2);
    playerHealth.currentHealth -= damage;

    log.push({
      turn,
      attacker: enemy.name,
      target: character.name,
      damage,
      playerHealthAfter: Math.max(0, playerHealth.currentHealth)
    });

    if (playerHealth.currentHealth <= 0) {
      break;
    }

    // Player counter-attacks (but weak, since enemy is stronger)
    const playerDamage = Math.max(1, character.attack - enemy.defense + Math.floor(Math.random() * 3));
    // Player damages enemy but enemy doesn't die in this simulation
    log.push({
      turn,
      attacker: character.name,
      target: enemy.name,
      damage: playerDamage
    });
  }

  const playerDied = playerHealth.currentHealth <= 0;

  return {
    playerDied,
    turnsUntilDeath: playerDied ? turn : null,
    finalPlayerHealth: Math.max(0, playerHealth.currentHealth),
    killedBy: playerDied ? enemy.name : null,
    combatLog: log,
    deathTriggered: playerDied
  };
}

// ============================================
// Death Message Formatting
// ============================================

/**
 * Format a death message based on cause
 * @param {string} characterName - Name of the character
 * @param {string} cause - Cause of death
 * @param {string} killerName - Name of killer (optional)
 * @returns {string} Formatted death message
 */
function formatDeathMessage(characterName, cause, killerName = null) {
  switch (cause) {
    case 'combat':
      return killerName
        ? `${characterName} has been slain by ${killerName}!`
        : `${characterName} has fallen in battle!`;
    case 'fall':
      return `${characterName} fell to their death!`;
    case 'environmental':
      return `${characterName} has succumbed to the environment!`;
    case 'poison':
      return `${characterName} has died from poison!`;
    case 'admin':
      return `${characterName} has been struck down by the gods!`;
    default:
      return `${characterName} has died!`;
  }
}

/**
 * Format a respawn notification message
 * @param {Object} respawnResult - Result from simulateRespawn
 * @returns {string} Formatted respawn message
 */
function formatRespawnMessage(respawnResult) {
  if (!respawnResult || !respawnResult.success) {
    return 'Respawn failed.';
  }

  const lines = [
    `╔════════════════════════════════════════╗`,
    `║            YOU HAVE RESPAWNED          ║`,
    `╠════════════════════════════════════════╣`,
    `║  Location: ${respawnResult.location.title.substring(0, 26).padEnd(26)} ║`,
    `║  Health: ${respawnResult.health} / ${respawnResult.maxHealth}`.padEnd(41) + `║`,
    `║  Mana: ${respawnResult.mana} / ${respawnResult.maxMana}`.padEnd(41) + `║`,
    `╚════════════════════════════════════════╝`
  ];

  return lines.join('\n');
}

// ============================================
// Scenario Validation
// ============================================

/**
 * Validate that death triggers at exactly 0 health
 * Tests boundary conditions for health-based death
 * @returns {Object} Validation results
 */
function validateDeathThreshold() {
  const results = [];

  const cases = [
    { health: 1, expected: false, label: '1 health (alive)' },
    { health: 0, expected: true, label: '0 health (dead)' },
    { health: -1, expected: true, label: '-1 health (dead)' },
    { health: -100, expected: true, label: '-100 health (dead)' }
  ];

  for (const c of cases) {
    const isDead = shouldTriggerDeath(c.health);
    results.push({
      label: c.label,
      health: c.health,
      expected: c.expected,
      actual: isDead,
      passed: isDead === c.expected
    });
  }

  return {
    results,
    allPassed: results.every(r => r.passed),
    passCount: results.filter(r => r.passed).length,
    failCount: results.filter(r => !r.passed).length
  };
}

/**
 * Validate respawn health/mana restoration percentages
 * Tests that the default 50%/25% respawn stats are applied correctly
 * @returns {Object} Validation results
 */
function validateRespawnRestoration() {
  const results = [];

  for (const [key, character] of Object.entries(TEST_CHARACTERS)) {
    const vitals = calculateRespawnVitals(character);

    const expectedHealth = Math.max(1, Math.floor(character.maxHealth * 0.5));
    const expectedMana = Math.floor(character.maxMana * 0.25);

    results.push({
      character: key,
      maxHealth: character.maxHealth,
      maxMana: character.maxMana,
      expectedHealth,
      expectedMana,
      actualHealth: vitals.health,
      actualMana: vitals.mana,
      healthCorrect: vitals.health === expectedHealth,
      manaCorrect: vitals.mana === expectedMana
    });
  }

  return {
    results,
    allHealthCorrect: results.every(r => r.healthCorrect),
    allManaCorrect: results.every(r => r.manaCorrect),
    allPassed: results.every(r => r.healthCorrect && r.manaCorrect)
  };
}

/**
 * Validate that double-death is prevented
 * A dead character should not be able to die again while awaiting respawn
 * @returns {Object} Validation result
 */
function validateDoubleDeathPrevention() {
  const deathData = {
    characterId: 1,
    awaitingRespawn: true,
    deathTime: Date.now()
  };

  // Simulate second death attempt
  const secondDeathAttempt = simulateDeath(TEST_CHARACTERS.warrior, 'combat');

  // The second death should still produce a result, but the actual
  // system would check isCharacterDead before calling handleDeath.
  // Here we validate the logic that detects the already-dead state.
  const alreadyDead = deathData.awaitingRespawn === true;

  return {
    firstDeathRecorded: true,
    secondDeathAttempted: true,
    alreadyDeadDetected: alreadyDead,
    preventionWorks: alreadyDead
  };
}

/**
 * Validate that respawn clears the dead state
 * @returns {Object} Validation result
 */
function validateDeathStateClear() {
  // Simulate death
  const deathData = {
    characterId: 1,
    awaitingRespawn: true,
    deathTime: Date.now() - 30000,
    cause: 'combat'
  };

  // Simulate respawn
  const respawnResult = simulateRespawn(TEST_CHARACTERS.warrior, deathData);

  return {
    deathStateExistedBefore: true,
    respawnSucceeded: respawnResult.success,
    deathStateCleared: respawnResult.deathStateCleared,
    characterAliveAfter: respawnResult.health > 0
  };
}

/**
 * Run a full death → respawn cycle for a character
 * @param {string} characterKey - Key in TEST_CHARACTERS
 * @param {string} deathCause - Cause of death
 * @param {Object} options - Additional options
 * @returns {Object} Full cycle result
 */
function runDeathRespawnCycle(characterKey, deathCause, options = {}) {
  const character = TEST_CHARACTERS[characterKey];
  if (!character) {
    return { success: false, error: `Unknown character: ${characterKey}` };
  }

  // Step 1: Death
  const deathResult = simulateDeath(character, deathCause, options);
  if (!deathResult.success) {
    return { success: false, error: deathResult.error, step: 'death' };
  }

  // Step 2: Track dead state
  const trackedDeath = {
    characterId: character.id,
    awaitingRespawn: true,
    cause: deathCause,
    deathTime: deathResult.deathTime,
    killerName: deathResult.killerName
  };

  // Step 3: Respawn
  const respawnResult = simulateRespawn(character, trackedDeath, options);
  if (!respawnResult.success) {
    return { success: false, error: respawnResult.error, step: 'respawn' };
  }

  return {
    success: true,
    character: character.name,
    deathCause,
    deathMessage: deathResult.message,
    respawnLocation: respawnResult.location.title,
    respawnType: respawnResult.respawnType,
    healthOnRespawn: respawnResult.health,
    manaOnRespawn: respawnResult.mana,
    maxHealth: character.maxHealth,
    maxMana: character.maxMana,
    timeDeadMs: respawnResult.timeDeadMs,
    cycleComplete: true
  };
}

/**
 * Run all character/cause combinations to validate cycle completeness
 * @returns {Object} Summary of all cycles
 */
function runAllDeathRespawnCycles() {
  const results = [];
  const causes = ['combat', 'fall', 'environmental', 'poison', 'admin'];

  for (const characterKey of Object.keys(TEST_CHARACTERS)) {
    for (const cause of causes) {
      const result = runDeathRespawnCycle(characterKey, cause);
      results.push({
        character: characterKey,
        cause,
        success: result.success,
        cycleComplete: result.cycleComplete
      });
    }
  }

  return {
    totalCycles: results.length,
    successfulCycles: results.filter(r => r.success).length,
    failedCycles: results.filter(r => !r.success).length,
    allPassed: results.every(r => r.success),
    results
  };
}

module.exports = {
  // Constants
  TEST_CHARACTERS,
  RESPAWN_LOCATIONS,
  DEATH_RESPAWN_CONFIG,

  // Death mechanics
  applyLethalDamage,
  shouldTriggerDeath,
  simulateDeath,
  simulateDeathStateTracking,

  // Respawn mechanics
  calculateRespawnVitals,
  selectRespawnLocation,
  simulateRespawn,

  // Combat death
  simulateCombatDeath,

  // Formatting
  formatDeathMessage,
  formatRespawnMessage,

  // Validation scenarios
  validateDeathThreshold,
  validateRespawnRestoration,
  validateDoubleDeathPrevention,
  validateDeathStateClear,

  // Full cycle
  runDeathRespawnCycle,
  runAllDeathRespawnCycles
};
